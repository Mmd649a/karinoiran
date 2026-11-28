import { NextResponse } from "next/server";
import { cookies } from "next/headers";
export async function POST() { const jar = await cookies(); jar.delete("karino_session"); return NextResponse.json({ message: "از حساب خارج شدید." }); }
