"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import MarketplaceMenu from "../../components/MarketplaceMenu";

const categories = ["طراحی وب", "برنامه‌نویسی", "تولید محتوا", "گرافیک و طراحی", "دیجیتال مارکتینگ", "ترجمه", "اپلیکیشن موبایل", "سایر"];

export default function ProjectCreateView() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState(categories[0]);
  const [minToman, setMinToman] = useState("");
  const [maxToman, setMaxToman] = useState("");
  const [deadline, setDeadline] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const min = Number(minToman);
    const max = Number(maxToman);
    if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min <= 0 || max < min) {
      setError("بازهٔ بودجه را به تومان و با کمینهٔ کمتر یا برابر بیشینه وارد کن.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title, description, category,
          budgetMinRial: String(min * 10),
          budgetMaxRial: String(max * 10),
          ...(deadline ? { deadline: new Date(deadline).toISOString() } : {}),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "ثبت پروژه انجام نشد.");
      if (!data.project?.id) throw new Error("پروژه ثبت شد، اما شناسهٔ آن دریافت نشد.");
      router.replace("/projects/" + encodeURIComponent(data.project.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "ارتباط با سرور برقرار نشد.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="results-page" dir="rtl">
    <header className="results-top">
      <Link className="brand" href="/"><span className="brand-mark">ک</span><span>کارینو<small>بازار کار آزاد ایران</small></span></Link>
      <nav><Link href="/projects">بازار پروژه‌ها</Link><Link href="/#how">راهنمای همکاری</Link></nav>
      <div className="results-actions"><MarketplaceMenu /></div>
    </header>
    <section className="results-wrap">
      <Link className="detail-back" href="/projects">← بازگشت به بازار پروژه‌ها</Link>
      <div className="results-heading"><div><span className="eyebrow dark">ویژهٔ کارفرماها</span><h1>پروژه‌ات را ثبت کن.</h1><p>نیاز، زمان و بودجه را روشن بنویس تا فریلنسر مناسب پیشنهاد بدهد.</p></div><div className="results-commission"><b>۱٪</b><small>کارمزد شفاف کارینو</small></div></div>
      <form className="project-create-card stack-form" onSubmit={submit}>
        {error && <div className="notice error-state" role="alert">{error}</div>}
        <label>عنوان پروژه<input required minLength={8} maxLength={120} value={title} onChange={e => setTitle(e.target.value)} placeholder="مثلاً طراحی فروشگاه اینترنتی" /></label>
        <label>دسته‌بندی<select required value={category} onChange={e => setCategory(e.target.value)}>{categories.map(item => <option key={item} value={item}>{item}</option>)}</select></label>
        <label>شرح کامل نیاز<textarea required minLength={30} maxLength={10000} rows={7} value={description} onChange={e => setDescription(e.target.value)} placeholder="کارهایی که باید انجام شود، خروجی مورد انتظار و هر نکتهٔ مهم را بنویس…" /></label>
        <div className="two-fields">
          <label>کمترین بودجه (تومان)<input required type="number" min="1" step="1" inputMode="numeric" value={minToman} onChange={e => setMinToman(e.target.value)} placeholder="مثلاً ۵۰۰۰۰۰۰" /></label>
          <label>بیشترین بودجه (تومان)<input required type="number" min="1" step="1" inputMode="numeric" value={maxToman} onChange={e => setMaxToman(e.target.value)} placeholder="مثلاً ۱۰۰۰۰۰۰۰" /></label>
        </div>
        <label>زمان دلخواه پایان پروژه (اختیاری)<input type="datetime-local" value={deadline} onChange={e => setDeadline(e.target.value)} /></label>
        <div className="project-create-note">این نسخه برای آزمون است؛ پرداخت آنلاین و سپرده‌گذاری امن هنوز فعال نیست. پیش از فعال‌سازی واقعی، سازوکار پرداخت و نگهداری وجه جداگانه آزموده خواهد شد.</div>
        <button className="btn primary full" disabled={busy}>{busy ? "در حال ثبت پروژه…" : "ثبت پروژه و دیدن صفحهٔ آن"}</button>
      </form>
    </section>
  </main>;
}
