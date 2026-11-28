import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import AdminDashboard from "./ui";

export const metadata = { title: "مدیریت کارینو", robots: { index: false, follow: false } };
export default async function AdminPage() {
  const user = await currentUser();
  if (!user) redirect("/account?mode=login&next=%2Fadmin");
  if (user.role !== "ADMIN") redirect("/");
  return <AdminDashboard phone={user.phone ?? null} />;
}
