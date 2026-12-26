import Link from "next/link";
import { Activity, CalendarCheck, Clock3, FileCheck2, Users, Send, ExternalLink, Image, Music2, Facebook, Youtube, Globe2, FileText, PencilLine } from "lucide-react";
import { PageHeading } from "@/components/app-shell";
import { db } from "@/lib/supabase";

function scheduledLabel(value?: string | null) {
  if (!value) return "Fecha pendiente";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Fecha no válida";
  return new Intl.DateTimeFormat("es-PA", { dateStyle: "full", timeStyle: "short", timeZone: "America/Panama" }).format(date);
}
function statusClass(value?: string | null) {
  const status = (value ?? "").toLowerCase();
  if (status === "publicada") return "badge-success";
  if (status === "cancelada") return "badge-danger";
  if (["en revisión","en preparación","planificada"].includes(status)) return "badge-warning";
  return "badge-info";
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
const platformIcons: Record<string, typeof Image> = {
  Instagram: Image,
  Facebook: Facebook,
  TikTok: Music2,
  WhatsApp: Users,
  "Sitio web": Globe2,
  YouTube: Youtube
};

export default async function InformesPage(){
  const supabase=await db();
  const [events,tasks,done,late,productions,requests,publications] = await Promise.all([
    supabase.from("events").select("id,name,start_date,status,category").is("archived_at",null).order("start_date",{ascending:false}).limit(300),
    supabase.from("tasks").select("id,name,due_date,status,priority,owner_id").is("archived_at",null).limit(500),
    supabase.from("tasks").select("id",{count:"exact",head:true}).is("archived_at",null).eq("status","Completada"),
    supabase.from("tasks").select("id",{count:"exact",head:true}).is("archived_at",null).lt("due_date",new Date().toISOString().slice(0,10)).not("status","in",'("Completada","Cancelada","No aplica")'),
    supabase.from("productions").select("id,name,status,due_date").is("archived_at",null).limit(300),
    supabase.from("requests").select("id,status").is("archived_at",null).limit(300),
    supabase.from("publications").select("id,title,platform,format,scheduled_at,publication_status,published_url,notes").is("archived_at",null).order("scheduled_at",{ascending:true,nullsFirst:false}).limit(300)
  ]);
  const taskRows=tasks.data??[];
  const publicationRows=publications.data??[];
  const closed=done.count??0;
  const total=taskRows.length;
  const completion=total?Math.round(closed/total*100):0;
  const grouped=new Map<string,number>();
  for(const task of taskRows){const key=task.status??"Sin estado";grouped.set(key,(grouped.get(key)??0)+1);}
  const max=Math.max(1,...Array.from(grouped.values()));
  const publishedCount=publicationRows.filter(p=>(p.publication_status??"").toLowerCase()==="publicada").length;
  const inProgressCount=publicationRows.filter(p=>["en preparación","en revisión","aprobada"].includes((p.publication_status??"").toLowerCase())).length;
  const scheduledCount=publicationRows.filter(p=>Boolean(p.scheduled_at)&&!(p.publication_status??"").toLowerCase().includes("cancelada")).length;
  const metrics=[
    {label:"Eventos registrados",value:events.data?.length??0,icon:CalendarCheck,desc:"Eventos disponibles en la agenda"},
    {label:"Tareas completadas",value:closed,icon:FileCheck2,desc:"Cierre registrado en el sistema"},
    {label:"Tareas vencidas",value:late.count??0,icon:Clock3,desc:"Pendientes con fecha anterior a hoy"},
    {label:"Solicitudes",value:requests.data?.length??0,icon:Users,desc:"Peticiones recibidas y gestionadas"},
    {label:"Publicaciones editoriales",value:publicationRows.length,icon:Send,desc:"Registros activos del calendario editorial"},
    {label:"Publicadas",value:publishedCount,icon:Activity,desc:"Con estado Publicada"}
  ];
  return <>
    <PageHeading eyebrow="SEGUIMIENTO Y RESULTADOS" title="Informes" description="Indicadores construidos con los registros actuales del Media Hub. El Calendario editorial está conectado a este informe."/>
    <div className="stat-grid">{metrics.map(m=><div className="surface stat-card" key={m.label}><div className="stat-top">{m.label}<span className="stat-icon"><m.icon size={15}/></span></div><div className="stat-value">{m.value}</div><div className="stat-note">{m.desc}</div></div>)}</div>
    <div className="report-editorial-kpis">
      <div><span>Con fecha programada</span><strong>{scheduledCount}</strong></div>
      <div><span>En preparación / revisión / aprobación</span><strong>{inProgressCount}</strong></div>
      <div><span>Sin fecha asignada</span><strong>{publicationRows.filter(p=>!p.scheduled_at).length}</strong></div>
    </div>
    <section className="surface report-publications-section">
      <div className="surface-header">
        <div><h2>Seguimiento del calendario editorial</h2><p>Publicaciones y detalles guardados en el módulo Calendario editorial.</p></div>
        <Link href="/m/publicaciones" className="btn-secondary">Abrir calendario editorial</Link>
      </div>
      <div className="report-publications-list">
        {publicationRows.length===0 ? <div className="empty-state"><div className="empty-icon"><Send size={18}/></div><strong>No hay publicaciones activas</strong><p>Las publicaciones que registres aparecerán automáticamente en este informe.</p><Link href="/m/publicaciones/nuevo" className="btn-secondary">Crear publicación</Link></div> :
          publicationRows.map(p=>{
            const PlatformIcon=platformIcons[p.platform??""]??FileText;
            const url=safeUrl(p.published_url);
            const status=p.publication_status??"Sin estado";
            return <article className="report-publication-row" key={p.id}>
              <div className="report-publication-heading">
                <span className="report-platform"><PlatformIcon size={14}/>{p.platform??"Sin plataforma"}</span>
                <span className={"badge "+statusClass(status)}>{status}</span>
              </div>
              <h3>{p.title??"Publicación sin título"}</h3>
              <div className="report-publication-fields">
                <div><span>Formato</span><strong>{p.format??"Sin formato"}</strong></div>
                <div><span>Fecha y hora</span><strong>{scheduledLabel(p.scheduled_at)}</strong></div>
                <div className="report-publication-url"><span>Enlace publicado</span>{url?<a href={url} target="_blank" rel="noopener noreferrer">{url}<ExternalLink size={12}/></a>:<strong>Sin enlace registrado</strong>}</div>
                <div className="report-publication-notes"><span>Notas</span><p>{p.notes?.trim()||"No se añadieron notas."}</p></div>
              </div>
              <div className="report-publication-actions"><Link href={"/m/publicaciones/"+p.id} className="btn-ghost"><PencilLine size={13}/> Ver / editar</Link></div>
            </article>;
          })}
      </div>
      <p className="muted report-publications-footnote">Se muestran hasta 300 publicaciones activas. Los registros archivados permanecen en el historial del módulo.</p>
    </section>
    <div className="dashboard-grid">
      <section className="surface">
        <div className="surface-header"><div><h2>Distribución de tareas</h2><p>Estado de las tareas registradas (hasta 500).</p></div></div>
        <div className="surface-body">
          <div style={{display:"flex",alignItems:"baseline",gap:8,marginBottom:18}}><strong style={{font:"800 34px Manrope"}}>{completion}%</strong><span className="muted" style={{fontSize:10}}>completadas en la consulta actual</span></div>
          <div style={{height:7,borderRadius:20,background:"var(--panel-3)",overflow:"hidden"}}><div style={{height:"100%",width:completion+"%",background:"linear-gradient(90deg,#0875aa,#00b9e8)",borderRadius:20}}/></div>
          <div style={{display:"grid",gap:14,marginTop:22}}>
            {Array.from(grouped.entries()).sort((a,b)=>b[1]-a[1]).map(([status,count])=><div key={status}>
              <div style={{display:"flex",justifyContent:"space-between",fontSize:10,marginBottom:6}}><span style={{color:"var(--muted)"}}>{status}</span><strong>{count}</strong></div>
              <div style={{height:5,borderRadius:20,background:"var(--panel-3)",overflow:"hidden"}}><div style={{height:"100%",width:(count/max*100)+"%",background:"#1599c7",borderRadius:20}}/></div>
            </div>)}
            {grouped.size===0?<p className="muted" style={{fontSize:10}}>No hay tareas para analizar todavía.</p>:null}
          </div>
        </div>
      </section>
      <section className="surface">
        <div className="surface-header"><div><h2>Producciones recientes</h2><p>Estado y fechas registradas.</p></div></div>
        <div className="surface-body">
          {(productions.data??[]).length===0?<div className="empty-state"><div className="empty-icon"><Activity size={18}/></div><strong>Sin producciones</strong><p>Cuando el equipo cree producciones podrás consultar su evolución aquí.</p></div>:
          <div className="list-stack">{(productions.data??[]).slice(0,7).map(p=><div className="list-row" key={p.id}><div className="list-copy"><strong>{p.name}</strong><small>{p.due_date??"Sin fecha límite"}</small></div><span className="badge badge-info">{p.status??"Pendiente"}</span></div>)}</div>}
        </div>
      </section>
    </div>
    <p className="muted" style={{fontSize:9,marginTop:14}}>Los indicadores utilizan los registros visibles para tu rol y los límites de consulta indicados. Las publicaciones programadas no se cuentan como publicadas hasta cambiar su estado a “Publicada”.</p>
  </>;
}