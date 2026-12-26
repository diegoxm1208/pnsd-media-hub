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

  const editPermission = id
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

  if (config.table === "requests" && !id) row.status = row.status ?? "Recibida";
  if (config.table === "inbox_items" && !id) {
    row.status = row.status ?? "Recibido";
    row.source = row.source ?? "Manual";
  }
  row.updated_at = new Date().toISOString();

  const query = supabase.from(config.table);
  const { error } = id
    ? await query.update(row).eq("id", id)
    : await query.insert(row);

  if (error) redirect(`/m/${moduleKey}/${id || "nuevo"}?error=guardar`);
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