import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

const cookieOptions = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", maxAge: 600 };

export async function GET(req: NextRequest) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) return NextResponse.json({ error: "ورود با گوگل هنوز پیکربندی نشده است." }, { status: 503 });

  const state = randomBytes(32).toString("base64url");
  const nonce = randomBytes(32).toString("base64url");
  const role = req.nextUrl.searchParams.get("role") === "CLIENT" ? "CLIENT" : "FREELANCER";
  const requestedNext = req.nextUrl.searchParams.get("next") || "/account";
  let next = "/account";
  if (requestedNext.startsWith("/") && !requestedNext.startsWith("//") && !requestedNext.includes("\\\\")) next = requestedNext;

  const baseUrl = process.env.APP_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;
  const redirectUri = new URL("/api/auth/google/callback", baseUrl).toString();
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    nonce,
    prompt: "select_account",
  }).toString();

  const response = NextResponse.redirect(url);
  response.cookies.set("karino_google_state", state, cookieOptions);
  response.cookies.set("karino_google_nonce", nonce, cookieOptions);
  response.cookies.set("karino_google_role", role, cookieOptions);
  response.cookies.set("karino_google_next", next, cookieOptions);
  return response;
}
