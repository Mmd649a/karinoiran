import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
export async function GET() {
  const user = await currentUser(); if (!user) return jsonError("ابتدا وارد حساب فعال شوید.", 401);
  const wallet = await db.wallet.findUnique({ where: { userId: user.id }, include: { entries: { orderBy: { createdAt: "desc" }, take: 30, select: { id: true, type: true, amountRial: true, description: true, reference: true, createdAt: true } } } });
  if (!wallet) return jsonError("کیف پول پیدا نشد.", 404);
  return NextResponse.json({ wallet: { balanceRial: wallet.balanceRial.toString(), status: wallet.status, entries: wallet.entries.map(e => ({ ...e, amountRial: e.amountRial.toString() })) } });
}
