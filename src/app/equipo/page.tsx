import Link from "next/link";
import { Plus, Search, Users, UserRound, ShieldCheck, Pencil, CheckCircle2 } from "lucide-react";
import { PageHeading } from "@/components/app-shell";
import { crearIntegrante, cambiarEstadoIntegrante, resolverSolicitudVinculacion } from "@/app/actions";
import { db } from "@/lib/supabase";

const statusLabel: Record<string,string> = { invitado:"Invitado", activo:"Activo", inactivo:"Inactivo", suspendido:"Suspendido", archivado:"Archivado" };
export default async function EquipoPage({ searchParams }: { searchParams:Promise<{q?:string;nuevo?:string;error?:string;creado?:string;actualizado?:string;solicitud?:string}> }) {
  const params=await searchParams;
  const supabase=await db();
  const [{data:profiles,error}, {data:{user}}] = await Promise.all([
    supabase.from("profiles").select("id,first_name,last_name,status,email,username,avatar_url,specialties,availability,created_at").order("last_name").limit(250),
    supabase.auth.getUser()
  ]);
  const {data:canManage}=await supabase.rpc("has_perm",{p:"equipo.administrar"});
  const {data:canSeeContacts}=await supabase.rpc("has_perm",{p:"equipo.contactos"});
  const {data:pendingLinkRequests}=canManage
    ? await supabase.from("profile_link_requests").select("id,profile_id,requester_username,created_at").eq("status","pendiente").order("created_at",{ascending:true})
    : {data:[]};
  const requestPeople=(pendingLinkRequests??[]).map(request=>({request,profile:(profiles??[]).find(person=>person.id===request.profile_id)}));
  const term=(params.q??"").trim().toLowerCase();
  const people=(profiles??[]).filter(p=>!term || `${p.first_name} ${p.last_name}`.toLowerCase().includes(term));
  return (
    <>
      <PageHeading eyebrow="ORGANIZACIÓN" title="Equipo" description="Directorio privado de integrantes y colaboradores del Equipo de Medios."
        action={canManage?<><Link href="/admin/catalogos" className="btn-secondary">Pastorales y capillas</Link><Link href={params.nuevo?"#nuevo":"/equipo?nuevo=1#nuevo"} className="btn-primary"><Plus size={14}/> Añadir integrante</Link></>:undefined}/>
      {params.error?<div className="toast-error">No se pudo completar la operación. Revisa los datos y los permisos asignados.</div>:null}
      {params.creado?<div className="toast-success">El integrante fue registrado.</div>:null}
      {params.actualizado?<div className="toast-success">El estado fue actualizado.</div>:null}
      {params.solicitud==="aprobada"?<div className="toast-success">La cuenta quedó vinculada al perfil.</div>:null}
      {params.solicitud==="rechazada"?<div className="toast-success">La solicitud fue rechazada.</div>:null}
      {params.error==="solicitud"?<div className="toast-error">No se pudo procesar la solicitud. Puede que ya haya sido atendida o que la cuenta esté vinculada a otro perfil.</div>:null}
      {canManage && requestPeople.length>0 ? <section className="surface" style={{marginBottom:16}}>
        <div className="surface-header"><div><h2>Solicitudes para vincular perfiles</h2><p>Confirma que la persona corresponde al registro antes de aprobar.</p></div><span className="badge badge-warning">{requestPeople.length} pendiente(s)</span></div>
        <div className="surface-body" style={{display:"grid",gap:10}}>
          {requestPeople.map(({request,profile})=><div className="profile-link-request" key={request.id}>
            <div><strong>{profile ? profile.first_name+" "+profile.last_name : "Perfil no disponible"}</strong><p className="muted" style={{margin:"4px 0",fontSize:11}}>{request.requester_username ? "@"+request.requester_username : "Usuario pendiente"}</p><small className="muted">Solicitado: {new Intl.DateTimeFormat("es-PA",{dateStyle:"medium",timeStyle:"short",timeZone:"America/Panama"}).format(new Date(request.created_at))}</small></div>
            <div style={{display:"flex",gap:7,flexWrap:"wrap"}}>
              <form action={resolverSolicitudVinculacion}><input type="hidden" name="request_id" value={request.id}/><input type="hidden" name="decision" value="aprobar"/><button className="btn-primary" type="submit"><CheckCircle2 size={13}/> Aprobar</button></form>
              <form action={resolverSolicitudVinculacion}><input type="hidden" name="request_id" value={request.id}/><input type="hidden" name="decision" value="rechazar"/><button className="btn-secondary" type="submit">Rechazar</button></form>
            </div>
          </div>)}
        </div>
      </section>:null}
      {params.nuevo && canManage ? <section className="surface" id="nuevo" style={{marginBottom:16}}>
        <div className="surface-header"><div><h2>Nuevo integrante</h2><p>El integrante podrá crear su usuario y contraseña al buscar su perfil.</p></div></div>
        <form action={crearIntegrante} className="surface-body">
          <div className="form-grid">
            <div className="form-field"><label htmlFor="first_name">Nombre *</label><input className="input" id="first_name" name="first_name" required/></div>
            <div className="form-field"><label htmlFor="last_name">Apellido *</label><input className="input" id="last_name" name="last_name" required/></div>
            <div className="form-field form-field-full"><label htmlFor="email">Correo de contacto (opcional)</label><input className="input" id="email" name="email" type="email" /></div>
          </div>
          <div className="form-actions"><Link href="/equipo" className="btn-secondary">Cancelar</Link><button className="btn-primary" type="submit">Guardar integrante</button></div>
        </form>
      </section>:null}
      <section className="surface">
        <form className="filter-bar" method="get" action="/equipo">
          <div className="filter-search"><Search size={14}/><input className="input" name="q" defaultValue={params.q??""} placeholder="Buscar por nombre o apellido…"/></div>
          <span className="muted" style={{fontSize:10}}>{people.length} integrantes</span>
        </form>
        {error?<div className="toast-error" style={{margin:15}}>No se pudo cargar el directorio.</div>:null}
        {people.length===0?<div className="empty-state"><div className="empty-icon"><Users size={20}/></div><strong>{term?"Sin coincidencias":"Todavía no hay integrantes"}</strong><p>{term?"Prueba con otro nombre.":"Los perfiles se incorporarán desde la administración del equipo."}</p></div>:
          <div className="surface-body" style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(240px,1fr))",gap:11}}>
            {people.map(person=>{
              const initials=`${person.first_name?.[0]??""}${person.last_name?.[0]??""}`.toUpperCase();
              const status=person.status??"activo";
              return <article className="profile-card" key={person.id}>
                <div className="profile-initial">{person.avatar_url?<img src={person.avatar_url} alt="" style={{width:"100%",height:"100%",objectFit:"cover",borderRadius:12}}/>:initials||<UserRound size={17}/>}</div>
                <div style={{flex:1,minWidth:0}}>
                  <strong style={{display:"block",fontSize:11,color:"var(--text)",overflow:"hidden",textOverflow:"ellipsis"}}>{person.first_name} {person.last_name}</strong>
                  <span className={`badge ${status==="activo"?"badge-success":status==="invitado"?"badge-info":"badge-warning"}`} style={{marginTop:5}}>{statusLabel[status]??status}</span>
                  {person.specialties?.length?<p className="muted" style={{fontSize:9,margin:"5px 0 0"}}>{person.specialties.join(" · ")}</p>:null}
                  {person.username ? <small className="profile-username">@{person.username}</small> : <small className="muted profile-username">Sin usuario vinculado</small>}
                </div>
                {canManage?<Link href={"/equipo/"+person.id} className="btn-ghost" aria-label={"Editar perfil de "+person.first_name}><Pencil size={14}/></Link>:null}
                {canManage?<form action={cambiarEstadoIntegrante} style={{marginLeft:"auto",alignSelf:"flex-start"}}>
                  <input type="hidden" name="id" value={person.id}/>
                  <input type="hidden" name="status" value={status==="activo"?"inactivo":"activo"}/>
                  <button className="btn-ghost" type="submit" title={status==="activo"?"Desactivar integrante":"Activar integrante"}><ShieldCheck size={14}/></button>
                </form>:null}
              </article>;
            })}
          </div>}
      </section>
      <p className="muted" style={{fontSize:9,marginTop:11}}>Los datos de contacto se mantienen restringidos por permisos. {canSeeContacts?"Tu rol permite consultar contactos desde las herramientas administrativas.":"No tienes acceso a los teléfonos privados de los integrantes."}</p>
    </>
  );
}