import { notFound } from "next/navigation";
import { PageHeading } from "@/components/app-shell";
import { RecordForm } from "@/components/record-form";
import { db } from "@/lib/supabase";
import { MODULES } from "@/lib/modules";

export default async function EditRecordPage({ params, searchParams }: {
  params: Promise<{ mod: string; id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { mod, id } = await params;
  const query = await searchParams;
  const config = MODULES[mod];
  if (!config) notFound();
  const supabase = await db();
  const { data: record, error } = await supabase.from(config.table).select("*").eq("id", id).maybeSingle();
  if (error || !record) notFound();
  return (
    <>
      <PageHeading eyebrow={config.title.toUpperCase()} title={String(record.name ?? record.title ?? "Registro")} description="Consulta o actualiza la información de este registro." />
      {query.error ? <div className="toast-error">No se pudo guardar. Revisa tus permisos y los datos introducidos.</div> : null}
      <RecordForm config={config} moduleKey={mod} record={record as Record<string, unknown>} />
    </>
  );
}