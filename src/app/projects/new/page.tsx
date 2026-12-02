import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import ProjectCreateView from "./view";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "ثبت پروژه | کارینو",
  description: "نیاز کاری‌ات را در کارینو ثبت کن و پیشنهاد فریلنسرها را دریافت کن.",
  robots: { index: false, follow: false },
};

export default async function NewProjectPage() {
  const user = await currentUser();
  if (!user) redirect("/account?mode=login&role=CLIENT&next=%2Fprojects%2Fnew");
  if (user.role !== "CLIENT" && user.role !== "ADMIN") {
    redirect("/account?mode=register&role=CLIENT&next=%2Fprojects%2Fnew");
  }
  return <ProjectCreateView />;
}
