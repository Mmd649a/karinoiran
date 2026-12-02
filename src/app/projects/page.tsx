import type { Metadata } from "next";
import { db } from "@/lib/db";
import ProjectResults from "./results";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "جست‌وجوی پروژه‌های فریلنسری | کارینو",
  description: "پروژه‌های باز فریلنسری در زمینهٔ طراحی، برنامه‌نویسی، تولید محتوا و مهارت‌های دیگر را در کارینو جست‌وجو کن.",
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    locale: "fa_IR",
    siteName: "کارینو",
    title: "پروژه‌های فریلنسری | کارینو",
    description: "فهرست پروژه‌های باز و فرصت‌های همکاری برای فریلنسرها و کارفرماهای ایرانی.",
  },
};

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  const params = await searchParams;
  const query = params.q?.trim().slice(0, 120) ?? "";
  const category = params.category?.trim().slice(0, 80) ?? "";

  const rows = await db.project.findMany({
    where: {
      status: "OPEN",
      ...(category ? { category } : {}),
      ...(query
        ? {
            OR: [
              { title: { contains: query } },
              { description: { contains: query } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      title: true,
      description: true,
      category: true,
      budgetMinRial: true,
      budgetMaxRial: true,
      createdAt: true,
    },
  });

  const initialProjects = rows.map((project) => ({
    ...project,
    budgetMinRial: project.budgetMinRial.toString(),
    budgetMaxRial: project.budgetMaxRial.toString(),
    createdAt: project.createdAt.toISOString(),
  }));

  return (
    <ProjectResults
      initialQuery={query}
      initialCategory={category}
      initialProjects={initialProjects}
    />
  );
}
