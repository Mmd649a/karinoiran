import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import SupportClient from "./ui";
export const metadata = { title: "پشتیبانی کارینو", robots: { index: false, follow: false } };
export default async function SupportPage() {
  const user = await currentUser(); if (!user) redirect("/account?mode=login&next=%2Fsupport");
  return <SupportClient />;
}
