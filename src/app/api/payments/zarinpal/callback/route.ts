import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { zarinpalConfig, zarinpalVerifyUrl } from "@/lib/zarinpal";

export const runtime = "nodejs";

function resultRedirect(request: NextRequest, result: string) {
  const url = new URL("/payment/result", request.nextUrl.origin);
  url.searchParams.set("status", result);
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const authority = request.nextUrl.searchParams.get("Authority");
  const status = request.nextUrl.searchParams.get("Status");
  if (!authority || authority.length > 64) return resultRedirect(request, "notfound");

  const intent = await db.paymentIntent.findUnique({ where: { authority }, include: { escrow: true } });
  if (!intent || intent.provider !== "ZARINPAL") return resultRedirect(request, "notfound");
  if (intent.status === "PAID" && intent.escrow.status === "FUNDED") return resultRedirect(request, "success");
  if (status !== "OK") {
    await db.paymentIntent.updateMany({ where: { id: intent.id, status: { in: ["CREATED", "INITIATED"] } }, data: { status: "FAILED" } });
    return resultRedirect(request, "failed");
  }

  let config: ReturnType<typeof zarinpalConfig>;
  try { config = zarinpalConfig(); } catch { return resultRedirect(request, "error"); }

  try {
    const response = await fetch(zarinpalVerifyUrl, {
      method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ merchant_id: config.merchantId, amount: Number(intent.amountRial), authority }),
      signal: AbortSignal.timeout(15000), cache: "no-store",
    });
    if (!response.ok) return resultRedirect(request, "verify_failed");
    const verification = await response.json();
    const code = verification?.data?.code;
    if (code !== 100 && code !== 101) {
      console.warn("ZarinPal verification failed", { intentId: intent.id, code, errors: verification?.errors });
      await db.paymentIntent.updateMany({ where: { id: intent.id, status: { in: ["CREATED", "INITIATED"] } }, data: { status: "FAILED" } });
      return resultRedirect(request, "verify_failed");
    }

    const refId = verification?.data?.ref_id;
    if (refId === undefined || refId === null) return resultRedirect(request, "verify_failed");
    const eventId = `zarinpal:${authority}:verified`;
    const payloadHash = createHash("sha256").update(JSON.stringify({ authority, code, refId, amount: intent.amountRial.toString() })).digest("hex");

    await db.$transaction(async (tx) => {
      const existingEvent = await tx.paymentEvent.findUnique({ where: { eventId } });
      if (existingEvent) {
        const latest = await tx.paymentIntent.findUnique({ where: { id: intent.id } });
        if (latest?.status !== "PAID") throw new Error("PAYMENT_EVENT_CONFLICT");
        return;
      }
      await tx.paymentEvent.create({ data: { provider: "ZARINPAL", eventId, eventType: "PAYMENT_VERIFIED", payloadHash, processedAt: new Date() } });
      const latestIntent = await tx.paymentIntent.findUnique({ where: { id: intent.id }, include: { escrow: true } });
      if (!latestIntent) throw new Error("PAYMENT_INTENT_MISSING");
      if (latestIntent.status === "PAID" && latestIntent.escrow.status === "FUNDED") return;
      if (latestIntent.status !== "INITIATED" && latestIntent.status !== "CREATED") throw new Error("PAYMENT_INTENT_STATE_INVALID");
      if (latestIntent.escrow.status !== "AWAITING_PAYMENT") throw new Error("ESCROW_STATE_INVALID");
      await tx.paymentIntent.update({ where: { id: intent.id }, data: { status: "PAID", paidAt: new Date(), referenceId: String(refId) } });
      const project = await tx.project.findUnique({ where: { id: intent.escrow.projectId }, select: { status: true } });
      if (!project || (project.status !== "AWAITING_PAYMENT" && project.status !== "IN_PROGRESS")) throw new Error("PROJECT_STATE_INVALID");
      await tx.escrow.update({ where: { id: intent.escrowId }, data: { status: "FUNDED", provider: "ZARINPAL", providerRef: String(refId), fundedAt: new Date() } });
      if (project.status === "AWAITING_PAYMENT") await tx.project.update({ where: { id: intent.escrow.projectId }, data: { status: "IN_PROGRESS" } });
    }, { isolationLevel: "Serializable" });
    return resultRedirect(request, "success");
  } catch (error) {
    console.error("ZarinPal callback processing error", { intentId: intent.id, message: error instanceof Error ? error.message : "unknown" });
    return resultRedirect(request, "error");
  }
}
