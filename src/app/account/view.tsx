"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type Role = "CLIENT" | "FREELANCER";
type User = { id: string; email: string; phone?: string | null; role: Role | "ADMIN"; status: string };
type Profile = { displayName: string; city: string; bio: string; skills: string[] };
type Purpose = "REGISTER" | "LOGIN";

export default function AccountView({ initialMode, initialRole, returnTo, googleError }: { initialMode: "login" | "register"; initialRole: Role; returnTo?: string; googleError?: string }) {
  const router = useRouter();
  const [mode, setMode] = useState(initialMode);
  const [role, setRole] = useState<Role>(initialRole);
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [otpPending, setOtpPending] = useState(false);
  const [otpPurpose, setOtpPurpose] = useState<Purpose>("REGISTER");
  const [profile, setProfile] = useState<Profile>({ displayName: "", city: "", bio: "", skills: [] });
  const [skillsText, setSkillsText] = useState("");
  const [notice, setNotice] = useState(googleError || "");
  const [busy, setBusy] = useState(false);
  async function loadProfile() {
    const response = await fetch("/api/profile", { cache: "no-store" });
    const data = await response.json();
    const nextProfile = data.profile ? {
      displayName: data.profile.displayName ?? "",
      city: data.profile.city ?? "",
      bio: data.profile.bio ?? "",
      skills: data.profile.skills ?? [],
    } : { displayName: "", city: "", bio: "", skills: [] };
    setProfile(nextProfile);
    setSkillsText(nextProfile.skills.join("، "));
  }
  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" }).then(r => r.json()).then(async d => {
      if (d.user) { setUser(d.user); setEmail(d.user.email ?? ""); await loadProfile(); }
    }).catch(() => undefined);
  }, []);
  async function submitAuth(e: FormEvent) {
    e.preventDefault(); setBusy(true); setNotice("");
    try {
      if (mode === "register") {
        const r = await fetch("/api/auth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password, role }) });
        const d = await r.json(); if (!r.ok) throw new Error(d.error || d.message || "ثبت‌نام انجام نشد.");
        const s = await fetch("/api/auth/email/request", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, purpose: "REGISTER" }) });
        const sd = await s.json(); if (!s.ok) throw new Error(sd.error || sd.message || "ارسال کد تأیید انجام نشد.");
        setOtpPurpose("REGISTER"); setOtpPending(true);
        setNotice(sd.testCode ? `حالت شبیه‌سازی توسعه: کد آزمایشی ${sd.testCode} است؛ فقط در همین محیط استفاده کنید.` : sd.message || "کد تأیید به ایمیل شما ارسال شد.");
      } else {
        const r = await fetch("/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
        const d = await r.json(); if (!r.ok) throw new Error(d.error || d.message || "ورود انجام نشد.");
        if (d.challenge) {
          setOtpPurpose("LOGIN"); setOtpPending(true);
          setNotice(d.testCode ? `حالت شبیه‌سازی توسعه: کد ورود آزمایشی ${d.testCode} است؛ فقط در همین محیط استفاده کنید.` : "کد ورود به ایمیل شما ارسال شد. برای تکمیل ورود، کد را وارد کنید.");
        } else {
          if (returnTo) { router.replace(returnTo); return; }
          setUser(d.user); await loadProfile(); setNotice("با موفقیت وارد شدید. اطلاعات حساب شما در همین صفحه نمایش داده می‌شود.");
        }
      }
    } catch (e) { setNotice(e instanceof Error ? e.message : "ارتباط با سرور برقرار نشد."); }
    finally { setBusy(false); }
  }
  async function verifyOtp(e: FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      const r = await fetch("/api/auth/email/verify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, code: otp, purpose: otpPurpose }) });
      const d = await r.json(); if (!r.ok) throw new Error(d.error || d.message || "تأیید انجام نشد.");
      if (returnTo) { router.replace(returnTo); return; }
      setUser(d.user); await loadProfile(); setOtpPending(false); setOtp(""); setNotice(d.message || (otpPurpose === "REGISTER" ? "ایمیل شما تأیید شد و حساب فعال است." : "با موفقیت وارد شدید."));
    } catch (e) { setNotice(e instanceof Error ? e.message : "خطا در تأیید کد ایمیل."); } finally { setBusy(false); }
  }
  async function saveProfile(e: FormEvent) {
    e.preventDefault(); setBusy(true);
    try { const r = await fetch("/api/profile", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...profile, skills: skillsText.split(/[،,]/).map(s => s.trim()).filter(Boolean) }) }); const d = await r.json(); if (!r.ok) throw new Error(d.error || "ذخیره نمایه انجام نشد."); setProfile(d.profile); setNotice("اطلاعات حساب ذخیره شد."); }
    catch (e) { setNotice(e instanceof Error ? e.message : "خطا در ذخیره اطلاعات."); } finally { setBusy(false); }
  }
  async function logout() { await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined); setUser(null); setProfile({ displayName: "", city: "", bio: "", skills: [] }); setSkillsText(""); setEmail(""); setPassword(""); setNotice("از حساب خارج شدید."); }
  const roleLabel = user?.role === "CLIENT" ? "کارفرما" : user?.role === "FREELANCER" ? "فریلنسر" : "مدیر";
  return <main className="account-page" dir="rtl"><header className="account-top"><Link href="/" className="brand"><span className="brand-mark">ک</span><span>کارینو<small>بازار کار آزاد ایران</small></span></Link><Link className="account-back" href="/">بازگشت به بازار <b>←</b></Link></header>
    <div className="account-layout"><section className="account-aside"><span className="eyebrow dark"><i/>فضای شخصی کارینو</span><h1>{user ? "حساب کاربری تو" : mode === "register" ? "از همکاری خوب شروع کن." : "خوش برگشتی."}</h1><p>{user ? "مشخصات حسابت را ببین و نمایه‌ات را به‌روز نگه دار." : "برای ثبت پروژه، معرفی مهارت یا ارسال پیشنهاد وارد حساب شو."}</p><div className="account-benefits"><div><b>۱٪</b><span>مدل کارمزد مصوب و ازپیش‌اعلام‌شده</span></div><div><b>۲ مسیر</b><span>انتخاب نقش کارفرما یا فریلنسر</span></div><div><b>امنیت حساب</b><span>ورود با ایمیل، گذرواژه و کد تأیید</span></div></div><small className="account-preview-note">پیش‌نمایش توسعه است؛ پرداخت آنلاین و برداشت بانکی هنوز فعال نیست.</small></section>
      <section className="account-card">
        {notice && <div className="notice" role="status">{notice}</div>}
        {user ? <><div className="account-card-head"><span className="avatar">{user.role === "CLIENT" ? "ک" : user.role === "FREELANCER" ? "ف" : "م"}</span><div><span className="status-live">● حساب فعال</span><h2>{user.email || user.phone || "حساب کاربری"}</h2><small>{roleLabel}</small></div></div><div className="account-shortcuts">{user.role === "CLIENT" ? <Link href="/my-projects">پروژه‌های ثبت‌شدهٔ من <b>←</b></Link> : user.role === "FREELANCER" ? <Link href="/my-offers">پیشنهادهای ارسالی من <b>←</b></Link> : <Link href="/admin">پنل مدیریت <b>←</b></Link>}{user.role !== "ADMIN" && <Link href="/projects">جست‌وجوی پروژه‌ها <b>←</b></Link>}</div><form className="stack-form" onSubmit={saveProfile}><label>نام نمایشی<input required minLength={2} maxLength={60} value={profile.displayName} onChange={e => setProfile({ ...profile, displayName: e.target.value })} placeholder="نام و نام خانوادگی"/></label><label>شهر<input maxLength={60} value={profile.city} onChange={e => setProfile({ ...profile, city: e.target.value })} placeholder="مثلاً شیراز"/></label><label>مهارت‌ها<input value={skillsText} onChange={e => setSkillsText(e.target.value)} placeholder="طراحی سایت، تولید محتوا"/></label><label>دربارهٔ من<textarea maxLength={2000} value={profile.bio} onChange={e => setProfile({ ...profile, bio: e.target.value })} placeholder="چند خط دربارهٔ تجربه و زمینهٔ کاری‌ات بنویس"/></label><button className="btn primary full" disabled={busy}>{busy ? "در حال ذخیره…" : "ذخیره اطلاعات کاربری"}</button></form><button className="account-logout" onClick={logout}>خروج از حساب</button></> : otpPending ? <><div className="auth-tabs"><b>تأیید ایمیل</b><button type="button" onClick={() => { setOtpPending(false); setOtp(""); }}>بازگشت</button></div><form className="stack-form" onSubmit={verifyOtp}><p className="form-hint">کد ۶ رقمی ارسال‌شده به {email} را وارد کنید.</p><label>کد تأیید<input required inputMode="numeric" maxLength={6} value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="۱۲۳۴۵۶"/></label><button className="btn primary full" disabled={busy || otp.length !== 6}>{busy ? "در حال بررسی…" : otpPurpose === "REGISTER" ? "تأیید و فعال‌سازی حساب" : "تأیید کد و ورود"}</button></form></> : <><div className="auth-tabs"><button type="button" className={mode === "register" ? "active" : ""} onClick={() => { setMode("register"); setNotice(""); }}>ثبت‌نام</button><button type="button" className={mode === "login" ? "active" : ""} onClick={() => { setMode("login"); setNotice(""); }}>ورود</button></div><a className="btn full" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, marginBottom: 18, background: "#fff", color: "#202124", border: "1px solid #dadce0", textDecoration: "none" }} href={`/api/auth/google/start?role=${role}${returnTo ? `&next=${encodeURIComponent(returnTo)}` : ""}`}><span aria-hidden="true" style={{ fontWeight: 700, fontSize: 18 }}>G</span> ادامه با حساب گوگل</a><p className="form-hint" style={{ textAlign: "center", marginTop: -8 }}>فقط هویت و ایمیل تأییدشدهٔ گوگل بررسی می‌شود؛ به صندوق Gmail دسترسی نمی‌گیریم.</p><form className="stack-form" onSubmit={submitAuth}>{mode === "register" && <div className="role-switch"><button type="button" className={role === "FREELANCER" ? "selected" : ""} onClick={() => setRole("FREELANCER")}>فریلنسرم</button><button type="button" className={role === "CLIENT" ? "selected" : ""} onClick={() => setRole("CLIENT")}>کارفرما هستم</button></div>}<label>ایمیل<input required type="email" autoComplete="email" dir="ltr" maxLength={254} value={email} onChange={e => setEmail(e.target.value)} placeholder="name@example.com"/></label><label>گذرواژه<input required type="password" autoComplete={mode === "register" ? "new-password" : "current-password"} minLength={mode === "register" ? 10 : 1} maxLength={72} value={password} onChange={e => setPassword(e.target.value)} placeholder={mode === "register" ? "حداقل ۱۰ نویسه" : "گذرواژهٔ شما"}/></label><button className="btn primary full" disabled={busy}>{busy ? "لطفاً صبر کن…" : mode === "register" ? "ساخت حساب و دریافت کد ایمیل" : "ادامه و دریافت کد ورود"}</button>{mode === "register" && <small className="fine-print">با ادامه، شرایط استفاده و سیاست حریم خصوصی کارینو را می‌پذیری.</small>}</form><div className="account-switch-hint">{mode === "register" ? <>قبلاً حساب ساخته‌ای؟ <button onClick={() => setMode("login")}>وارد شو</button></> : <>حساب نداری؟ <button onClick={() => setMode("register")}>ثبت‌نام کن</button></>}</div><p className="form-hint">حساب‌های قدیمی که فقط شمارهٔ همراه دارند، حذف نمی‌شوند؛ برای دسترسی دوباره به آن‌ها به فرایند بازیابی جداگانه نیاز خواهد بود.</p></>}
      </section></div><footer className="account-footer"><span>کارینو · بازار کار آزاد ایران</span><Link href="/">بازگشت به صفحهٔ اصلی</Link></footer></main>;
}
