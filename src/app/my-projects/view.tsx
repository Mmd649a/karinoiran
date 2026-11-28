"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import MarketplaceMenu from "../components/MarketplaceMenu";

type Offer = { id: string; priceRial: string; deliveryDays: number; coverLetter: string; status: string; createdAt: string; freelancer: { profile: { displayName: string | null; city: string | null } | null } };
type Project = { id: string; title: string; description: string; category: string; status: string; budgetMinRial: string; budgetMaxRial: string; createdAt: string; offers: Offer[] };
const money = (x: string) => new Intl.NumberFormat("fa-IR").format(Math.round(Number(x) / 10));
const projectStatus: Record<string, string> = { OPEN: "دریافت پیشنهاد", AWAITING_PAYMENT: "منتظر پرداخت", IN_PROGRESS: "در حال انجام", DELIVERED: "تحویل‌شده", COMPLETED: "تکمیل‌شده", CANCELLED: "لغوشده", DISPUTED: "در حال بررسی اختلاف" };
const offerStatus: Record<string, string> = { PENDING: "در انتظار بررسی", ACCEPTED: "پذیرفته‌شده", REJECTED: "ردشده", WITHDRAWN: "پس‌گرفته‌شده" };

export default function MyProjects() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState("");
  const refresh = useCallback(async () => {
    const response = await fetch("/api/my/projects", { cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "دسترسی به پروژه‌ها ممکن نیست.");
    setProjects(data.projects || []);
  }, []);
  useEffect(() => { refresh().catch(e => setError(e instanceof Error ? e.message : "خطا در دریافت پروژه‌ها.")).finally(() => setLoading(false)); }, [refresh]);

  async function accept(projectId: string, offerId: string) {
    if (accepting) return;
    setAccepting(offerId); setNotice(""); setError("");
    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/accept-offer`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ offerId }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "پذیرش پیشنهاد انجام نشد.");
      await refresh();
      setNotice("پیشنهاد پذیرفته شد. پروژه وارد مرحلهٔ انتظار پرداخت شده است؛ پرداخت آنلاین هنوز در این پیش‌نمایش فعال نیست.");
    } catch (e) { setError(e instanceof Error ? e.message : "پذیرش پیشنهاد انجام نشد."); }
    finally { setAccepting(""); }
  }

  return <main className="results-page" dir="rtl">
    <header className="results-top"><Link className="brand" href="/"><span className="brand-mark">ک</span><span>کارینو<small>بازار کار آزاد ایران</small></span></Link><nav><Link href="/projects">بازار پروژه‌ها</Link><Link href="/account">حساب من</Link></nav><div className="results-actions"><Link className="btn primary small" href="/account?mode=register&amp;role=CLIENT">ثبت پروژه</Link><MarketplaceMenu/></div></header>
    <section className="results-wrap">
      <div className="results-heading"><div><span className="eyebrow dark">فضای کارفرما</span><h1>پروژه‌ها و پیشنهادهای دریافتی</h1><p>فقط پروژه‌ها و پیشنهادهای ارسال‌شده برای پروژه‌های حساب خودت نمایش داده می‌شوند.</p></div><Link className="btn primary" href="/account?mode=register&amp;role=CLIENT">+ ثبت پروژه تازه</Link></div>
      {notice && <div className="notice" role="status">{notice}</div>}
      {error && !loading && <div className="notice error-state" role="alert">{error}</div>}
      {loading ? <div className="results-empty"><span className="loading-orbit"/><b>در حال بارگذاری پروژه‌ها…</b></div> : error && projects.length === 0 ? <div className="results-empty error-state"><b>{error.includes("وارد") ? "برای دیدن پروژه‌ها وارد حساب شو" : "پروژه‌ها فعلاً بارگذاری نشدند"}</b><p>{error}</p><Link className="btn primary" href="/account?mode=login">ورود به حساب</Link></div> : projects.length ? <div className="my-project-list">{projects.map(project => <article className="my-project-card" key={project.id}>
        <div className="project-top"><span className="category-tag">{project.category}</span><span className="my-project-status">{projectStatus[project.status] || project.status}</span></div>
        <h2>{project.title}</h2><p>{project.description}</p>
        <div className="project-bottom"><div><small>بودجهٔ ثبت‌شده</small><strong>{money(project.budgetMinRial)} تا {money(project.budgetMaxRial)} <small>تومان</small></strong></div><time>{new Date(project.createdAt).toLocaleDateString("fa-IR")}</time></div>
        <div className="received-offers-heading"><h3>پیشنهادها</h3><span>{new Intl.NumberFormat("fa-IR").format(project.offers.length)} پیشنهاد</span></div>
        {project.offers.length ? <div className="received-offers">{project.offers.map(offer => {
          const freelancer = offer.freelancer.profile;
          const canAccept = project.status === "OPEN" && offer.status === "PENDING";
          return <section className="received-offer" key={offer.id}>
            <div className="received-offer-top"><strong>{freelancer?.displayName || "فریلنسر کارینو"}</strong><span className={`offer-status offer-${offer.status.toLowerCase()}`}>{offerStatus[offer.status] || offer.status}</span></div>
            {freelancer?.city && <small className="offer-city">{freelancer.city}</small>}
            <div className="offer-facts"><div><small>مبلغ پیشنهادی</small><b>{money(offer.priceRial)} تومان</b></div><div><small>زمان تحویل</small><b>{new Intl.NumberFormat("fa-IR").format(offer.deliveryDays)} روز</b></div><div><small>ثبت‌شده در</small><b>{new Date(offer.createdAt).toLocaleDateString("fa-IR")}</b></div></div>
            <p className="offer-letter">{offer.coverLetter}</p>
            {canAccept && <button className="btn primary offer-accept" disabled={Boolean(accepting)} onClick={() => accept(project.id, offer.id)}>{accepting === offer.id ? "در حال پذیرش…" : "پذیرش پیشنهاد و رفتن به مرحلهٔ پرداخت"}</button>}
          </section>;
        })}</div> : <div className="no-offers">هنوز پیشنهادی برای این پروژه ثبت نشده است.</div>}
        {project.status === "AWAITING_PAYMENT" && <div className="results-safe-note">پیشنهاد انتخاب شده است. برای شروع رسمی کار، پرداخت وجه امانی لازم است؛ در حال حاضر پرداخت آنلاین در این نسخه فعال نیست.</div>}
      </article>)}</div> : <div className="results-empty"><span>▤</span><b>هنوز پروژه‌ای ثبت نکرده‌ای</b><p>پس از ثبت پروژه، پیشنهادهای فریلنسرها و وضعیت آن‌ها را همین‌جا پیگیری کن.</p><Link className="btn primary" href="/account?mode=register&amp;role=CLIENT">شروع با ثبت پروژه</Link></div>}
    </section>
  </main>;
}
