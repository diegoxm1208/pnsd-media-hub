import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, Search } from "lucide-react";
import { PageHeading } from "@/components/app-shell";
import { db } from "@/lib/supabase";

export default async function SearchPage({searchParams}:{searchParams:Promise<{q?:string}>}){
  const {q=""}=await searchParams;
  const term=q.trim().replace(/[%_,]/g,"").slice(0,80);
  const supabase=await db();
  let results:{id:string;title:string;detail:string;href:string;kind:string}[]=[];
  let errors=0;
  if(term.length>=2){
    const specs=[
      {table:"events",field:"name",label:"Evento",href:"/m/eventos",detail:"category"},
      {table:"tasks",field:"name",label:"Tarea",href:"/m/tareas",detail:"status"},
      {table:"productions",field:"name",label:"Producción",href:"/m/producciones",detail:"status"},
      {table:"campaigns",field:"name",label:"Campaña",href:"/m/campanas",detail:"status"},
      {table:"requests",field:"name",label:"Solicitud",href:"/m/solicitudes",detail:"status"}
    ];
    const lookups=await Promise.all(specs.map(s=>supabase.from(s.table).select(`id,${s.field},${s.detail}`).ilike(s.field,`%${term}%`).limit(8)));
    lookups.forEach((lookup,i)=>{
      const result = lookup as unknown as { data: Array<Record<string, unknown>> | null; error: unknown };
      if(result.error){errors++;return;}
      const spec=specs[i];
      for(const row of result.data??[]) {
        const id=String(row.id??"");
        if(!id) continue;
        results.push({id,title:String(row[spec.field]??""),detail:String(row[spec.detail]??"Sin detalles"),href:`${spec.href}/${id}`,kind:spec.label});
      }
    });
  }
  return <>
    <PageHeading eyebrow="BÚSQUEDA UNIVERSAL" title="Buscar en Media Hub" description="Encuentra actividades, tareas, campañas, producciones y solicitudes."/>
    <section className="surface">
      <form action="/buscar" method="get" className="surface-body" style={{display:"flex",gap:9}}>
        <div className="filter-search" style={{maxWidth:"none"}}><Search size={15}/><input className="input" name="q" defaultValue={q} autoFocus placeholder="Escribe al menos dos caracteres…"/></div>
        <button className="btn-primary" type="submit">Buscar</button>
      </form>
      {term.length<2?<div className="empty-state"><div className="empty-icon"><Search size={19}/></div><strong>¿Qué estás buscando?</strong><p>Busca por el nombre de una actividad, tarea, producción o solicitud.</p></div>:
        results.length===0?<div className="empty-state"><strong>Sin resultados para “{term}”</strong><p>Prueba con otro término. Solo se muestran registros a los que tu cuenta puede acceder.</p></div>:
        <div>{results.map((r,i)=><Link href={r.href} className="search-result" key={`${r.kind}-${r.id}-${i}`}><span className="search-result-icon"><Search size={15}/></span><span className="search-result-copy"><strong>{r.title}</strong><small>{r.kind} · {r.detail}</small></span><ArrowUpRight size={14} className="muted"/></Link>)}</div>}
    </section>
    {errors>0?<p className="muted" style={{fontSize:9,marginTop:10}}>Algunos módulos no estuvieron disponibles para esta búsqueda por permisos o configuración.</p>:null}
  </>;
}