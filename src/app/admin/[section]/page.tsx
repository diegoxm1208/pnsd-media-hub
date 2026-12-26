import { notFound } from "next/navigation";
import { ArrowLeft, Building2, Database, FileClock, LockKeyhole, Settings2 } from "lucide-react";
import Link from "next/link";
import { PageHeading } from "@/components/app-shell";
import { db } from "@/lib/supabase";

const sections:Record<string,{title:string;description:string;permission:string}> = {
  comunidades:{title:"Capillas y comunidades",description:"Estructura parroquial y comunidades vinculadas al trabajo del equipo.",permission:"comunidades.administrar"},
  roles:{title:"Roles y permisos",description:"Permisos asignados a cada plantilla de rol.",permission:"roles.administrar"},
  auditoria:{title:"Historial de auditoría",description:"Registro de modificaciones y acciones administrativas.",permission:"auditoria.ver"},
  integraciones:{title:"Integraciones",description:"Estado de las conexiones externas configuradas.",permission:"integraciones.administrar"},
  sistema:{title:"Configuración del sistema",description:"Preferencias globales y parámetros operativos.",permission:"sistema.administrar"}
};

export default async function AdminSectionPage({params}:{params:Promise<{section:string}>}){
  const {section}=await params;
  const config=sections[section];
  if(!config) notFound();
  const supabase=await db();
  const {data:allowed}=await supabase.rpc("has_perm",{p:config.permission});
  if(!allowed) notFound();

  let content:React.ReactNode=null;
  if(section==="roles"){
    const {data,error}=await supabase.from("roles").select("id,name,role_permissions(permission_code)").order("name");
    content=error?<div className="toast-error">No fue posible consultar los roles.</div>:<div className="surface">
      <div className="surface-header"><div><h2>Plantillas de rol</h2><p>{(data??[]).length} roles configurados.</p></div></div>
      <div className="table-wrap"><table className="data-table"><thead><tr><th>Rol</th><th>Permisos</th><th>Identificador</th></tr></thead><tbody>{(data??[]).map(role=><tr key={role.id}><td>{role.name}</td><td><div style={{display:"flex",gap:5,flexWrap:"wrap"}}>{((role.role_permissions??[]) as {permission_code:string}[]).map(p=><span className="badge badge-info" key={p.permission_code}>{p.permission_code}</span>)}</div></td><td style={{fontSize:9}}>{role.id}</td></tr>)}</tbody></table></div>
    </div>;
  } else if(section==="comunidades"){
    const [{data:chapels,error:chapelError},{data:pastorals,error:pastoralError}]=await Promise.all([
      supabase.from("chapels").select("id,name,archived_at").is("archived_at",null).order("name"),
      supabase.from("pastorals").select("id,name,archived_at").is("archived_at",null).order("name")
    ]);
    content=chapelError||pastoralError?<div className="toast-error">No fue posible consultar la estructura parroquial.</div>:<div className="dashboard-grid">
      {[{label:"Capillas y comunidades",items:chapels??[],icon:Building2},{label:"Pastorales",items:pastorals??[],icon:Settings2}].map(group=><section className="surface" key={group.label}><div className="surface-header"><div><h2>{group.label}</h2><p>{group.items.length} registradas</p></div><group.icon size={17} className="muted"/></div><div className="surface-body">{group.items.length===0?<div className="empty-state"><strong>Sin registros todavía</strong><p>La estructura se puede configurar desde la administración parroquial.</p></div>:<div className="list-stack">{group.items.map(item=><div className="list-row" key={item.id}><div className="list-copy"><strong>{item.name}</strong><small>Registro activo</small></div><span className="badge badge-success">Activo</span></div>)}</div>}</div></section>)}
    </div>;
  } else if(section==="auditoria"){
    const [{data:logs,error},{data:legacy}]=await Promise.all([
      supabase.from("activity_logs").select("id,actor,entity,entity_id,action,at,origin").order("at",{ascending:false}).limit(100),
      supabase.from("admin_audit_logs").select("id,actor,entity,action,at").order("at",{ascending:false}).limit(50)
    ]);
    content=error?<div className="toast-error">No fue posible consultar la auditoría.</div>:<div className="surface">
      <div className="surface-header"><div><h2>Actividad reciente</h2><p>Registros nuevos: {(logs??[]).length} · Historial anterior: {(legacy??[]).length}</p></div><FileClock size={17} className="muted"/></div>
      {(logs??[]).length===0?<div className="empty-state"><strong>Sin actividad nueva</strong><p>Las acciones auditadas aparecerán aquí a medida que se utilicen los módulos.</p></div>:<div className="table-wrap"><table className="data-table"><thead><tr><th>Fecha</th><th>Entidad</th><th>Acción</th><th>Origen</th><th>Actor</th></tr></thead><tbody>{(logs??[]).map(log=><tr key={log.id}><td>{new Intl.DateTimeFormat("es-PA",{dateStyle:"medium",timeStyle:"short",timeZone:"America/Panama"}).format(new Date(log.at))}</td><td>{log.entity}</td><td><span className="badge badge-info">{log.action}</span></td><td>{log.origin}</td><td style={{fontSize:9}}>{log.actor??"Sistema"}</td></tr>)}</tbody></table></div>}
    </div>;
  } else if(section==="integraciones"){
    const {data,error}=await supabase.from("integrations").select("id,provider,label,status,last_checked_at,last_error").order("provider");
    content=error?<div className="toast-error">No fue posible consultar integraciones.</div>:<div className="surface"><div className="surface-header"><div><h2>Servicios externos</h2><p>Las credenciales se configuran como variables seguras del servidor, nunca en el navegador.</p></div><Database size={17} className="muted"/></div>{(data??[]).length===0?<div className="empty-state"><div className="empty-icon"><Database size={19}/></div><strong>No hay integraciones configuradas</strong><p>WhatsApp Business, Google Calendar, Drive y los servicios de IA requieren credenciales y permisos externos antes de activarse.</p></div>:<div className="table-wrap"><table className="data-table"><thead><tr><th>Proveedor</th><th>Etiqueta</th><th>Estado</th><th>Última comprobación</th></tr></thead><tbody>{(data??[]).map(i=><tr key={i.id}><td>{i.provider}</td><td>{i.label}</td><td><span className="badge badge-warning">{i.status}</span></td><td>{i.last_checked_at??"No comprobado"}</td></tr>)}</tbody></table></div>}</div>;
  } else {
    const {data,error}=await supabase.from("system_settings").select("key,value,description,updated_at").order("key");
    content=error?<div className="toast-error">No fue posible consultar la configuración.</div>:<div className="surface"><div className="surface-header"><div><h2>Preferencias globales</h2><p>Las claves privadas de infraestructura no se guardan en esta tabla.</p></div><LockKeyhole size={17} className="muted"/></div>{(data??[]).length===0?<div className="empty-state"><strong>Configuración inicial</strong><p>La plataforma utiliza español y la zona horaria America/Panama. Las opciones adicionales pueden definirse aquí cuando se activen.</p></div>:<div className="table-wrap"><table className="data-table"><thead><tr><th>Clave</th><th>Descripción</th><th>Valor</th><th>Actualizado</th></tr></thead><tbody>{(data??[]).map(row=><tr key={row.key}><td>{row.key}</td><td>{row.description??"—"}</td><td style={{maxWidth:280,whiteSpace:"normal"}}>{JSON.stringify(row.value)}</td><td>{row.updated_at}</td></tr>)}</tbody></table></div>}</div>;
  }

  return <>
    <PageHeading eyebrow="CENTRO DE CONTROL" title={config.title} description={config.description} action={<Link href="/admin" className="btn-secondary"><ArrowLeft size={14}/> Centro de Control</Link>}/>
    {content}
  </>;
}