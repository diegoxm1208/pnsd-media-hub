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
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return response(405, { error: "Método no permitido." });

  try {
    const url = Deno.env.get("SUPABASE_URL") ?? "";
    const secretKey = getSecretKey();
    if (!url || !secretKey) return response(500, { error: "El servicio de cuentas no está configurado." });

    const body = await req.json();
    const profileId = String(body.profile_id ?? "");
    const username = String(body.username ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const activationCode = String(body.activation_code ?? "").trim();

    if (!/^[0-9a-f-]{36}$/i.test(profileId)) return response(400, { error: "Selecciona tu perfil." });
    if (!/^[a-z0-9][a-z0-9._-]{2,23}$/.test(username)) return response(400, { error: "El usuario debe tener entre 3 y 24 caracteres: letras, números, punto, guion o guion bajo." });
    if (password.length < 10) return response(400, { error: "La contraseña debe tener al menos 10 caracteres." });

    const admin = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    const ipHash = await hash(ip);
    const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { count } = await admin.from("account_registration_attempts").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("attempted_at", since);
    if ((count ?? 0) >= 20) return response(429, { error: "Se alcanzó el límite de registros desde esta conexión. Inténtalo más tarde." });
    const { error: attemptError } = await admin.from("account_registration_attempts").insert({ ip_hash: ipHash });
    if (attemptError) return response(500, { error: "No pudimos validar el registro." });

    const [{ data: profile, error: profileError }, { data: usedProfile }, { data: profileRoles, error: profileRolesError }, { data: superAdminRole, error: superAdminRoleError }] = await Promise.all([
      admin.from("profiles").select("id,status,user_id,username,email,activation_code_hash,activation_code_expires_at").eq("id", profileId).maybeSingle(),
      admin.from("profiles").select("id").ilike("username", username).maybeSingle(),
      admin.from("user_role_assignments").select("role_id").eq("profile_id", profileId),
      admin.from("roles").select("id").eq("name", "Superadministrador").limit(1).maybeSingle(),
    ]);

    if (profileError || !profile || !["invitado", "activo", "inactivo"].includes(profile.status)) {
      return response(409, { error: "Este perfil no está disponible. Comprueba que seleccionaste tu nombre." });
    }

    if (profileRolesError || superAdminRoleError) {
      return response(500, { error: "No pudimos verificar los permisos del perfil." });
    }

    const assignedRoles = profileRoles ?? [];
    const hasAnyRole = assignedRoles.length > 0;
    const hasSuperAdminRole = Boolean(
      superAdminRole?.id && assignedRoles.some(role => role.role_id === superAdminRole.id)
    );

    // Identify this one protected profile by its immutable profile ID, then
    // independently verify its username and Superadministrador assignment.
    const isAdminReset = profile.id === "d2b954de-d6d4-4662-9229-94b4ce979d40";

    if (isAdminReset) {
      if (profile.username !== "admin" || !hasSuperAdminRole) {
        return response(403, { error: "No pudimos confirmar que este perfil conserve el rol Superadministrador. No se modificó ninguna cuenta." });
      }
      if (username !== "admin" || !/^\d{12}$/.test(activationCode)) {
        return response(403, { error: "Para recuperar el perfil administrador necesitas el código especial de un solo uso." });
      }
      const expectedHash = await hash(activationCode);
      const expiresAt = profile.activation_code_expires_at ? Date.parse(profile.activation_code_expires_at) : 0;
      if (!profile.activation_code_hash || profile.activation_code_hash !== expectedHash || !expiresAt || expiresAt < Date.now()) {
        return response(403, { error: "El código de recuperación no es válido o ya venció." });
      }
      if (usedProfile && usedProfile.id !== profileId) {
        return response(409, { error: "Ese nombre de usuario ya está ocupado." });
      }

      let accountEmail = profile.email ?? "";
      if (profile.user_id) {
        const { data: oldUser, error: oldUserError } = await admin.auth.admin.getUserById(profile.user_id);
        if (!oldUserError && oldUser.user?.email) accountEmail = oldUser.user.email;
        else if (oldUserError && oldUserError.status !== 404) {
          return response(500, { error: "No pudimos comprobar la cuenta anterior; no se eliminó." });
        }
      }
      if (!accountEmail || !accountEmail.includes("@")) {
        return response(500, { error: "No pudimos recuperar el correo de la cuenta anterior. No se eliminó el perfil ni sus permisos." });
      }

      const { error: saveEmailError } = await admin.from("profiles").update({ email: accountEmail }).eq("id", profileId);
      if (saveEmailError) return response(500, { error: "No pudimos preparar el perfil para el cambio de cuenta." });

      if (profile.user_id) {
        const { data: oldUser, error: oldUserError } = await admin.auth.admin.getUserById(profile.user_id);
        if (!oldUserError && oldUser.user) {
          const { error: deleteError } = await admin.auth.admin.deleteUser(profile.user_id);
          if (deleteError) return response(500, { error: "Supabase no pudo eliminar la cuenta de acceso anterior. El perfil y sus permisos siguen intactos." });
        } else if (oldUserError && oldUserError.status !== 404) {
          return response(500, { error: "No pudimos verificar la cuenta anterior. El perfil y sus permisos siguen intactos." });
        }
        const { error: unlinkError } = await admin.from("profiles").update({ user_id: null }).eq("id", profileId).eq("user_id", profile.user_id);
        if (unlinkError) return response(500, { error: "La cuenta anterior fue procesada, pero no pudimos liberar el vínculo. Vuelve a enviar el mismo código." });
      }

      const { data: created, error: createError } = await admin.auth.admin.createUser({
        email: accountEmail,
        password,
        email_confirm: true,
        user_metadata: { username, profile_id: profileId },
      });
      if (createError || !created.user) {
        return response(409, { error: "No pudimos crear la nueva cuenta. El perfil y sus permisos se conservaron; vuelve a intentarlo con el mismo código." });
      }

      const { data: linked, error: linkError } = await admin.from("profiles").update({
        user_id: created.user.id,
        username,
        status: "activo",
        activation_code_hash: null,
        activation_code_expires_at: null,
        updated_at: new Date().toISOString(),
      }).eq("id", profileId).is("user_id", null).eq("activation_code_hash", expectedHash).select("id").maybeSingle();

      if (linkError || !linked) {
        await admin.auth.admin.deleteUser(created.user.id);
        return response(409, { error: "No se pudo completar el vínculo. El perfil y sus permisos permanecen guardados; usa el mismo código para reintentar." });
      }

      return response(200, {
        ok: true,
        username,
        email: accountEmail,
        message: "Cuenta nueva creada. El perfil y todos sus permisos administrativos se conservaron.",
      });
    }

    if (profile.user_id || profile.username) {
      return response(409, { error: "Este perfil ya tiene una cuenta o no está disponible. Comprueba que seleccionaste tu nombre." });
    }
    if (hasAnyRole) {
      return response(403, { error: "Este perfil tiene permisos asignados y debe ser vinculado por administración." });
    }
    if (usedProfile) return response(409, { error: "Ese nombre de usuario ya está ocupado. Prueba con otro." });

    const email = username + "@accounts.pnsd.invalid";
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email, password, email_confirm: true, user_metadata: { username },
    });
    if (createError || !created.user) {
      return response(409, { error: "No se pudo crear el usuario. Puede que ese nombre ya esté ocupado." });
    }

    const { data: linked, error: linkError } = await admin.from("profiles").update({
      user_id: created.user.id,
      username,
      status: "activo",
      activation_code_hash: null,
      activation_code_expires_at: null,
      updated_at: new Date().toISOString(),
    }).eq("id", profileId).is("user_id", null).is("username", null).select("id").maybeSingle();

    if (linkError || !linked) {
      await admin.auth.admin.deleteUser(created.user.id);
      return response(409, { error: "Ese perfil ya fue vinculado. Selecciona tu perfil correcto o entra con tu cuenta existente." });
    }

    return response(200, { ok: true, username, email, message: "Cuenta creada y perfil vinculado. Entrando a tu espacio…" });
  } catch {
    return response(500, { error: "No se pudo completar el registro. Inténtalo nuevamente." });
  }
});
