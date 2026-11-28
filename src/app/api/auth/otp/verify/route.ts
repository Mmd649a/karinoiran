import {NextResponse} from "next/server";
export async function POST(){return NextResponse.json({error:"Phone login is no longer supported. Use email verification."},{status:410})}
