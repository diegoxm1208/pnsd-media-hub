import Link from "next/link";
import { notFound } from "next/navigation";
import { Archive, ArrowUpRight, CalendarDays, CircleDot, Plus, Search, Image, Users, Music2, MessageCircle, Globe2, Video, Youtube, FileText, ExternalLink, PencilLine, LayoutList, PanelsTopLeft } from "lucide-react";
import { PageHeading } from "@/components/app-shell";
import { db } from "@/lib/supabase";
import { archivarRegistro } from "@/app/actions";
import { MODULES } from "@/lib/modules";

type Props = { params: Promise<{ mod: string }>; searchParams: Promise<{ q?: string; archivado?: string; guardado?: string; error?: string; vista?: string }> };

function dateLabel(value?: string | null) {
  if (!value) return "Sin fecha";
  return new Intl.DateTimeFormat("es-PA", { dateStyle: "medium", timeZone: "America/Panama" }).format(new Date(value + (value.length === 10 ? "T12:00:00" : "")));
}
function statusTone(value?: string | null) {
  const status = (value ?? "").toLowerCase();
  if (["completada","completado","publicada","aprobado","activa"].includes(status)) return "badge-success";
  if (["urgente","bloqueada","cancelada","rechazado"].includes(status)) return "badge-danger";
  if (["en revisión","pendiente","por confirmar","recibida","recibido"].includes(status)) return "badge-warning";
  return "badge-info";
}
function scheduledLabel(value?: string | null) {
  if (!value) return "Sin fecha programada";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Fecha no válida";
  return new Intl.DateTimeFormat("es-PA", { dateStyle: "full", timeStyle: "short", timeZone: "America/Panama" }).format(date);
}
function safeUrl(value?: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export default async function ModulePage({ params, searchParams }: Props) {
  const { mod } = await params;
  const filters = await searchParams;
  const config = MODULES[mod];
  if (!config) notFound();
  const supabase = await db();
  const archiveTables = ["events","tasks","productions","deliverables","campaigns","requests","assets","inbox_items","publications"];
  if (!archiveTables.includes(config.table)) notFound();
  let query = supabase.from(config.table).select("*").is("archived_at", null);
  if (config.table === "publications") {
    query = query.order("scheduled_date", { ascending: true, nullsFirst: false }).order("created_at", { ascending: true });
  } else {
    query = query.order("created_at", { ascending: false });
  }
  query = query.limit(100);
  const { data: canCreate } = config.table === "events" || config.permission === "member"
    ? await supabase.rpc("is_member")
    : await supabase.rpc("has_perm", { p: config.permission });
  const archivePermission = config.table === "inbox_items" ? "inbox.administrar" : config.permission === "member" ? "operacion.administrar" : config.permission;
  const { data: canArchive } = await supabase.rpc("has_perm", { p: archivePermission });
  if (filters.q?.trim()) {
    const field = config.fields.some(f => f.name === "name") ? "name" : config.fields.some(f => f.name === "title") ? "title" : "name";
    query = query.ilike(field, "%" + filters.q.trim().replace(/[%_,]/g, "") + "%");
  }
  const { data: rows, error } = await query;
  const items = rows ?? [];
  const assigneeNamesByTask = new Map<string, string[]>();
  if (config.table === "tasks" && items.length) {
    const taskIds = items.map(row => String(row.id));
    const [{ data: profiles }, { data: assignments }] = await Promise.all([
      supabase.from("profiles").select("id,first_name,last_name"),
      supabase.from("task_assignments").select("task_id,profile_id").in("task_id", taskIds)
    ]);
    const names = new Map((profiles ?? []).map(person => [
      String(person.id),
      [person.first_name, person.last_name].filter(Boolean).join(" ") || "Integrante"
    ]));
    for (const assignment of assignments ?? []) {
      const taskId = String(assignment.task_id);
      const personName = names.get(String(assignment.profile_id));
      if (!personName) continue;
      assigneeNamesByTask.set(taskId, [...(assigneeNamesByTask.get(taskId) ?? []), personName]);
    }
    for (const row of items) {
      const taskId = String(row.id);
      if (row.owner_id) {
        const personName = names.get(String(row.owner_id));
        const assigned = assigneeNamesByTask.get(taskId) ?? [];
        if (personName && !assigned.includes(personName)) assigneeNamesByTask.set(taskId, [personName, ...assigned]);
      }
    }
  }
  const titleField = config.fields.some(f => f.name === "name") ? "name" : "title";
  const dateField = config.fields.find(f => ["start_date","due_date","needed_date","scheduled_at"].includes(f.name))?.name;
  const statusField = config.fields.find(f => f.name === "status" || f.name === "publication_status")?.name ?? "status";
  const publicationView = filters.vista === "detallada" ? "detallada" : "resumida";
  const viewHref = (vista: string) => {
    const params = new URLSearchParams();
    if (filters.q?.trim()) params.set("q", filters.q.trim());
    params.set("vista", vista);
    return "/m/" + mod + "?" + params.toString();
  };

  return (
    <>
      <PageHeading eyebrow="ESPACIO DE TRABAJO" title={config.title} description={config.description}
        action={canCreate ? <Link href={"/m/" + mod + "/nuevo"} className="btn-primary"><Plus size={15} /> Crear {config.singular}</Link> : undefined} />
      {filters.error ? <div className="toast-error">No se pudo guardar el registro. Revisa los campos y tus permisos.</div> : null}
      {filters.guardado ? <div className="toast-success">Los cambios se guardaron correctamente.</div> : null}
      {filters.archivado ? <div className="toast-success">El registro fue archivado.</div> : null}
      {error ? <div className="toast-error">No se pudieron consultar los datos. Verifica tu sesión y permisos de acceso.</div> : null}
      <section className="surface">
        <form className="filter-bar" action={"/m/" + mod} method="get">
          <div className="filter-search"><Search size={14} /><input className="input" name="q" defaultValue={filters.q ?? ""} placeholder={"Buscar en " + config.title.toLowerCase() + "…"} /></div>
          {mod === "publicaciones" ? <input type="hidden" name="vista" value={publicationView}/> : null}
          <span className="muted" style={{fontSize:10}}>{items.length} {items.length === 1 ? "registro" : "registros"}</span>
        </form>
        {mod === "publicaciones" ? (
          <div className="editorial-view-switch" aria-label="Tipo de vista">
            <Link href={viewHref("resumida")} className={publicationView === "resumida" ? "editorial-view-active" : ""}><PanelsTopLeft size={14}/> Vista resumida</Link>
            <Link href={viewHref("detallada")} className={publicationView === "detallada" ? "editorial-view-active" : ""}><LayoutList size={14}/> Vista detallada</Link>
          </div>
        ) : null}
        {items.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon"><CircleDot size={21} /></div>
            <strong>{filters.q ? "No encontramos coincidencias" : "Todavía no hay " + config.title.toLowerCase()}</strong>
            <p>{filters.q ? "Prueba con otro término de búsqueda." : "Crea el primer registro para empezar a organizar este espacio de trabajo."}</p>
            {!filters.q ? <Link href={"/m/" + mod + "/nuevo"} className="btn-primary"><Plus size={14} /> Crear {config.singular}</Link> : null}
          </div>
        ) : mod === "publicaciones" ? (
          <div className={publicationView === "detallada" ? "editorial-preview-grid editorial-preview-grid-detailed" : "editorial-preview-grid"}>
            {items.map(row => {
              const title = String(row.title ?? "Publicación sin título");
              const platform = String(row.platform ?? "");
              const format = String(row.format ?? "");
              const status = String(row.publication_status ?? "Sin estado");
              const suggestedWindow = String((row.editorial_data as Record<string, unknown> | null)?.fecha_publicacion_sugerida ?? "");
              const scheduled = row.scheduled_at
                ? scheduledLabel(String(row.scheduled_at))
                : row.scheduled_date
                  ? dateLabel(String(row.scheduled_date)) + " · Hora por confirmar"
                  : suggestedWindow || "Sin fecha programada";
              const editorial = row.editorial_data && typeof row.editorial_data === "object" ? row.editorial_data as Record<string, unknown> : {};
              const hook = editorial.hook && typeof editorial.hook === "object" ? editorial.hook as Record<string, unknown> : {};
              const script = editorial.guion && typeof editorial.guion === "object" ? editorial.guion as Record<string, unknown> : {};
              const closure = editorial.cierre && typeof editorial.cierre === "object" ? editorial.cierre as Record<string, unknown> : {};
              const targets: string[] = Array.isArray(row.target_platforms) ? (row.target_platforms as unknown[]).map(value => String(value)) : [];
              const publishedUrl = safeUrl(row.published_url ? String(row.published_url) : null);
              const notes = String(row.notes ?? "").trim();
              const platformIcons: Record<string, typeof Image> = {
                Instagram: Image, Facebook: Users, TikTok: Music2, WhatsApp: MessageCircle,
                "Sitio web": Globe2, "YouTube": Youtube
              };
              const PlatformIcon = platformIcons[platform] ?? FileText;
              return (
                <article className={publicationView === "detallada" ? "editorial-preview-card editorial-preview-card-detailed" : "editorial-preview-card"} key={String(row.id)}>
                  <div className="editorial-preview-top">
                    <span className={"editorial-platform editorial-platform-" + platform.toLowerCase().replace(/[^a-z0-9]+/g,"-")}>
                      <PlatformIcon size={15}/>{platform || "Plataforma sin seleccionar"}
                    </span>
                    <span className={"badge " + statusTone(status)}>{status}</span>
                  </div>
                  <h3>{title}</h3>
                  {editorial.categoria ? <p className="editorial-plan-category">{String(editorial.categoria)}{editorial.celebracion_o_referencia ? " · " + String(editorial.celebracion_o_referencia) : ""}</p> : null}
                  {targets.length ? <div className="editorial-plan-channels">{targets.map(target => <span key={target}>{target}</span>)}</div> : null}
                  {editorial.concepto_creativo ? <p className="editorial-plan-concept">{String(editorial.concepto_creativo)}</p> : null}
                  {publicationView === "resumida" ? (
                    <div className="editorial-summary-meta">
                      <span><CalendarDays size={13}/>{scheduled}</span>
                      <span><FileText size={13}/>{format || "Formato pendiente"}</span>
                    </div>
                  ) : (
                    <div className="editorial-detail-fields">
                      <div className="editorial-detail-field">
                        <span>1. Título</span><strong>{title || "Sin título"}</strong>
                      </div>
                      <div className="editorial-detail-field">
                        <span>2. Plataforma</span><strong>{platform || "Sin plataforma seleccionada"}</strong>
                      </div>
                      <div className="editorial-detail-field">
                        <span>3. Formato</span><strong>{format || "Sin formato seleccionado"}</strong>
                      </div>
                      <div className="editorial-detail-field">
                        <span>4. Fecha sugerida / hora exacta</span><strong>{scheduled}</strong>
                      </div>
                      <div className="editorial-detail-field">
                        <span>5. Estado de publicación</span><strong><span className={"badge " + statusTone(status)}>{status}</span></strong>
                      </div>
                      <div className="editorial-detail-field">
                        <span>6. Diseño</span><strong>{String(row.design_status ?? "Pendiente")}</strong>
                      </div>
                      <div className="editorial-detail-field">
                        <span>7. Copy</span><strong>{String(row.copy_status ?? "Pendiente")}</strong>
                      </div>
                      <div className="editorial-detail-field">
                        <span>8. Aprobación pastoral</span><strong>{String(row.approval_status ?? "Pendiente")}</strong>
                      </div>
                      <div className="editorial-detail-field editorial-detail-field-wide">
                        <span>6. Enlace publicado</span>
                        {publishedUrl ? <a href={publishedUrl} target="_blank" rel="noopener noreferrer">{publishedUrl}<ExternalLink size={12}/></a> : <strong>Sin enlace registrado</strong>}
                      </div>
                      <div className="editorial-detail-field editorial-detail-field-wide editorial-detail-notes">
                        <span>7. Notas</span><p>{notes || "No se añadieron notas para esta publicación."}</p>
                      </div>
                    </div>
                  )}
                  {publicationView === "resumida" && notes ? <p className="editorial-summary-note">{notes}</p> : null}
                  {publicationView === "resumida" && publishedUrl ? <a className="editorial-summary-link" href={publishedUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={12}/> Abrir publicación</a> : null}
                  {Object.keys(editorial).length ? (
                    <details className="editorial-production-details">
                      <summary>Ver ficha completa de producción <span>Hook · guion · planos · utilería · revisión</span></summary>
                      <div className="editorial-production-content">
                        <div className="editorial-production-section">
                          <strong>Hook visual</strong><p>{String(hook.visual ?? "Pendiente")}</p>
                          <strong>Hook hablado</strong><p>{String(hook.hablado ?? "Pendiente")}</p>
                          <strong>Texto en pantalla</strong><p>{String(hook.texto_en_pantalla ?? "Pendiente")}</p>
                          {hook.audio_y_sonido ? <><strong>Entrada de audio</strong><p>{String(hook.audio_y_sonido)}</p></> : null}
                        </div>
                        <div className="editorial-production-section">
                          <strong>Guion completo</strong><p>{String(script.dialogo_completo ?? "Pendiente")}</p>
                          {script.voz_principal ? <><strong>Voz principal</strong><p>{String(script.voz_principal)}</p></> : null}
                          {script.indicacion_de_entrega ? <><strong>Indicaciones de interpretación</strong><p>{String(script.indicacion_de_entrega)}</p></> : null}
                        </div>
                        <div className="editorial-production-section">
                          <strong>Cierre</strong><p>{String(closure.dialogo ?? "Pendiente")}</p>
                          {closure.texto_final ? <><strong>Texto final</strong><p>{String(closure.texto_final)}</p></> : null}
                          {closure.llamado_a_la_accion ? <><strong>Llamado a la acción</strong><p>{String(closure.llamado_a_la_accion)}</p></> : null}
                        </div>
                        <div className="editorial-production-section">
                          <strong>Planos y montaje</strong>
                          {Array.isArray(editorial.planos_y_montaje) ? <ol>{editorial.planos_y_montaje.map((item,index) => <li key={index}>{String(item)}</li>)}</ol> : <p>Pendiente</p>}
                          <strong>Utilería</strong>
                          {Array.isArray(editorial.utileria) ? <ul>{editorial.utileria.map((item,index) => <li key={index}>{String(item)}</li>)}</ul> : <p>Pendiente</p>}
                        </div>
                        <div className="editorial-production-section">
                          <strong>Motion graphics</strong><p>{String(editorial.motion_graphics_opcionales ?? "No especificado")}</p>
                          <strong>Audio</strong><p>{String(editorial.audio ?? "Pendiente")}</p>
                          <strong>Subtítulos</strong><p>{String(editorial.subtitulos ?? "Pendiente")}</p>
                          <strong>Dificultad</strong><p>{String(editorial.dificultad_de_produccion ?? "Sin clasificar")}</p>
                        </div>
                        <div className="editorial-production-section editorial-production-warning">
                          <strong>Notas pastorales, litúrgicas y de verificación</strong>
                          <p>{String(editorial.notas_pastorales_y_de_verificacion ?? "Pendiente de revisión pastoral.")}</p>
                          <strong>Fecha sugerida original</strong><p>{String(editorial.fecha_publicacion_sugerida ?? "Sin fecha")}</p>
                        </div>
                      </div>
                      <Link href={"/m/" + mod + "/" + row.id} className="editorial-production-edit">Editar la ficha de producción <PencilLine size={12}/></Link>
                    </details>
                  ) : null}
                  <div className="editorial-preview-footer">
                    <Link href={"/m/" + mod + "/" + row.id} className="btn-secondary"><PencilLine size={13}/> Ver / editar detalles</Link>
                    {canArchive ? <form action={archivarRegistro}><input type="hidden" name="_module" value={mod}/><input type="hidden" name="_id" value={String(row.id)}/><button type="submit" className="btn-ghost" aria-label={"Archivar " + title} title="Archivar"><Archive size={14}/> Archivar</button></form> : null}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Nombre</th>{dateField ? <th>Fecha</th> : null}{config.table === "tasks" ? <th>Responsables</th> : null}<th>Estado</th><th>Creado</th><th /></tr></thead>
              <tbody>
                {items.map(row => {
                  const title = String(row[titleField] ?? "Sin título");
                  const status = String(row[statusField] ?? "Sin estado");
                  const date = dateField ? String(row[dateField] ?? "") : "";
                  return (
                    <tr key={String(row.id)}>
                      <td><Link href={"/m/" + mod + "/" + row.id} style={{display:"flex",alignItems:"center",gap:9}}><span className="stat-icon" style={{width:27,height:27}}><CircleDot size={13} /></span><span>{title}</span></Link></td>
                      {dateField ? <td><span style={{display:"inline-flex",alignItems:"center",gap:5}}><CalendarDays size={12} />{dateLabel(date)}</span></td> : null}
                      {config.table === "tasks" ? <td><span className="task-assignee-table">{assigneeNamesByTask.get(String(row.id))?.join(" · ") ?? "Sin asignar"}</span></td> : null}
                      <td><span className={"badge " + statusTone(status)}>{status}</span></td>
                      <td>{dateLabel(String(row.created_at ?? "").slice(0,10))}</td>
                      <td style={{display:"flex",alignItems:"center",gap:4}}>
                        <Link href={"/m/" + mod + "/" + row.id} className="btn-ghost" aria-label={"Abrir " + title}><ArrowUpRight size={14} /></Link>
                        {canArchive ? <form action={archivarRegistro}><input type="hidden" name="_module" value={mod}/><input type="hidden" name="_id" value={String(row.id)}/><button type="submit" className="btn-ghost" aria-label={"Archivar " + title} title="Archivar"><Archive size={13}/></button></form> : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <p className="muted" style={{fontSize:9,marginTop:11}}>Se muestran hasta 100 registros recientes. Los elementos archivados se conservan fuera de esta vista.</p>
    </>
  );
}