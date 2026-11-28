import type { Metadata } from "next";
import ProjectResults from "./results";
export const metadata: Metadata = { title: "جست‌وجوی پروژه‌ها | کارینو", description: "پروژه‌های فریلنسری را بر اساس مهارت و دسته‌بندی در کارینو جست‌وجو کن.", robots: { index: false, follow: true } };
export default async function ProjectsPage({ searchParams }: { searchParams: Promise<{ q?: string; category?: string }> }) {
  const params = await searchParams;
  return <ProjectResults initialQuery={params.q ?? ""} initialCategory={params.category ?? ""} />;
}
