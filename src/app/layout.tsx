import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "کارینو | بازار کار آزاد ایران", description: "در کارینو پروژهٔ فریلنسری ثبت کن، متخصص مناسب را پیدا کن و همکاری را با کارمزد شفاف ۱٪ پیش ببر.", robots: { index: true, follow: true }, openGraph: { type: "website", locale: "fa_IR", siteName: "کارینو", title: "کارینو | بازار کار آزاد ایران", description: "بازار همکاری کارفرماها و فریلنسرهای ایرانی با کارمزد شفاف ۱٪." } };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="fa" dir="rtl"><body>{children}</body></html>; }
