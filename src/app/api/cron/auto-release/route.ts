import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export const runtime = "nodejs";

function authorized(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const header = req.headers.get("authorization") || "";
  if (!secret || secret.length < 32 || !header.startsWith("Bearer ")) return false;
  const supplied = Buffer.from(header.slice(7));
  const expected = Buffer.from(secret);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

// Configure a trusted server scheduler to call this endpoint hourly.
// It releases only after the 7-day review window, and never while a dispute is open.
export async function POST(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "دسترسی مجاز نیست." }, { status: 401 });
  const now = new Date();
  const due = await db.deliverySubmission.findMany({
    where: { status: "SUBMITTED", reviewDeadlineAt: { lte: now }, project: { status: "DELIVERED", escrow: { is: { status: "FUNDED" } } } },
    orderBy: { reviewDeadlineAt: "asc" }, take: 50,
    include: { project: { include: { escrow: true } } },
  });
  let released = 0;
  let skipped = 0;
  for (const delivery of due) {
    try {
      const didRelease = await db.$transaction(async tx => {
        const current = await tx.deliverySubmission.findUnique({ where: { id: delivery.id }, include: { project: { include: { escrow: true } } } });
        if (!current || current.status !== "SUBMITTED" || current.reviewDeadlineAt > now || current.project.status !== "DELIVERED" || !current.project.escrow || current.project.escrow.status !== "FUNDED") return false;
        const dispute = await tx.supportTicket.findFirst({ where: { projectId: current.projectId, type: "DISPUTE", status: { in: ["OPEN", "WAITING_USER", "WAITING_ADMIN"] } }, select: { id: true } });
        if (dispute) return false;
        const escrow = current.project.escrow;
        const net = escrow.amountRial - escrow.platformFeeRial;
        if (net <= 0n) return false;
        const changed = await tx.escrow.updateMany({ where: { id: escrow.id, status: "FUNDED" }, data: { status: "RELEASED", releasedAt: now } });
        if (changed.count !== 1) return false;
        await tx.deliverySubmission.update({ where: { id: current.id }, data: { status: "APPROVED", response: "به دلیل پایان مهلت هفت‌روزه بررسی و نبود پرونده اختلاف باز، تحویل به‌صورت خودکار تأیید شد.", reviewedAt: now } });
        await tx.project.update({ where: { id: current.projectId }, data: { status: "COMPLETED" } });
        const wallet = await tx.wallet.upsert({ where: { userId: current.freelancerId }, create: { userId: current.freelancerId, balanceRial: net }, update: { balanceRial: { increment: net } } });
        await tx.ledgerEntry.create({ data: {
          walletId: wallet.id, type: "ESCROW_RELEASE", amountRial: net, reference: escrow.id,
          idempotencyKey: `escrow:${escrow.id}:auto-release:${current.id}`,
          description: `آزادسازی خودکار پس از پایان مهلت بررسی پروژه ${current.project.title}`,
        } });
        await tx.adminAuditLog.create({ data: { actorId: "SYSTEM_CRON", action: "DELIVERY_AUTO_APPROVED_AND_ESCROW_RELEASED", targetType: "Escrow", targetId: escrow.id, metadata: { projectId: current.projectId, deliveryId: current.id, amountRial: net.toString() } } });
        return true;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      if (didRelease) released++; else skipped++;
    } catch (error) {
      skipped++;
      console.error("Auto release failed", { deliveryId: delivery.id, error: error instanceof Error ? error.message : "unknown" });
    }
  }
  return NextResponse.json({ checked: due.length, released, skipped, message: "پردازش تحویل‌های سررسیدشده پایان یافت." });
}
