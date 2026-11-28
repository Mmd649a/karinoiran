import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { jsonError, toSafeUser } from "@/lib/http";
import { emailVerifySchema } from "@/lib/validation";
import { emailCodeHash } from "../email";

export async function POST(req: NextRequest) {
  const parsed = emailVerifySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError("ایمیل یا کد واردشده معتبر نیست.");

  const { email, code, purpose } = parsed.data;
  const now = new Date();
  const record = await db.emailVerification.findFirst({
    where: { email, purpose, usedAt: null, expiresAt: { gt: now } },
    orderBy: { createdAt: "desc" },
  });
  if (!record) return jsonError("کد منقضی شده یا پیدا نشد. دوباره کد بگیرید.");
  if (record.attempts >= 5) return jsonError("تعداد تلاش بیش از حد است؛ کد تازه درخواست کنید.", 429);

  const expectedHash = emailCodeHash(code);
  if (record.codeHash !== expectedHash) {
    const attempt = await db.emailVerification.updateMany({
      where: { id: record.id, usedAt: null, expiresAt: { gt: new Date() }, attempts: { lt: 5 } },
      data: { attempts: { increment: 1 } },
    });
    return attempt.count === 1
      ? jsonError("کد تأیید درست نیست.")
      : jsonError("تعداد تلاش بیش از حد است؛ کد تازه درخواست کنید.", 429);
  }

  try {
    const user = await db.$transaction(async (tx) => {
      const consumed = await tx.emailVerification.updateMany({
        where: { id: record.id, codeHash: expectedHash, usedAt: null, expiresAt: { gt: new Date() }, attempts: { lt: 5 } },
        data: { usedAt: new Date() },
      });
      if (consumed.count !== 1) throw new Error("EMAIL_CODE_ALREADY_USED");

      const current = await tx.user.findUnique({ where: { email } });
      if (!current || current.status === "SUSPENDED") throw new Error("ACCOUNT_UNAVAILABLE");
      if (purpose === "REGISTER") {
        if (current.status !== "PENDING" || current.emailVerifiedAt) throw new Error("REGISTRATION_NOT_PENDING");
        await tx.user.update({ where: { id: current.id }, data: { status: "ACTIVE", emailVerifiedAt: new Date() } });
      } else if (current.status !== "ACTIVE" || !current.emailVerifiedAt) {
        throw new Error("LOGIN_NOT_ALLOWED");
      }

      return tx.user.findUniqueOrThrow({
        where: { id: current.id },
        select: { id: true, email: true, phone: true, role: true, status: true },
      });
    });

    // The verified registration code completes account activation and signs in the new user.
    await createSession(user.id);
    return NextResponse.json({
      user: toSafeUser(user),
      message: purpose === "REGISTER" ? "ایمیل تأیید شد و حساب فعال است." : "ورود موفق بود.",
    });
  } catch {
    return jsonError("کد منقضی شده یا قبلاً استفاده شده است؛ دوباره کد بگیرید.", 409);
  }
}
