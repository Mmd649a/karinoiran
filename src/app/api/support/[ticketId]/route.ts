import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { jsonError } from "@/lib/http";
type Ctx = { params: Promise<{ ticketId: string }> };
export async function GET(_req: NextRequest, ctx: Ctx) {
  const user = await currentUser(); if (!user) return jsonError("ابتدا وارد حساب شوید.", 401);
  const { ticketId } = await ctx.params;
  const ticket = await db.supportTicket.findUnique({ where: { id: ticketId }, include: { creator: { select: { id: true, email: true, phone: true } }, project: { select: { id: true, title: true } }, messages: { orderBy: { createdAt: "asc" }, take: 200, include: { author: { select: { id: true, email: true, phone: true, role: true } } } } } });
  if (!ticket) return jsonError("درخواست پیدا نشد.", 404);
  if (user.role !== "ADMIN" && ticket.creatorId !== user.id && !(ticket.projectId && await db.project.findFirst({ where: { id: ticket.projectId, OR: [{ clientId: user.id }, { offers: { some: { freelancerId: user.id, status: "ACCEPTED" } } }] }, select: { id: true } }))) return jsonError("اجازه مشاهده این درخواست را ندارید.", 403);
  return NextResponse.json({ ticket });
}
export async function POST(req: NextRequest, ctx: Ctx) {
  const user = await currentUser(); if (!user) return jsonError("ابتدا وارد حساب شوید.", 401);
  const { ticketId } = await ctx.params;
  const recentMessages = await db.ticketMessage.count({ where: { authorId: user.id, createdAt: { gte: new Date(Date.now() - 10 * 60 * 1000) } } });
  if (recentMessages >= 20) return jsonError("تعداد پیام‌ها در بازه کوتاه بیش از حد مجاز است. کمی بعد دوباره تلاش کنید.", 429);
  const body = await req.json().catch(() => null); const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (message.length < 2 || message.length > 5000) return jsonError("متن پیام باید بین ۲ تا ۵۰۰۰ نویسه باشد.");
  const ticket = await db.supportTicket.findUnique({ where: { id: ticketId }, select: { id: true, creatorId: true, projectId: true, status: true } });
  if (!ticket) return jsonError("درخواست پیدا نشد.", 404);
  const projectMember = ticket.projectId ? await db.project.findFirst({ where: { id: ticket.projectId, OR: [{ clientId: user.id }, { offers: { some: { freelancerId: user.id, status: "ACCEPTED" } } }] }, select: { id: true } }) : null;
  if (user.role !== "ADMIN" && ticket.creatorId !== user.id && !projectMember) return jsonError("اجازه ارسال پیام ندارید.", 403);
  if (ticket.status === "CLOSED") return jsonError("این درخواست بسته شده و امکان پاسخ ندارد.", 409);
  await db.$transaction([
    db.ticketMessage.create({ data: { ticketId, authorId: user.id, body: message } }),
    db.supportTicket.update({ where: { id: ticketId }, data: { status: user.role === "ADMIN" ? "WAITING_USER" : "WAITING_ADMIN" } })
  ]);
  return NextResponse.json({ ok: true }, { status: 201 });
}
