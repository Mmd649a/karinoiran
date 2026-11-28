import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.user) return NextResponse.json({ error: "دسترسی مجاز نیست." }, { status: auth.status });
  const [users, activeUsers, projects, openProjects, activeProjects, disputedProjects, escrows, awaitingPayment, fundedEscrows, payments] = await Promise.all([
    db.user.count(), db.user.count({ where: { status: "ACTIVE" } }), db.project.count(),
    db.project.count({ where: { status: "OPEN" } }), db.project.count({ where: { status: "IN_PROGRESS" } }),
    db.project.count({ where: { status: "DISPUTED" } }), db.escrow.count(),
    db.escrow.count({ where: { status: "AWAITING_PAYMENT" } }), db.escrow.count({ where: { status: "FUNDED" } }),
    db.paymentIntent.count(),
  ]);
  const fees = await db.escrow.aggregate({ _sum: { platformFeeRial: true } });
  const paid = await db.paymentIntent.aggregate({ where: { status: "PAID" }, _sum: { amountRial: true }, _count: true });
  return NextResponse.json({ stats: { users, activeUsers, projects, openProjects, activeProjects, disputedProjects, escrows, awaitingPayment, fundedEscrows, payments, paidPayments: paid._count, paidAmountRial: paid._sum.amountRial?.toString() ?? "0", platformFeeRial: fees._sum.platformFeeRial?.toString() ?? "0" } });
}
