import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, Check, PencilLine, ShieldCheck } from "lucide-react";
import { PageHeading } from "@/components/app-shell";
import { actualizarCelebracionLiturgica } from "@/app/actions";
import { db } from "@/lib/supabase";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
};

export default async function EditLiturgicalCelebrationPage({ params, searchParams }: Props) {
  const { id } = await params;
  const query = await searchParams;
  const supabase = await db();
  const [{ data: celebration, error }, { data: sections }, { data: seasons }, { data: canEdit }] = await Promise.all([
    supabase.from("liturgical_celebrations").select("*").eq("id", id).maybeSingle(),
    supabase.from("liturgical_sections").select("id,name,color,rank_key").is("archived_at", null).order("sort_order"),
    supabase.from("liturgical_seasons").select("id,name").eq("liturgical_year", "2026-2027").order("sort_order"),
    supabase.rpc("is_member")
  ]);
  if (error || !celebration) notFound();
  const selectedSection = (sections ?? []).find(section => section.id === celebration.section_id);
  const selectedSeason = (seasons ?? []).find(season => season.id === celebration.season_id);
  const dateLabel = new Intl.DateTimeFormat("es-PA", {
    dateStyle: "full",
    timeZone: "America/Panama"
  }).format(new Date(celebration.celebration_date + "T12:00:00-05:00"));

  return (
    <>
      <PageHeading
        eyebrow="CALENDARIO LITÚRGICO"
        title={celebration.title}
        description="Toca los campos que quieras cambiar. Los cambios se reflejarán para todo el equipo."
        action={<Link href="/calendario?vista=liturgico" className="btn-secondary"><ArrowLeft size={14}/> Volver al calendario</Link>}
      />
      {query.error ? <div className="toast-error">No se pudieron guardar los cambios. Revisa los campos y vuelve a intentarlo.</div> : null}
      <section className="liturgical-edit-hero">
        <div className="liturgical-edit-icon"><CalendarDays size={22}/></div>
        <div>
          <span className="liturgical-edit-kicker">CELEBRACIÓN SELECCIONADA</span>
          <h2>{celebration.title}</h2>
          <p>{dateLabel} · {selectedSection?.name ?? celebration.rank_label}</p>
        </div>
        <span className="badge">{celebration.verification_status === "pendiente_revision" ? "Pendiente de revisión" : "Registrada"}</span>
      </section>

      {canEdit ? (
        <section className="surface liturgical-edit-card">
          <div className="surface-header">
            <div><h2><PencilLine size={15}/> Editar celebración</h2><p>Lo que guardes estará disponible para todos los miembros activos.</p></div>
            <span className="badge badge-success"><ShieldCheck size={12}/> Edición colaborativa</span>
          </div>
          <form action={actualizarCelebracionLiturgica} className="surface-body liturgical-edit-form">
            <input type="hidden" name="id" value={celebration.id}/>
            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="liturgical-title">Nombre de la celebración</label>
                <input id="liturgical-title" className="input" name="title" defaultValue={celebration.title} maxLength={180} required/>
              </div>
              <div className="form-field">
                <label htmlFor="liturgical-date">Fecha</label>
                <input id="liturgical-date" className="input" type="date" name="celebration_date" min="2026-11-29" max="2027-11-27" defaultValue={celebration.celebration_date} required/>
              </div>
              <div className="form-field">
                <label htmlFor="liturgical-section">Categoría</label>
                <select id="liturgical-section" className="select" name="section_id" defaultValue={celebration.section_id} required>
                  {(sections ?? []).map(section => <option key={section.id} value={section.id}>{section.name}</option>)}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="liturgical-season">Tiempo litúrgico</label>
                <select id="liturgical-season" className="select" name="season_id" defaultValue={celebration.season_id ?? ""}>
                  <option value="">Sin asignar</option>
                  {(seasons ?? []).map(season => <option key={season.id} value={season.id}>{season.name}</option>)}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="liturgical-color">Color litúrgico</label>
                <input id="liturgical-color" className="input color-input" type="color" name="liturgical_color" defaultValue={celebration.liturgical_color ?? "#238A75"}/>
              </div>
              <div className="form-field form-field-full">
                <label htmlFor="liturgical-notes">Notas y detalles</label>
                <textarea id="liturgical-notes" className="input" name="notes" rows={4} maxLength={1000} defaultValue={celebration.notes ?? ""} placeholder="Información adicional para el equipo…"/>
              </div>
            </div>
            <div className="liturgical-edit-guidance">
              <span><Check size={14}/></span>
              <p>Si cambias el nombre, la fecha o la categoría, la celebración pasará automáticamente a revisión para evitar errores en el calendario litúrgico.</p>
            </div>
            <div className="liturgical-edit-actions">
              <Link href="/calendario?vista=liturgico" className="btn-secondary">Cancelar</Link>
              <button type="submit" className="btn-primary"><Check size={15}/> Guardar cambios</button>
            </div>
          </form>
        </section>
      ) : (
        <section className="surface">
          <div className="surface-body"><strong>Vista de consulta</strong><p className="muted">Tu cuenta no tiene acceso de edición. Un miembro activo del equipo podrá modificar esta celebración.</p></div>
        </section>
      )}
      <p className="muted liturgical-edit-source">Fuente: {celebration.source_title ?? "Calendario parroquial"}. El estado de verificación se conserva y pasa a revisión si cambian datos esenciales.</p>
    </>
  );
}
