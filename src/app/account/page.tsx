import type { Metadata } from "next";
import AccountView from "./view";
export const metadata: Metadata = { title: "ورود و ثبت‌نام | کارینو", description: "ورود به حساب یا ساخت حساب کاربری کارینو برای کارفرماها و فریلنسرها.", robots: { index: false, follow: false } };
export default async function AccountPage({ searchParams }: { searchParams: Promise<{ mode?: string; role?: string; next?: string; google_error?: string }> }) {
  const params = await searchParams;
  const role = params.role === "CLIENT" ? "CLIENT" : "FREELANCER";
  let next: string | undefined;
  if (params.next && params.next.startsWith("/") && !params.next.startsWith("//") && !params.next.includes("\\")) {
    try {
      const target = new URL(params.next, "https://karino.invalid");
      if (target.origin === "https://karino.invalid") next = `${target.pathname}${target.search}${target.hash}`;
    } catch { next = undefined; }
  }
  return <AccountView initialMode={params.mode === "login" ? "login" : "register"} initialRole={role} returnTo={next} googleError={params.google_error} />;
}
