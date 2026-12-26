import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, LockKeyhole } from "lucide-react";
import { PageHeading } from "@/components/app-shell";
import { RecordForm } from "@/components/record-form";
import { db } from "@/lib/supabase";
import { MODULES } from "@/lib/modules";

function formatValue(value: unknown) {
  if (value === null || value === undefined || value === "") return "No registrado";
  if (typeof value === "boolean") return value ? "Sí" : "No";
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export default async function EditRecordPage({ params, searchParams }: {
  params: Promise<{ mod: string; id: string }>;
  searchParams: Promise<{ error?: string; returnTo?: string }>;
}) {
  const { mod, id } = await params;
  const query = await searchParams;
  const config = MODULES[mod];
  if (!config) notFound();

  const supabase = await db();
  const { data: record, error } = await supabase.from(config.table).select("*").eq("id", id).maybeSingle();
  if (error || !record) notFound();

  const editPermission = config.table === "events"
    ? "member"
    : config.table === "inbox_items"
      ? "inbox.administrar"
      : config.permission === "member"
        ? "operacion.administrar"
        : config.permission;
  const { data: canEdit } = editPermission === "member"
    ? await supabase.rpc("is_member")
    : await supabase.rpc("has_perm", { p: editPermission });

  let teamMembers: {id:string;name:string;status:string;hasAccess:boolean}[] = [];
  let assignedMemberIds: string[] = [];
  if (mod === "tareas") {
    const { data: assignments } = await supabase.from("task_assignments")
      .select("profile_id").eq("task_id", id);
    assignedMemberIds = Array.from(new Set([
      ...(record.owner_id ? [String(record.owner_id)] : []),
      ...(assignments ?? []).map(item => String(item.profile_id))
    ]));
    const { data: profiles } = await supabase.from("profiles")
      .select("id,first_name,last_name,status,user_id")
      .order("last_name")
      .limit(250);
    teamMembers = (profiles ?? [])
      .filter(person => person.status === "activo" || assignedMemberIds.includes(person.id))
      .map(person => ({
        id: person.id,
        name: [person.first_name,person.last_name].filter(Boolean).join(" ") || "Integrante sin nombre",
        status: person.status ?? "inactivo",
        hasAccess: Boolean(person.user_id)
      }));
  }

  const title = String(record.name ?? record.title ?? "Registro");
  const returnToCalendar = config.table === "events" && query.returnTo === "calendario";
  const returnHref = returnToCalendar ? "/calendario" : `/m/${mod}`;
  return (
    <>
      <PageHeading eyebrow={config.title.toUpperCase()} title={title}
        description={canEdit ? "Consulta o actualiza la información de este registro." : "Vista de consulta. Tu rol no permite modificar este registro."}
        action={<Link href={returnHref} className="btn-secondary"><ArrowLeft size={14}/> Volver</Link>} />
      {query.error ? <div className="toast-error">{query.error === "asignacion" ? "La tarea se guardó, pero no se pudieron actualizar todos los responsables. Revisa la selección y vuelve a guardar." : query.error === "responsables" ? "Selecciona perfiles activos o conserva las asignaciones que ya tenía la tarea." : "No se pudo guardar. Revisa tus permisos y los datos introducidos."}</div> : null}
      {canEdit ? <RecordForm config={config} moduleKey={mod} record={record as Record<string, unknown>} teamMembers={teamMembers} assignedMemberIds={assignedMemberIds} returnTo={returnToCalendar ? "/calendario" : undefined} /> :
        <section className="surface">
          <div className="surface-header"><div><h2>Información del registro</h2><p>Los datos se muestran según los permisos de tu cuenta.</p></div><span className="badge"><LockKeyhole size={11}/> Solo lectura</span></div>
          <div className="surface-body">
            <div className="form-grid">
              {config.fields.map(field => <div className="form-field" key={field.name}>
                <label>{field.label}</label>
                <div className="input" style={{minHeight:38,height:"auto",whiteSpace:"pre-wrap",overflowWrap:"anywhere",color:"var(--text)"}}>{formatValue(record[field.name])}</div>
              </div>)}
            </div>
          </div>
        </section>
      }
    </>
  );
}