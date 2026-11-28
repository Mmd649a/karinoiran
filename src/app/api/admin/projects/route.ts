import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";

export async function GET(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.user) return NextResponse.json({ error: "دسترسی مجاز نیست." }, { status: auth.status });
  const status = request.nextUrl.searchParams.get("status");
  const allowed = ["DRAFT", "OPEN", "IN_PROGRESS", "DELIVERED", "COMPLETED", "CANCELLED", "DISPUTED"];
  const projects = await db.project.findMany({
    where: status && allowed.includes(status) ? { status: status as never } : {},
    select: { id: true, title: true, category: true, status: true, budgetMinRial: true, budgetMaxRial: true, createdAt: true, client: { select: { email: true, phone: true, profile: { select: { displayName: true } } } }, _count: { select: { offers: true } } },
    orderBy: { createdAt: "desc" }, take: 100,
  });
  return NextResponse.json({ projects: projects.map(p => ({ ...p, budgetMinRial: p.budgetMinRial.toString(), budgetMaxRial: p.budgetMaxRial.toString() })) });
}
