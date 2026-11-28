import { NextRequest, NextResponse } from "next/server";
import { compare } from "bcryptjs";
import { db } from "@/lib/db";
import { jsonError } from "@/lib/http";
import { loginSchema } from "@/lib/validation";
import { deliverEmailCode, emailCodeHash, emailTestMode, newEmailCode } from "../email/email";
export async function POST(req: NextRequest) {
 const parsed=loginSchema.safeParse(await req.json().catch(()=>null)); if(!parsed.success)return jsonError("ایمیل یا گذرواژه درست نیست.",400);
 const {email,password}=parsed.data; const user=await db.user.findUnique({where:{email}});
 if(!user||!(await compare(password,user.passwordHash)))return jsonError("ایمیل یا گذرواژه درست نیست.",401);
 if(user.status!=="ACTIVE"||!user.emailVerifiedAt)return jsonError("این حساب برای ورود ایمیلی فعال نیست.",403);
 if(await db.emailVerification.count({where:{email,purpose:"LOGIN",createdAt:{gte:new Date(Date.now()-600000)}}})>=3)return jsonError("درخواست کد بیش از اندازه بوده؛ بعداً تلاش کنید.",429);
 const code=newEmailCode(); const record=await db.emailVerification.create({data:{email,purpose:"LOGIN",codeHash:emailCodeHash(code),expiresAt:new Date(Date.now()+300000)}});
 try{await deliverEmailCode(email,code)}catch{await db.emailVerification.updateMany({where:{id:record.id,usedAt:null},data:{usedAt:new Date()}});return jsonError("ارسال کد انجام نشد؛ کمی بعد دوباره تلاش کنید.",503)}
 return NextResponse.json({challenge:true,email,...(emailTestMode()?{testCode:code}:{})});
}
