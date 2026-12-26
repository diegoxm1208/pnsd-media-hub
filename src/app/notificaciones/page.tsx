import Link from "next/link";
import { Bell, Check, Settings2 } from "lucide-react";
import { PageHeading } from "@/components/app-shell";
import { db } from "@/lib/supabase";
import { marcarNotificacionLeida, guardarPreferencias } from "@/app/actions";

export default async function NotificationsPage({searchParams}:{searchParams:Promise<{error?:string;guardado?:string}>}){
  const params=await searchParams;
  const supabase=await db();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user) return null;
  const [{data:notifications,error},{data:preferences}] = await Promise.all([
    supabase.from("notifications").select("id,title,body,category,action_url,read_at,created_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(80),
    supabase.from("notification_preferences").select("in_app,web_push,whatsapp").eq("user_id",user.id).maybeSingle()
  ]);
  return <>
    <PageHeading eyebrow="CENTRO PERSONAL" title="Notificaciones" description="Avisos internos y preferencias de comunicación de tu cuenta."/>
    {params.error?<div className="toast-error">No se pudieron guardar las preferencias.</div>:null}
    {params.guardado?<div className="toast-success">Preferencias actualizadas.</div>:null}
    <div className="dashboard-grid">
      <section className="surface">
        <div className="surface-header"><div><h2>Actividad reciente</h2><p>{(notifications??[]).filter(n=>!n.read_at).length} avisos sin leer</p></div></div>
        {error?<div className="toast-error" style={{margin:15}}>No se pudieron consultar las notificaciones.</div>:null}
        {(notifications??[]).length===0?<div className="empty-state"><div className="empty-icon"><Bell size={19}/></div><strong>Todo está al día</strong><p>Cuando se te asigne una tarea o haya una actualización importante, aparecerá aquí.</p></div>:
        <div>{(notifications??[]).map(n=><div className="search-result" key={n.id} style={{alignItems:"flex-start"}}>
          <span className="search-result-icon"><Bell size={14}/></span>
          <span className="search-result-copy"><strong>{n.title}</strong><small>{n.body??n.category} · {new Intl.DateTimeFormat("es-PA",{dateStyle:"medium",timeStyle:"short",timeZone:"America/Panama"}).format(new Date(n.created_at))}</small>
            {n.action_url?<Link href={n.action_url} style={{display:"inline-block",marginTop:6,fontSize:9,color:"#42c6e8"}}>Abrir detalle →</Link>:null}
          </span>
          {!n.read_at?<form action={marcarNotificacionLeida}><input type="hidden" name="id" value={n.id}/><button className="btn-ghost" type="submit" title="Marcar como leída"><Check size={14}/></button></form>:<span className="badge badge-success">Leída</span>}
        </div>)}</div>}
      </section>
      <section className="surface" style={{height:"fit-content"}}>
        <div className="surface-header"><div><h2>Preferencias</h2><p>Elige cómo quieres recibir avisos.</p></div><Settings2 size={16} className="muted"/></div>
        <form action={guardarPreferencias} className="surface-body">
          {[
            {name:"in_app",label:"Notificaciones internas",desc:"Avisos dentro de Media Hub",checked:preferences?.in_app??true},
            {name:"web_push",label:"Notificaciones web",desc:"Este canal requiere habilitar permiso del navegador",checked:preferences?.web_push??false},
            {name:"whatsapp",label:"WhatsApp",desc:"Disponible cuando se configure la API oficial",checked:preferences?.whatsapp??false}
          ].map(option=><label key={option.name} style={{display:"flex",gap:10,padding:"12px 0",borderBottom:"1px solid var(--line)",alignItems:"flex-start",cursor:"pointer"}}>
            <input name={option.name} type="checkbox" defaultChecked={option.checked} style={{accentColor:"#00b9e8",marginTop:2}}/>
            <span><strong style={{display:"block",fontSize:10}}>{option.label}</strong><small className="muted" style={{fontSize:9}}>{option.desc}</small></span>
          </label>)}
          <button className="btn-primary" type="submit" style={{width:"100%",marginTop:15}}>Guardar preferencias</button>
        </form>
      </section>
    </div>
  </>;
}