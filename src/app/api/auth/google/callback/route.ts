import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createRemoteJWKSet, jwtVerify, SignJWT } from "jose";
import { hash } from "bcryptjs";
import { db } from "@/lib/db";

const googleKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const clearCookie = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", maxAge: 0 };

function finish(req: NextRequest, path: string, sessionToken?: string) {
  const response = NextResponse.redirect(new URL(path, req.nextUrl.origin));
  if (sessionToken) response.cookies.set("karino_session", sessionToken, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 7 });
  for (const name of ["karino_google_state", "karino_google_nonce", "karino_google_role", "karino_google_next"]) response.cookies.set(name, "", clearCookie);
  return response;
}

export async function GET(req: NextRequest) {
  const fail = (reason: string) => finish(req, `/account?mode=login&google_error=${encodeURIComponent(reason)}`);
  try {
    const code = req.nextUrl.searchParams.get("code");
    const state = req.nextUrl.searchParams.get("state");
    const savedState = req.cookies.get("karino_google_state")?.value;
    const nonce = req.cookies.get("karino_google_nonce")?.value;
    if (!code || !state || !savedState || state !== savedState || !nonce) return fail("درخواست ورود معتبر نیست؛ دوباره تلاش کنید.");

    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    if (!clientId || !clientSecret) return fail("ورود با گوگل هنوز پیکربندی نشده است.");

    const baseUrl = process.env.APP_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;
    const redirectUri = new URL("/api/auth/google/callback", baseUrl).toString();
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri, grant_type: "authorization_code" }),
      cache: "no-store",
    });
    if (!tokenResponse.ok) return fail("تأیید حساب گوگل انجام نشد؛ دوباره تلاش کنید.");
    const tokens = await tokenResponse.json() as { id_token?: string };
    if (!tokens.id_token) return fail("گوگل پاسخ معتبر برای شناسایی حساب نفرستاد.");

    const { payload } = await jwtVerify(tokens.id_token, googleKeys, {
      issuer: ["https://accounts.google.com", "accounts.google.com"],
      audience: clientId,
      algorithms: ["RS256"],
    });
    const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
    const subject = typeof payload.sub === "string" ? payload.sub : "";
    const verified = payload.email_verified === true;
    if (!subject || !email || !verified || payload.nonce !== nonce) return fail("حساب گوگل یا نشانی ایمیل آن تأیید نشد.");

    let user = await db.user.findUnique({ where: { email } });
    if (user) {
      // Never silently attach Google to an existing account whose email ownership was not verified in Karino.
      if (!user.emailVerifiedAt || user.status !== "ACTIVE") return fail("برای پیوند این ایمیل با حساب پیشین، ابتدا از روش ورود و تأیید ایمیل کارینو استفاده کنید.");
    } else {
      const role = req.cookies.get("karino_google_role")?.value === "CLIENT" ? "CLIENT" : "FREELANCER";
      const displayName = typeof payload.name === "string" ? payload.name.slice(0, 60) : null;
      const avatarUrl = typeof payload.picture === "string" && payload.picture.startsWith("https://") ? payload.picture : null;
      const passwordHash = await hash(randomBytes(48).toString("hex"), 12);
      user = await db.user.create({
        data: {
          email,
          emailVerifiedAt: new Date(),
          passwordHash,
          role,
          status: "ACTIVE",
          profile: { create: { displayName, avatarUrl } },
          wallet: { create: {} },
        },
      });
    }

    const authSecret = process.env.AUTH_SECRET;
    if (!authSecret || authSecret.length < 32) return fail("تنظیم امنیتی ورود کامل نیست؛ با پشتیبانی تماس بگیرید.");
    const sessionToken = await new SignJWT({ sub: user.id }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("7d").sign(new TextEncoder().encode(authSecret));
    const requestedNext = req.cookies.get("karino_google_next")?.value || "/account";
    const next = requestedNext.startsWith("/") && !requestedNext.startsWith("//") && !requestedNext.includes("\\\\") ? requestedNext : "/account";
    return finish(req, next, sessionToken);
  } catch {
    return fail("ورود با گوگل ناموفق بود؛ کمی بعد دوباره تلاش کنید.");
  }
}
