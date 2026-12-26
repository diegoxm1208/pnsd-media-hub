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

  const title = String(record.name ?? record.title ?? "Registro");
  const returnToCalendar = config.table === "events" && query.returnTo === "calendario";
  const returnHref = returnToCalendar ? "/calendario" : `/m/${mod}`;
  return (
    <>
      <PageHeading eyebrow={config.title.toUpperCase()} title={title}
        description={canEdit ? "Consulta o actualiza la información de este registro." : "Vista de consulta. Tu rol no permite modificar este registro."}
        action={<Link href={returnHref} className="btn-secondary"><ArrowLeft size={14}/> Volver</Link>} />
      {query.error ? <div className="toast-error">No se pudo guardar. Revisa tus permisos y los datos introducidos.</div> : null}
      {canEdit ? <RecordForm config={config} moduleKey={mod} record={record as Record<string, unknown>} returnTo={returnToCalendar ? "/calendario" : undefined} /> :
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