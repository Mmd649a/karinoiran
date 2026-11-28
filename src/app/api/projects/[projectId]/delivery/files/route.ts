import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { newStorageKey, removePrivateFile, scanWithClamAV, sha256, writePrivateFile } from "@/lib/private-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ projectId: string }> };
function boundedEnvInt(name: string, fallback: number, min: number, max: number) {
  const parsed = Number(process.env[name]);
  return Number.isFinite(parsed) ? Math.min(max, Math.max(min, Math.floor(parsed))) : fallback;
}
const MAX_BYTES = boundedEnvInt("DELIVERY_FILE_MAX_BYTES", 25 * 1024 * 1024, 1, 100 * 1024 * 1024);
const MAX_COUNT = boundedEnvInt("DELIVERY_FILE_MAX_COUNT", 5, 1, 20);
const ALLOWED: Record<string, { mime: string[]; signatures: string[] }> = {
  pdf: { mime: ["application/pdf"], signatures: ["pdf"] },
  zip: { mime: ["application/zip", "application/x-zip-compressed", "application/octet-stream"], signatures: ["zip"] },
  docx: { mime: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/zip", "application/octet-stream"], signatures: ["zip"] },
  xlsx: { mime: ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/zip", "application/octet-stream"], signatures: ["zip"] },
  pptx: { mime: ["application/vnd.openxmlformats-officedocument.presentationml.presentation", "application/zip", "application/octet-stream"], signatures: ["zip"] },
  png: { mime: ["image/png"], signatures: ["png"] },
  jpg: { mime: ["image/jpeg"], signatures: ["jpg"] },
  jpeg: { mime: ["image/jpeg"], signatures: ["jpg"] },
  gif: { mime: ["image/gif"], signatures: ["gif"] },
  txt: { mime: ["text/plain"], signatures: ["text"] },
  csv: { mime: ["text/csv", "application/vnd.ms-excel", "text/plain"], signatures: ["text"] },
};
function detectSignature(bytes: Buffer): string {
  if (bytes.subarray(0, 5).toString("ascii") === "%PDF-") return "pdf";
  if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && [0x03, 0x05, 0x07].includes(bytes[2]) && [0x04, 0x06, 0x08].includes(bytes[3])) return "zip";
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return "png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (bytes.subarray(0, 6).toString("ascii") === "GIF87a" || bytes.subarray(0, 6).toString("ascii") === "GIF89a") return "gif";
  if (bytes.length && !bytes.subarray(0, Math.min(bytes.length, 8192)).includes(0)) return "text";
  return "unknown";
}

export async function POST(req: NextRequest, ctx: Ctx) {
  const user = await currentUser();
  if (!user) return jsonError("ابتدا وارد حساب فعال شوید.", 401);
  const { projectId } = await ctx.params;
  const project = await db.project.findUnique({
    where: { id: projectId },
    include: {
      escrow: { select: { status: true } },
      offers: { where: { status: "ACCEPTED" }, select: { freelancerId: true } },
      deliveries: { where: { status: "SUBMITTED" }, orderBy: { version: "desc" }, take: 1, select: { id: true } },
    },
  });
  const freelancerId = project?.offers[0]?.freelancerId;
  const deliveryId = project?.deliveries[0]?.id;
  if (!project || !deliveryId) return jsonError("ابتدا باید تحویل متنی پروژه ثبت شود.", 404);
  if (user.id !== freelancerId) return jsonError("فقط فریلنسر برگزیده می‌تواند فایل تحویل بارگذاری کند.", 403);
  if (project.status !== "DELIVERED" || project.escrow?.status !== "FUNDED") return jsonError("بارگذاری فایل فقط پس از تأیید پرداخت و ثبت تحویل مجاز است.", 409);

  const contentLength = Number(req.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_BYTES * MAX_COUNT + 1024 * 1024) return jsonError("حجم مجموع فایل‌های ارسالی بیش از اندازه است.", 413);
  let form: FormData;
  try { form = await req.formData(); } catch { return jsonError("فرم بارگذاری فایل معتبر نیست."); }
  const entries = form.getAll("files").filter((entry): entry is File => typeof entry !== "string");
  if (!entries.length) return jsonError("فایلی برای بارگذاری انتخاب نشده است.");
  if (entries.length > MAX_COUNT) return jsonError(`در هر بار حداکثر ${MAX_COUNT} فایل می‌توانید بفرستید.`);
  const prepared: Array<{ storageKey: string; originalName: string; mimeType: string; sizeBytes: number; sha256: string }> = [];
  const writtenKeys: string[] = [];
  try {
    for (const file of entries) {
      if (!file.size || file.size > MAX_BYTES) throw new Error("FILE_SIZE");
      const originalName = file.name.replace(/[\\/\r\n\0]/g, "_").slice(0, 255);
      const extension = originalName.split(".").pop()?.toLowerCase() || "";
      const policy = ALLOWED[extension];
      if (!policy || !policy.mime.includes(file.type || "application/octet-stream")) throw new Error("FILE_TYPE");
      const bytes = Buffer.from(await file.arrayBuffer());
      const signature = detectSignature(bytes);
      if (!policy.signatures.includes(signature)) throw new Error("FILE_SIGNATURE");
      const scan = await scanWithClamAV(bytes);
      if (scan === "INFECTED") throw new Error("FILE_INFECTED");
      if (scan === "UNAVAILABLE" && (process.env.NODE_ENV === "production" || process.env.ALLOW_UNSCANNED_FILES_DEV !== "true")) throw new Error("SCANNER_UNAVAILABLE");

      const storageKey = newStorageKey(projectId, deliveryId);
      await writePrivateFile(storageKey, bytes);
      writtenKeys.push(storageKey);
      prepared.push({ storageKey, originalName, mimeType: file.type || "application/octet-stream", sizeBytes: bytes.length, sha256: sha256(bytes) });
    }

    const created = await db.$transaction(async tx => {
      const freshProject = await tx.project.findUnique({
        where: { id: projectId },
        include: {
          escrow: { select: { status: true } },
          offers: { where: { status: "ACCEPTED" }, select: { freelancerId: true } },
          deliveries: { where: { id: deliveryId, status: "SUBMITTED" }, take: 1, select: { id: true } },
        },
      });
      if (!freshProject || freshProject.deliveries.length === 0) throw new Error("DELIVERY_NOT_PENDING");
      if (freshProject.offers[0]?.freelancerId !== user.id) throw new Error("FORBIDDEN");
      if (freshProject.status !== "DELIVERED" || freshProject.escrow?.status !== "FUNDED") throw new Error("ESCROW_NOT_FUNDED");
      const existingCount = await tx.deliveryFile.count({ where: { deliveryId } });
      if (existingCount + prepared.length > MAX_COUNT) throw new Error("FILE_COUNT");
      const rows = [];
      for (const item of prepared) {
        rows.push(await tx.deliveryFile.create({
          data: { deliveryId, uploaderId: user.id, ...item, scanStatus: "CLEAN" },
          select: { id: true, originalName: true, mimeType: true, sizeBytes: true, sha256: true, createdAt: true },
        }));
      }
      await tx.adminAuditLog.create({ data: { actorId: user.id, action: "DELIVERY_FILES_UPLOADED", targetType: "DeliverySubmission", targetId: deliveryId, metadata: { projectId, fileIds: rows.map(file => file.id), count: rows.length } } });
      return rows;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return NextResponse.json({ files: created, message: "فایل‌ها به‌صورت خصوصی ذخیره شدند." }, { status: 201 });
  } catch (error) {
    await Promise.all(writtenKeys.map(key => removePrivateFile(key).catch(() => undefined)));
    const code = error instanceof Error ? error.message : "UNKNOWN";
    const errors: Record<string, [string, number]> = {
      FILE_SIZE: [`حجم هر فایل باید بین ۱ بایت و ${Math.round(MAX_BYTES / 1024 / 1024)} مگابایت باشد.`, 400],
      FILE_TYPE: ["این پسوند یا گونهٔ فایل پشتیبانی نمی‌شود.", 415],
      FILE_SIGNATURE: ["محتوای فایل با پسوند آن سازگار نیست.", 415],
      FILE_INFECTED: ["سامانهٔ پویش امنیتی فایل مشکوک را رد کرد.", 422],
      SCANNER_UNAVAILABLE: ["پویشگر امنیتی در دسترس نیست؛ بارگذاری تا وصل‌شدن پویشگر متوقف شد.", 503],
      FILE_COUNT: [`برای هر نسخهٔ تحویل حداکثر ${MAX_COUNT} فایل مجاز است.`, 409],
      DELIVERY_NOT_PENDING: ["این نسخهٔ تحویل دیگر در انتظار بررسی نیست.", 409],
      ESCROW_NOT_FUNDED: ["امانت دیگر در وضعیت پرداخت‌شده نیست.", 409],
      FORBIDDEN: ["فقط فریلنسر برگزیده می‌تواند فایل تحویل بارگذاری کند.", 403],
    };
    const [message, status] = errors[code] ?? ["ذخیرهٔ فایل انجام نشد.", 500];
    return jsonError(message, status);
  }
}
