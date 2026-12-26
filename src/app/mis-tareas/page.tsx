import Link from "next/link";
import { CalendarClock, CheckCircle2, CircleDot, Clock3, ListTodo } from "lucide-react";
import { PageHeading } from "@/components/app-shell";
import { db } from "@/lib/supabase";

function day(value?:string|null){
  if(!value)return "Sin fecha límite";
  return new Intl.DateTimeFormat("es-PA",{dateStyle:"medium",timeZone:"America/Panama"}).format(new Date(value+"T12:00:00"));
}
export default async function MyTasksPage(){
  const supabase=await db();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user)return null;
  const {data:profile}=await supabase.from("profiles").select("id").eq("user_id",user.id).maybeSingle();
  if(!profile)return <><PageHeading eyebrow="ESPACIO PERSONAL" title="Mis tareas" description="Tus responsabilidades asignadas."/><div className="toast-error">Tu cuenta todavía no tiene un perfil de integrante vinculado.</div></>;
  const [{data:owned,error},{data:assignments}] = await Promise.all([
    supabase.from("tasks").select("id,name,due_date,status,priority,description").eq("owner_id",profile.id).is("archived_at",null).order("due_date",{ascending:true,nullsFirst:false}).limit(200),
    supabase.from("task_assignments").select("task_id").eq("profile_id",profile.id).limit(200)
  ]);
  const assignedIds=(assignments??[]).map(a=>a.task_id).filter(id=>!(owned??[]).some(task=>task.id===id));
  const {data:shared}=assignedIds.length?await supabase.from("tasks").select("id,name,due_date,status,priority,description").in("id",assignedIds).is("archived_at",null):{data:[]};
  const tasks=[...(owned??[]),...(shared??[])].sort((a,b)=>(a.due_date??"9999").localeCompare(b.due_date??"9999"));
  const open=tasks.filter(t=>!["Completada","Cancelada","No aplica"].includes(t.status??"")).length;
  return <>
    <PageHeading eyebrow="ESPACIO PERSONAL" title="Mis tareas" description="Lo que tienes asignado, con fechas y estado al día." action={<Link href="/m/tareas/nuevo" className="btn-primary"><ListTodo size={14}/> Nueva tarea</Link>}/>
    <div className="stat-grid">
      {[{label:"Asignadas",value:tasks.length,desc:"Tareas vinculadas a tu perfil",icon:ListTodo},{label:"Por completar",value:open,desc:"Responsabilidades abiertas",icon:Clock3},{label:"Completadas",value:tasks.length-open,desc:"Cerradas o no aplican",icon:CheckCircle2},{label:"Con fecha límite",value:tasks.filter(t=>t.due_date).length,desc:"Entregas con calendario",icon:CalendarClock}].map(s=><div className="surface stat-card" key={s.label}><div className="stat-top">{s.label}<span className="stat-icon"><s.icon size={15}/></span></div><div className="stat-value">{s.value}</div><div className="stat-note">{s.desc}</div></div>)}
    </div>
    <section className="surface">
      <div className="surface-header"><div><h2>Tu lista de trabajo</h2><p>Responsable principal y colaboraciones aceptadas.</p></div><span className="badge badge-info">{open} abiertas</span></div>
      {error?<div className="toast-error" style={{margin:15}}>No se pudieron consultar tus tareas.</div>:tasks.length===0?<div className="empty-state"><div className="empty-icon"><CheckCircle2 size={20}/></div><strong>No tienes tareas asignadas</strong><p>Cuando se te asigne una responsabilidad aparecerá aquí.</p><Link href="/m/tareas" className="btn-secondary">Ver tareas del equipo</Link></div>:
      <div className="surface-body"><div className="list-stack">{tasks.map(task=><Link href={`/m/tareas/${task.id}`} className="list-row" key={task.id}>
        <span className="list-marker"><CircleDot size={14}/></span><span className="list-copy"><strong>{task.name}</strong><small>{task.description??task.priority??"Responsabilidad asignada"}</small></span>
        <span className="list-meta">{day(task.due_date)}<br/><span className={`badge ${task.status==="Completada"?"badge-success":"badge-info"}`} style={{marginTop:5}}>{task.status??"Pendiente"}</span></span>
      </Link>)}</div></div>}
    </section>
  </>;
}