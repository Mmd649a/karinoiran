import { NextRequest, NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { db } from "@/lib/db";
import { registerSchema } from "@/lib/validation";
import { jsonError } from "@/lib/http";
export async function POST(req:NextRequest){const parsed=registerSchema.safeParse(await req.json().catch(()=>null));if(!parsed.success)return jsonError("اطلاعات ورودی معتبر نیست.");const {email,password,role}=parsed.data;const passwordHash=await hash(password,12);try{const user=await db.user.create({data:{email,phone:null,passwordHash,role,status:"PENDING",profile:{create:{}},wallet:{create:{}}},select:{id:true,email:true,phone:true,role:true,status:true}});return NextResponse.json({user,message:"حساب ساخته شد؛ برای فعال‌سازی کد ایمیل درخواست کنید."},{status:201})}catch(error){if((error as {code?:string})?.code==="P2002")return jsonError("ثبت‌نام انجام نشد. اگر حساب دارید وارد شوید.",409);return jsonError("ساخت حساب انجام نشد. دوباره تلاش کنید.",500)}}
