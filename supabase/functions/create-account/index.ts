import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function response(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

function getSecretKey() {
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (raw) {
    try {
      const keys = JSON.parse(raw);
      if (typeof keys.default === "string") return keys.default;
    } catch {}
  }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}

async function hash(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map(x => x.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", {headers:cors});
  if (req.method !== "POST") return response(405, {error:"Método no permitido."});

  try {
    const url = Deno.env.get("SUPABASE_URL") ?? "";
    const secretKey = getSecretKey();
    if (!url || !secretKey) return response(500, {error:"El servicio de cuentas no está configurado."});

    const body = await req.json();
    const profileId = String(body.profile_id ?? "");
    const username = String(body.username ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const activationCode = String(body.activation_code ?? "").trim().toUpperCase();
    if (!/^[0-9a-f-]{36}$/i.test(profileId)) return response(400, {error:"Selecciona un perfil válido."});
    if (!/^[a-z0-9][a-z0-9._-]{2,23}$/.test(username)) return response(400, {error:"El usuario debe tener entre 3 y 24 caracteres: letras, números, punto, guion o guion bajo."});
    if (password.length < 10) return response(400, {error:"La contraseña debe tener al menos 10 caracteres."});

    if (!/^PNSD-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}$/.test(activationCode)) return response(400, {error:"Introduce el código de activación entregado por administración."});
    const activationCodeHash = await hash(activationCode);

    const admin = createClient(url, secretKey, {auth:{persistSession:false,autoRefreshToken:false}});
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    const ipHash = await hash(ip);
    const since = new Date(Date.now()-60*60*1000).toISOString();
    const {count}=await admin.from("account_registration_attempts").select("id",{count:"exact",head:true}).eq("ip_hash",ipHash).gte("attempted_at",since);
    if ((count??0)>=5) return response(429,{error:"Se alcanzó el límite de registros desde esta conexión. Inténtalo más tarde."});
    const {error:attemptError}=await admin.from("account_registration_attempts").insert({ip_hash:ipHash});
    if (attemptError) return response(500,{error:"No pudimos validar el registro."});

    const [{data:profile,error:profileError},{data:usedProfile},{data:usedRequest}] = await Promise.all([
      admin.from("profiles").select("id,status,user_id,username,activation_code_hash,activation_code_expires_at").eq("id",profileId).maybeSingle(),
      admin.from("profiles").select("id").ilike("username",username).maybeSingle(),
      admin.from("profile_link_requests").select("id").ilike("requester_username",username).maybeSingle(),
    ]);
    if(profileError||!profile||profile.user_id||profile.username||!["invitado","activo","inactivo"].includes(profile.status)){
      return response(400,{error:"Este perfil no está disponible para crear acceso. Contacta a administración."});
    }
    if(usedProfile||usedRequest)return response(409,{error:"Ese nombre de usuario ya está ocupado. Prueba con otro."});
    if(profile.activation_code_hash!==activationCodeHash||!profile.activation_code_expires_at||new Date(profile.activation_code_expires_at).getTime()<=Date.now()) return response(403,{error:"El código de activación no es válido o ya venció. Pide uno nuevo a administración."});

    const email=username+"@accounts.pnsd.invalid";
    const {data:created,error:createError}=await admin.auth.admin.createUser({
      email,password,email_confirm:true,user_metadata:{username}
    });
    if(createError||!created.user)return response(409,{error:"No se pudo crear el acceso. Ese usuario puede estar ocupado; prueba con otro."});

    const {data:linked,error:linkError}=await admin.from("profiles").update({
      user_id:created.user.id,username,status:"activo",activation_code_hash:null,
      activation_code_expires_at:null,updated_at:new Date().toISOString()
    }).eq("id",profileId).is("user_id",null).eq("activation_code_hash",activationCodeHash)
      .gt("activation_code_expires_at",new Date().toISOString()).select("id").maybeSingle();
    if(linkError||!linked){
      await admin.auth.admin.deleteUser(created.user.id);
      return response(409,{error:"No se pudo vincular automáticamente. El código puede haberse utilizado o el perfil ya tiene una cuenta."});
    }
    return response(200,{ok:true,username,message:"Cuenta creada y perfil vinculado automáticamente. Ya puedes completar tu información."});
  } catch {
    return response(500,{error:"No se pudo completar el registro. Inténtalo nuevamente."});
  }
});
