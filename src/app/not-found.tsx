import Link from "next/link";

export default function NotFound() {
  return (
    <main dir="rtl" style={{ minHeight: "70vh", display: "grid", placeItems: "center", padding: 24 }}>
      <section style={{ width: "100%", maxWidth: 520, padding: 32, border: "1px solid #e7ebf2", borderRadius: 20, background: "#fff", textAlign: "center" }}>
        <p style={{ margin: 0, color: "#315ce0", fontSize: 13, fontWeight: 800 }}>خطای ۴۰۴</p>
        <h1 style={{ margin: "12px 0", color: "#172b4d", fontSize: 26 }}>این صفحه پیدا نشد</h1>
        <p style={{ color: "#667892", lineHeight: 2, fontSize: 13 }}>نشانی واردشده نادرست است یا این صفحه جابه‌جا شده است.</p>
        <Link href="/" style={{ display: "inline-block", marginTop: 16, padding: "11px 22px", borderRadius: 12, background: "#315ce0", color: "#fff", textDecoration: "none" }}>بازگشت به کارینو</Link>
      </section>
    </main>
  );
}
