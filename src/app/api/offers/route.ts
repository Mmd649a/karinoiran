import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { offerSchema } from "@/lib/validation";
export async function POST(req: NextRequest) {
  const user = await currentUser(); if (!user) return jsonError("ابتدا وارد حساب فعال شوید.", 401);
  if (user.role !== "FREELANCER" && user.role !== "ADMIN") return jsonError("فقط فریلنسر می‌تواند پیشنهاد ثبت کند.", 403);
  const parsed = offerSchema.safeParse(await req.json().catch(() => null)); if (!parsed.success) return jsonError("اطلاعات پیشنهاد معتبر نیست.");
  const input = parsed.data;
  const project = await db.project.findUnique({ where: { id: input.projectId }, select: { id: true, clientId: true, status: true } });
  if (!project || project.status !== "OPEN") return jsonError("این پروژه در دسترس نیست.", 404);
  if (project.clientId === user.id) return jsonError("برای پروژه خودتان نمی‌توانید پیشنهاد ثبت کنید.", 403);
  try {
    const offer = await db.offer.create({ data: { projectId: input.projectId, freelancerId: user.id, priceRial: BigInt(input.priceRial), deliveryDays: input.deliveryDays, coverLetter: input.coverLetter }, select: { id: true, projectId: true, priceRial: true, deliveryDays: true, status: true, createdAt: true } });
    return NextResponse.json({ offer: { ...offer, priceRial: offer.priceRial.toString() } }, { status: 201 });
  } catch { return jsonError("برای این پروژه قبلاً پیشنهاد داده‌اید یا ثبت پیشنهاد ممکن نیست.", 409); }
}
