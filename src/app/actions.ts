"use server";

import { revalidatePath } from "next/cache";

import { redirect } from "next/navigation";
import { db } from "@/lib/supabase";
import { MODULES } from "@/lib/modules";

async function currentUser() {
  const supabase = await db();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/login");
  return { supabase, user };
}

async function requirePermission(permission: string) {
  const { supabase } = await currentUser();
  if (permission === "member") {
    const { data, error } = await supabase.rpc("is_member");
    if (error || !data) redirect("/?error=sin-permiso");
    return supabase;
  }
  const { data, error } = await supabase.rpc("has_perm", { p: permission });
  if (error || !data) redirect("/?error=sin-permiso");
  return supabase;
}

export async function solicitarRecuperacion(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const at = email.indexOf("@");
  const dot = email.lastIndexOf(".");
  if (at < 1 || dot < at + 2 || dot === email.length - 1 || email.includes(" ")) {
    redirect("/recuperar-acceso?error=datos");
  }

  const supabase = await db();
  const { error } = await supabase.auth.resetPasswordForEmail(email);
  if (error) redirect("/recuperar-acceso?error=envio");

  // Avoid revealing whether an email is registered in the authentication system.
  redirect("/recuperar-acceso?sent=1");
}

export async function verificarCodigoRecuperacion(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const token = String(formData.get("token") ?? "").trim().replace(/\s/g, "");
  const at = email.indexOf("@");
  const dot = email.lastIndexOf(".");
  if (at < 1 || dot < at + 2 || dot === email.length - 1 || email.includes(" ") || !/^\d{6}$/.test(token)) {
    redirect("/recuperar-acceso?sent=1&error=codigo");
  }

  const supabase = await db();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: "recovery" });
  if (error) redirect("/recuperar-acceso?sent=1&error=codigo");

  redirect("/restablecer-contrasena");
}

export async function iniciarSesion(formData: FormData) {
  const identifier = String(formData.get("username") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/");
  if (!identifier || !password) redirect("/login?error=datos");

  const supabase = await db();
  // Map the public admin username to its original verified Supabase email.
  let email = identifier;
  if (!identifier.includes("@")) {
    if (!/^[a-z0-9][a-z0-9._-]{2,23}$/.test(identifier)) redirect("/login?error=datos");
    email = identifier === "admin"
      ? "diegoxm1208@gmail.com"
      : identifier + "@accounts.pnsd.invalid";
  }
  if (!email) redirect("/login?error=config");
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect("/login?error=credenciales");
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/";
  redirect(safeNext);
}

export async function cerrarSesion() {
  const { supabase } = await currentUser();
  await supabase.auth.signOut();
  redirect("/login");
}

function normalizeValue(value: FormDataEntryValue | null, type?: string): string | null {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  if (type === "url") {
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
      return parsed.toString();
    } catch {
      return null;
    }
  }
  if (type === "datetime-local") {
    const panamaLocal = raw.length === 16 ? `${raw}:00` : raw;
    const parsed = new Date(`${panamaLocal}-05:00`);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  }
  return raw;
}

export async function guardarRegistro(formData: FormData) {
  const moduleKey = String(formData.get("_module") ?? "");
  const id = String(formData.get("_id") ?? "");
  const config = MODULES[moduleKey];
  if (!config) redirect("/?error=modulo-invalido");

  const editPermission = config.table === "events"
    ? "member"
    : id
      ? config.table === "inbox_items"
        ? "inbox.administrar"
        : config.permission === "member"
          ? "operacion.administrar"
          : config.permission
      : config.permission;
  const supabase = await requirePermission(editPermission);
  const row: Record<string, any> = {};
  for (const field of config.fields) {
    const value = normalizeValue(formData.get(field.name), field.type);
    if (field.required && !value) redirect(`/m/${moduleKey}/${id || "nuevo"}?error=campos`);
    row[field.name] = value;
  }


  if (config.table === "publications") {
    const allowedTargets = ["Instagram Reels", "Facebook Reels", "TikTok", "YouTube Shorts"];
    const selectedTargets = formData.getAll("target_platforms").map(value => String(value)).filter(value => allowedTargets.includes(value));
    let editorial: Record<string, any> = {};
    const rawEditorial = String(formData.get("editorial_data_json") ?? "{}");
    try {
      const parsed = JSON.parse(rawEditorial);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) editorial = parsed as Record<string, any>;
    } catch {
      redirect("/m/" + moduleKey + "/" + (id || "nuevo") + "?error=ficha");
    }
    const value = (name: string) => String(formData.get(name) ?? "").trim();
    const lines = (name: string) => value(name).split(/\r?\n/).map(item => item.trim()).filter(Boolean);
    const sourceId = value("source_id");
    const hook = editorial.hook && typeof editorial.hook === "object" ? editorial.hook : {};
    const guion = editorial.guion && typeof editorial.guion === "object" ? editorial.guion : {};
    const cierre = editorial.cierre && typeof editorial.cierre === "object" ? editorial.cierre : {};
    editorial = {
      ...editorial,
      id: sourceId || editorial.id || null,
      fecha_publicacion_sugerida: value("editorial_fecha_sugerida") || null,
      categoria: value("editorial_categoria") || null,
      celebracion_o_referencia: value("editorial_celebracion") || null,
      concepto_creativo: value("editorial_concepto") || null,
      objetivo: value("editorial_objetivo") || null,
      duracion_objetivo: value("editorial_duracion") || null,
      formato: value("editorial_formato") || null,
      hook: {
        ...hook,
        visual: value("editorial_hook_visual") || null,
        hablado: value("editorial_hook_hablado") || null,
        texto_en_pantalla: value("editorial_hook_texto") || null,
        audio_y_sonido: value("editorial_hook_audio") || null
      },
      guion: {
        ...guion,
        voz_principal: value("editorial_guion_voz") || null,
        dialogo_completo: value("editorial_guion_dialogo") || null,
        indicacion_de_entrega: value("editorial_guion_entrega") || null
      },
      cierre: {
        ...cierre,
        dialogo: value("editorial_cierre_dialogo") || null,
        texto_final: value("editorial_cierre_texto") || null,
        llamado_a_la_accion: value("editorial_cierre_cta") || null
      },
      planos_y_montaje: lines("editorial_planos"),
      utileria: lines("editorial_utileria"),
      motion_graphics_opcionales: value("editorial_motion") || null,
      audio: value("editorial_audio") || null,
      subtitulos: value("editorial_subtitulos") || null,
      dificultad_de_produccion: value("editorial_dificultad") || null,
      notas_pastorales_y_de_verificacion: value("editorial_pastoral") || null
    };
    row.source_id = /^R\d{3}$/.test(sourceId) ? sourceId : null;
    row.target_platforms = selectedTargets;
    row.editorial_data = editorial;
    if (!row.publication_status) row.publication_status = "En preparación";
    if (!row.design_status) row.design_status = "Pendiente";
    if (!row.copy_status) row.copy_status = "Pendiente";
    if (!row.approval_status) row.approval_status = "Pendiente";
  }

  const titleField = row.name ?? row.title;
  if (!titleField) redirect(`/m/${moduleKey}/nuevo?error=campos`);

  const isTask = config.table === "tasks";
  const primaryAssigneeId = isTask ? String(formData.get("primary_assignee_id") ?? "").trim() : "";
  const collaboratorIds = isTask
    ? formData.getAll("collaborator_ids").map(value => String(value).trim()).filter(Boolean)
    : [];
  const assigneeIds = isTask
    ? Array.from(new Set([primaryAssigneeId, ...collaboratorIds].filter(Boolean))).slice(0, 50)
    : [];
  let previousAssigneeIds: string[] = [];
  let previousAssignmentRowIds: string[] = [];
  let currentProfileId: string | null = null;

  if (isTask) {
    if (id) {
      const [{ data: currentTask }, { data: currentAssignments }] = await Promise.all([
        supabase.from("tasks").select("owner_id").eq("id", id).maybeSingle(),
        supabase.from("task_assignments").select("profile_id").eq("task_id", id)
      ]);
      previousAssignmentRowIds = (currentAssignments ?? []).map(item => String(item.profile_id));
      previousAssigneeIds = Array.from(new Set([
        ...(currentTask?.owner_id ? [String(currentTask.owner_id)] : []),
        ...previousAssignmentRowIds
      ]));
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data: profile } = await supabase.from("profiles").select("id").eq("user_id", user.id).maybeSingle();
      currentProfileId = profile?.id ? String(profile.id) : null;
    }

    if (assigneeIds.length) {
      const { data: selectedProfiles, error: profilesError } = await supabase.from("profiles")
        .select("id,status").in("id", assigneeIds);
      const validIds = new Set((selectedProfiles ?? [])
        .filter(person => person.status === "activo" || previousAssigneeIds.includes(String(person.id)))
        .map(person => String(person.id)));
      if (profilesError || assigneeIds.some(memberId => !validIds.has(memberId))) {
        redirect(`/m/tareas/${id || "nuevo"}?error=responsables`);
      }
    }

    row.owner_id = primaryAssigneeId || assigneeIds[0] || null;
    if (!row.status) row.status = assigneeIds.length ? "Asignada" : "Pendiente";
    if (!id && currentProfileId) row.created_by = currentProfileId;
  }

  if (config.table === "requests" && !id) row.status = row.status ?? "Recibida";
  if (config.table === "inbox_items" && !id) {
    row.status = row.status ?? "Recibido";
    row.source = row.source ?? "Manual";
  }
  row.updated_at = new Date().toISOString();

  const query = supabase.from(config.table);
  let savedId = id;
  let saveError: { message: string } | null = null;
  if (id) {
    const result = await query.update(row).eq("id", id);
    saveError = result.error;
  } else if (isTask) {
    const result = await query.insert(row).select("id").single();
    saveError = result.error;
    if (result.data?.id) savedId = String(result.data.id);
  } else {
    const result = await query.insert(row);
    saveError = result.error;
  }

  if (saveError || (isTask && !savedId)) redirect(`/m/${moduleKey}/${id || "nuevo"}?error=guardar`);

  if (isTask && savedId) {
    const assignmentRows = assigneeIds.map((profileId, index) => ({
      task_id: savedId,
      profile_id: profileId,
      assignment_role: profileId === row.owner_id ? "Responsable" : "Colaborador",
      assigned_by: currentProfileId
    }));
    const newAssignmentRows = assignmentRows.filter(item => !previousAssignmentRowIds.includes(item.profile_id));
    if (newAssignmentRows.length) {
      const { error: assignmentError } = await supabase.from("task_assignments").insert(newAssignmentRows);
      if (assignmentError) redirect(`/m/tareas/${savedId}?error=asignacion`);
    }
    for (const item of assignmentRows.filter(row => previousAssignmentRowIds.includes(row.profile_id))) {
      const { error: roleError } = await supabase.from("task_assignments")
        .update({ assignment_role: item.assignment_role })
        .eq("task_id", savedId).eq("profile_id", item.profile_id);
      if (roleError) redirect(`/m/tareas/${savedId}?error=asignacion`);
    }
    const removedIds = previousAssignmentRowIds.filter(profileId => !assigneeIds.includes(profileId));
    if (removedIds.length) {
      const { error: removalError } = await supabase.from("task_assignments")
        .delete().eq("task_id", savedId).in("profile_id", removedIds);
      if (removalError) redirect(`/m/tareas/${savedId}?error=asignacion`);
    }
  }

  if (config.table === "events" && formData.get("_return_to") === "calendario") {
    const month = row.start_date?.slice(0, 7);
    redirect(`/calendario${month ? `?mes=${month}&guardado=evento` : "?guardado=evento"}`);
  }
  revalidatePath(`/m/${moduleKey}`);
  redirect(`/m/${moduleKey}?guardado=1`);
}

export async function archivarRegistro(formData: FormData) {
  const moduleKey = String(formData.get("_module") ?? "");
  const id = String(formData.get("_id") ?? "");
  const config = MODULES[moduleKey];
  if (!config || !id) redirect("/?error=modulo-invalido");
  const archivePermission = config.table === "inbox_items" ? "inbox.administrar" : config.permission === "member" ? "operacion.administrar" : config.permission;
  const supabase = await requirePermission(archivePermission);
  const { error } = await supabase.from(config.table)
    .update({ archived_at: new Date().toISOString() })
    .eq("id", id);
  if (error) redirect(`/m/${moduleKey}?error=archivar`);
  redirect(`/m/${moduleKey}?archivado=1`);
}

export async function crearIntegrante(formData: FormData) {
  const supabase = await requirePermission("equipo.administrar");
  const firstName = String(formData.get("first_name") ?? "").trim();
  const lastName = String(formData.get("last_name") ?? "").trim();
  if (!firstName || !lastName) redirect("/equipo?nuevo=1&error=campos");
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const { error } = await supabase.from("profiles").insert({
    first_name: firstName,
    last_name: lastName,
    email: email || null,
    status: "invitado"
  });
  if (error) redirect("/equipo?nuevo=1&error=guardar");
  redirect("/equipo?creado=1");
}

export async function cambiarEstadoIntegrante(formData: FormData) {
  const supabase = await requirePermission("equipo.administrar");
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  const allowed = ["invitado", "activo", "inactivo", "suspendido", "archivado"];
  if (!id || !allowed.includes(status)) redirect("/equipo?error=estado");
  const { error } = await supabase.from("profiles").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) redirect("/equipo?error=estado");
  redirect("/equipo?actualizado=1");
}


export async function crearSeccionLiturgica(formData: FormData) {
  const supabase = await requirePermission("member");
  const name = String(formData.get("section_name") ?? "").trim().slice(0, 90);
  const description = String(formData.get("section_description") ?? "").trim().slice(0, 300);
  const colorRaw = String(formData.get("color") ?? "#0b8a6a");
  const color = /^#[0-9a-fA-F]{6}$/.test(colorRaw) ? colorRaw : "#0b8a6a";
  if (!name) redirect("/calendario?vista=liturgico&error=seccion");
  const baseSlug = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "seccion";
  const slug = `${baseSlug}-${Date.now().toString(36)}`;
  const { error } = await supabase.from("liturgical_sections").insert({
    name, slug, rank_key: "personalizada", description: description || null,
    color, sort_order: 200, is_system: false
  });
  if (error) redirect("/calendario?vista=liturgico&error=seccion");
  redirect("/calendario?vista=liturgico&guardado=seccion");
}

export async function crearCelebracionLiturgica(formData: FormData) {
  const supabase = await requirePermission("member");
  const title = String(formData.get("title") ?? "").trim().slice(0, 180);
  const date = String(formData.get("celebration_date") ?? "");
  const sectionId = String(formData.get("section_id") ?? "");
  const seasonId = String(formData.get("season_id") ?? "") || null;
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 1000);
  const colorRaw = String(formData.get("liturgical_color") ?? "");
  if (!title || !/^2026-(11|12)-\d{2}$|^2027-(0[1-9]|1[0-1])-\d{2}$/.test(date) || !sectionId) {
    redirect("/calendario?vista=liturgico&error=celebracion");
  }
  const { data: section, error: sectionError } = await supabase.from("liturgical_sections")
    .select("id,name,rank_key,color").eq("id", sectionId).maybeSingle();
  if (sectionError || !section) redirect("/calendario?vista=liturgico&error=celebracion");
  const { data: season, error: seasonError } = seasonId
    ? await supabase.from("liturgical_seasons").select("id").eq("id", seasonId).eq("liturgical_year", "2026-2027").maybeSingle()
    : { data: null, error: null };
  if (seasonError || (seasonId && !season)) redirect("/calendario?vista=liturgico&error=celebracion");
  const rankLabel: Record<string,string> = {
    solemnidad: "Solemnidad", fiesta: "Fiesta", memoria_obligatoria: "Memoria obligatoria",
    memoria_libre: "Memoria libre", conmemoracion: "Conmemoración", triduo: "Triduo Pascual",
    domingo: "Domingo", dia_especial: "Día especial", feria: "Feria", personalizada: "Celebración parroquial"
  };
  const color = /^#[0-9a-fA-F]{6}$/.test(colorRaw) ? colorRaw : section.color;
  const { error } = await supabase.from("liturgical_celebrations").insert({
    liturgical_year: "2026-2027", celebration_date: date, title, section_id: section.id,
    season_id: season?.id ?? null, rank_label: rankLabel[section.rank_key] ?? "Celebración",
    scope: "parroquia", liturgical_color: color, notes: notes || null,
    verification_status: "pendiente_revision", is_custom: true
  });
  if (error) redirect("/calendario?vista=liturgico&error=celebracion");
  redirect("/calendario?vista=liturgico&guardado=celebracion");
}

export async function actualizarCelebracionLiturgica(formData: FormData) {
  const supabase = await requirePermission("member");
  const id = String(formData.get("id") ?? "");
  const title = String(formData.get("title") ?? "").trim().slice(0, 180);
  const date = String(formData.get("celebration_date") ?? "");
  const sectionId = String(formData.get("section_id") ?? "");
  const seasonId = String(formData.get("season_id") ?? "") || null;
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 1000);
  const colorRaw = String(formData.get("liturgical_color") ?? "");
  const editUrl = id ? `/calendario/celebracion/${id}` : "/calendario?vista=liturgico";
  const parsedDate = new Date(`${date}T12:00:00-05:00`);
  if (!id || !title || !sectionId || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      Number.isNaN(parsedDate.getTime()) || date < "2026-11-29" || date > "2027-11-27") {
    redirect(`${editUrl}?error=campos`);
  }
  const [{ data: current, error: currentError }, { data: section, error: sectionError }] = await Promise.all([
    supabase.from("liturgical_celebrations").select("id,title,celebration_date,section_id").eq("id", id).maybeSingle(),
    supabase.from("liturgical_sections").select("id,rank_key,color").eq("id", sectionId).maybeSingle()
  ]);
  if (currentError || !current || sectionError || !section) redirect(`${editUrl}?error=registro`);
  const { data: season, error: seasonError } = seasonId
    ? await supabase.from("liturgical_seasons").select("id").eq("id", seasonId).eq("liturgical_year", "2026-2027").maybeSingle()
    : { data: null, error: null };
  if (seasonError || (seasonId && !season)) redirect(`${editUrl}?error=tiempo`);
  const rankLabel: Record<string,string> = {
    solemnidad: "Solemnidad", fiesta: "Fiesta", memoria_obligatoria: "Memoria obligatoria",
    memoria_libre: "Memoria libre", conmemoracion: "Conmemoración", triduo: "Triduo Pascual",
    domingo: "Domingo", dia_especial: "Día especial", feria: "Feria", personalizada: "Celebración parroquial"
  };
  const criticalChange = current.title !== title || current.celebration_date !== date || current.section_id !== section.id;
  const color = /^#[0-9a-fA-F]{6}$/.test(colorRaw) ? colorRaw : section.color;
  const { error } = await supabase.from("liturgical_celebrations").update({
    title,
    celebration_date: date,
    section_id: section.id,
    season_id: season?.id ?? null,
    rank_label: rankLabel[section.rank_key] ?? "Celebración",
    liturgical_color: color,
    notes: notes || null,
    ...(criticalChange ? { verification_status: "pendiente_revision", verified_by: null, verified_at: null } : {})
  }).eq("id", id);
  if (error) redirect(`${editUrl}?error=guardar`);
  redirect(`/calendario?vista=liturgico&mes=${date.slice(0,7)}&guardado=actualizacion`);
}

export async function marcarNotificacionLeida(formData: FormData) {
  const { supabase, user } = await currentUser();
  const id = String(formData.get("id") ?? "");
  if (!id) redirect("/notificaciones");
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id).eq("user_id", user.id);
  redirect("/notificaciones");
}

export async function guardarPreferencias(formData: FormData) {
  const { supabase, user } = await currentUser();
  const inApp = formData.get("in_app") === "on";
  const webPush = formData.get("web_push") === "on";
  const whatsapp = formData.get("whatsapp") === "on";
  const { error } = await supabase.from("notification_preferences").upsert({
    user_id: user.id, in_app: inApp, web_push: webPush, whatsapp: whatsapp,
    updated_at: new Date().toISOString()
  });
  if (error) redirect("/notificaciones?error=preferencias");
  redirect("/notificaciones?guardado=1");
}

export async function solicitarVinculacion(profileId: string): Promise<{ok:boolean;message:string}> {
  const supabase = await db();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return {ok:false,message:"Primero inicia sesión."};
  if (!/^[0-9a-f-]{36}$/i.test(profileId)) return {ok:false,message:"El perfil seleccionado no es válido."};
  const {data,error}=await supabase.rpc("claim_profile_from_account",{p_profile_id:profileId});
  if(error||data!==true)return {ok:false,message:"Este perfil ya tiene una cuenta o no está disponible. Comprueba que seleccionaste tu nombre."};
  revalidatePath("/");revalidatePath("/mi-perfil");revalidatePath("/equipo");revalidatePath("/activar");
  return {ok:true,message:"Perfil vinculado. Entrando a tu espacio…"};
}

export async function resolverSolicitudVinculacion(formData: FormData) {
  const supabase = await requirePermission("equipo.administrar");
  const id = String(formData.get("request_id")??"");
  const decision = String(formData.get("decision")??"");
  if (!/^[0-9a-f-]{36}$/i.test(id) || !["aprobar","rechazar"].includes(decision)) redirect("/equipo?error=solicitud");
  const { error } = await supabase.rpc("resolve_profile_link_request", {p_request_id:id,p_approve:decision==="aprobar"});
  if (error) redirect("/equipo?error=solicitud");
  revalidatePath("/equipo"); revalidatePath("/activar");
  redirect("/equipo?solicitud="+(decision==="aprobar"?"aprobada":"rechazada"));
}

function ageFromBirthDate(value: string): number | null {
  const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if(!match)return null;
  const y=Number(match[1]),m=Number(match[2]),d=Number(match[3]);
  const parsed=new Date(Date.UTC(y,m-1,d));
  if(parsed.getUTCFullYear()!==y||parsed.getUTCMonth()+1!==m||parsed.getUTCDate()!==d)return null;
  const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Panama",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
  const today=Object.fromEntries(parts.map(p=>[p.type,Number(p.value)]));
  let age=today.year-y;
  if(today.month<m||(today.month===m&&today.day<d))age--;
  return age>=1&&age<=110?age:null;
}

export async function actualizarPerfil(formData: FormData): Promise<{ok:boolean;message:string}> {
  const supabase=await db();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user)return {ok:false,message:"Tu sesión expiró. Vuelve a iniciar sesión."};
  const profileId=String(formData.get("profile_id")??"");
  const firstName=String(formData.get("first_name")??"").trim().slice(0,80);
  const lastName=String(formData.get("last_name")??"").trim().slice(0,100);
  const birthDate=String(formData.get("birth_date")??"").trim();
  const avatarUrl=String(formData.get("avatar_url")??"").trim();
  const emailValue=String(formData.get("email")??"").trim().toLowerCase();
  const pastoralIds=Array.from(new Set(formData.getAll("pastoral_ids").map(v=>String(v).trim()).filter(Boolean)));
  const chapelId=String(formData.get("chapel_id")??"").trim();
  const allowedSpecialties=["Fotógrafo","Diseño gráfico","Coordinación de medios","Contenido","Escritor o guionista","Videógrafo"];
  const specialties=Array.from(new Set(formData.getAll("specialties").map(v=>String(v).trim()).filter(v=>allowedSpecialties.includes(v))));
  if(!/^[0-9a-f-]{36}$/i.test(profileId)||!firstName||!lastName)return {ok:false,message:"Completa el nombre y apellido."};
  const {data:target,error:targetError}=await supabase.from("profiles").select("id,user_id,avatar_url,onboarding_completed_at").eq("id",profileId).maybeSingle();
  if(targetError||!target)return {ok:false,message:"No encontramos ese perfil."};
  const isOwner=target.user_id===user.id;
  const {data:canManage}=await supabase.rpc("has_perm",{p:"equipo.administrar"});
  if(!isOwner&&!canManage)return {ok:false,message:"No tienes permiso para editar este perfil."};
  if(birthDate&&ageFromBirthDate(birthDate)===null)return {ok:false,message:"Revisa la fecha de nacimiento. La edad admitida es de 1 a 110 años."};
  if(avatarUrl && avatarUrl!==target.avatar_url){
    try{
      const parsed=new URL(avatarUrl),projectUrl=process.env.NEXT_PUBLIC_SUPABASE_URL;
      if(!projectUrl||parsed.protocol!=="https:"||parsed.origin!==new URL(projectUrl).origin
        ||!parsed.pathname.startsWith("/storage/v1/object/public/profile-photos/"+profileId+"/"))throw new Error();
    }catch{return {ok:false,message:"La foto debe ser una imagen subida al espacio de fotos del perfil."};}
  }
  const {data:mediaPastoral}=await supabase.from("pastorals").select("id").eq("name","Pastoral de Medios").is("archived_at",null).maybeSingle();
  if(mediaPastoral&&!pastoralIds.includes(mediaPastoral.id))pastoralIds.push(mediaPastoral.id);
  if(pastoralIds.length){
    const {data}=await supabase.from("pastorals").select("id").in("id",pastoralIds).is("archived_at",null);
    if((data??[]).length!==pastoralIds.length)return {ok:false,message:"Uno de los apostolados seleccionados ya no está disponible."};
  }
  if(chapelId){
    const {data}=await supabase.from("chapels").select("id").eq("id",chapelId).is("archived_at",null).maybeSingle();
    if(!data)return {ok:false,message:"La capilla seleccionada ya no está disponible."};
  }
  const profileUpdate:Record<string,unknown>={first_name:firstName,last_name:lastName,avatar_url:avatarUrl||null,specialties,updated_at:new Date().toISOString()};
  if(formData.get("complete_setup")==="true"){
    if(!isOwner)return {ok:false,message:"Solo puedes completar la configuración de tu propio perfil."};
    profileUpdate.onboarding_completed_at=target.onboarding_completed_at??new Date().toISOString();
  }
  if(canManage && formData.has("email")){
    if(target.user_id)return {ok:false,message:"Esta cuenta ya está vinculada. Su correo de acceso debe cambiarse mediante el proceso seguro de autenticación."};
    if(emailValue && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue))return {ok:false,message:"Escribe un correo electrónico válido."};
    profileUpdate.email=emailValue||null;
  }
  const {error:profileError}=await supabase.from("profiles").update(profileUpdate).eq("id",profileId);
  if(profileError)return {ok:false,message:"No se pudo guardar el nombre o la foto."};
  const {error:detailsError}=await supabase.from("profile_private_details").upsert({
    profile_id:profileId,birth_date:birthDate||null,age:birthDate?ageFromBirthDate(birthDate):null,updated_at:new Date().toISOString()
  },{onConflict:"profile_id"});
  if(detailsError)return {ok:false,message:"Se guardó el nombre, pero no pudimos actualizar la fecha de nacimiento."};
  const {error:deleteError}=await supabase.from("user_communities").delete().eq("profile_id",profileId);
  if(deleteError)return {ok:false,message:"Se guardaron los datos personales, pero no pudimos actualizar la comunidad."};
  const communityRows=[...pastoralIds.map(id=>({profile_id:profileId,pastoral_id:id,chapel_id:null})),...(chapelId?[{profile_id:profileId,pastoral_id:null,chapel_id:chapelId}]:[])];
  if(communityRows.length){
    const {error:communityError}=await supabase.from("user_communities").insert(communityRows);
    if(communityError)return {ok:false,message:"Se guardaron los datos personales, pero no pudimos guardar la capilla o los apostolados."};
  }
  revalidatePath("/mi-perfil");revalidatePath("/equipo");revalidatePath("/equipo/"+profileId);revalidatePath("/");
  return {ok:true,message:"Perfil actualizado correctamente."};
}


export async function crearOpcionComunidad(formData: FormData) {
  const supabase = await requirePermission("equipo.administrar");
  const kind = String(formData.get("kind") ?? "");
  const name = String(formData.get("name") ?? "").trim().slice(0,120);
  if (!name || !["pastoral","capilla"].includes(kind)) redirect("/admin/catalogos?error=datos");
  const table = kind === "pastoral" ? "pastorals" : "chapels";
  const { error } = await supabase.from(table).insert({name});
  if (error) redirect("/admin/catalogos?error=duplicado");
  revalidatePath("/admin/catalogos"); revalidatePath("/mi-perfil"); revalidatePath("/activar");
  redirect("/admin/catalogos?guardado=1");
}

export async function archivarOpcionComunidad(formData: FormData) {
  const supabase = await requirePermission("equipo.administrar");
  const kind = String(formData.get("kind") ?? "");
  const id = String(formData.get("id") ?? "");
  if (!id || !["pastoral","capilla"].includes(kind)) redirect("/admin/catalogos?error=datos");
  const table = kind === "pastoral" ? "pastorals" : "chapels";
  const { error } = await supabase.from(table).update({archived_at:new Date().toISOString()}).eq("id",id);
  if (error) redirect("/admin/catalogos?error=archivar");
  revalidatePath("/admin/catalogos"); revalidatePath("/mi-perfil"); revalidatePath("/activar");
  redirect("/admin/catalogos?archivado=1");
}


const STRIKE_CATEGORIES = [
  "Publicación sin autorización",
  "Aprobación no comunicada al equipo",
  "Uso de canales no oficiales",
  "Incumplimiento del flujo de aprobación",
  "Difusión de material sin aprobación",
  "Omisión de comunicación interna",
  "Uso inadecuado de marca o identidad",
  "Otro"
] as const;

const STRIKE_SEVERITIES = ["Leve", "Moderada", "Grave"] as const;
const STRIKE_STATUSES = ["Abierto", "En revisión", "Atendido", "Cerrado", "Anulado"] as const;
const STRIKE_PLATFORMS = ["Instagram", "Facebook", "TikTok", "WhatsApp", "YouTube", "Sitio web", "Otro", "No aplica"] as const;

function safeHttpUrl(value: string): string | null {
  if (!value) return null;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export async function crearStrike(formData: FormData) {
  const supabase = await requirePermission("strikes.administrar");
  const mode = String(formData.get("subject_mode") ?? "profile");
  const profileId = String(formData.get("subject_profile_id") ?? "").trim();
  const manualName = String(formData.get("manual_name") ?? "").trim().slice(0, 180);
  let subjectName = "";
  let subjectProfileId: string | null = null;

  if (mode === "profile") {
    if (!/^[0-9a-f-]{36}$/i.test(profileId)) redirect("/strikes?error=persona");
    const { data: profile, error } = await supabase.from("profiles")
      .select("id,first_name,last_name").eq("id", profileId).maybeSingle();
    if (error || !profile) redirect("/strikes?error=persona");
    subjectProfileId = profile.id;
    subjectName = [profile.first_name, profile.last_name].filter(Boolean).join(" ").trim();
  } else if (mode === "manual") {
    subjectName = manualName;
    if (!subjectName) redirect("/strikes?error=persona");
  } else {
    redirect("/strikes?error=persona");
  }

  const category = String(formData.get("category") ?? "");
  const severity = String(formData.get("severity") ?? "Moderada");
  const status = "Abierto";
  const title = String(formData.get("title") ?? "").trim().slice(0, 180);
  const description = String(formData.get("description") ?? "").trim().slice(0, 5000);
  const expectedProcess = String(formData.get("expected_process") ?? "").trim().slice(0, 3000);
  const incidentLocal = String(formData.get("incident_at") ?? "").trim();
  const platform = String(formData.get("platform") ?? "");
  const evidenceRaw = String(formData.get("evidence_url") ?? "").trim();
  const evidenceUrl = safeHttpUrl(evidenceRaw);

  if (!title || !description || !(STRIKE_CATEGORIES as readonly string[]).includes(category) ||
      !(STRIKE_SEVERITIES as readonly string[]).includes(severity) ||
      !(STRIKE_PLATFORMS as readonly string[]).includes(platform)) {
    redirect("/strikes?error=campos");
  }
  if (evidenceRaw && !evidenceUrl) redirect("/strikes?error=evidencia");

  let incidentAt = new Date();
  if (incidentLocal) {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(incidentLocal)) redirect("/strikes?error=fecha");
    incidentAt = new Date(`${incidentLocal}:00-05:00`);
    if (Number.isNaN(incidentAt.getTime())) redirect("/strikes?error=fecha");
  }

  const { data: { user } } = await supabase.auth.getUser();
  let createdBy: string | null = null;
  if (user) {
    const { data: actor } = await supabase.from("profiles").select("id").eq("user_id", user.id).maybeSingle();
    createdBy = actor?.id ?? null;
  }

  const { error } = await supabase.from("strikes").insert({
    subject_profile_id: subjectProfileId,
    manual_name: subjectProfileId ? null : subjectName,
    subject_name_snapshot: subjectName,
    category,
    severity,
    title,
    description,
    expected_process: expectedProcess || null,
    incident_at: incidentAt.toISOString(),
    platform: platform === "No aplica" ? null : platform,
    evidence_url: evidenceUrl,
    status,
    created_by: createdBy
  });

  if (error) redirect("/strikes?error=guardar");
  revalidatePath("/strikes");
  revalidatePath("/");
  redirect("/strikes?guardado=1");
}

export async function actualizarStrike(formData: FormData) {
  const supabase = await requirePermission("strikes.administrar");
  const id = String(formData.get("strike_id") ?? "").trim();
  const status = String(formData.get("status") ?? "");
  const resolutionNotes = String(formData.get("resolution_notes") ?? "").trim().slice(0, 3000);
  if (!/^[0-9a-f-]{36}$/i.test(id) || !(STRIKE_STATUSES as readonly string[]).includes(status)) {
    redirect("/strikes?error=actualizar");
  }
  const resolvedAt = ["Atendido", "Cerrado"].includes(status) ? new Date().toISOString() : null;
  const { error } = await supabase.from("strikes").update({
    status,
    resolution_notes: resolutionNotes || null,
    resolved_at: resolvedAt,
    updated_at: new Date().toISOString()
  }).eq("id", id);
  if (error) redirect("/strikes?error=actualizar");
  revalidatePath("/strikes");
  revalidatePath("/");
  redirect("/strikes?actualizado=1");
}

export async function eliminarStrike(formData: FormData) {
  const supabase = await requirePermission("strikes.eliminar");
  const id = String(formData.get("strike_id") ?? "").trim();
  if (!/^[0-9a-f-]{36}$/i.test(id)) redirect("/strikes?error=eliminar");
  const { error } = await supabase.from("strikes").delete().eq("id", id);
  if (error) redirect("/strikes?error=eliminar");
  revalidatePath("/strikes");
  revalidatePath("/");
  redirect("/strikes?eliminado=1");
}
