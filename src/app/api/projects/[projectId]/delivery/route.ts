import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";

type Ctx = { params: Promise<{ projectId: string }> };
const submitSchema = z.object({ message: z.string().trim().min(20).max(8000) });
const reviewSchema = z.object({ action: z.enum(["APPROVE", "REVISION"]), response: z.string().trim().max(3000).optional() });

export async function GET(_req: NextRequest, ctx: Ctx) {
  const user = await currentUser();
  if (!user) return jsonError("ابتدا وارد حساب فعال شوید.", 401);
  const { projectId } = await ctx.params;
  const project = await db.project.findUnique({
    where: { id: projectId },
    include: {
      escrow: { select: { id: true, status: true, amountRial: true, platformFeeRial: true, fundedAt: true, releasedAt: true } },
      offers: { where: { status: "ACCEPTED" }, select: { freelancerId: true } },
      deliveries: { orderBy: { version: "desc" }, take: 20, select: { id: true, version: true, message: true, status: true, response: true, submittedAt: true, reviewDeadlineAt: true, reviewedAt: true, freelancerId: true, files: { where: { scanStatus: "CLEAN" }, orderBy: { createdAt: "asc" }, select: { id: true, originalName: true, mimeType: true, sizeBytes: true, sha256: true, createdAt: true } } } },
    },
  });
  if (!project) return jsonError("پروژه پیدا نشد.", 404);
  const freelancerId = project.offers[0]?.freelancerId;
  if (user.role !== "ADMIN" && user.id !== project.clientId && user.id !== freelancerId) return jsonError("فقط اعضای پروژه اجازه مشاهده دارند.", 403);
  return NextResponse.json({
    project: { id: project.id, title: project.title, status: project.status, clientId: project.clientId, freelancerId },
    escrow: project.escrow ? { ...project.escrow, amountRial: project.escrow.amountRial.toString(), platformFeeRial: project.escrow.platformFeeRial.toString() } : null,
    deliveries: project.deliveries,
    viewerRole: user.id === project.clientId ? "CLIENT" : user.role === "ADMIN" ? "ADMIN" : "FREELANCER",
  });
}

// A freelancer can submit work only after the full project amount is verified as funded.
export async function POST(req: NextRequest, ctx: Ctx) {
  const user = await currentUser();
  if (!user) return jsonError("ابتدا وارد حساب فعال شوید.", 401);
  const parsed = submitSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError("شرح تحویل باید بین ۲۰ تا ۸۰۰۰ نویسه باشد.");
  const { projectId } = await ctx.params;
  try {
    const delivery = await db.$transaction(async tx => {
      const project = await tx.project.findUnique({ where: { id: projectId }, include: { escrow: true, offers: { where: { status: "ACCEPTED" }, select: { freelancerId: true } } } });
      if (!project) throw new Error("PROJECT_NOT_FOUND");
      if (project.offers[0]?.freelancerId !== user.id) throw new Error("FORBIDDEN");
      if (project.status !== "IN_PROGRESS") throw new Error("PROJECT_NOT_IN_PROGRESS");
      if (!project.escrow || project.escrow.status !== "FUNDED") throw new Error("ESCROW_NOT_FUNDED");
      const last = await tx.deliverySubmission.findFirst({ where: { projectId }, orderBy: { version: "desc" } });
      if (last && last.status !== "REVISION_REQUESTED") throw new Error("DELIVERY_ALREADY_PENDING");
      const version = (last?.version ?? 0) + 1;
      const created = await tx.deliverySubmission.create({ data: { projectId, freelancerId: user.id, version, message: parsed.data.message, reviewDeadlineAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) } });
      await tx.project.update({ where: { id: projectId }, data: { status: "DELIVERED" } });
      return created;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return NextResponse.json({ delivery }, { status: 201 });
  } catch (error) {
    const code = error instanceof Error ? error.message : "UNKNOWN";
    const map: Record<string, [string, number]> = {
      PROJECT_NOT_FOUND: ["پروژه پیدا نشد.", 404], FORBIDDEN: ["فقط فریلنسر برگزیده می‌تواند تحویل ثبت کند.", 403],
      PROJECT_NOT_IN_PROGRESS: ["پروژه در وضعیت دریافت تحویل نیست.", 409], ESCROW_NOT_FUNDED: ["تا زمانی که کل مبلغ پروژه پرداخت و تأیید نشده، امکان تحویل وجود ندارد.", 409],
      DELIVERY_ALREADY_PENDING: ["یک تحویل در انتظار بررسی کارفرماست.", 409],
    };
    const [message, status] = map[code] ?? ["ثبت تحویل انجام نشد.", 409];
    return jsonError(message, status);
  }
}

// Client approval releases the funded amount into the freelancer's internal payable wallet.
// This ledger credit is NOT a bank payout; withdrawal requires a separately approved payout integration.
export async function PATCH(req: NextRequest, ctx: Ctx) {
  const user = await currentUser();
  if (!user) return jsonError("ابتدا وارد حساب فعال شوید.", 401);
  const parsed = reviewSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError("درخواست بررسی معتبر نیست.");
  if (parsed.data.action === "REVISION" && (!parsed.data.response || parsed.data.response.length < 4)) return jsonError("برای درخواست اصلاح، دلیل کوتاهی بنویسید.");
  const { projectId } = await ctx.params;
  try {
    const result = await db.$transaction(async tx => {
      const project = await tx.project.findUnique({ where: { id: projectId }, include: { escrow: true, deliveries: { orderBy: { version: "desc" }, take: 1 } } });
      if (!project) throw new Error("PROJECT_NOT_FOUND");
      if (project.clientId !== user.id) throw new Error("FORBIDDEN");
      if (project.status !== "DELIVERED" || !project.escrow || project.escrow.status !== "FUNDED") throw new Error("NOT_REVIEWABLE");
      const latest = project.deliveries[0];
      if (!latest || latest.status !== "SUBMITTED") throw new Error("DELIVERY_NOT_PENDING");
      const openDispute = await tx.supportTicket.findFirst({ where: { projectId, type: "DISPUTE", status: { in: ["OPEN", "WAITING_USER", "WAITING_ADMIN"] } }, select: { id: true } });
      if (openDispute) throw new Error("DISPUTE_OPEN");

      if (parsed.data.action === "REVISION") {
        const updated = await tx.deliverySubmission.update({ where: { id: latest.id }, data: { status: "REVISION_REQUESTED", response: parsed.data.response, reviewedAt: new Date() } });
        await tx.project.update({ where: { id: projectId }, data: { status: "IN_PROGRESS" } });
        return { action: "REVISION", delivery: updated, creditedRial: "0" };
      }

      const net = project.escrow.amountRial - project.escrow.platformFeeRial;
      if (net <= 0n) throw new Error("INVALID_NET_AMOUNT");
      const updated = await tx.deliverySubmission.update({ where: { id: latest.id }, data: { status: "APPROVED", reviewedAt: new Date() } });
      const escrowUpdate = await tx.escrow.updateMany({ where: { id: project.escrow.id, status: "FUNDED" }, data: { status: "RELEASED", releasedAt: new Date() } });
      if (escrowUpdate.count !== 1) throw new Error("ESCROW_RACE");
      await tx.project.update({ where: { id: projectId }, data: { status: "COMPLETED" } });
      const wallet = await tx.wallet.upsert({ where: { userId: latest.freelancerId }, create: { userId: latest.freelancerId, balanceRial: net }, update: { balanceRial: { increment: net } } });
      await tx.ledgerEntry.create({ data: {
        walletId: wallet.id, type: "ESCROW_RELEASE", amountRial: net,
        reference: project.escrow.id, idempotencyKey: `escrow:${project.escrow.id}:release:${latest.id}`,
        description: `آزادسازی وجه پروژه ${project.title}`,
      } });
      await tx.adminAuditLog.create({ data: { actorId: user.id, action: "CLIENT_APPROVED_DELIVERY_AND_RELEASED_ESCROW", targetType: "Escrow", targetId: project.escrow.id, metadata: { projectId, deliveryId: latest.id, amountRial: net.toString() } } });
      return { action: "APPROVE", delivery: updated, creditedRial: net.toString() };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return NextResponse.json({ result, message: result.action === "APPROVE" ? "تحویل تأیید شد و مبلغ به مانده داخلی فریلنسر افزوده شد." : "درخواست اصلاح برای فریلنسر فرستاده شد." });
  } catch (error) {
    const code = error instanceof Error ? error.message : "UNKNOWN";
    const map: Record<string, [string, number]> = {
      PROJECT_NOT_FOUND: ["پروژه پیدا نشد.", 404], FORBIDDEN: ["فقط کارفرمای پروژه می‌تواند تحویل را بررسی کند.", 403],
      NOT_REVIEWABLE: ["این پروژه در وضعیت بررسی تحویل نیست یا وجه امانت تأمین نشده است.", 409], DELIVERY_NOT_PENDING: ["تحویل معلقی برای بررسی وجود ندارد.", 409],
      DISPUTE_OPEN: ["تا زمان تعیین تکلیف اختلاف باز، آزادسازی وجه ممکن نیست.", 409], INVALID_NET_AMOUNT: ["مبلغ قابل آزادسازی معتبر نیست.", 409], ESCROW_RACE: ["وضعیت امانت هم‌زمان تغییر کرده؛ دوباره بررسی کنید.", 409],
    };
    const [message, status] = map[code] ?? ["بررسی تحویل انجام نشد.", 409];
    return jsonError(message, status);
  }
}
