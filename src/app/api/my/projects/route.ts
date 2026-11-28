import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
export const dynamic = "force-dynamic";
export async function GET() {
  const user = await currentUser();
  if (!user) return jsonError("برای مشاهدهٔ پروژه‌های خود ابتدا وارد شوید.", 401);
  if (user.role !== "CLIENT") return jsonError("این بخش مخصوص حساب کارفرما است.", 403);
  const projects = await db.project.findMany({
    where: { clientId: user.id },
    orderBy: { createdAt: "desc" }, take: 100,
    select: {
      id: true, title: true, description: true, category: true, status: true,
      budgetMinRial: true, budgetMaxRial: true, createdAt: true,
      offers: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true, priceRial: true, deliveryDays: true, coverLetter: true, status: true, createdAt: true,
          freelancer: { select: { profile: { select: { displayName: true, city: true } } } },
        },
      },
    },
  });
  return NextResponse.json({ projects: projects.map(p => ({
    ...p,
    budgetMinRial: p.budgetMinRial.toString(),
    budgetMaxRial: p.budgetMaxRial.toString(),
    offers: p.offers.map(offer => ({ ...offer, priceRial: offer.priceRial.toString() })),
  })) }, { headers: { "Cache-Control": "private, no-store" } });
}
