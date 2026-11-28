import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.user) return NextResponse.json({ error: "دسترسی مجاز نیست." }, { status: auth.status });
  const [escrows, payments] = await Promise.all([
    db.escrow.findMany({ orderBy: { createdAt: "desc" }, take: 100, select: { id: true, amountRial: true, platformFeeRial: true, status: true, provider: true, createdAt: true, project: { select: { title: true } } } }),
    db.paymentIntent.findMany({ orderBy: { createdAt: "desc" }, take: 100, select: { id: true, amountRial: true, status: true, provider: true, referenceId: true, createdAt: true, escrow: { select: { project: { select: { title: true } } } } } }),
  ]);
  return NextResponse.json({
    escrows: escrows.map(e => ({ id: e.id, amountRial: e.amountRial.toString(), platformFeeRial: e.platformFeeRial.toString(), status: e.status, provider: e.provider, createdAt: e.createdAt, projectTitle: e.project.title })),
    payments: payments.map(p => ({ id: p.id, amountRial: p.amountRial.toString(), status: p.status, provider: p.provider, referenceId: p.referenceId, createdAt: p.createdAt, projectTitle: p.escrow.project.title })),
  });
}
