import { notFound } from "next/navigation";
import { PageHeading } from "@/components/app-shell";
import { RecordForm } from "@/components/record-form";
import { MODULES } from "@/lib/modules";

export default async function NewRecordPage({ params, searchParams }: {
  params: Promise<{ mod: string }>;
  searchParams: Promise<{ error?: string; returnTo?: string }>;
}) {
  const { mod } = await params;
  const query = await searchParams;
  const config = MODULES[mod];
  if (!config) notFound();
  return (
    <>
      <PageHeading eyebrow={config.title.toUpperCase()} title={`Crear ${config.singular}`} description="Registra la información inicial. Puedes actualizar los datos y adjuntar evidencias más adelante." />
      {query.error ? <div className="toast-error">Completa los campos obligatorios antes de guardar.</div> : null}
      <RecordForm config={config} moduleKey={mod} returnTo={mod === "eventos" && query.returnTo === "calendario" ? "/calendario" : undefined} />
    </>
  );
}