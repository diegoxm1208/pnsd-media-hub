import { notFound } from "next/navigation";
import { PageHeading } from "@/components/app-shell";
import { RecordForm } from "@/components/record-form";
import { MODULES } from "@/lib/modules";
import { db } from "@/lib/supabase";

export default async function NewRecordPage({ params, searchParams }: {
  params: Promise<{ mod: string }>;
  searchParams: Promise<{ error?: string; returnTo?: string }>;
}) {
  const { mod } = await params;
  const query = await searchParams;
  const config = MODULES[mod];
  if (!config) notFound();

  let teamMembers: {id:string;name:string;status:string;hasAccess:boolean}[] = [];
  if (mod === "tareas") {
    const supabase = await db();
    const { data: profiles } = await supabase.from("profiles")
      .select("id,first_name,last_name,status,user_id")
      .eq("status","activo")
      .order("last_name")
      .limit(250);
    teamMembers = (profiles ?? []).map(person => ({
      id: person.id,
      name: [person.first_name,person.last_name].filter(Boolean).join(" ") || "Integrante sin nombre",
      status: person.status ?? "activo",
      hasAccess: Boolean(person.user_id)
    }));
  }
  return (
    <>
      <PageHeading eyebrow={config.title.toUpperCase()} title={`Crear ${config.singular}`} description="Registra la información inicial. Puedes actualizar los datos y adjuntar evidencias más adelante." />
      {query.error ? <div className="toast-error">{query.error === "responsables" ? "No se pudo validar a las personas seleccionadas. Actualiza la lista de integrantes e inténtalo de nuevo." : "Completa los campos obligatorios antes de guardar."}</div> : null}
      <RecordForm config={config} moduleKey={mod} teamMembers={teamMembers} returnTo={mod === "eventos" && query.returnTo === "calendario" ? "/calendario" : undefined} />
    </>
  );
}