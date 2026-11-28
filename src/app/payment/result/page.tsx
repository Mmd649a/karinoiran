import Link from "next/link";

type Props = { searchParams: Promise<{ status?: string }> };

const messages: Record<string, { title: string; description: string }> = {
  success: { title: "پرداخت با موفقیت تأیید شد", description: "مبلغ امانت پروژه دریافت و وضعیت پرونده به‌روزرسانی شد. برای پیگیری به صفحه پروژه برگردید." },
  failed: { title: "پرداخت انجام نشد", description: "پرداخت لغو شد یا از سوی درگاه تکمیل نشد. مبلغی به امانت پروژه افزوده نشده است." },
  verify_failed: { title: "تأیید پرداخت ناموفق بود", description: "تأیید نهایی از زرین‌پال دریافت نشد. وضعیت مالی را از بخش پرونده امانت بررسی کنید و دوباره پرداخت نکنید تا وضعیت روشن شود." },
  notfound: { title: "تراکنش پیدا نشد", description: "این پیوند پرداخت به پرونده معتبری در کارینو متصل نیست." },
  error: { title: "بررسی پرداخت با خطا روبه‌رو شد", description: "نتوانستیم نتیجه را قطعی کنیم. پیش از تلاش دوباره، وضعیت پرونده امانت را بررسی کنید." },
};

export default async function PaymentResultPage({ searchParams }: Props) {
  const params = await searchParams;
  const result = messages[params.status ?? ""] ?? messages.error;
  const success = params.status === "success";
  return <main dir="rtl" style={{ minHeight: "70vh", display: "grid", placeItems: "center", padding: 24 }}>
    <section style={{ width: "100%", maxWidth: 520, border: "1px solid var(--border, #ddd)", borderRadius: 20, padding: 28, textAlign: "center", background: "var(--card, #fff)" }}>
      <div aria-hidden="true" style={{ fontSize: 42, marginBottom: 12 }}>{success ? "✓" : "!"}</div>
      <h1 style={{ fontSize: 24, marginBottom: 12 }}>{result.title}</h1>
      <p style={{ lineHeight: 2, color: "var(--muted, #666)" }}>{result.description}</p>
      <Link href="/" style={{ display: "inline-block", marginTop: 20, padding: "11px 22px", borderRadius: 12, background: "#175cd3", color: "white", textDecoration: "none" }}>بازگشت به کارینو</Link>
    </section>
  </main>;
}
