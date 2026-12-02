import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ProjectDetail from "./view";
import { db } from "@/lib/db";

type Props = { params: Promise<{ projectId: string }> };

async function getPublicProject(projectId: string) {
  return db.project.findFirst({
    where: { id: projectId, status: "OPEN" },
    select: { id: true, title: true, description: true, category: true },
  });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { projectId } = await params;
  const project = await getPublicProject(projectId);
  if (!project) {
    return {
      title: "پروژه پیدا نشد | کارینو",
      robots: { index: false, follow: false },
    };
  }

  const description = project.description.replace(/\\s+/g, " ").trim().slice(0, 155);
  return {
    title: `${project.title} | پروژه‌های کارینو`,
    description: description || `جزئیات پروژهٔ ${project.category} در بازار کارینو.`,
    robots: { index: false, follow: false },
    openGraph: {
      type: "article",
      locale: "fa_IR",
      siteName: "کارینو",
      title: project.title,
      description: description || `پروژهٔ ${project.category} در کارینو`,
    },
  };
}

export default async function ProjectDetailPage({ params }: Props) {
  const { projectId } = await params;
  const project = await getPublicProject(projectId);
  if (!project) notFound();

  return <ProjectDetail projectId={projectId} />;
}
