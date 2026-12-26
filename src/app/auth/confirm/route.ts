import {NextRequest,NextResponse} from "next/server";
import {db} from "@/lib/supabase";

const allowedTypes=["signup","invite","magiclink","recovery","email_change","email"] as const;
type AllowedType=typeof allowedTypes[number];

export async function GET(request:NextRequest){
 const url=new URL(request.url);
 const rawNext=url.searchParams.get("next")??"/";
 const next=rawNext.startsWith("/")&&!rawNext.startsWith("//")?rawNext:"/";
 const code=url.searchParams.get("code");
 const tokenHash=url.searchParams.get("token_hash");
 const rawType=url.searchParams.get("type");
 if(!code&&!(tokenHash&&rawType&&allowedTypes.includes(rawType as AllowedType))){
  return NextResponse.redirect(new URL("/login?error=enlace",url.origin));
 }
 const supabase=await db();
 const {error}=code
  ? await supabase.auth.exchangeCodeForSession(code)
  : await supabase.auth.verifyOtp({token_hash:tokenHash!,type:rawType as AllowedType});
 if(error)return NextResponse.redirect(new URL("/login?error=enlace",url.origin));
 return NextResponse.redirect(new URL(next,url.origin));
}
