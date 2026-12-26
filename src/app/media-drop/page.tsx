import Link from "next/link";
import { ArrowUpRight, Camera, CloudUpload, ExternalLink, FolderUp, ShieldCheck } from "lucide-react";
import { PageHeading } from "@/components/app-shell";
import { db } from "@/lib/supabase";

export default async function MediaDropPage(){
 const supabase=await db();
 const {data:allowed}=await supabase.rpc("has_perm",{p:"operacion.administrar"});
 const {data:links}=allowed?await supabase.from("media_drop_links").select("id,label,expires_at,revoked_at,max_files").is("revoked_at",null).gt("expires_at",new Date().toISOString()).order("created_at",{ascending:false}).limit(20):{data:[]};
 return <>
  <PageHeading eyebrow="ENTREGA DE MATERIAL" title="Media Drop" description="Un punto de entrada sencillo para fotografías, videos y archivos de cobertura."/>
  <section className="surface">
   <div className="surface-body" style={{padding:24}}>
    <span className="empty-icon" style={{width:52,height:52,marginBottom:15,color:"var(--cyan)"}}><CloudUpload size={23}/></span>
    <div className="eyebrow">CONFIGURACIÓN PENDIENTE</div>
    <h2 style={{font:"800 21px Manrope",margin:"8px 0"}}>La carga segura todavía no está habilitada</h2>
    <p className="muted" style={{fontSize:11,lineHeight:1.7,maxWidth:680}}>La base ya contempla enlaces de entrega temporales, caducidad, límites y revocación. Para recibir archivos aquí hace falta configurar el bucket de Supabase Storage, límites, validación de tipo de archivo y el endpoint de carga. No se muestra un botón de carga hasta completar esas protecciones.</p>
    <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:18}}>
     <Link href="/m/biblioteca" className="btn-primary"><FolderUp size={14}/> Registrar enlace externo</Link>
     <Link href="/m/solicitudes" className="btn-secondary"><Camera size={14}/> Ir a solicitudes</Link>
    </div>
   </div>
  </section>
  {allowed?<section className="surface" style={{marginTop:15}}>
   <div className="surface-header"><div><h2>Enlaces temporales registrados</h2><p>En esta versión, la gestión de enlaces no está conectada a una interfaz de creación.</p></div><span className="badge badge-warning">Solo lectura</span></div>
   {(links??[]).length===0?<div className="empty-state"><strong>No hay enlaces activos</strong><p>Cuando se habilite el servicio podrás administrarlos desde aquí.</p></div>:<div className="surface-body"><div className="list-stack">{(links??[]).map(link=><div className="list-row" key={link.id}><span className="list-marker"><ShieldCheck size={15}/></span><span className="list-copy"><strong>{link.label}</strong><small>Caduca: {new Intl.DateTimeFormat("es-PA",{dateStyle:"medium",timeZone:"America/Panama"}).format(new Date(link.expires_at))}</small></span><span className="badge badge-info">Vigente</span></div>)}</div></div>}
  </section>:null}
  <section className="surface" style={{marginTop:15}}>
   <div className="surface-header"><div><h2>Alternativas disponibles ahora</h2><p>No hace falta detener una producción por el método de entrega.</p></div></div>
   <div className="surface-body" style={{display:"grid",gap:8}}>
    {[{name:"Google Drive",detail:"Registra el enlace del archivo o carpeta.",url:"/m/biblioteca"},{name:"Pic-Time",detail:"Guarda el enlace de la galería final.",url:"/m/biblioteca"},{name:"WhatsApp",detail:"Anota la entrega recibida por conversación.",url:"/m/entregables"},{name:"Entrega presencial",detail:"Registra el método sin adjuntar un archivo.",url:"/m/entregables"}].map(item=><Link key={item.name} href={item.url} className="search-result"><span className="search-result-icon"><ExternalLink size={14}/></span><span className="search-result-copy"><strong>{item.name}</strong><small>{item.detail}</small></span><ArrowUpRight size={14} className="muted"/></Link>)}
   </div>
  </section>
 </>;
}