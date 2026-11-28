import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { zarinpalConfig, zarinpalRequestUrl, zarinpalStartPayUrl } from "@/lib/zarinpal";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return jsonError("ابتدا وارد حساب فعال شوید.", 401);

  let body: { escrowId?: unknown };
  try { body = await request.json(); } catch { return jsonError("درخواست نامعتبر است."); }
  if (typeof body.escrowId !== "string" || body.escrowId.length < 8) return jsonError("شناسه پرونده امانت معتبر نیست.");

  const escrow = await db.escrow.findUnique({ where: { id: body.escrowId }, include: { project: { select: { title: true, status: true } } } });
  if (!escrow) return jsonError("پرونده امانت پیدا نشد.", 404);
  if (escrow.clientId !== user.id) return jsonError("فقط کارفرمای پروژه می‌تواند امانت را پرداخت کند.", 403);
  if (escrow.status !== "AWAITING_PAYMENT" || escrow.project.status !== "AWAITING_PAYMENT") return jsonError("این پرونده در وضعیت پرداخت اولیه نیست.", 409);
  if (escrow.amountRial <= 0n || escrow.amountRial > 1_000_000_000_000n) return jsonError("مبلغ پرداخت خارج از بازه مجاز است.", 400);

  let config: ReturnType<typeof zarinpalConfig>;
  try { config = zarinpalConfig(); } catch (error) { return jsonError(error instanceof Error ? error.message : "تنظیمات درگاه ناقص است.", 503); }

  // Reuse an active payment URL on retries so the client is not charged twice.
  const activeIntent = await db.paymentIntent.findFirst({ where: { escrowId: escrow.id, provider: "ZARINPAL", status: "INITIATED", paymentUrl: { not: null } }, orderBy: { createdAt: "desc" } });
  if (activeIntent?.paymentUrl) return NextResponse.json({ success: true, paymentUrl: activeIntent.paymentUrl });
  let intent = await db.paymentIntent.findFirst({ where: { escrowId: escrow.id, status: "CREATED" }, orderBy: { createdAt: "asc" } });
  if (!intent) intent = await db.paymentIntent.create({ data: {
    escrowId: escrow.id, provider: "ZARINPAL", amountRial: escrow.amountRial,
    status: "CREATED", idempotencyKey: `escrow:${escrow.id}:retry:${randomUUID()}`,
  } });
  if (intent.amountRial !== escrow.amountRial) return jsonError("مبلغ درخواست پرداخت با مبلغ امانت یکسان نیست.", 409);

  try {
    const response = await fetch(zarinpalRequestUrl, {
      method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        merchant_id: config.merchantId,
        amount: Number(escrow.amountRial),
        callback_url: `${config.appUrl}/api/payments/zarinpal/callback`,
        description: `امانت پروژه کارینو: ${escrow.project.title}`.slice(0, 250),
        metadata: { ...(user.phone ? { mobile: user.phone } : {}), order_id: intent.id },
      }),
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`ZarinPal HTTP ${response.status}`);
    const result = await response.json();
    const authority = result?.data?.authority;
    if (result?.data?.code !== 100 || typeof authority !== "string" || !authority) {
      console.error("ZarinPal request rejected", { intentId: intent.id, code: result?.data?.code, errors: result?.errors });
      await db.paymentIntent.update({ where: { id: intent.id }, data: { status: "FAILED" } });
      return jsonError("درخواست پرداخت از سوی زرین‌پال پذیرفته نشد. دوباره تلاش کنید.", 502);
    }
    await db.paymentIntent.update({ where: { id: intent.id }, data: {
      authority, provider: "ZARINPAL", status: "INITIATED", paymentUrl: `${zarinpalStartPayUrl}${authority}`,
    } });
    return NextResponse.json({ success: true, paymentUrl: `${zarinpalStartPayUrl}${authority}` });
  } catch (error) {
    console.error("ZarinPal request error", { intentId: intent.id, message: error instanceof Error ? error.message : "unknown" });
    await db.paymentIntent.update({ where: { id: intent.id }, data: { status: "FAILED" } }).catch(() => undefined);
    return jsonError("ارتباط با درگاه پرداخت برقرار نشد. کمی بعد دوباره تلاش کنید.", 502);
  }
}
