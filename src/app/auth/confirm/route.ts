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
 const supabase=await db();
 let error:unknown=null;
 if(code){
  const result=await supabase.auth.exchangeCodeForSession(code);
  error=result.error;
 }else if(tokenHash&&rawType&&allowedTypes.includes(rawType as AllowedType)){
  const result=await supabase.auth.verifyOtp({token_hash:tokenHash,type:rawType as AllowedType});
  error=result.error;
 }else{
  const accessToken=url.hash.slice(1);
  if(accessToken){
   const params=new URLSearchParams(accessToken);
   const at=params.get("access_token"),rt=params.get("refresh_token");
   if(at&&rt){
    const result=await supabase.auth.setSession({access_token:at,refresh_token:rt});
    error=result.error;
   }
  }else{
   error=new Error("El enlace no contiene un código de confirmación válido.");
  }
 }
 if(error)return NextResponse.redirect(new URL("/login?error=enlace",url.origin));
 return NextResponse.redirect(new URL(next,url.origin));
}
