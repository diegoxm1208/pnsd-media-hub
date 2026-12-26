"use server";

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

export async function iniciarSesion(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/");
  if (!email || !password) redirect("/login?error=datos");
  const supabase = await db();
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
  const row: Record<string, string | null> = {};
  for (const field of config.fields) {
    const value = normalizeValue(formData.get(field.name), field.type);
    if (field.required && !value) redirect(`/m/${moduleKey}/${id || "nuevo"}?error=campos`);
    row[field.name] = value;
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