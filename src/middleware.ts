import { NextRequest, NextResponse } from "next/server";

const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

function isSameOrigin(request: NextRequest): boolean {
  const expectedHost = (request.headers.get("x-forwarded-host") || request.headers.get("host") || request.nextUrl.host).split(",")[0].trim().toLowerCase();
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  const candidate = origin || referer;
  if (!candidate) return false;
  try {
    const parsed = new URL(candidate);
    if (parsed.host.toLowerCase() !== expectedHost) return false;
    if (process.env.NODE_ENV === "production" && parsed.protocol !== "https:") return false;
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  if (pathname.startsWith("/api/") && UNSAFE_METHODS.has(request.method)) {
    // The scheduled job uses a high-entropy Bearer secret instead of a browser session.
    if (pathname !== "/api/cron/auto-release" && !isSameOrigin(request)) {
      const response = NextResponse.json({ error: "درخواست از مبدأ معتبر ارسال نشده است." }, { status: 403 });
      for (const [key, value] of Object.entries(SECURITY_HEADERS)) response.headers.set(key, value);
      return response;
    }
  }

  const response = NextResponse.next();
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) response.headers.set(key, value);
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
