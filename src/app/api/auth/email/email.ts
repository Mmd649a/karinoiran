import { createHash, randomInt } from "node:crypto";
import nodemailer from "nodemailer";

export const emailCodeHash = (code: string) =>
  createHash("sha256").update(`${code}:${process.env.AUTH_SECRET ?? ""}`).digest("hex");

export const emailTestMode = () =>
  process.env.NODE_ENV !== "production" && process.env.EMAIL_TEST_MODE === "true";

function makeEmailBody(code: string) {
  const safeCode = code.replace(/[&<>"']/g, "");
  const text = `کد تأیید کارینو: ${safeCode}\nاین کد تا ۵ دقیقه معتبر است. اگر شما درخواست ورود نداده‌اید، این پیام را نادیده بگیرید.`;
  const html = `<div dir="rtl" lang="fa" style="font-family:Arial,sans-serif;line-height:1.9;color:#17202a"><h2>کد تأیید کارینو</h2><p>برای تکمیل ورود یا ثبت‌نام، این کد را وارد کنید:</p><p style="font-size:28px;font-weight:bold;letter-spacing:5px">${safeCode}</p><p>این کد تا ۵ دقیقه معتبر است. اگر شما درخواست ورود نداده‌اید، این پیام را نادیده بگیرید.</p></div>`;
  return { text, html };
}

async function sendWithGmail(to: string, code: string): Promise<void> {
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_APP_PASSWORD?.replace(/\s/g, "");
  const port = Number(process.env.SMTP_PORT || 587);
  if (!user || !pass || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(user) || ![465, 587].includes(port)) {
    throw new Error("SMTP_EMAIL_NOT_CONFIGURED");
  }

  const { text, html } = makeEmailBody(code);
  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port,
    secure: port === 465,
    requireTLS: port === 587,
    auth: { user, pass },
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 20000,
  });
  await transporter.sendMail({
    from: { name: "Karino", address: user },
    to,
    subject: "کد تأیید کارینو",
    text,
    html,
  });
}

export async function deliverEmailCode(email: string, code: string) {
  if (emailTestMode()) return "test" as const;
  await sendWithGmail(email, code);
  return "email" as const;
}

export function newEmailCode() {
  return String(randomInt(100000, 1000000));
}
