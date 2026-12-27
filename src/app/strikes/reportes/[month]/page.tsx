import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CalendarDays, FileText, ShieldCheck } from "lucide-react";
import { PageHeading } from "@/components/app-shell";
import { PrintReportButton } from "@/components/print-report-button";
import { db } from "@/lib/supabase";

function dateLabel(value:string, options:Intl.DateTimeFormatOptions={dateStyle:"medium"}) {
  const parsed = value.length===10 ? new Date(value+"T12:00:00-05:00") : new Date(value);\n  return new Intl.DateTimeFormat("es-PA",{...options,timeZone:"America/Panama"}).format(parsed);
}
function monthLabel(value:string) {
  return new Intl.DateTimeFormat("es-PA",{month:"long",year:"numeric",timeZone:"America/Panama"}).format(new Date(value+"T12:00:00-05:00"));
}

export default async function OfficialStrikeReportPage({params}:{params:Promise<{month:string}>}) {
  const {month}=await params;
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) notFound();
  const supabase=await db();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user) redirect("/login");
  const {data:canReport}=await supabase.rpc("has_perm",{p:"strikes.reportes"});
  if(!canReport) notFound();

  const reportMonth=month+"-01";
  const [{data:report,error},{data:items,error:itemsError}] = await Promise.all([
    supabase.from("monthly_strike_reports").select("*").eq("report_month",reportMonth).maybeSingle(),
    supabase.from("monthly_strike_report_items").select("id,subject_name,category,severity,title,description,expected_process,incident_at,platform,evidence_url,status,resolution_notes,sort_order").eq("report_month",reportMonth).order("sort_order")
  ]);
  if(error||!report||itemsError) notFound();

  const summary=(report.summary??{}) as {
    by_category?:Record<string,number>;
    by_severity?:Record<string,number>;
    by_status?:Record<string,number>;
  };
  const categoryCounts=Object.entries(summary.by_category??{}).sort((a,b)=>b[1]-a[1]);
  const severityCounts=Object.entries(summary.by_severity??{}).sort((a,b)=>b[1]-a[1]);
  const statusCounts=Object.entries(summary.by_status??{}).sort((a,b)=>b[1]-a[1]);

  return <>
    <PageHeading
      eyebrow="DOCUMENTO INSTITUCIONAL · GRUPO DE MEDIOS"
      title={"Informe de incidencias · "+monthLabel(report.report_month)}
      description="Reporte mensual oficial del Grupo de Medios de la Parroquia Nuestra Señora de los Dolores, dirigido al párroco."
      action={<div className="strike-report-actions"><Link href="/strikes" className="btn-secondary"><ArrowLeft size={13}/> Volver a Strikes</Link><PrintReportButton/></div>}
    />
    <article className="strike-official-report">
      <header className="strike-official-header">
        <div className="strike-official-brand"><ShieldCheck size={25}/><div><strong>GRUPO DE MEDIOS</strong><span>PARROQUIA NUESTRA SEÑORA DE LOS DOLORES</span></div></div>
        <div className="strike-official-kicker">INFORME OFICIAL · CONFIDENCIAL</div>
        <h1>Informe mensual de incidencias y cumplimiento de procesos</h1>
        <p>Dirigido al Párroco · Período: {monthLabel(report.report_month)}</p>
        <div className="strike-official-dates"><span><CalendarDays size={13}/> Del {dateLabel(report.report_month)} al {dateLabel(report.period_end)}</span><span>Generado: {dateLabel(report.generated_at,{dateStyle:"medium",timeStyle:"short"})}</span></div>
      </header>

      <section className="strike-official-metrics">
        <div><strong>{report.total_strikes}</strong><span>Incidencias vigentes</span></div>
        <div><strong>{report.people_affected}</strong><span>Personas involucradas</span></div>
        <div><strong>{report.open_cases}</strong><span>Pendientes / revisión</span></div>
        <div><strong>{report.closed_cases}</strong><span>Atendidas / cerradas</span></div>
      </section>

      {report.no_incidents?(
        <section className="strike-official-no-cases">
          <ShieldCheck size={28}/>
          <h2>{report.annulled_cases>0?"Sin strikes vigentes":"Sin incidencias registradas"}</h2>
          <p>{report.annulled_cases>0?(`Durante el período comprendido entre el ${dateLabel(report.report_month)} y el ${dateLabel(report.period_end)} se registraron ${report.annulled_cases} caso(s), pero todos fueron anulados y no se contabilizan como strikes vigentes.`):(`Durante el período comprendido entre el ${dateLabel(report.report_month)} y el ${dateLabel(report.period_end)} no se registraron strikes formales en el sistema del Grupo de Medios.`)}</p>
        </section>
      ):(
        <section className="strike-official-cases">
          <h2>Detalle de incidencias registradas</h2>
          <p className="strike-official-intro">A continuación se presenta el detalle de las incidencias formalizadas durante el período, junto con su clasificación y seguimiento.</p>
          {(items??[]).map((item,index)=><section className="strike-official-case" key={item.id}>
            <div className="strike-official-case-head"><span>INCIDENCIA {String(index+1).padStart(2,"0")}</span><span>{dateLabel(item.incident_at,{dateStyle:"medium",timeStyle:"short"})}</span></div>
            <h3>{item.title}</h3>
            <div className="strike-official-person">{item.subject_name}</div>
            <div className="strike-official-tags"><span>{item.category}</span><span>Impacto: {item.severity}</span><span>Estado: {item.status}</span>{item.platform?<span>Canal: {item.platform}</span>:null}</div>
            <p>{item.description}</p>
            {item.expected_process?<div><strong>Procedimiento esperado</strong><p>{item.expected_process}</p></div>:null}
            {item.resolution_notes?<div><strong>Seguimiento / resolución</strong><p>{item.resolution_notes}</p></div>:null}
            {item.evidence_url?<p><a href={item.evidence_url} target="_blank" rel="noreferrer">Evidencia o referencia registrada ↗</a></p>:null}
          </section>)}
        </section>
      )}

      <section className="strike-official-observations">
        <h2>Observaciones generales</h2>
        <p>Este informe refleja los registros consolidados en PNSD Media Hub para el período señalado. Los casos anulados se excluyen del total de strikes vigentes.</p>
        {report.annulled_cases>0?<p>Durante el período también se anularon {report.annulled_cases} registro(s), los cuales no se contabilizan como incidencias vigentes.</p>:null}
        {report.manual_entries>0?<p>{report.manual_entries} registro(s) corresponden a nombres introducidos manualmente porque no estaban vinculados a un perfil del directorio.</p>:null}
        {categoryCounts.length>0?<><h2>Distribución por motivo</h2>{categoryCounts.map(([name,count])=><p key={name}>{name}: <strong>{count}</strong></p>)}</>:null}
        {severityCounts.length>0?<><h2>Distribución por nivel de impacto</h2>{severityCounts.map(([name,count])=><p key={name}>{name}: <strong>{count}</strong></p>)}</>:null}
        {statusCounts.length>0?<><h2>Distribución por estado</h2>{statusCounts.map(([name,count])=><p key={name}>{name}: <strong>{count}</strong></p>)}</>:null}
      </section>

      <footer className="strike-official-footer">
        <strong>GRUPO DE MEDIOS</strong>
        <span>Parroquia Nuestra Señora de los Dolores · Panamá</span>
        <small>Documento generado automáticamente por PNSD Media Hub. No se incluye la identidad de quien registró cada incidencia.</small>
      </footer>
    </article>
  </>;
}
