import Link from "next/link";
import { ArrowUpRight, CalendarClock, CheckCircle2, CircleDot, Clock3, ListTodo, Send } from "lucide-react";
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

const publicationColumns=[
  {name:"Planificada",tone:"badge-info"},
  {name:"En preparación",tone:"badge-info"},
  {name:"En revisión",tone:"badge-warning"},
  {name:"Aprobada",tone:"badge-success"},
  {name:"Publicada",tone:"badge-success"},
  {name:"Cancelada",tone:"badge-danger"}
];

function due(value?:string|null){
 if(!value)return "Sin fecha";
 return new Intl.DateTimeFormat("es-PA",{day:"numeric",month:"short",timeZone:"America/Panama"}).format(new Date(value+"T12:00:00"));
}

function scheduled(value?:string|null){
 if(!value)return "Sin fecha programada";
 const date=new Date(value);
 if(Number.isNaN(date.getTime()))return "Fecha no válida";
 return new Intl.DateTimeFormat("es-PA",{dateStyle:"medium",timeStyle:"short",timeZone:"America/Panama"}).format(date);
}

export default async function BoardPage(){
 const supabase=await db();
 const [{data:tasks,error},{data:publications, error:publicationsError}]=await Promise.all([
  supabase.from("tasks").select("id,name,status,due_date,priority,description,owner_id").is("archived_at",null).order("due_date",{ascending:true,nullsFirst:false}).limit(500),
  supabase.from("publications").select("id,title,platform,format,scheduled_at,publication_status,published_url").is("archived_at",null).order("scheduled_at",{ascending:true,nullsFirst:false}).limit(500)
 ]);
 const rows=tasks??[];
 const publicationRows=publications??[];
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
 const publishedCount=publicationRows.filter(item=>(item.publication_status??"Planificada")==="Publicada").length;
 const publicationOpen=publicationRows.filter(item=>!["Publicada","Cancelada"].includes(item.publication_status??"Planificada")).length;

 return <>
  <PageHeading eyebrow="OPERACIÓN DEL EQUIPO" title="Tablero" description="Seguimiento visual de las tareas del equipo y de las publicaciones del calendario editorial." action={<div style={{display:"flex",gap:8,flexWrap:"wrap"}}><Link href="/m/tareas/nuevo" className="btn-secondary"><ListTodo size={14}/> Nueva tarea</Link><Link href="/m/publicaciones/nuevo" className="btn-primary"><Send size={14}/> Nueva publicación</Link></div>}/>

  <section aria-labelledby="tasks-board-title">
   <div className="surface-header" style={{marginBottom:12}}>
    <div><h2 id="tasks-board-title">Tareas del equipo</h2><p>Responsabilidades desde su asignación hasta su finalización.</p></div>
   </div>
   {error?<div className="toast-error">No fue posible consultar las tareas del tablero.</div>:null}
   <div className="surface" style={{padding:14,marginBottom:15,display:"flex",gap:18,alignItems:"center",flexWrap:"wrap"}}>
    <span className="muted" style={{fontSize:10}}>{rows.length} tareas visibles</span>
    <span className="badge badge-info">{open} abiertas</span>
    <span className="badge badge-success">{rows.length-open} cerradas o no aplican</span>
    <span className="muted" style={{fontSize:9,marginLeft:"auto"}}>Hasta 500 registros</span>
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
  </section>

  <section aria-labelledby="editorial-board-title" style={{marginTop:28}}>
   <div className="surface-header" style={{marginBottom:12}}>
    <div><h2 id="editorial-board-title">Calendario editorial</h2><p>Publicaciones organizadas según su avance editorial y fecha programada.</p></div>
    <Link href="/m/publicaciones" className="btn-secondary">Abrir calendario editorial <ArrowUpRight size={13}/></Link>
   </div>
   {publicationsError?<div className="toast-error">No fue posible consultar las publicaciones editoriales.</div>:null}
   <div className="surface" style={{padding:14,marginBottom:15,display:"flex",gap:18,alignItems:"center",flexWrap:"wrap"}}>
    <span className="muted" style={{fontSize:10}}>{publicationRows.length} publicaciones visibles</span>
    <span className="badge badge-info">{publicationOpen} por completar</span>
    <span className="badge badge-success">{publishedCount} publicadas</span>
    <span className="muted" style={{fontSize:9,marginLeft:"auto"}}>Hasta 500 registros</span>
   </div>
   <div className="board-grid">
    {publicationColumns.map(column=>{
     const items=publicationRows.filter(item=>(item.publication_status??"Planificada")===column.name);
     return <section className="board-column" key={column.name}>
      <div className="board-column-head"><span className="board-column-title"><i className={`board-dot ${column.tone}`}/>{column.name}</span><span className="board-count">{items.length}</span></div>
      <div className="board-card-list">
       {items.length===0?<div className="board-empty">Sin publicaciones</div>:items.map(publication=><Link href={`/m/publicaciones/${publication.id}`} className="board-card" key={publication.id}>
        <span className="board-card-top"><span className={`badge ${column.tone}`}>{column.name}</span><ArrowUpRight size={13} className="muted"/></span>
        <strong>{publication.title??"Publicación sin título"}</strong>
        <p>{[publication.platform,publication.format].filter(Boolean).join(" · ")||"Plataforma y formato pendientes"}</p>
        <span className="board-assignee-label">{publication.published_url?"Enlace de publicación registrado":"Sin enlace publicado registrado"}</span>
        <span className="board-card-foot"><span><CalendarClock size={11}/>{scheduled(publication.scheduled_at)}</span><span>Ver detalle</span></span>
       </Link>)}
      </div>
     </section>;
    })}
   </div>
   <p className="muted" style={{fontSize:9,marginTop:13}}>Las tarjetas abren el registro correspondiente para consultar o modificar la publicación. El tablero refleja el estado editorial guardado; no realiza publicaciones automáticas en redes sociales.</p>
  </section>
 </>;
}
