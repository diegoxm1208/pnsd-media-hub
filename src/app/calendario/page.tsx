import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { PageHeading } from "@/components/app-shell";
import { db } from "@/lib/supabase";

type EventRow = { id:string; name:string; start_date:string|null; start_time:string|null; category:string|null; status:string|null; location:string|null };
function monthParam(value?: string, today?: string) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value ?? "") ? value! : (today ?? "2027-01").slice(0,7);
}
function monthTitle(year:number, month:number) {
  return new Intl.DateTimeFormat("es-PA",{month:"long",year:"numeric",timeZone:"America/Panama"}).format(new Date(Date.UTC(year,month-1,15)));
}
export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ mes?:string }> }) {
  const query = await searchParams;
  const today = new Intl.DateTimeFormat("en-CA",{timeZone:"America/Panama",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  const selected = monthParam(query.mes, today);
  const [year, month] = selected.split("-").map(Number);
  const first = new Date(Date.UTC(year, month-1, 1));
  const firstWeekday = (first.getUTCDay()+6)%7;
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells = Math.ceil((firstWeekday + days)/7)*7;
  const startDate = `${selected}-01`;
  const endDate = `${selected}-${String(days).padStart(2,"0")}`;
  const prevDate = new Date(Date.UTC(year,month-2,1));
  const nextDate = new Date(Date.UTC(year,month,1));
  const fmtMonth = (date:Date) => `${date.getUTCFullYear()}-${String(date.getUTCMonth()+1).padStart(2,"0")}`;
  const supabase = await db();
  const { data, error } = await supabase.from("events")
    .select("id,name,start_date,start_time,category,status,location")
    .is("archived_at",null).gte("start_date",startDate).lte("start_date",endDate)
    .neq("status","Cancelado").order("start_date").limit(250);
  const events = (data ?? []) as EventRow[];
  const grouped = new Map<string,EventRow[]>();
  for (const event of events) {
    if (!event.start_date) continue;
    grouped.set(event.start_date, [...(grouped.get(event.start_date) ?? []), event]);
  }
  const weekday = ["LUN","MAR","MIÉ","JUE","VIE","SÁB","DOM"];
  return (
    <>
      <PageHeading eyebrow="PLANIFICACIÓN" title="Calendario" description="Celebra, coordina y anticipa el trabajo de medios con una agenda compartida."
        action={<><a href="/calendario.ics" className="btn-secondary">Exportar iCalendar</a><Link href="/m/eventos/nuevo" className="btn-primary"><Plus size={14}/> Nuevo evento</Link></>} />
      <section className="surface">
        <div className="surface-header">
          <div><div className="section-title" style={{textTransform:"capitalize",fontSize:15}}>{monthTitle(year,month)}</div><p>{events.length} actividades registradas este mes</p></div>
          <div style={{display:"flex",gap:7,alignItems:"center"}}>
            <Link href={`/calendario?mes=${fmtMonth(prevDate)}`} className="btn-secondary" aria-label="Mes anterior"><ChevronLeft size={15}/></Link>
            <Link href="/calendario" className="btn-secondary">Hoy</Link>
            <Link href={`/calendario?mes=${fmtMonth(nextDate)}`} className="btn-secondary" aria-label="Mes siguiente"><ChevronRight size={15}/></Link>
          </div>
        </div>
        <div className="calendar-grid">
          {weekday.map(day=><div className="calendar-weekday" key={day}>{day}</div>)}
          {Array.from({length:cells},(_,i)=>{
            const day = i-firstWeekday+1;
            const inMonth = day>=1 && day<=days;
            const date = inMonth ? new Date(Date.UTC(year,month-1,day)) : new Date(Date.UTC(year,month-1,day));
            const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth()+1).padStart(2,"0")}-${String(date.getUTCDate()).padStart(2,"0")}`;
            const currentDay = key === today;
            const dayEvents = grouped.get(key) ?? [];
            return <div className={`calendar-day ${!inMonth?"calendar-day-muted":""}`} key={key}>
              <div className="calendar-day-number" style={currentDay?{color:"#00b9e8",fontWeight:900}:undefined}>{date.getUTCDate()}</div>
              {dayEvents.slice(0,3).map(event=><Link key={event.id} href={`/m/eventos/${event.id}`} className="calendar-event" title={event.name}>{event.name}</Link>)}
              {dayEvents.length>3?<span className="muted" style={{fontSize:8}}>+{dayEvents.length-3} más</span>:null}
            </div>;
          })}
        </div>
        {error ? <div className="toast-error" style={{margin:14}}>No se pudo consultar el calendario. Revisa la conexión y tus permisos.</div> : null}
        {events.length===0 && !error ? <div style={{padding:"14px 17px",color:"var(--muted)",fontSize:10,borderTop:"1px solid var(--line)"}}>No hay actividades registradas en este mes. Las celebraciones aún no validadas no se generan automáticamente.</div> : null}
      </section>
      <section className="surface" style={{marginTop:15}}>
        <div className="surface-header"><div><h2>Agenda del mes</h2><p>Vista en lista de todas las actividades registradas.</p></div></div>
        {events.length===0?<div className="empty-state"><strong>Sin eventos este mes</strong><p>Cuando se registren actividades, aparecerán en esta agenda.</p></div>:
          <div className="surface-body"><div className="list-stack">{events.map(event=><Link className="list-row" href={`/m/eventos/${event.id}`} key={event.id}>
            <span className="list-marker"><strong>{event.start_date?.slice(8,10) ?? "—"}</strong><small>{event.start_date ? new Intl.DateTimeFormat("es-PA",{month:"short",timeZone:"America/Panama"}).format(new Date(event.start_date+"T12:00:00")) : "s/f"}</small></span>
            <span className="list-copy"><strong>{event.name}</strong><small>{[event.location,event.category].filter(Boolean).join(" · ")}</small></span>
            <span className="list-meta">{event.start_time?.slice(0,5) ?? "Hora pendiente"}<br/><span className="badge badge-info" style={{marginTop:5}}>{event.status ?? "Por confirmar"}</span></span>
          </Link>)}</div></div>}
      </section>
    </>
  );
}