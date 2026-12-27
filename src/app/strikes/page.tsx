import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AlertTriangle, CalendarDays, CheckCircle2, ClipboardList, FileText, ShieldAlert, Users } from "lucide-react";
import { PageHeading } from "@/components/app-shell";
import { StrikeCreateForm } from "@/components/strike-create-form";
import { DeleteStrikeButton } from "@/components/delete-strike-button";
import { actualizarStrike } from "@/app/actions";
import { db } from "@/lib/supabase";

type SearchParams={error?:string;guardado?:string;actualizado?:string;eliminado?:string};

function dateLabel(value:string, options:Intl.DateTimeFormatOptions={dateStyle:"medium",timeStyle:"short"}) {
  const parsed = value.length===10 ? new Date(value+"T12:00:00-05:00") : new Date(value);\n  return new Intl.DateTimeFormat("es-PA",{...options,timeZone:"America/Panama"}).format(parsed);
}
function monthLabel(value:string) {
  return new Intl.DateTimeFormat("es-PA",{month:"long",year:"numeric",timeZone:"America/Panama"}).format(new Date(value+"T12:00:00-05:00"));
}
function statusTone(status:string) {
  if(status==="Cerrado"||status==="Atendido") return "badge-success";
  if(status==="Anulado") return "badge-danger";
  if(status==="En revisión") return "badge-warning";
  return "badge-info";
}

export default async function StrikesPage({searchParams}:{searchParams:Promise<SearchParams>}) {
  const params=await searchParams;
  const supabase=await db();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user) redirect("/login");

  const [{data:profile},{data:canManage},{data:canDelete},{data:canReport}] = await Promise.all([
    supabase.from("profiles").select("id").eq("user_id",user.id).maybeSingle(),
    supabase.rpc("has_perm",{p:"strikes.administrar"}),
    supabase.rpc("has_perm",{p:"strikes.eliminar"}),
    supabase.rpc("has_perm",{p:"strikes.reportes"})
  ]);
  if(!profile?.id && !canManage) notFound();

  let query=supabase.from("strikes")
    .select("id,subject_profile_id,subject_name_snapshot,category,severity,title,description,expected_process,incident_at,platform,evidence_url,status,resolution_notes,resolved_at,acknowledged_at,created_at")
    .order("incident_at",{ascending:false}).limit(500);
  if(!canManage && profile?.id) query=query.eq("subject_profile_id",profile.id);
  const [{data:strikes,error},{data:reports, error:reportsError},{data:members}] = await Promise.all([
    query,
    supabase.from("monthly_strike_reports").select("report_month,period_end,total_strikes,people_affected,open_cases,closed_cases,annulled_cases,manual_entries,no_incidents,generated_at").order("report_month",{ascending:false}).limit(12),
    canManage ? supabase.from("profiles").select("id,first_name,last_name,status").order("first_name").limit(500) : Promise.resolve({data:[]})
  ]);

  const rows=strikes??[];
  const openCount=rows.filter(item=>["Abierto","En revisión"].includes(item.status)).length;
  const closedCount=rows.filter(item=>["Atendido","Cerrado"].includes(item.status)).length;
  const annulledCount=rows.filter(item=>item.status==="Anulado").length;
  const currentCount=rows.length-annulledCount;

  return <>
    <PageHeading
      eyebrow="ORGANIZACIÓN · CUMPLIMIENTO INTERNO"
      title="Strikes y cumplimiento"
      description="Registro formal de incidencias relacionadas con los procesos, aprobaciones y canales oficiales del Equipo de Medios."
      action={<span className="badge badge-info"><ShieldAlert size={12}/> Seguimiento interno</span>}
    />

    {params.guardado?<div className="toast-success">El strike quedó registrado. Si la persona tiene una cuenta vinculada, recibirá un aviso privado al volver a entrar.</div>:null}
    {params.actualizado?<div className="toast-success">El seguimiento del strike fue actualizado.</div>:null}
    {params.eliminado?<div className="toast-success">El strike fue eliminado definitivamente por el Superadministrador.</div>:null}
    {params.error?<div className="toast-error">{params.error==="persona"?"Selecciona un integrante o escribe un nombre válido.":params.error==="evidencia"?"El enlace de evidencia debe comenzar con http:// o https://.":params.error==="fecha"?"La fecha y hora de la incidencia no son válidas.":params.error==="campos"?"Completa el título, la descripción y los campos obligatorios.":params.error==="actualizar"?"No se pudo actualizar el seguimiento. Revisa los permisos y vuelve a intentarlo.":params.error==="eliminar"?"No se pudo eliminar el registro. Recuerda que solo el Superadministrador puede hacerlo.":"No se pudo guardar el strike. Revisa los datos y tus permisos."}</div>:null}

    <div className="stat-grid strike-stats">
      <div className="surface stat-card"><div className="stat-top">Strikes vigentes <span className="stat-icon"><AlertTriangle size={15}/></span></div><div className="stat-value">{currentCount}</div><div className="stat-note">{canManage?"Registros de todo el equipo":"Registros asociados a tu perfil"}</div></div>
      <div className="surface stat-card"><div className="stat-top">Abiertos / revisión <span className="stat-icon"><ClipboardList size={15}/></span></div><div className="stat-value">{openCount}</div><div className="stat-note">Casos que requieren seguimiento</div></div>
      <div className="surface stat-card"><div className="stat-top">Atendidos / cerrados <span className="stat-icon"><CheckCircle2 size={15}/></span></div><div className="stat-value">{closedCount}</div><div className="stat-note">Casos con seguimiento finalizado</div></div>
      <div className="surface stat-card"><div className="stat-top">Anulados <span className="stat-icon"><Users size={15}/></span></div><div className="stat-value">{annulledCount}</div><div className="stat-note">No cuentan como strike vigente</div></div>
    </div>

    {canManage?<StrikeCreateForm members={(members??[]) as {id:string;first_name:string;last_name:string;status:string}[]}/>:null}

    <section className="surface strike-register-section">
      <div className="surface-header">
        <div><h2>{canManage?"Registro de incidencias":"Mi historial"}</h2><p>{canManage?"Casos registrados para el Equipo de Medios.":"Aquí puedes consultar los strikes asociados a tu perfil y revisar su detalle."}</p></div>
        <span className="badge">{rows.length} registros</span>
      </div>
      {error?<div className="toast-error" style={{margin:15}}>No fue posible consultar los registros disponibles.</div>:rows.length===0?(
        <div className="empty-state strike-empty">
          <div className="empty-icon"><CheckCircle2 size={21}/></div>
          <strong>{canManage?"No hay strikes registrados":"No tienes strikes registrados"}</strong>
          <p>{canManage?"Todavía no existen incidencias formales. El registro está listo para utilizarse cuando sea necesario.":"No hay incidencias asociadas a tu perfil. Continúa utilizando los canales y procesos oficiales del equipo."}</p>
        </div>
      ):(
        <div className="strike-record-list">
          {rows.map(item=><article className="strike-record-card" key={item.id}>
            <div className="strike-record-top">
              <div><span className="strike-record-person">{item.subject_name_snapshot}</span><h3>{item.title}</h3></div>
              <div className="strike-record-badges"><span className={"badge "+statusTone(item.status)}>{item.status}</span><span className="badge badge-warning">{item.severity}</span></div>
            </div>
            <div className="strike-record-meta"><span>{item.category}</span><span>{dateLabel(item.incident_at)}</span>{item.platform?<span>{item.platform}</span>:null}</div>
            <p className="strike-record-description">{item.description}</p>
            {item.expected_process?<div className="strike-record-note"><strong>Procedimiento esperado</strong><p>{item.expected_process}</p></div>:null}
            {item.evidence_url?<a className="strike-record-link" href={item.evidence_url} target="_blank" rel="noreferrer">Consultar evidencia ↗</a>:null}
            {item.resolution_notes?<div className="strike-record-note"><strong>Seguimiento / resolución</strong><p>{item.resolution_notes}</p></div>:null}
            {canManage?<div className="strike-record-admin">
              <form action={actualizarStrike} className="strike-update-form">
                <input type="hidden" name="strike_id" value={item.id}/>
                <label>Estado del caso
                  <select name="status" className="select" defaultValue={item.status}>
                    <option>Abierto</option><option>En revisión</option><option>Atendido</option><option>Cerrado</option><option>Anulado</option>
                  </select>
                </label>
                <label>Notas de seguimiento
                  <textarea name="resolution_notes" className="textarea" rows={2} maxLength={3000} defaultValue={item.resolution_notes??""} placeholder="Acuerdos, conversación, orientación o resolución…"/>
                </label>
                <button className="btn-secondary" type="submit">Guardar seguimiento</button>
              </form>
              {canDelete?<DeleteStrikeButton strikeId={item.id}/>:null}
            </div>:null}
          </article>)}
        </div>
      )}
    </section>

    <section className="surface strike-reports-section">
      <div className="surface-header"><div><h2><CalendarDays size={16}/> Informes mensuales</h2><p>Resumen institucional de incidencias del Grupo de Medios para conocimiento del párroco.</p></div><span className="badge badge-info">Automático</span></div>
      {reportsError?<div className="toast-error" style={{margin:15}}>No fue posible consultar los resúmenes mensuales.</div>:!(reports??[]).length?(
        <div className="empty-state"><div className="empty-icon"><FileText size={19}/></div><strong>El primer informe se generará al cierre del mes</strong><p>El reporte incluirá todos los casos del período o indicará expresamente cuando no haya incidencias registradas.</p></div>
      ):(
        <div className="strike-report-list">
          {(reports??[]).map(report=><div className="strike-report-row" key={report.report_month}>
            <div className="strike-report-month"><strong>{monthLabel(report.report_month)}</strong><small>Generado {dateLabel(report.generated_at,{dateStyle:"medium",timeStyle:"short"})}</small></div>
            <div className="strike-report-count">{report.no_incidents?<span className="badge badge-success">Sin incidencias</span>:<><strong>{report.total_strikes}</strong><small>strike(s) · {report.people_affected} persona(s)</small></>}</div>
            {canReport?<Link className="btn-secondary" href={"/strikes/reportes/"+report.report_month.slice(0,7)}>Informe oficial <FileText size={13}/></Link>:<span className="strike-report-private-label">Resumen general</span>}
          </div>)}
        </div>
      )}
      <p className="strike-report-footnote">El resumen emergente se muestra a todos los integrantes activos. Los nombres y detalles individuales se reservan al informe oficial con acceso autorizado. No se publica quién registró cada caso.</p>
    </section>
  </>;
}
