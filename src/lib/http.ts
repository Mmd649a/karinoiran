import { NextResponse } from "next/server";
export function jsonError(message: string, status = 400) { return NextResponse.json({ error: message }, { status }); }
export function toSafeUser(user: { id: string; phone?: string | null; email?: string | null; role: string; status: string }) { return { id: user.id, phone: user.phone ?? null, email: user.email ?? null, role: user.role, status: user.status }; }
