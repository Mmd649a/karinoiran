import type { Metadata } from "next";
import ProjectDetail from "./view";

export const metadata: Metadata = {
  title: "جزئیات پروژهٔ فریلنسری | کارینو",
  description: "شرح، بودجه و شرایط همکاری پروژه‌های باز کارینو را ببین و پیشنهادت را ثبت کن.",
  robots: { index: false, follow: true },
};

export default async function ProjectDetailPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  return <ProjectDetail projectId={projectId} />;
}
