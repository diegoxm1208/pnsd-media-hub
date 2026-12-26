import Link from "next/link";
import { ArrowUpRight, CheckCircle2, CircleDot, Clock3, Eye, ListTodo } from "lucide-react";
import { PageHeading } from "@/components/app-shell";
import { db } from "@/lib/supabase";

const columns=[
  {name:"Pendiente",tone:"badge-warning"},
  {name:"Asignada",tone:"badge-info"},
  {name:"En producción",tone:"badge-info"},
  {name:"En revisión",tone:"badge-warning"},
  {name:"Correcciones",tone:"badge-danger"},
  {name:"Completada",tone:"badge-success"}
];
function due(value?:string|null){
 if(!value)return "Sin fecha";
 return new Intl.DateTimeFormat("es-PA",{day:"numeric",month:"short",timeZone:"America/Panama"}).format(new Date(value+"T12:00:00"));
}
export default async function BoardPage(){
 const supabase=await db();
 const {data:tasks,error}=await supabase.from("tasks").select("id,name,status,due_date,priority,description,owner_id").is("archived_at",null).order("due_date",{ascending:true,nullsFirst:false}).limit(500);
 const rows=tasks??[];
 const assigneeNamesByTask=new Map<string,string[]>();
 if(rows.length){
  const taskIds=rows.map(task=>String(task.id));
  const [{data:profiles},{data:assignments}]=await Promise.all([
   supabase.from("profiles").select("id,first_name,last_name"),
   supabase.from("task_assignments").select("task_id,profile_id").in("task_id",taskIds)
  ]);
  const names=new Map((profiles??[]).map(person=>[String(person.id),[person.first_name,person.last_name].filter(Boolean).join(" ")||"Integrante"]));
  for(const assignment of assignments??[]){
   const taskId=String(assignment.task_id);
   const personName=names.get(String(assignment.profile_id));
   if(personName)assigneeNamesByTask.set(taskId,[...(assigneeNamesByTask.get(taskId)??[]),personName]);
  }
  for(const task of rows){
   const taskId=String(task.id);
   if(task.owner_id){
    const personName=names.get(String(task.owner_id));
    const assigned=assigneeNamesByTask.get(taskId)??[];
    if(personName&&!assigned.includes(personName))assigneeNamesByTask.set(taskId,[personName,...assigned]);
   }
  }
 }
 const open=rows.filter(t=>!["Completada","Cancelada","No aplica"].includes(t.status??"")).length;
 return <>
  <PageHeading eyebrow="OPERACIÓN DEL EQUIPO" title="Tablero" description="Una vista Kanban del trabajo, desde la planificación hasta el cierre." action={<Link href="/m/tareas/nuevo" className="btn-primary"><ListTodo size={14}/> Nueva tarea</Link>}/>
  {error?<div className="toast-error">No fue posible consultar el tablero.</div>:null}
  <div className="surface" style={{padding:14,marginBottom:15,display:"flex",gap:18,alignItems:"center",flexWrap:"wrap"}}>
    <span className="muted" style={{fontSize:10}}>{rows.length} tareas visibles</span><span className="badge badge-info">{open} abiertas</span><span className="badge badge-success">{rows.length-open} cerradas o no aplican</span><span className="muted" style={{fontSize:9,marginLeft:"auto"}}>Vista de seguimiento · hasta 500 registros</span>
  </div>
  <div className="board-grid">
   {columns.map(column=>{
    const items=rows.filter(task=>(task.status??"Pendiente")===column.name);
    return <section className="board-column" key={column.name}>
      <div className="board-column-head"><span className="board-column-title"><i className={`board-dot ${column.tone}`}/>{column.name}</span><span className="board-count">{items.length}</span></div>
      <div className="board-card-list">
       {items.length===0?<div className="board-empty">Sin tareas</div>:items.map(task=><Link href={`/m/tareas/${task.id}`} className="board-card" key={task.id}>
        <span className="board-card-top"><span className={`badge ${column.tone}`}>{column.name}</span><ArrowUpRight size={13} className="muted"/></span>
        <strong>{task.name}</strong>
        {task.description?<p>{task.description}</p>:null}
        <span className="board-assignee-label">{assigneeNamesByTask.get(String(task.id))?.join(" · ")??"Sin asignar"}</span>
        <span className="board-card-foot"><span><Clock3 size={11}/>{due(task.due_date)}</span><span>{task.priority??"Normal"}</span></span>
       </Link>)}
      </div>
    </section>;
   })}
  </div>
  <p className="muted" style={{fontSize:9,marginTop:13}}>Para cambiar el estado, abre una tarea y utiliza su formulario de edición. El movimiento arrastrable entre columnas aún no está implementado.</p>
 </>;
}