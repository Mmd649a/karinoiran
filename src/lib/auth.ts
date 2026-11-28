import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { db } from "@/lib/db";

const COOKIE = "karino_session";
function secret() {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 32) throw new Error("AUTH_SECRET باید حداقل ۳۲ نویسه امن داشته باشد.");
  return new TextEncoder().encode(value);
}
export async function createSession(userId: string) {
  const token = await new SignJWT({ sub: userId }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("7d").sign(secret());
  const jar = await cookies();
  jar.set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 7 });
}
export async function currentUser() {
  const jar = await cookies(); const token = jar.get(COOKIE)?.value; if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret()); if (!payload.sub) return null;
    const user = await db.user.findUnique({ where: { id: payload.sub }, select: { id: true, phone: true, email: true, role: true, status: true } });
    return user?.status === "ACTIVE" ? user : null;
  } catch { return null; }
}
