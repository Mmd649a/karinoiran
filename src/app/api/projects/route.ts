import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { projectSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim(); const category = req.nextUrl.searchParams.get("category");
  const projects = await db.project.findMany({ where: { status: "OPEN", ...(category ? { category } : {}), ...(q ? { OR: [{ title: { contains: q } }, { description: { contains: q } }] } : {}) }, orderBy: { createdAt: "desc" }, take: 50, select: { id: true, title: true, description: true, category: true, budgetMinRial: true, budgetMaxRial: true, deadline: true, createdAt: true, client: { select: { profile: { select: { displayName: true, city: true } } } } } });
  return NextResponse.json({ projects: projects.map(p => ({ ...p, budgetMinRial: p.budgetMinRial.toString(), budgetMaxRial: p.budgetMaxRial.toString() })) });
}
export async function POST(req: NextRequest) {
  const user = await currentUser(); if (!user) return jsonError("برای ثبت پروژه ابتدا وارد حساب فعال شوید.", 401);
  if (user.role !== "CLIENT" && user.role !== "ADMIN") return jsonError("فقط کارفرما می‌تواند پروژه ثبت کند.", 403);
  const parsed = projectSchema.safeParse(await req.json().catch(() => null)); if (!parsed.success) return jsonError("اطلاعات پروژه معتبر نیست.");
  const p = parsed.data;
  const project = await db.project.create({ data: { clientId: user.id, title: p.title, description: p.description, category: p.category, budgetMinRial: BigInt(p.budgetMinRial), budgetMaxRial: BigInt(p.budgetMaxRial), deadline: p.deadline ? new Date(p.deadline) : null }, select: { id: true, title: true, status: true, createdAt: true } });
  return NextResponse.json({ project }, { status: 201 });
}
