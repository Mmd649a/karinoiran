import { createHash, randomInt } from "node:crypto";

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

async function sendWithBrevo(to: string, code: string): Promise<void> {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  const senderEmail = process.env.BREVO_SENDER_EMAIL?.trim();
  const senderName = process.env.BREVO_SENDER_NAME?.trim() || "Karino";

  if (!apiKey || !senderEmail || !/^[^\\s@<>]+@[^\\s@<>]+\\.[^\\s@<>]+$/.test(senderEmail)) {
    throw new Error("BREVO_EMAIL_NOT_CONFIGURED");
  }

  const { text, html } = makeEmailBody(code);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "accept": "application/json",
        "api-key": apiKey,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        sender: { name: senderName, email: senderEmail },
        to: [{ email: to }],
        subject: "کد تأیید کارینو",
        textContent: text,
        htmlContent: html,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      // Do not include credentials or full provider response in logs/errors.
      throw new Error(`BREVO_SEND_FAILED_${response.status}: ${detail.slice(0, 300)}`);
    }
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("BREVO_REQUEST_TIMEOUT");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export async function deliverEmailCode(email: string, code: string) {
  if (emailTestMode()) return "test" as const;
  await sendWithBrevo(email, code);
  return "email" as const;
}

export function newEmailCode() {
  return String(randomInt(100000, 1000000));
}
