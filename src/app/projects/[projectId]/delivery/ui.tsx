"use client";
import { useCallback, useEffect, useState } from "react";

type DeliveryFile = { id: string; originalName: string; mimeType: string; sizeBytes: number; sha256: string; createdAt: string };
type Delivery = { id: string; version: number; message: string; status: string; response: string | null; submittedAt: string; reviewDeadlineAt: string; reviewedAt: string | null; files: DeliveryFile[] };
type Data = { project: { id: string; title: string; status: string }; escrow: { status: string; amountRial: string; fundedAt: string | null } | null; deliveries: Delivery[]; viewerRole: "CLIENT" | "FREELANCER" | "ADMIN" };
const money = (value?: string) => value ? `${new Intl.NumberFormat("fa-IR").format(Number(value) / 10)} تومان` : "—";
const labels: Record<string, string> = { SUBMITTED: "در انتظار بررسی کارفرما", REVISION_REQUESTED: "نیازمند اصلاح", APPROVED: "تأیید شده" };

export default function DeliveryUI({ projectId }: { projectId: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [message, setMessage] = useState("");
  const [response, setResponse] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const load = useCallback(async () => {
    const res = await fetch(`/api/projects/${projectId}/delivery`, { cache: "no-store" });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "بارگذاری اطلاعات انجام نشد.");
    setData(json);
  }, [projectId]);
  useEffect(() => { load().catch(e => setNotice(e.message)); }, [load]);
  async function uploadFiles(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true); setNotice("");
    try {
      const form = new FormData();
      Array.from(files).forEach(file => form.append("files", file));
      const res = await fetch(`/api/projects/${projectId}/delivery/files`, { method: "POST", body: form });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "بارگذاری فایل انجام نشد.");
      setNotice(json.message || "فایل‌ها بارگذاری شدند."); await load();
    } catch (e) { setNotice(e instanceof Error ? e.message : "بارگذاری فایل انجام نشد."); }
    finally { setUploading(false); }
  }
  async function act(action: "SUBMIT" | "APPROVE" | "REVISION") {
    setBusy(true); setNotice("");
    try {
      const res = await fetch(`/api/projects/${projectId}/delivery`, { method: action === "SUBMIT" ? "POST" : "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(action === "SUBMIT" ? { message } : { action, response }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "درخواست انجام نشد.");
      setNotice(json.message || "انجام شد."); setMessage(""); setResponse(""); await load();
    } catch (e) { setNotice(e instanceof Error ? e.message : "خطای ناشناخته"); }
    finally { setBusy(false); }
  }
  if (!data) return <main className="container" style={{ padding: "48px 16px" }}><p>{notice || "در حال دریافت اطلاعات پروژه…"}</p></main>;
  const latest = data.deliveries[0];
  const isClient = data.viewerRole === "CLIENT";
  const isFreelancer = data.viewerRole === "FREELANCER";
  return <main className="container" style={{ maxWidth: 860, padding: "36px 16px 80px" }}>
    <a href="/" style={{ color: "var(--primary)", textDecoration: "none" }}>← بازگشت به کارینو</a>
    <h1 style={{ margin: "20px 0 8px", fontSize: 28 }}>تحویل و تأیید پروژه</h1>
    <h2 style={{ fontSize: 18, margin: "0 0 22px" }}>{data.project.title}</h2>
    <section className="card" style={{ padding: 20, marginBottom: 20 }}>
      <h3 style={{ marginTop: 0 }}>وضعیت وجه امانت</h3>
      <p>وضعیت: <strong>{data.escrow?.status === "FUNDED" ? "پرداخت و تأیید شده" : data.escrow?.status === "RELEASED" ? "آزاد شده" : data.escrow?.status === "DISPUTED" ? "در حال رسیدگی به اختلاف" : "در انتظار پرداخت"}</strong></p>
      <p>مبلغ امانت: <strong>{money(data.escrow?.amountRial)}</strong></p>
      {data.escrow?.status === "FUNDED" && <p style={{ color: "#16834a", marginBottom: 0 }}>مبلغ پیش از آغاز تحویل نزد سازوکار پرداخت پروژه تأیید شده است.</p>}
      {data.escrow?.status !== "FUNDED" && data.escrow?.status !== "RELEASED" && <p style={{ color: "#a35b00", marginBottom: 0 }}>ارسال تحویل نهایی تا زمان تأیید پرداخت کامل امکان‌پذیر نیست.</p>}
    </section>
    {notice && <div role="status" className="card" style={{ padding: 14, marginBottom: 18 }}>{notice}</div>}
    {isFreelancer && data.escrow?.status === "FUNDED" && data.project.status === "IN_PROGRESS" && <section className="card" style={{ padding: 20, marginBottom: 20 }}>
      <h3 style={{ marginTop: 0 }}>ثبت تحویل پروژه</h3>
      <p>ابتدا شرح تحویل را ثبت کن. پس از ثبت، می‌توانی فایل‌ها را در فضای خصوصی کارینو بارگذاری کنی؛ هر فایل حداکثر ۲۵ مگابایت است.</p>
      <textarea value={message} onChange={e => setMessage(e.target.value)} rows={6} maxLength={8000} placeholder="چه بخش‌هایی انجام شده و کارفرما چه چیزی را باید بررسی کند؟" style={{ width: "100%", padding: 12, borderRadius: 10, border: "1px solid var(--line)", background: "#fff", color: "inherit", resize: "vertical" }} />
      <button disabled={busy || message.trim().length < 20} onClick={() => act("SUBMIT")} className="btn primary" style={{ marginTop: 12 }}>ثبت تحویل برای کارفرما</button>
    </section>}
    {isFreelancer && latest?.status === "SUBMITTED" && data.escrow?.status === "FUNDED" && <section className="card" style={{ padding: 20, marginBottom: 20 }}>
      <h3 style={{ marginTop: 0 }}>بارگذاری فایل‌های تحویل</h3>
      <p>فایل‌ها خصوصی‌اند و فقط دو طرف پروژه و مدیر مجاز می‌توانند آن‌ها را دریافت کنند. نوع‌های مجاز: PDF، ZIP، DOCX، XLSX، PPTX، تصویر، TXT و CSV.</p>
      <input type="file" multiple accept=".pdf,.zip,.docx,.xlsx,.pptx,.png,.jpg,.jpeg,.gif,.txt,.csv" disabled={uploading} onChange={e => { uploadFiles(e.target.files); e.currentTarget.value = ""; }} />
      <small style={{ display: "block", color: "var(--muted)", marginTop: 8 }}>حداکثر ۵ فایل برای هر نسخهٔ تحویل؛ سقف هر فایل ۲۵ مگابایت.</small>
    </section>}
    {isClient && latest?.status === "SUBMITTED" && data.escrow?.status === "FUNDED" && <section className="card" style={{ padding: 20, marginBottom: 20 }}>
      <h3 style={{ marginTop: 0 }}>بررسی تحویل</h3>
      <p>اگر همه‌چیز درست است، تأیید کن تا مبلغ امانت به ماندهٔ داخلی فریلنسر افزوده شود. اگر نیاز به اصلاح دارد، دلیل را بنویس.</p>
      <textarea value={response} onChange={e => setResponse(e.target.value)} rows={3} maxLength={3000} placeholder="دلیل درخواست اصلاح (در صورت نیاز)" style={{ width: "100%", padding: 12, borderRadius: 10, border: "1px solid var(--line)", background: "#fff", color: "inherit", resize: "vertical" }} />
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 12 }}>
        <button disabled={busy} onClick={() => act("APPROVE")} className="btn primary">تأیید نهایی و آزادسازی وجه</button>
        <button disabled={busy || response.trim().length < 4} onClick={() => act("REVISION")} className="btn">درخواست اصلاح</button>
      </div>
    </section>}
    <section className="card" style={{ padding: 20 }}>
      <h3 style={{ marginTop: 0 }}>تاریخچهٔ تحویل‌ها</h3>
      {data.deliveries.length === 0 ? <p>هنوز تحویلی ثبت نشده است.</p> : data.deliveries.map(item => <article key={item.id} style={{ padding: "14px 0", borderBottom: "1px solid var(--border)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}><strong>نسخهٔ {item.version}</strong><span>{labels[item.status] || item.status}</span></div>
        <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.9 }}>{item.message}</p>
        {item.files?.length > 0 && <div style={{ margin: "12px 0", padding: 12, borderRadius: 10, background: "var(--surface, #f7f8fa)" }}>
          <strong>فایل‌های پیوست</strong>
          <ul style={{ marginBottom: 0, paddingInlineStart: 22 }}>{item.files.map(file => <li key={file.id} style={{ marginTop: 6 }}>
            <a href={`/api/delivery-files/${file.id}/download`} style={{ color: "var(--primary)" }}>{file.originalName}</a> <small style={{ color: "var(--muted)" }}>({(file.sizeBytes / 1024 / 1024).toFixed(2)} MB)</small>
          </li>)}</ul>
        </div>}
        {item.response && <p style={{ color: "var(--muted)" }}>پاسخ کارفرما: {item.response}</p>}
        <small style={{ color: "var(--muted)" }}>زمان ارسال: {new Date(item.submittedAt).toLocaleString("fa-IR")} · پایان مهلت بررسی: {new Date(item.reviewDeadlineAt).toLocaleString("fa-IR")}</small>
      </article>)}
    </section>
    <p style={{ marginTop: 18, color: "var(--muted)", lineHeight: 1.9, fontSize: 13 }}>اگر اختلاف باز ثبت شود، آزادسازی وجه متوقف می‌شود. بستن حساب کاربری نباید موجب حذف سوابق مالی یا آزاد شدن خودکار امانت شود. اعتبار داخلی کیف پول نیز تا زمان اتصال برداشت بانکی، به معنی واریز واقعی به حساب بانکی نیست.</p>
  </main>;
}
