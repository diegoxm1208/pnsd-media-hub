import Link from "next/link";
import { notFound } from "next/navigation";
import { Activity, ArrowUpRight, Building2, CalendarDays, Database, FolderKanban, LockKeyhole, Settings, ShieldCheck, Users } from "lucide-react";
import { PageHeading } from "@/components/app-shell";
import { db } from "@/lib/supabase";

const adminLinks=[
  {title:"Integrantes",desc:"Directorio, perfiles y estados de participación.",href:"/equipo",icon:Users},
  {title:"Capillas y comunidades",desc:"Estructura organizativa y comunidades.",href:"/admin/comunidades",icon:Building2},
  {title:"Roles y permisos",desc:"Plantillas de roles y asignaciones de acceso.",href:"/admin/roles",icon:LockKeyhole},
  {title:"Calendario y eventos",desc:"Agenda general, excepciones y configuración local.",href:"/calendario",icon:CalendarDays},
  {title:"Producciones y entregables",desc:"Supervisión de los flujos de trabajo.",href:"/m/producciones",icon:FolderKanban},
  {title:"Historial de auditoría",desc:"Acciones administrativas y modificaciones.",href:"/admin/auditoria",icon:Activity},
  {title:"Integraciones",desc:"Conexiones externas y su estado de configuración.",href:"/admin/integraciones",icon:Database},
  {title:"Sistema",desc:"Preferencias generales y políticas de operación.",href:"/admin/sistema",icon:Settings}
];

export default async function AdminPage(){
  const supabase=await db();
  const [{data:allowed},{data:roles},{count:members},{count:events},{count:tasks}] = await Promise.all([
    supabase.rpc("has_perm",{p:"roles.administrar"}),
    supabase.from("roles").select("id,name"),
    supabase.from("profiles").select("id",{count:"exact",head:true}),
    supabase.from("events").select("id",{count:"exact",head:true}).is("archived_at",null),
    supabase.from("tasks").select("id",{count:"exact",head:true}).is("archived_at",null)
  ]);
  if(!allowed) notFound();
  return <>
    <PageHeading eyebrow="ADMINISTRACIÓN GLOBAL" title="Centro de Control" description="Supervisa la estructura, los permisos y la operación de toda la plataforma."/>
    <div className="stat-grid">
      {[{label:"Integrantes",value:members??0,icon:Users},{label:"Eventos activos",value:events??0,icon:CalendarDays},{label:"Tareas registradas",value:tasks??0,icon:FolderKanban},{label:"Roles configurados",value:roles?.length??0,icon:ShieldCheck}].map(item=><div className="surface stat-card" key={item.label}><div className="stat-top">{item.label}<span className="stat-icon"><item.icon size={15}/></span></div><div className="stat-value">{item.value}</div><div className="stat-note">Datos actuales de Supabase</div></div>)}
    </div>
    <div className="surface">
      <div className="surface-header"><div><h2>Administración de la plataforma</h2><p>Accesos a las áreas de control disponibles para tu rol.</p></div><span className="badge badge-success"><ShieldCheck size={11}/> Acceso administrativo</span></div>
      <div className="surface-body" style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(235px,1fr))",gap:11}}>
        {adminLinks.map(item=><Link key={item.href} href={item.href} className="search-result" style={{border:"1px solid var(--line)",borderRadius:9,padding:13}}>
          <span className="search-result-icon"><item.icon size={16}/></span>
          <span className="search-result-copy"><strong>{item.title}</strong><small>{item.desc}</small></span><ArrowUpRight size={14} className="muted"/>
        </Link>)}
      </div>
    </div>
    <section className="surface" style={{marginTop:15}}>
      <div className="surface-header"><div><h2>Roles existentes</h2><p>Perfiles de acceso cargados en la base de datos.</p></div></div>
      <div className="surface-body" style={{display:"flex",gap:8,flexWrap:"wrap"}}>{(roles??[]).map(role=><span className="badge badge-info" key={role.id}>{role.name}</span>)}</div>
    </section>
  </>;
}