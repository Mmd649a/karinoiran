import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await currentUser();
  if (!user) return jsonError("برای مشاهدهٔ پیشنهادهای خود ابتدا وارد شوید.", 401);
  if (user.role !== "FREELANCER") return jsonError("این بخش مخصوص حساب فریلنسر است.", 403);

  const offers = await db.offer.findMany({
    where: { freelancerId: user.id },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      priceRial: true,
      deliveryDays: true,
      coverLetter: true,
      status: true,
      createdAt: true,
      project: { select: { id: true, title: true, category: true, status: true } },
    },
  });

  return NextResponse.json({
    offers: offers.map((offer) => ({ ...offer, priceRial: offer.priceRial.toString() })),
  }, { headers: { "Cache-Control": "private, no-store" } });
}
