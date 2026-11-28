import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
const schema = z.object({ displayName: z.string().trim().min(2).max(60), city: z.string().trim().max(60).optional().default(""), bio: z.string().trim().max(2000).optional().default(""), skills: z.array(z.string().trim().min(1).max(40)).max(20).default([]) });
export async function GET() { const user = await currentUser(); if (!user) return jsonError("ابتدا وارد حساب شوید.",401); const profile = await db.profile.findUnique({ where: { userId: user.id } }); return NextResponse.json({ profile }); }
export async function PATCH(req: NextRequest) { const user = await currentUser(); if (!user) return jsonError("ابتدا وارد حساب شوید.",401); const parsed = schema.safeParse(await req.json().catch(()=>null)); if (!parsed.success) return jsonError("اطلاعات نمایه معتبر نیست."); const profile = await db.profile.upsert({ where:{userId:user.id}, create:{userId:user.id,...parsed.data}, update:parsed.data }); return NextResponse.json({profile}); }
