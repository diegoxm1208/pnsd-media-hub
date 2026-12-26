import Link from "next/link";
import { notFound } from "next/navigation";
import { Archive, ArrowUpRight, CalendarDays, CircleDot, Plus, Search } from "lucide-react";
import { PageHeading } from "@/components/app-shell";
import { db } from "@/lib/supabase";
import { archivarRegistro } from "@/app/actions";
import { MODULES } from "@/lib/modules";

type Props = { params: Promise<{ mod: string }>; searchParams: Promise<{ q?: string; archivado?: string; guardado?: string; error?: string }> };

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

export default async function ModulePage({ params, searchParams }: Props) {
  const { mod } = await params;
  const filters = await searchParams;
  const config = MODULES[mod];
  if (!config) notFound();
  const supabase = await db();
  const archiveTables = ["events","tasks","productions","deliverables","campaigns","requests","assets","inbox_items","publications"];
  if (!archiveTables.includes(config.table)) notFound();
  let query = supabase.from(config.table).select("*").is("archived_at", null).order("created_at", { ascending: false }).limit(100);
  const { data: canCreate } = config.table === "events" || config.permission === "member"
    ? await supabase.rpc("is_member")
    : await supabase.rpc("has_perm", { p: config.permission });
  const archivePermission = config.table === "inbox_items" ? "inbox.administrar" : config.permission === "member" ? "operacion.administrar" : config.permission;
  const { data: canArchive } = await supabase.rpc("has_perm", { p: archivePermission });
  if (filters.q?.trim()) {
    const field = config.fields.some(f => f.name === "name") ? "name" : config.fields.some(f => f.name === "title") ? "title" : "name";
    query = query.ilike(field, `%${filters.q.trim().replace(/[%_,]/g, "")}%`);
  }
  const { data: rows, error } = await query;
  const items = rows ?? [];
  const titleField = config.fields.some(f => f.name === "name") ? "name" : "title";
  const dateField = config.fields.find(f => ["start_date","due_date","needed_date","scheduled_at"].includes(f.name))?.name;
  const statusField = config.fields.find(f => f.name === "status" || f.name === "publication_status")?.name ?? "status";

  return (
    <>
      <PageHeading eyebrow="ESPACIO DE TRABAJO" title={config.title} description={config.description}
        action={canCreate ? <Link href={`/m/${mod}/nuevo`} className="btn-primary"><Plus size={15} /> Crear {config.singular}</Link> : undefined} />
      {filters.error ? <div className="toast-error">No se pudo guardar el registro. Revisa los campos y tus permisos.</div> : null}
      {filters.guardado ? <div className="toast-success">Los cambios se guardaron correctamente.</div> : null}
      {filters.archivado ? <div className="toast-success">El registro fue archivado.</div> : null}
      {error ? <div className="toast-error">No se pudieron consultar los datos. Verifica tu sesión y permisos de acceso.</div> : null}
      <section className="surface">
        <form className="filter-bar" action={`/m/${mod}`} method="get">
          <div className="filter-search"><Search size={14} /><input className="input" name="q" defaultValue={filters.q ?? ""} placeholder={`Buscar en ${config.title.toLowerCase()}…`} /></div>
          <span className="muted" style={{fontSize:10}}>{items.length} {items.length === 1 ? "registro" : "registros"}</span>
        </form>
        {items.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon"><CircleDot size={21} /></div>
            <strong>{filters.q ? "No encontramos coincidencias" : `Todavía no hay ${config.title.toLowerCase()}`}</strong>
            <p>{filters.q ? "Prueba con otro término de búsqueda." : "Crea el primer registro para empezar a organizar este espacio de trabajo."}</p>
            {!filters.q ? <Link href={`/m/${mod}/nuevo`} className="btn-primary"><Plus size={14} /> Crear {config.singular}</Link> : null}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Nombre</th>{dateField ? <th>Fecha</th> : null}<th>Estado</th><th>Creado</th><th /></tr></thead>
              <tbody>
                {items.map(row => {
                  const title = String(row[titleField] ?? "Sin título");
                  const status = String(row[statusField] ?? "Sin estado");
                  const date = dateField ? String(row[dateField] ?? "") : "";
                  return (
                    <tr key={String(row.id)}>
                      <td><Link href={`/m/${mod}/${row.id}`} style={{display:"flex",alignItems:"center",gap:9}}><span className="stat-icon" style={{width:27,height:27}}><CircleDot size={13} /></span><span>{title}</span></Link></td>
                      {dateField ? <td><span style={{display:"inline-flex",alignItems:"center",gap:5}}><CalendarDays size={12} />{dateLabel(date)}</span></td> : null}
                      <td><span className={`badge ${statusTone(status)}`}>{status}</span></td>
                      <td>{dateLabel(String(row.created_at ?? "").slice(0,10))}</td>
                      <td style={{display:"flex",alignItems:"center",gap:4}}>
                        <Link href={`/m/${mod}/${row.id}`} className="btn-ghost" aria-label={`Abrir ${title}`}><ArrowUpRight size={14} /></Link>
                        {canArchive ? <form action={archivarRegistro}><input type="hidden" name="_module" value={mod}/><input type="hidden" name="_id" value={String(row.id)}/><button type="submit" className="btn-ghost" aria-label={`Archivar ${title}`} title="Archivar"><Archive size={13}/></button></form> : null}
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