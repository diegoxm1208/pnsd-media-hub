"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertTriangle, CalendarDays, CheckCircle2, ShieldAlert } from "lucide-react";
import { browserDb } from "@/lib/supabase-browser";

type PendingStrike = {
  id:string;
  subject_name_snapshot:string;
  category:string;
  severity:string;
  title:string;
  description:string;
  expected_process:string|null;
  incident_at:string;
  platform:string|null;
  evidence_url:string|null;
  status:string;
};
type MonthlyReport = {
  report_month:string;
  period_end:string;
  total_strikes:number;
  people_affected:number;
  open_cases:number;
  closed_cases:number;
  annulled_cases:number;
  manual_entries:number;
  no_incidents:boolean;
};

function dateLabel(value:string, style:Intl.DateTimeFormatOptions = {dateStyle:"full"}) {
  const date = new Date(value);
  return new Intl.DateTimeFormat("es-PA",{...style,timeZone:"America/Panama"}).format(date);
}
function monthLabel(value:string) {
  return new Intl.DateTimeFormat("es-PA",{month:"long",year:"numeric",timeZone:"America/Panama"}).format(new Date(value+"T12:00:00-05:00"));
}

export function StrikePopupGate({pathname}:{pathname:string}) {
  const [strikes,setStrikes] = useState<PendingStrike[]>([]);
  const [report,setReport] = useState<MonthlyReport|null>(null);
  const [userId,setUserId] = useState<string|null>(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");

  useEffect(()=>{
    let alive = true;
    let loadSequence = 0;
    const sb = browserDb();

    async function load() {
      const sequence = ++loadSequence;
      const {data:{user}} = await sb.auth.getUser();
      if(!alive || sequence!==loadSequence) return;
      if(!user) {
        setUserId(null);
        setStrikes([]);
        setReport(null);
        return;
      }
      setUserId(user.id);

      const {data:profile} = await sb.from("profiles").select("id").eq("user_id",user.id).maybeSingle();
      if(!alive || sequence!==loadSequence) return;
      if(profile?.id) {
        const {data:pending} = await sb.from("strikes")
          .select("id,subject_name_snapshot,category,severity,title,description,expected_process,incident_at,platform,evidence_url,status")
          .eq("subject_profile_id",profile.id)
          .is("acknowledged_at",null)
          .neq("status","Anulado")
          .order("incident_at",{ascending:true})
          .limit(20);
        if(alive && sequence===loadSequence) setStrikes((pending??[]) as PendingStrike[]);
      } else {
        setStrikes([]);
      }

      const {data:reports} = await sb.from("monthly_strike_reports")
        .select("report_month,period_end,total_strikes,people_affected,open_cases,closed_cases,annulled_cases,manual_entries,no_incidents")
        .order("report_month",{ascending:false}).limit(12);
      const {data:views} = await sb.from("monthly_strike_report_views")
        .select("report_month").eq("user_id",user.id);
      if(alive && sequence===loadSequence) {
        const seen = new Set((views??[]).map(item=>item.report_month));
        const unseen = (reports??[]).find(item=>!seen.has(item.report_month));
        setReport((unseen??null) as MonthlyReport|null);
      }
    }

    const excluded = ["/login","/activar","/recuperar-acceso","/restablecer-contrasena"];
    const enabled = !excluded.some(path=>pathname===path);
    let channel: ReturnType<typeof sb.channel> | null = null;
    const refresh = () => { if(alive) void load(); };
    const onVisibility = () => {
      if(document.visibilityState==="visible") refresh();
    };

    if(enabled) {
      void load();
      channel = sb.channel("strike-popup-live")
        .on("postgres_changes",{event:"*",schema:"public",table:"strikes"},refresh)
        .on("postgres_changes",{event:"*",schema:"public",table:"monthly_strike_reports"},refresh)
        .subscribe();
      window.addEventListener("focus",refresh);
      document.addEventListener("visibilitychange",onVisibility);
    }

    return ()=>{
      alive=false;
      window.removeEventListener("focus",refresh);
      document.removeEventListener("visibilitychange",onVisibility);
      if(channel) void sb.removeChannel(channel);
    };
  },[pathname]);

  async function acknowledgeStrike(id:string) {
    setBusy(true);setError("");
    const {data,error:rpcError} = await browserDb().rpc("acknowledge_my_strike",{p_strike_id:id});
    setBusy(false);
    if(rpcError || data!==true) {setError("No pudimos confirmar la lectura. Vuelve a intentarlo.");return;}
    setStrikes(current=>current.filter(item=>item.id!==id));
  }

  async function closeReport() {
    if(!report || !userId) return;
    setBusy(true);setError("");
    const {error:insertError} = await browserDb().from("monthly_strike_report_views")
      .insert({report_month:report.report_month,user_id:userId});
    setBusy(false);
    if(insertError && insertError.code!=="23505") {setError("No pudimos guardar que ya viste el resumen.");return;}
    setReport(null);
  }

  if(strikes.length>0) {
    const current = strikes[0];
    return (
      <div className="strike-popup-backdrop">
        <section className="strike-popup-card" role="dialog" aria-modal="true" aria-labelledby="strike-popup-title">
          <div className="strike-popup-icon"><ShieldAlert size={24}/></div>
          <span className="eyebrow">COMUNICACIÓN PERSONAL · EQUIPO DE MEDIOS</span>
          <h2 id="strike-popup-title">Tienes un strike registrado</h2>
          <p className="strike-popup-intro">Hay una incidencia asociada a tu perfil. Lee el detalle y el procedimiento que corresponde.</p>
          <div className="strike-popup-detail">
            <div className="strike-popup-meta"><span className="badge badge-warning">{current.severity}</span><span className="badge">{current.status}</span><small>{dateLabel(current.incident_at,{dateStyle:"medium",timeStyle:"short"})}</small></div>
            <strong>{current.title}</strong>
            <p>{current.description}</p>
            <div className="strike-popup-field"><small>MOTIVO</small><span>{current.category}</span></div>
            {current.platform?<div className="strike-popup-field"><small>CANAL</small><span>{current.platform}</span></div>:null}
            {current.expected_process?<div className="strike-popup-field"><small>PROCEDIMIENTO ESPERADO</small><span>{current.expected_process}</span></div>:null}
            {current.evidence_url?<a className="strike-popup-evidence" href={current.evidence_url} target="_blank" rel="noreferrer">Ver evidencia o referencia ↗</a>:null}
          </div>
          {error?<div className="toast-error">{error}</div>:null}
          <div className="strike-popup-actions">
            <Link href="/strikes" className="btn-secondary">Ver mi historial</Link>
            <button className="btn-primary" type="button" disabled={busy} onClick={()=>void acknowledgeStrike(current.id)}><CheckCircle2 size={15}/>{busy?"Guardando…":"Entendido, ya lo leí"}</button>
          </div>
          {strikes.length>1?<small className="strike-popup-queue">Tienes {strikes.length-1} aviso(s) adicional(es) por revisar.</small>:null}
        </section>
      </div>
    );
  }

  if(report) {
    return (
      <div className="strike-popup-backdrop">
        <section className="strike-popup-card strike-report-popup" role="dialog" aria-modal="true" aria-labelledby="strike-report-popup-title">
          <div className="strike-popup-icon"><CalendarDays size={23}/></div>
          <span className="eyebrow">INFORME MENSUAL · GRUPO DE MEDIOS</span>
          <h2 id="strike-report-popup-title">Resumen de {monthLabel(report.report_month)}</h2>
          <p className="strike-popup-intro">Informe institucional del Equipo de Medios para conocimiento del párroco.</p>
          {report.no_incidents ? (
            <div className="strike-no-incidents"><CheckCircle2 size={23}/><strong>{report.annulled_cases>0?"Sin strikes vigentes":"Sin incidencias registradas"}</strong><span>{report.annulled_cases>0?report.annulled_cases+" registro(s) fueron anulados y no cuentan como strikes vigentes.":"Durante este período no se registraron strikes formales."}</span></div>
          ) : (
            <div className="strike-report-kpis">
              <div><strong>{report.total_strikes}</strong><span>Incidencias</span></div>
              <div><strong>{report.people_affected}</strong><span>Personas involucradas</span></div>
              <div><strong>{report.open_cases}</strong><span>Pendientes</span></div>
              <div><strong>{report.closed_cases}</strong><span>Atendidas / cerradas</span></div>
            </div>
          )}
          {report.annulled_cases>0?<p className="strike-report-muted">{report.annulled_cases} registro(s) fueron anulados y no cuentan como strike vigente.</p>:null}
          <p className="strike-report-privacy">Este resumen general no expone nombres ni detalles personales. El informe formal detallado está reservado para las personas autorizadas.</p>
          <div className="strike-popup-actions">
            <Link href="/strikes" className="btn-secondary">Abrir sección Strikes</Link>
            <button className="btn-primary" type="button" disabled={busy} onClick={()=>void closeReport()}>{busy?"Guardando…":"Cerrar resumen"}</button>
          </div>
          {error?<div className="toast-error">{error}</div>:null}
        </section>
      </div>
    );
  }

  return null;
}
