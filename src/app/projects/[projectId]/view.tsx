"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import MarketplaceMenu from "../../components/MarketplaceMenu";

type Project = {
  id: string; title: string; description: string; category: string; status: string;
  budgetMinRial: string; budgetMaxRial: string; deadline: string | null; createdAt: string;
  client: { profile: { displayName: string | null; city: string | null } | null };
};
type User = { id: string; role: "CLIENT" | "FREELANCER" | "ADMIN"; status: "ACTIVE" };
const toman = (rial: string) => new Intl.NumberFormat("fa-IR").format(Math.round(Number(rial) / 10));

export default function ProjectDetail({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [project, setProject] = useState<Project | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [priceToman, setPriceToman] = useState("");
  const [deliveryDays, setDeliveryDays] = useState("7");
  const [coverLetter, setCoverLetter] = useState("");
  const [busy, setBusy] = useState(false);
  const nextPath = `/projects/${encodeURIComponent(projectId)}`;

  useEffect(() => {
    Promise.all([
      fetch(`/api/projects/${encodeURIComponent(projectId)}`, { cache: "no-store" }).then(async r => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || "جزئیات پروژه در دسترس نیست.");
        setProject(d.project);
      }),
      fetch("/api/auth/me", { cache: "no-store" }).then(r => r.json()).then(d => setUser(d.user ?? null)),
    ]).catch(e => setError(e instanceof Error ? e.message : "ارتباط با بازار برقرار نشد.")).finally(() => setLoading(false));
  }, [projectId]);

  async function sendOffer(event: FormEvent) {
    event.preventDefault();
    if (!user) {
      router.push(`/account?mode=login&next=${encodeURIComponent(nextPath)}`);
      return;
    }
    if (user.role !== "FREELANCER" && user.role !== "ADMIN") {
      setNotice("ارسال پیشنهاد فقط با حساب فریلنسر امکان‌پذیر است.");
      return;
    }
    setBusy(true); setNotice("");
    try {
      const priceRial = (BigInt(priceToman) * 10n).toString();
      const response = await fetch("/api/offers", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ projectId, priceRial, deliveryDays: Number(deliveryDays), coverLetter }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "ثبت پیشنهاد انجام نشد.");
      setNotice("پیشنهادت ثبت شد. کارفرما آن را در فهرست پیشنهادها بررسی می‌کند.");
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "ارتباط با سرور برقرار نشد.");
    } finally { setBusy(false); }
  }

  return <main className="detail-page" dir="rtl">
    <header className="results-top"><Link className="brand" href="/"><span className="brand-mark">ک</span><span>کارینو<small>بازار کار آزاد ایران</small></span></Link><nav><Link href="/projects">بازار پروژه‌ها</Link><Link href="/#how">راهنمای همکاری</Link></nav><div className="results-actions"><Link className="btn ghost small" href="/account?mode=login">ورود</Link><MarketplaceMenu/></div></header>
    <div className="detail-wrap">
      <Link className="detail-back" href="/projects">← بازگشت به پروژه‌ها</Link>
      {loading ? <div className="results-empty"><span className="loading-orbit"/><b>در حال بارگذاری جزئیات پروژه…</b></div> : error || !project ? <div className="results-empty error-state"><b>جزئیات پروژه در دسترس نیست</b><p>{error || "این پروژه پیدا نشد یا دیگر برای پیشنهاد باز نیست."}</p><Link className="btn outline" href="/projects">بازگشت به بازار</Link></div> : <div className="detail-grid">
        <article className="detail-card"><div className="project-top"><span className="category-tag">{project.category}</span><span className="project-date">{new Date(project.createdAt).toLocaleDateString("fa-IR")}</span></div><h1>{project.title}</h1><div className="detail-facts"><div><small>بودجهٔ کارفرما</small><strong>{toman(project.budgetMinRial)} تا {toman(project.budgetMaxRial)} تومان</strong></div><div><small>کارفرما</small><strong>{project.client.profile?.displayName || "کارفرمای کارینو"}{project.client.profile?.city ? ` · ${project.client.profile.city}` : ""}</strong></div>{project.deadline && <div><small>مهلت پیشنهادی</small><strong>{new Date(project.deadline).toLocaleDateString("fa-IR")}</strong></div>}</div><h2>شرح پروژه</h2><p className="detail-description">{project.description}</p><div className="detail-fee-note">کارمزد کارینو ۱٪ است و هنگام آزادسازی وجه از سهم فریلنسر کسر می‌شود؛ پرداخت و برداشت بانکی در این پیش‌نمایش فعال نیست.</div></article>
        <aside className="detail-offer-card"><h2>برای این پروژه پیشنهاد بده</h2><p>زمان‌بندی و مبلغ را روشن بنویس تا کارفرما بتواند پیشنهادت را بررسی کند.</p>{notice && <div className="notice" role="status">{notice}</div>}{user?.role === "CLIENT" ? <div className="detail-role-note">برای ارسال پیشنهاد از حساب فریلنسر استفاده کن.</div> : <form className="stack-form" onSubmit={sendOffer}><label>مبلغ پیشنهادی (تومان)<input required type="number" min="1" max="100000000000" step="1" value={priceToman} onChange={e => setPriceToman(e.target.value)} inputMode="numeric"/></label><label>زمان تحویل (روز)<input required type="number" min="1" max="365" step="1" value={deliveryDays} onChange={e => setDeliveryDays(e.target.value)}/></label><label>متن پیشنهاد<textarea required minLength={20} maxLength={3000} value={coverLetter} onChange={e => setCoverLetter(e.target.value)} placeholder="روش انجام کار و تجربهٔ مرتبطت را توضیح بده."/></label><button className="btn primary full" disabled={busy}>{busy ? "در حال ثبت…" : "ثبت پیشنهاد"}</button>{!user && <small className="fine-print">برای ارسال پیشنهاد ابتدا وارد حساب فریلنسر شو.</small>}</form>}</aside>
      </div>}
    </div>
  </main>;
}
