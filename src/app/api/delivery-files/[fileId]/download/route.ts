import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { readPrivateFile } from "@/lib/private-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ fileId: string }> };

export async function GET(_req: NextRequest, ctx: Ctx) {
  const user = await currentUser();
  if (!user) return jsonError("ابتدا وارد حساب فعال شوید.", 401);
  const { fileId } = await ctx.params;
  const file = await db.deliveryFile.findUnique({
    where: { id: fileId },
    include: { delivery: { include: { project: { include: { escrow: true } } } } },
  });
  if (!file) return jsonError("فایل پیدا نشد.", 404);
  const project = file.delivery.project;
  const isFreelancer = file.delivery.freelancerId === user.id;
  const isClient = project.clientId === user.id;
  if (!isFreelancer && !isClient && user.role !== "ADMIN") return jsonError("دسترسی به این فایل ندارید.", 403);
  if (!project.escrow || !["FUNDED", "DISPUTED", "RELEASED"].includes(project.escrow.status)) {
    return jsonError("دریافت فایل تا تأیید پرداخت کامل مجاز نیست.", 409);
  }
  if (file.scanStatus !== "CLEAN") return jsonError("این فایل هنوز تأیید امنیتی نشده است.", 423);
  try {
    const bytes = await readPrivateFile(file.storageKey);
    if (user.role === "ADMIN" && !isFreelancer && !isClient) {
      await db.adminAuditLog.create({ data: { actorId: user.id, action: "ADMIN_DOWNLOADED_DELIVERY_FILE", targetType: "DeliveryFile", targetId: file.id, metadata: { projectId: project.id } } });
    }
    const safeName = encodeURIComponent(file.originalName).replace(/['()]/g, escape => `%${escape.charCodeAt(0).toString(16).toUpperCase()}`);
    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": file.mimeType,
        "Content-Length": String(bytes.length),
        "Content-Disposition": `attachment; filename*=UTF-8''${safeName}`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return jsonError("فایل در فضای خصوصی پیدا نشد یا خواندن آن ممکن نیست.", 404);
  }
}
