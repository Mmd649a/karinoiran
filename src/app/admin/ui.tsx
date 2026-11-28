"use client";
import { useCallback, useEffect, useState } from "react";

type Tab = "overview" | "users" | "projects" | "finance";
type Stats = { users:number; activeUsers:number; projects:number; openProjects:number; activeProjects:number; disputedProjects:number; escrows:number; awaitingPayment:number; fundedEscrows:number; payments:number; paidPayments:number; paidAmountRial:string; platformFeeRial:string };
type UserRow = { id:string; phone:string|null; email?:string|null; role:string; status:string; createdAt:string; profile:{displayName:string|null;city:string|null}|null; _count:{projects:number;offers:number} };
type ProjectRow = { id:string; title:string; category:string; status:string; budgetMinRial:string; budgetMaxRial:string; createdAt:string; client:{phone:string|null;email?:string|null;profile:{displayName:string|null}|null}; _count:{offers:number} };
type EscrowRow = { id:string; amountRial:string; platformFeeRial:string; status:string; provider:string|null; createdAt:string; projectTitle:string };
type PaymentRow = { id:string; amountRial:string; status:string; provider:string|null; referenceId:string|null; createdAt:string; projectTitle:string };
const money = (v:string|number) => `${new Intl.NumberFormat("fa-IR").format(Number(v)/10)} تومان`;
const date = (v:string) => new Intl.DateTimeFormat("fa-IR",{dateStyle:"medium",timeStyle:"short"}).format(new Date(v));
const statusLabel:Record<string,string> = { ACTIVE:"فعال",PENDING:"در انتظار",SUSPENDED:"تعلیق‌شده",OPEN:"باز",IN_PROGRESS:"در حال انجام",DELIVERED:"تحویل‌شده",COMPLETED:"تکمیل‌شده",CANCELLED:"لغوشده",DISPUTED:"دارای اختلاف",AWAITING_PAYMENT:"در انتظار پرداخت",FUNDED:"تأمین‌شده",RELEASED:"آزادشده",REFUNDED:"بازپرداخت‌شده",CREATED:"ایجادشده",INITIATED:"آغازشده",PAID:"پرداخت‌شده",FAILED:"ناموفق",EXPIRED:"منقضی‌شده" };

export default function AdminDashboard({phone,email}:{phone:string|null;email?:string|null}) {
  const [tab,setTab] = useState<Tab>("overview");
  const [stats,setStats] = useState<Stats|null>(null);
  const [users,setUsers] = useState<UserRow[]>([]);
  const [projects,setProjects] = useState<ProjectRow[]>([]);
  const [escrows,setEscrows] = useState<EscrowRow[]>([]);
  const [payments,setPayments] = useState<PaymentRow[]>([]);
  const [query,setQuery] = useState("");
  const [projectStatus,setProjectStatus] = useState("");
  const [message,setMessage] = useState("");
  const [busy,setBusy] = useState(false);
  const [loading,setLoading] = useState(true);

  const request = useCallback(async (url:string, init?:RequestInit) => {
    const res = await fetch(url,{...init,headers:{"Content-Type":"application/json",...(init?.headers||{})}});
    const data = await res.json().catch(()=>({}));
    if(!res.ok) throw new Error(data.error || "دریافت اطلاعات ناموفق بود.");
    return data;
  },[]);
  const load = useCallback(async (target:Tab) => {
    setLoading(true); setMessage("");
    try {
      if(target==="overview") { const d=await request("/api/admin/overview"); setStats(d.stats); }
      if(target==="users") { const d=await request(`/api/admin/users?q=${encodeURIComponent(query)}`); setUsers(d.users); }
      if(target==="projects") { const d=await request(`/api/admin/projects${projectStatus?`?status=${projectStatus}`:""}`); setProjects(d.projects); }
      if(target==="finance") { const d=await request("/api/admin/finance"); setEscrows(d.escrows); setPayments(d.payments); }
    } catch(e) { setMessage(e instanceof Error?e.message:"خطای ناشناخته"); }
    finally { setLoading(false); }
  },[query,projectStatus,request]);
  useEffect(()=>{void load(tab)},[tab,load]);
  async function changeStatus(user:UserRow) {
    const next=user.status==="ACTIVE"?"SUSPENDED":"ACTIVE";
    const verb=next==="SUSPENDED"?"تعلیق":"فعال‌سازی";
    if(!window.confirm(`${verb} حساب ${user.email||user.phone||"کاربر"} انجام شود؟`)) return;
    setBusy(true);setMessage("");
    try { await request(`/api/admin/users/${user.id}`,{method:"PATCH",body:JSON.stringify({status:next})}); await load("users"); setMessage("وضعیت کاربر با موفقیت به‌روزرسانی شد."); }
    catch(e){setMessage(e instanceof Error?e.message:"عملیات ناموفق بود.")}
    finally{setBusy(false)}
  }
  const nav:[Tab,string,string][]=[["overview","▦","نمای کلی"],["users","♙","کاربران"],["projects","▤","پروژه‌ها"],["finance","◈","پرداخت و امانت"]];
  return <main className="admin-shell" dir="rtl">
    <aside className="admin-sidebar"><a className="admin-brand" href="/"> <b>ک</b><span>کارینو<small>مدیریت سامانه</small></span></a><div className="admin-nav-label">بخش مدیریت</div>{nav.map(([id,icon,label])=><button key={id} className={tab===id?"active":""} onClick={()=>setTab(id)}><i>{icon}</i>{label}</button>)}<a className="admin-side-link" href="/admin/support">پشتیبانی و اختلاف‌ها</a><div className="admin-side-bottom"><span>ورود مدیر</span><b>{email||phone||"ایمیل/شماره ثبت نشده"}</b><a href="/">بازگشت به سایت ←</a></div></aside>
    <section className="admin-main"><header className="admin-header"><div><span className="admin-kicker">KARINO CONTROL CENTER</span><h1>{nav.find(x=>x[0]===tab)?.[2]}</h1><p>مدیریت و پایش بازار کارینو</p></div><div className="admin-avatar">م</div></header>
      {message&&<div className="admin-message">{message}<button onClick={()=>setMessage("")}>×</button></div>}
      {loading?<div className="admin-loading">در حال دریافت اطلاعات…</div>:<>
      {tab==="overview"&&stats&&<><div className="admin-stats">{[["کل کاربران",stats.users,"♙"],["کاربران فعال",stats.activeUsers,"✓"],["کل پروژه‌ها",stats.projects,"▤"],["پروژه‌های باز",stats.openProjects,"◷"],["در حال انجام",stats.activeProjects,"↗"],["اختلاف‌های باز",stats.disputedProjects,"!"],["کل امانت‌ها",stats.escrows,"◈"],["در انتظار پرداخت",stats.awaitingPayment,"◷"]].map(([label,value,icon])=><article key={String(label)}><span>{icon}</span><small>{label}</small><strong>{new Intl.NumberFormat("fa-IR").format(Number(value))}</strong></article>)}</div><div className="admin-panel"><div className="admin-panel-head"><h2>گزارش پرداخت‌ها</h2><span>مبالغ به تومان</span></div><div className="admin-finance-highlight"><div><small>مجموع پرداخت‌های تأییدشده</small><strong>{money(stats.paidAmountRial)}</strong></div><div><small>تعداد پرداخت موفق</small><strong>{new Intl.NumberFormat("fa-IR").format(stats.paidPayments)}</strong></div><div><small>کل درخواست‌های پرداخت</small><strong>{new Intl.NumberFormat("fa-IR").format(stats.payments)}</strong></div><div><small>کارمزد ثبت‌شده در امانت‌ها</small><strong>{money(stats.platformFeeRial)}</strong></div></div></div></>}
      {tab==="users"&&<div className="admin-panel"><div className="admin-panel-head"><h2>مدیریت کاربران</h2><span>حداکثر ۱۰۰ کاربر تازه</span></div><form className="admin-search" onSubmit={e=>{e.preventDefault();void load("users")}}><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="جست‌وجو با ایمیل، شماره یا نام کاربر"/><button>جست‌وجو</button></form><div className="admin-table-wrap"><table><thead><tr><th>کاربر</th><th>نقش</th><th>وضعیت</th><th>پروژه / پیشنهاد</th><th>تاریخ عضویت</th><th>عملیات</th></tr></thead><tbody>{users.map(u=><tr key={u.id}><td><b>{u.profile?.displayName||"بدون نام"}</b><small>{u.email||u.phone||"ایمیل/شماره ثبت نشده"}</small></td><td>{u.role==="ADMIN"?"مدیر":u.role==="CLIENT"?"کارفرما":"متخصص"}</td><td><em className={`state ${u.status.toLowerCase()}`}>{statusLabel[u.status]||u.status}</em></td><td>{u._count.projects} / {u._count.offers}</td><td>{date(u.createdAt)}</td><td>{u.role!=="ADMIN"&&u.status!=="PENDING"?<button className="admin-action" disabled={busy} onClick={()=>void changeStatus(u)}>{u.status==="ACTIVE"?"تعلیق":"فعال‌سازی"}</button>:<span className="admin-muted">—</span>}</td></tr>)}</tbody></table>{users.length===0&&<div className="admin-empty">کاربری پیدا نشد.</div>}</div></div>}
      {tab==="projects"&&<div className="admin-panel"><div className="admin-panel-head"><h2>پروژه‌های ثبت‌شده و اختلاف‌ها</h2><select className="admin-filter" value={projectStatus} onChange={e=>setProjectStatus(e.target.value)}><option value="">همه وضعیت‌ها</option><option value="OPEN">پروژه‌های باز</option><option value="IN_PROGRESS">در حال انجام</option><option value="DISPUTED">دارای اختلاف</option><option value="COMPLETED">تکمیل‌شده</option><option value="CANCELLED">لغوشده</option></select></div><div className="admin-table-wrap"><table><thead><tr><th>عنوان پروژه</th><th>کارفرما</th><th>دسته</th><th>بودجه</th><th>پیشنهادها</th><th>وضعیت</th><th>تاریخ</th></tr></thead><tbody>{projects.map(p=><tr key={p.id}><td><b>{p.title}</b><small>{p.id.slice(0,10)}</small></td><td>{p.client.profile?.displayName||p.client.email||p.client.phone||"کارفرمای کارینو"}</td><td>{p.category}</td><td>{money(p.budgetMinRial)} تا {money(p.budgetMaxRial)}</td><td>{p._count.offers}</td><td><em className="state">{statusLabel[p.status]||p.status}</em></td><td>{date(p.createdAt)}</td></tr>)}</tbody></table>{projects.length===0&&<div className="admin-empty">پروژه‌ای ثبت نشده است.</div>}</div></div>}
      {tab==="finance"&&<><div className="admin-panel"><div className="admin-panel-head"><h2>وضعیت امانت‌ها</h2><span>اطلاعات فقط خواندنی</span></div><div className="admin-table-wrap"><table><thead><tr><th>پروژه</th><th>شناسه امانت</th><th>مبلغ</th><th>کارمزد ثبت‌شده</th><th>وضعیت</th><th>درگاه</th><th>تاریخ</th></tr></thead><tbody>{escrows.map(e=><tr key={e.id}><td>{e.projectTitle}</td><td>{e.id.slice(0,10)}</td><td>{money(e.amountRial)}</td><td>{money(e.platformFeeRial)}</td><td><em className="state">{statusLabel[e.status]||e.status}</em></td><td>{e.provider||"—"}</td><td>{date(e.createdAt)}</td></tr>)}</tbody></table>{escrows.length===0&&<div className="admin-empty">رکورد امانتی وجود ندارد.</div>}</div></div><div className="admin-panel"><div className="admin-panel-head"><h2>تراکنش‌های درگاه</h2><span>۱۰۰ تراکنش تازه</span></div><div className="admin-table-wrap"><table><thead><tr><th>پروژه</th><th>شناسه</th><th>مبلغ</th><th>وضعیت</th><th>کد پیگیری</th><th>درگاه</th><th>تاریخ</th></tr></thead><tbody>{payments.map(p=><tr key={p.id}><td>{p.projectTitle}</td><td>{p.id.slice(0,10)}</td><td>{money(p.amountRial)}</td><td><em className="state">{statusLabel[p.status]||p.status}</em></td><td>{p.referenceId||"—"}</td><td>{p.provider||"—"}</td><td>{date(p.createdAt)}</td></tr>)}</tbody></table>{payments.length===0&&<div className="admin-empty">تراکنشی ثبت نشده است.</div>}</div></div><p className="admin-warning">این بخش صرفاً برای پایش است؛ آزادسازی وجه، بازپرداخت و تغییر موجودی از پنل انجام نمی‌شود.</p></>}
      </>}
      <footer className="admin-footer">کارینو · نسخه مدیریتی ۰.۷ <span>دسترسی محدود به مدیران سامانه</span></footer>
    </section>
  </main>;
}
