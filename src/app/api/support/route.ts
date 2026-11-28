import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { jsonError } from "@/lib/http";

const types = ["QUESTION", "DISPUTE", "PAYMENT", "ACCOUNT", "OTHER"] as const;
export async function GET() {
  const user = await currentUser();
  if (!user) return jsonError("برای دیدن درخواست‌ها وارد حساب شوید.", 401);
  const tickets = await db.supportTicket.findMany({
    where: user.role === "ADMIN" ? {} : { creatorId: user.id },
    orderBy: { updatedAt: "desc" }, take: 100,
    select: { id: true, type: true, status: true, subject: true, createdAt: true, updatedAt: true, creator: { select: { email: true, phone: true } }, project: { select: { title: true } }, _count: { select: { messages: true } } }
  });
  const projects = await db.project.findMany({
    where: { status: { in: ["IN_PROGRESS", "DELIVERED"] }, OR: [{ clientId: user.id }, { offers: { some: { freelancerId: user.id, status: "ACCEPTED" } } }] },
    select: { id: true, title: true }, orderBy: { updatedAt: "desc" }, take: 50
  });
  return NextResponse.json({ tickets, projects });
}
export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return jsonError("برای ثبت درخواست وارد حساب شوید.", 401);
  const recentCount = await db.supportTicket.count({ where: { creatorId: user.id, createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } } });
  if (recentCount >= 5) return jsonError("برای جلوگیری از درخواست‌های تکراری، سقف ثبت درخواست روزانه ۵ مورد است.", 429);
  const body = await req.json().catch(() => null);
  const type = body?.type;
  const subject = typeof body?.subject === "string" ? body.subject.trim() : "";
  const description = typeof body?.description === "string" ? body.description.trim() : "";
  const projectId = typeof body?.projectId === "string" && body.projectId ? body.projectId : null;
  if (!types.includes(type)) return jsonError("دسته درخواست معتبر نیست.");
  if (subject.length < 4 || subject.length > 140 || description.length < 10 || description.length > 5000) return jsonError("عنوان یا شرح درخواست معتبر نیست.");
  if (type === "DISPUTE" && !projectId) return jsonError("برای ثبت اختلاف، شناسه پروژه لازم است.");
  if (projectId) {
    const project = await db.project.findUnique({ where: { id: projectId }, include: { escrow: true, offers: { where: { freelancerId: user.id, status: "ACCEPTED" }, select: { id: true } } } });
    if (!project) return jsonError("پروژه پیدا نشد.", 404);
    const participant = project.clientId === user.id || project.offers.length > 0 || user.role === "ADMIN";
    if (!participant) return jsonError("فقط اعضای پروژه می‌توانند درباره آن درخواست ثبت کنند.", 403);
    if (type === "DISPUTE" && (!["IN_PROGRESS", "DELIVERED"].includes(project.status) || project.escrow?.status !== "FUNDED")) return jsonError("ثبت اختلاف مالی فقط برای پروژه در حال انجام یا در انتظار تأیید تحویل با امانت تأمین‌شده ممکن است.");
  }
  if (type === "DISPUTE" && projectId) {
    const existing = await db.supportTicket.findFirst({ where: { projectId, type: "DISPUTE", status: { in: ["OPEN", "WAITING_USER", "WAITING_ADMIN"] } }, select: { id: true } });
    if (existing) return jsonError("برای این پروژه یک پرونده اختلاف باز وجود دارد.", 409);
  }
  const ticket = await db.$transaction(async tx => {
    const created = await tx.supportTicket.create({ data: { creatorId: user.id, projectId, type, subject, description, status: "OPEN" } });
    if (type === "DISPUTE" && projectId) {
      await tx.project.update({ where: { id: projectId }, data: { status: "DISPUTED" } });
      await tx.escrow.updateMany({ where: { projectId, status: "FUNDED" }, data: { status: "DISPUTED" } });
    }
    await tx.ticketMessage.create({ data: { ticketId: created.id, authorId: user.id, body: description } });
    return created;
  });
  return NextResponse.json({ ticket: { id: ticket.id, subject: ticket.subject, status: ticket.status } }, { status: 201 });
}
