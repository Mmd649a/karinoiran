import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(_request: Request, context: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await context.params;
  const project = await db.project.findUnique({
    where: { id: projectId },
    select: {
      id: true, title: true, description: true, category: true, status: true,
      budgetMinRial: true, budgetMaxRial: true, deadline: true, createdAt: true,
      client: { select: { profile: { select: { displayName: true, city: true } } } },
    },
  });
  if (!project || project.status !== "OPEN") return NextResponse.json({ error: "پروژه پیدا نشد یا دیگر باز نیست." }, { status: 404 });
  return NextResponse.json({ project: { ...project, budgetMinRial: project.budgetMinRial.toString(), budgetMaxRial: project.budgetMaxRial.toString() } }, { headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" } });
}
