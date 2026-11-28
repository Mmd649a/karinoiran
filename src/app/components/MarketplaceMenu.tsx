"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";

type User = { id: string; phone: string; role: "CLIENT" | "FREELANCER" | "ADMIN"; status: string };

export default function MarketplaceMenu() {
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" }).then(r => r.json()).then(d => setUser(d.user ?? null)).catch(() => setUser(null));
  }, []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    document.body.classList.add("menu-open");
    return () => { document.removeEventListener("keydown", onKey); document.body.classList.remove("menu-open"); };
  }, [open]);
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    setUser(null); setOpen(false); window.location.href = "/";
  }
  const roleLabel = user?.role === "CLIENT" ? "کارفرما" : user?.role === "FREELANCER" ? "فریلنسر" : "مدیر";
  return <>
    <button className="menu-trigger" type="button" aria-label={open ? "بستن منوی حساب" : "باز کردن منوی حساب"} aria-expanded={open} aria-controls="karino-menu-drawer" onClick={() => setOpen(value => !value)}><span></span><span></span><span></span></button>
    {open && createPortal(<div className="menu-scrim" onMouseDown={() => setOpen(false)}>
      <aside id="karino-menu-drawer" className="market-drawer" dir="rtl" role="dialog" aria-modal="true" aria-label="منوی کارینو" onMouseDown={e => e.stopPropagation()}>
        <div className="drawer-head"><Link className="brand" href="/" onClick={() => setOpen(false)}><span className="brand-mark">ک</span><span>کارینو<small>بازار کار آزاد ایران</small></span></Link><button type="button" aria-label="بستن منو" onClick={() => setOpen(false)}>×</button></div>
        {user ? <div className="drawer-user"><div className="drawer-avatar">{user.role === "CLIENT" ? "ک" : user.role === "FREELANCER" ? "ف" : "م"}</div><div><strong>{user.phone}</strong><small>{roleLabel} · حساب فعال</small></div></div> : <div className="drawer-intro"><strong>از همکاری بعدی‌ات شروع کن</strong><small>برای ادامه، نقش خودت را انتخاب کن یا وارد حساب شو.</small></div>}
        <div className="drawer-links">
          <span className="drawer-label">بازار کارینو</span>
          <Link href="/projects" onClick={() => setOpen(false)}><i>⌕</i>جست‌وجوی پروژه‌ها</Link>
          <Link href="/#categories" onClick={() => setOpen(false)}><i>▦</i>دسته‌بندی مهارت‌ها</Link>
          <Link href="/#how" onClick={() => setOpen(false)}><i>↗</i>راهنمای همکاری</Link>
          {user && <><span className="drawer-label">حساب من</span>{user.role === "CLIENT" ? <Link href="/my-projects" onClick={() => setOpen(false)}><i>▤</i>پروژه‌هایی که ثبت کرده‌ام</Link> : user.role === "FREELANCER" ? <Link href="/projects" onClick={() => setOpen(false)}><i>⌕</i>پیدا کردن پروژه</Link> : <Link href="/admin" onClick={() => setOpen(false)}><i>⚙</i>پنل مدیریت</Link>}<Link href="/account" onClick={() => setOpen(false)}><i>◉</i>اطلاعات کاربری و نمایه</Link><Link href="/support" onClick={() => setOpen(false)}><i>؟</i>پشتیبانی</Link></>}
        </div>
        <div className="drawer-actions">{user ? <>{user.role === "CLIENT" ? <Link className="btn primary full" href="/my-projects" onClick={() => setOpen(false)}>رفتن به پروژه‌های من</Link> : <Link className="btn primary full" href={user.role === "FREELANCER" ? "/projects" : "/admin"} onClick={() => setOpen(false)}>{user.role === "FREELANCER" ? "جست‌وجوی پروژه‌ها" : "رفتن به پنل مدیریت"}</Link>}<button className="btn ghost full" type="button" onClick={logout}>خروج از حساب</button></> : <><Link className="btn primary full" href="/account?mode=register&role=CLIENT" onClick={() => setOpen(false)}>ثبت‌نام و ثبت پروژه</Link><Link className="btn ghost full" href="/account?mode=register&role=FREELANCER" onClick={() => setOpen(false)}>ثبت‌نام فریلنسر</Link><Link className="btn ghost full" href="/account?mode=login" onClick={() => setOpen(false)}>ورود به حساب</Link></>}</div>
        <small className="drawer-foot">کارمزد مصوب کارینو: ۱٪ از مبلغ ناخالص پروژه</small>
      </aside>
    </div>, document.body)}
  </>;
}
