"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import MarketplaceMenu from "../components/MarketplaceMenu";

type Offer = { id: string; priceRial: string; deliveryDays: number; coverLetter: string; status: string; createdAt: string; project: { id: string; title: string; category: string; status: string } };
const money = (x: string) => new Intl.NumberFormat("fa-IR").format(Math.round(Number(x) / 10));
const offerStatus: Record<string, string> = { PENDING: "در انتظار بررسی", ACCEPTED: "پذیرفته‌شده", REJECTED: "ردشده", WITHDRAWN: "پس‌گرفته‌شده" };
const projectStatus: Record<string, string> = { OPEN: "باز", AWAITING_PAYMENT: "منتظر پرداخت کارفرما", IN_PROGRESS: "در حال انجام", DELIVERED: "تحویل‌شده", COMPLETED: "تکمیل‌شده", CANCELLED: "لغوشده", DISPUTED: "در حال بررسی اختلاف" };

export default function MyOffers() {
  const [offers, setOffers] = useState<Offer[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const refresh = useCallback(async () => {
    const response = await fetch("/api/my/offers", { cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "دریافت پیشنهادها ممکن نیست.");
    setOffers(data.offers || []);
  }, []);
  useEffect(() => { refresh().catch(e => setError(e instanceof Error ? e.message : "خطا در دریافت پیشنهادها.")).finally(() => setLoading(false)); }, [refresh]);

  return <main className="results-page" dir="rtl">
    <header className="results-top"><Link className="brand" href="/"><span className="brand-mark">ک</span><span>کارینو<small>بازار کار آزاد ایران</small></span></Link><nav><Link href="/projects">بازار پروژه‌ها</Link><Link href="/account">حساب من</Link></nav><div className="results-actions"><Link className="btn primary small" href="/projects">یافتن پروژه</Link><MarketplaceMenu/></div></header>
    <section className="results-wrap">
      <div className="results-heading"><div><span className="eyebrow dark">فضای فریلنسر</span><h1>پیشنهادهای ارسالی من</h1><p>وضعیت بررسی، مبلغ و زمان تحویل پیشنهادهای خودت را پیگیری کن.</p></div><Link className="btn primary" href="/projects">جست‌وجوی پروژه‌ها</Link></div>
      {loading ? <div className="results-empty"><span className="loading-orbit"/><b>در حال بارگذاری پیشنهادها…</b></div> : error ? <div className="results-empty error-state"><b>{error.includes("وارد") ? "برای دیدن پیشنهادها وارد حساب شو" : "پیشنهادها فعلاً بارگذاری نشدند"}</b><p>{error}</p><Link className="btn primary" href="/account?mode=login">ورود به حساب</Link></div> : offers.length ? <div className="my-project-list">{offers.map(offer => <article className="my-project-card my-offer-card" key={offer.id}>
        <div className="project-top"><span className="category-tag">{offer.project.category}</span><span className={`offer-status offer-${offer.status.toLowerCase()}`}>{offerStatus[offer.status] || offer.status}</span></div>
        <h2><Link className="project-title-link" href={`/projects/${encodeURIComponent(offer.project.id)}`}>{offer.project.title}</Link></h2>
        <div className="offer-facts"><div><small>مبلغ پیشنهادی</small><b>{money(offer.priceRial)} تومان</b></div><div><small>زمان تحویل</small><b>{new Intl.NumberFormat("fa-IR").format(offer.deliveryDays)} روز</b></div><div><small>تاریخ ارسال</small><b>{new Date(offer.createdAt).toLocaleDateString("fa-IR")}</b></div></div>
        <p className="offer-letter">{offer.coverLetter}</p>
        <div className="my-offer-foot"><span>وضعیت پروژه: {projectStatus[offer.project.status] || offer.project.status}</span><Link href={`/projects/${encodeURIComponent(offer.project.id)}`}>مشاهده پروژه ←</Link></div>
      </article>)}</div> : <div className="results-empty"><span>✉</span><b>هنوز پیشنهادی ارسال نکرده‌ای</b><p>از بین پروژه‌های بازار، مورد مناسب را پیدا کن و پیشنهادت را برای کارفرما بفرست.</p><Link className="btn primary" href="/projects">رفتن به بازار پروژه‌ها</Link></div>}
    </section>
  </main>;
}
