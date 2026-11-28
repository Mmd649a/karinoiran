const sandbox = process.env.ZARINPAL_SANDBOX === "true";
export const zarinpalRequestUrl = `${sandbox ? "https://sandbox.zarinpal.com" : "https://api.zarinpal.com"}/pg/v4/payment/request.json`;
export const zarinpalVerifyUrl = `${sandbox ? "https://sandbox.zarinpal.com" : "https://api.zarinpal.com"}/pg/v4/payment/verify.json`;
export const zarinpalStartPayUrl = `${sandbox ? "https://sandbox.zarinpal.com" : "https://www.zarinpal.com"}/pg/StartPay/`;

export function zarinpalConfig() {
  const merchantId = process.env.ZARINPAL_MERCHANT_ID;
  const appUrl = process.env.APP_BASE_URL?.replace(/\/$/, "");
  if (!merchantId) throw new Error("ZARINPAL_MERCHANT_ID تنظیم نشده است.");
  if (!appUrl) throw new Error("APP_BASE_URL تنظیم نشده است.");
  if (process.env.NODE_ENV === "production" && !appUrl.startsWith("https://")) {
    throw new Error("APP_BASE_URL در محیط انتشار باید HTTPS باشد.");
  }
  return { merchantId, appUrl };
}
