import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";

export async function GET(_req: Request, context: { params: Promise<{ escrowId: string }> }) {
  const user = await currentUser();
  if (!user) return jsonError("ابتدا وارد حساب فعال شوید.", 401);
  const { escrowId } = await context.params;
  const escrow = await db.escrow.findUnique({
    where: { id: escrowId },
    include: {
      payments: { orderBy: { createdAt: "desc" }, take: 5, select: { id: true, status: true, amountRial: true, provider: true, createdAt: true, paidAt: true } },
      project: { select: { id: true, title: true, status: true } },
    },
  });
  if (!escrow) return jsonError("پرونده امانت پیدا نشد.", 404);
  if (user.role !== "ADMIN" && user.id !== escrow.clientId && user.id !== escrow.freelancerId) {
    return jsonError("اجازه دیدن این پرونده را ندارید.", 403);
  }
  return NextResponse.json({ escrow: {
    id: escrow.id,
    project: escrow.project,
    amountRial: escrow.amountRial.toString(),
    platformFeeRial: escrow.platformFeeRial.toString(),
    status: escrow.status,
    fundedAt: escrow.fundedAt,
    releasedAt: escrow.releasedAt,
    payments: escrow.payments.map(p => ({ ...p, amountRial: p.amountRial.toString() })),
  } });
}
