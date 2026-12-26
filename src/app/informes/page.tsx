import { Activity, CalendarCheck, Clock3, FileCheck2, Users } from "lucide-react";
import { PageHeading } from "@/components/app-shell";
import { db } from "@/lib/supabase";

export default async function InformesPage(){
  const supabase=await db();
  const [events,tasks,done,late,productions,requests] = await Promise.all([
    supabase.from("events").select("id,name,start_date,status,category").is("archived_at",null).order("start_date",{ascending:false}).limit(300),
    supabase.from("tasks").select("id,name,due_date,status,priority,owner_id").is("archived_at",null).limit(500),
    supabase.from("tasks").select("id",{count:"exact",head:true}).is("archived_at",null).eq("status","Completada"),
    supabase.from("tasks").select("id",{count:"exact",head:true}).is("archived_at",null).lt("due_date",new Date().toISOString().slice(0,10)).not("status","in",'("Completada","Cancelada","No aplica")'),
    supabase.from("productions").select("id,name,status,due_date").is("archived_at",null).limit(300),
    supabase.from("requests").select("id,status").is("archived_at",null).limit(300)
  ]);
  const taskRows=tasks.data??[];
  const closed=done.count??0;
  const total=taskRows.length;
  const completion=total?Math.round(closed/total*100):0;
  const grouped=new Map<string,number>();
  for(const task of taskRows){const key=task.status??"Sin estado";grouped.set(key,(grouped.get(key)??0)+1);}
  const max=Math.max(1,...Array.from(grouped.values()));
  const metrics=[
    {label:"Eventos registrados",value:events.data?.length??0,icon:CalendarCheck,desc:"Eventos disponibles en la agenda"},
    {label:"Tareas completadas",value:closed,icon:FileCheck2,desc:"Cierre registrado en el sistema"},
    {label:"Tareas vencidas",value:late.count??0,icon:Clock3,desc:"Pendientes con fecha anterior a hoy"},
    {label:"Solicitudes",value:requests.data?.length??0,icon:Users,desc:"Peticiones recibidas y gestionadas"}
  ];
  return <>
    <PageHeading eyebrow="SEGUIMIENTO Y RESULTADOS" title="Informes" description="Indicadores construidos con los registros actuales del Media Hub. Sin estimaciones ni datos de muestra."/>
    <div className="stat-grid">{metrics.map(m=><div className="surface stat-card" key={m.label}><div className="stat-top">{m.label}<span className="stat-icon"><m.icon size={15}/></span></div><div className="stat-value">{m.value}</div><div className="stat-note">{m.desc}</div></div>)}</div>
    <div className="dashboard-grid">
      <section className="surface">
        <div className="surface-header"><div><h2>Distribución de tareas</h2><p>Estado de las tareas registradas (hasta 500).</p></div></div>
        <div className="surface-body">
          <div style={{display:"flex",alignItems:"baseline",gap:8,marginBottom:18}}><strong style={{font:"800 34px Manrope"}}>{completion}%</strong><span className="muted" style={{fontSize:10}}>completadas en la consulta actual</span></div>
          <div style={{height:7,borderRadius:20,background:"var(--panel-3)",overflow:"hidden"}}><div style={{height:"100%",width:`${completion}%`,background:"linear-gradient(90deg,#0875aa,#00b9e8)",borderRadius:20}}/></div>
          <div style={{display:"grid",gap:14,marginTop:22}}>
            {Array.from(grouped.entries()).sort((a,b)=>b[1]-a[1]).map(([status,count])=><div key={status}>
              <div style={{display:"flex",justifyContent:"space-between",fontSize:10,marginBottom:6}}><span style={{color:"var(--muted)"}}>{status}</span><strong>{count}</strong></div>
              <div style={{height:5,borderRadius:20,background:"var(--panel-3)",overflow:"hidden"}}><div style={{height:"100%",width:`${count/max*100}%`,background:"#1599c7",borderRadius:20}}/></div>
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
    <p className="muted" style={{fontSize:9,marginTop:14}}>Los indicadores utilizan los registros visibles para tu rol y los límites de consulta indicados. La carga histórica completa y exportaciones avanzadas requieren la siguiente capa de analítica.</p>
  </>;
}