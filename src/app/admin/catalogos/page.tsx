import {redirect} from "next/navigation";
import Link from "next/link";
import {PageHeading} from "@/components/app-shell";
import {db} from "@/lib/supabase";
import {crearOpcionComunidad,archivarOpcionComunidad} from "@/app/actions";
import {ArrowLeft,Plus,Archive} from "lucide-react";
export default async function CatalogosPage({searchParams}:{searchParams:Promise<{error?:string;guardado?:string;archivado?:string}>}){
 const params=await searchParams,sb=await db(),{data:allowed}=await sb.rpc("has_perm",{p:"equipo.administrar"});
 if(!allowed)redirect("/");
 const [{data:pastorals},{data:chapels}]=await Promise.all([
  sb.from("pastorals").select("id,name").is("archived_at",null).order("name"),
  sb.from("chapels").select("id,name").is("archived_at",null).order("name")
 ]);
 return <>
  <PageHeading eyebrow="CONFIGURACIÓN · SUPERADMIN" title="Pastorales y capillas" description="Administra las opciones que aparecen al configurar los perfiles. No necesitas editar código." action={<Link href="/equipo" className="btn-secondary"><ArrowLeft size={14}/> Volver al equipo</Link>}/>
  {params.guardado?<div className="toast-success">La opción se añadió correctamente.</div>:null}
  {params.archivado?<div className="toast-success">La opción se archivó y ya no aparecerá para nuevas selecciones.</div>:null}
  {params.error?<div className="toast-error">{params.error==="duplicado"?"Ya existe una opción con ese nombre.": "No se pudo completar el cambio. Revisa los datos."}</div>:null}
  <div className="dashboard-grid">
   <section className="surface"><div className="surface-header"><div><h2>Pastorales y apostolados</h2><p>{pastorals?.length??0} opciones activas</p></div></div>
    <form action={crearOpcionComunidad} className="surface-body" style={{display:"flex",gap:8}}><input type="hidden" name="kind" value="pastoral"/><input className="input" name="name" required maxLength={120} placeholder="Ej. Pastoral de la Esperanza"/><button className="btn-primary" type="submit"><Plus size={14}/> Añadir</button></form>
    <div className="surface-body" style={{paddingTop:0}}>{(pastorals??[]).map(item=><div className="list-row" key={item.id}><div className="list-copy"><strong>{item.name}</strong></div>{item.name!=="Pastoral de Medios"?<form action={archivarOpcionComunidad}><input type="hidden" name="kind" value="pastoral"/><input type="hidden" name="id" value={item.id}/><button className="icon-button" title="Archivar opción"><Archive size={14}/></button></form>:<span className="badge badge-info">Para todos</span>}</div>)}</div>
   </section>
   <section className="surface"><div className="surface-header"><div><h2>Capillas y comunidades</h2><p>{chapels?.length??0} opciones activas</p></div></div>
    <form action={crearOpcionComunidad} className="surface-body" style={{display:"flex",gap:8}}><input type="hidden" name="kind" value="capilla"/><input className="input" name="name" required maxLength={120} placeholder="Ej. Comunidad San Miguel"/><button className="btn-primary" type="submit"><Plus size={14}/> Añadir</button></form>
    <div className="surface-body" style={{paddingTop:0}}>{(chapels??[]).map(item=><div className="list-row" key={item.id}><div className="list-copy"><strong>{item.name}</strong></div><form action={archivarOpcionComunidad}><input type="hidden" name="kind" value="capilla"/><input type="hidden" name="id" value={item.id}/><button className="icon-button" title="Archivar opción"><Archive size={14}/></button></form></div>)}</div>
   </section>
  </div>
 </>;
}
