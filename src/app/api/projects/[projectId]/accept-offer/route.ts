import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { z } from "zod";

const bodySchema = z.object({ offerId: z.string().min(10) });

// Accepting an offer creates an unpaid escrow. Work cannot be delivered until a verified gateway callback funds it.
export async function POST(req: NextRequest, context: { params: Promise<{ projectId: string }> }) {
  const user = await currentUser();
  if (!user) return jsonError("ابتدا وارد حساب فعال شوید.", 401);
  if (user.role !== "CLIENT") return jsonError("فقط کارفرما می‌تواند پیشنهاد را بپذیرد.", 403);

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError("شناسه پیشنهاد معتبر نیست.");
  const { projectId } = await context.params;
  const { offerId } = parsed.data;

  try {
    const result = await db.$transaction(async (tx) => {
      const project = await tx.project.findUnique({ where: { id: projectId } });
      if (!project) throw new Error("PROJECT_NOT_FOUND");
      if (project.clientId !== user.id) throw new Error("FORBIDDEN");
      if (project.status !== "OPEN") throw new Error("PROJECT_NOT_OPEN");

      const offer = await tx.offer.findFirst({ where: { id: offerId, projectId, status: "PENDING" } });
      if (!offer) throw new Error("OFFER_NOT_AVAILABLE");
      if (offer.freelancerId === project.clientId) throw new Error("INVALID_FREELANCER");

      const projectUpdate = await tx.project.updateMany({ where: { id: projectId, status: "OPEN" }, data: { status: "AWAITING_PAYMENT" } });
      if (projectUpdate.count !== 1) throw new Error("PROJECT_RACE");
      const offerUpdate = await tx.offer.updateMany({ where: { id: offerId, projectId, status: "PENDING" }, data: { status: "ACCEPTED" } });
      if (offerUpdate.count !== 1) throw new Error("OFFER_RACE");
      await tx.offer.updateMany({ where: { projectId, id: { not: offerId }, status: "PENDING" }, data: { status: "REJECTED" } });

      const escrow = await tx.escrow.create({ data: {
        projectId,
        offerId,
        clientId: project.clientId,
        freelancerId: offer.freelancerId,
        amountRial: offer.priceRial,
        platformFeeRial: offer.priceRial / 100n,
        status: "AWAITING_PAYMENT",
      }, select: { id: true, amountRial: true, platformFeeRial: true, status: true, createdAt: true } });

      // Stable key prevents duplicate payment-intent creation on client retries.
      const payment = await tx.paymentIntent.create({ data: {
        escrowId: escrow.id,
        amountRial: escrow.amountRial,
        status: "CREATED",
        idempotencyKey: `escrow:${escrow.id}:initial`,
      }, select: { id: true, status: true } });

      return { escrow, payment };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    return NextResponse.json({
      escrow: { ...result.escrow, amountRial: result.escrow.amountRial.toString(), platformFeeRial: result.escrow.platformFeeRial.toString() },
      payment: result.payment,
      message: "پیشنهاد پذیرفته شد؛ کارفرما کل مبلغ توافق‌شده را می‌پردازد و هنگام آزادسازی ۱٪ کارمزد از سهم فریلنسر کسر می‌شود. شروع رسمی کار پس از تأیید پرداخت است.",
    }, { status: 201 });
  } catch (error) {
    const code = error instanceof Error ? error.message : "UNKNOWN";
    const messages: Record<string, [string, number]> = {
      PROJECT_NOT_FOUND: ["پروژه پیدا نشد.", 404],
      FORBIDDEN: ["اجازه انجام این کار را ندارید.", 403],
      PROJECT_NOT_OPEN: ["این پروژه قبلاً وارد مرحله انجام شده یا بسته است.", 409],
      OFFER_NOT_AVAILABLE: ["این پیشنهاد در دسترس نیست.", 404],
      INVALID_FREELANCER: ["پذیرش پیشنهاد نامعتبر است.", 400],
      PROJECT_RACE: ["وضعیت پروژه هم‌زمان تغییر کرده؛ دوباره بررسی کنید.", 409],
      OFFER_RACE: ["این پیشنهاد هم‌زمان تغییر کرده؛ دوباره بررسی کنید.", 409],
    };
    const [message, status] = messages[code] ?? ["ثبت پذیرش انجام نشد؛ دوباره تلاش کنید.", 409];
    return jsonError(message, status);
  }
}
