import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { jsonError } from "@/lib/http";
export async function GET(req: NextRequest) {
  const auth = await requireAdmin(); if (auth.status !== 200) return jsonError("دسترسی مدیر لازم است.", auth.status);
  const status = req.nextUrl.searchParams.get("status");
  const allowed = ["OPEN", "WAITING_USER", "WAITING_ADMIN", "RESOLVED", "CLOSED"];
  const tickets = await db.supportTicket.findMany({ where: allowed.includes(status || "") ? { status: status as never } : {}, orderBy: [{ status: "asc" }, { updatedAt: "desc" }], take: 150, include: { creator: { select: { id: true, email: true, phone: true } }, project: { select: { title: true } }, _count: { select: { messages: true } } } });
  return NextResponse.json({ tickets });
}
export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin(); if (auth.status !== 200 || !auth.user) return jsonError("دسترسی مدیر لازم است.", auth.status);
  const body = await req.json().catch(() => null); const ticketId = typeof body?.ticketId === "string" ? body.ticketId : ""; const status = body?.status;
  if (!ticketId || !["OPEN", "WAITING_USER", "WAITING_ADMIN", "RESOLVED", "CLOSED"].includes(status)) return jsonError("اطلاعات تغییر وضعیت معتبر نیست.");
  const before = await db.supportTicket.findUnique({ where: { id: ticketId }, select: { status: true, projectId: true } });
  if (!before) return jsonError("درخواست پیدا نشد.", 404);
  const updated = await db.$transaction(async tx => {
    const ticket = await tx.supportTicket.update({ where: { id: ticketId }, data: { status } });
    await tx.adminAuditLog.create({ data: { actorId: auth.user!.id, action: "SUPPORT_TICKET_STATUS_CHANGED", targetType: "SupportTicket", targetId: ticketId, metadata: { from: before.status, to: status } } });
    // Closing a support case never changes a disputed project or releases/refunds escrow funds.
    return ticket;
  });
  return NextResponse.json({ ticket: updated });
}
