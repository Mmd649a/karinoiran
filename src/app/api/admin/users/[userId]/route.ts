import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";

const bodySchema = z.object({ status: z.enum(["ACTIVE", "SUSPENDED"]) });
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const auth = await requireAdmin();
  if (!auth.user) return NextResponse.json({ error: "دسترسی مجاز نیست." }, { status: auth.status });
  const { userId } = await params;
  if (userId === auth.user.id) return NextResponse.json({ error: "امکان تغییر وضعیت حساب خودتان وجود ندارد." }, { status: 400 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 400 });
  const target = await db.user.findUnique({ where: { id: userId }, select: { id: true, role: true, status: true } });
  if (!target) return NextResponse.json({ error: "کاربر پیدا نشد." }, { status: 404 });
  if (target.role === "ADMIN") return NextResponse.json({ error: "تغییر وضعیت مدیران از این بخش مجاز نیست." }, { status: 403 });
  if (target.status === "PENDING" && parsed.data.status === "SUSPENDED") return NextResponse.json({ error: "حساب در انتظار تأیید است و از این مسیر قابل تعلیق نیست." }, { status: 400 });
  const result = await db.$transaction(async (tx) => {
    const updated = await tx.user.update({ where: { id: userId }, data: { status: parsed.data.status }, select: { id: true, phone: true, status: true } });
    await tx.adminAuditLog.create({ data: { actorId: auth.user!.id, action: parsed.data.status === "SUSPENDED" ? "USER_SUSPENDED" : "USER_REACTIVATED", targetType: "USER", targetId: userId, metadata: { previousStatus: target.status, newStatus: parsed.data.status } } });
    return updated;
  });
  return NextResponse.json({ user: result });
}
