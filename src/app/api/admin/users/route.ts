import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";

export async function GET(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.user) return NextResponse.json({ error: "دسترسی مجاز نیست." }, { status: auth.status });
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 80);
  const users = await db.user.findMany({
    where: q ? { OR: [{ email: { contains: q } }, { phone: { contains: q } }, { profile: { displayName: { contains: q } } }] } : {},
    select: { id: true, email: true, phone: true, role: true, status: true, createdAt: true, profile: { select: { displayName: true, city: true } }, _count: { select: { projects: true, offers: true } } },
    orderBy: { createdAt: "desc" }, take: 100,
  });
  return NextResponse.json({ users });
}
