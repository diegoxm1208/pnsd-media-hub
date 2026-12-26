"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Church, Sparkles, Filter, Clock3, ShieldCheck } from "lucide-react";
import { PageHeading } from "@/components/app-shell";
import { crearCelebracionLiturgica, crearSeccionLiturgica } from "@/app/actions";

type EventRow = { id:string; name:string; start_date:string|null; start_time:string|null; category:string|null; status:string|null; location:string|null };
type Season = { id:string; season_key:string; name:string; starts_on:string; ends_on:string; color:string; description:string|null; sort_order:number; lectionary_sunday_cycle:string|null; lectionary_weekday_cycle:string|null };
type Section = { id:string; name:string; slug:string; rank_key:string; description:string|null; color:string; sort_order:number; is_system:boolean };
type Celebration = { id:string; celebration_date:string; title:string; section_id:string; season_id:string|null; rank_label:string; scope:string; liturgical_color:string; notes:string|null; source_title:string|null; source_url:string|null; verification_status:string; original_date:string|null; is_transfer:boolean; is_custom:boolean };
type Props = {
  searchParams: Promise<{ mes?:string; vista?:string; categoria?:string; tiempo?:string; guardado?:string; error?:string; seccion?:string }>;
};

const WEEKDAYS = ["LUN","MAR","MIÉ","JUE","VIE","SÁB","DOM"];
const scopeLabel: Record<string,string> = { universal:"Iglesia universal", panama:"Propia de Panamá", latinoamerica:"América Latina", regional:"Calendario particular", parroquia:"Propia de la parroquia", custom:"Personalizada" };
const seasonColor = (key:string) => key.includes("ordinario") ? "#268A70" : key==="cuaresma" || key==="adviento" || key==="semana_santa" ? "#7956A4" : key==="triduo" ? "#AD423D" : "#BE9B4D";
const fmtDate = (value:string, opts:Intl.DateTimeFormatOptions = {day:"numeric",month:"long"}) =>
  new Intl.DateTimeFormat("es-PA",{...opts,timeZone:"America/Panama"}).format(new Date(value+"T12:00:00-05:00"));
const monthParam = (value?:string,today?:string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(value??"") ? value! : (today??"2026-12").slice(0,7);
const monthTitle = (year:number,month:number) => new Intl.DateTimeFormat("es-PA",{month:"long",year:"numeric",timeZone:"America/Panama"}).format(new Date(Date.UTC(year,month-1,15)));

export default function CalendarPage() {
  const [view,setView] = useState<"agenda"|"liturgico">("agenda");
  const [month,setMonth] = useState("2026-12");
  const [category,setCategory] = useState("all");
  const [season,setSeason] = useState("all");
  const [showFerial,setShowFerial] = useState(false);
  const today = useMemo(()=>new Intl.DateTimeFormat("en-CA",{timeZone:"America/Panama",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date()),[]);
  const [year,setYear] = useState("2026-2027");
  const [events,setEvents] = useState<EventRow[]>([]);
  const [liturgicalEvents,setLiturgicalEvents] = useState<Celebration[]>([]);
  const [seasons,setSeasons] = useState<Season[]>([]);
  const [sections,setSections] = useState<Section[]>([]);
  const [loading,setLoading] = useState(true);
  const [canManage,setCanManage] = useState(false);
  const [toast,setToast] = useState("");
  const [error,setError] = useState("");
  const [refreshKey,setRefreshKey] = useState(0);
  useMemo(()=>{ if(!month) setMonth(today.slice(0,7)); return null; },[month,today]);

  // Server data is requested through the server-rendered endpoint below to retain RLS.
  const first = new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5,7))-1,1));
  const firstWeekday = (first.getUTCDay()+6)%7;
  const days = new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5,7)),0)).getUTCDate();
  const cells = Math.ceil((firstWeekday+days)/7)*7;
  const prev = new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5,7))-2,1));
  const next = new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5,7)),1));
  const fmtMonth = (d:Date)=>`${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,"0")}`;

  return <CalendarInteractiveShell
    month={month} setMonth={setMonth} today={today} prev={fmtMonth(prev)} next={fmtMonth(next)}
    view={view} setView={setView} category={category} setCategory={setCategory} season={season} setSeason={setSeason}
    showFerial={showFerial} setShowFerial={setShowFerial} year={year} setYear={setYear}
    refreshKey={refreshKey} setRefreshKey={setRefreshKey} toast={toast} setToast={setToast}
    error={error} setError={setError} loading={loading} setLoading={setLoading}
    events={events} setEvents={setEvents} liturgicalEvents={liturgicalEvents} setLiturgicalEvents={setLiturgicalEvents}
    seasons={seasons} setSeasons={setSeasons} sections={sections} setSections={setSections}
    canManage={canManage} setCanManage={setCanManage}
    firstWeekday={firstWeekday} days={days} cells={cells}
  />;
}

function CalendarInteractiveShell(props:any) {
  const {month,setMonth,today,prev,next,view,setView,category,setCategory,season,setSeason,showFerial,setShowFerial,year,setYear,refreshKey,setRefreshKey,toast,setToast,error,setError,loading,setLoading,events,setEvents,liturgicalEvents,setLiturgicalEvents,seasons,setSeasons,sections,setSections,canManage,setCanManage,firstWeekday,days,cells}=props;
  // Dynamic server data comes from a same-origin JSON loader that applies the caller's RLS session.
  // The loader is supplied in this page by the authenticated server route.
  return <CalendarDataLoader
    month={month} view={view} year={year} refreshKey={refreshKey}
    onData={(d:any)=>{setEvents(d.events??[]);setLiturgicalEvents(d.celebrations??[]);setSeasons(d.seasons??[]);setSections(d.sections??[]);setCanManage(Boolean(d.canManage));setError(d.error??"");setLoading(false);}}
  >
    <PageHeading eyebrow="PLANIFICACIÓN" title="Calendario" description="Agenda parroquial y año litúrgico, con los tiempos y las celebraciones claramente separados."
      action={<><Link href="/calendario.ics" className="btn-secondary">Exportar iCalendar</Link><Link href="/m/eventos/nuevo" className="btn-primary"><Plus size={14}/> Nuevo evento</Link></>} />
    <div className="calendar-view-tabs" role="tablist" aria-label="Vistas del calendario">
      <button type="button" onClick={()=>setView("agenda")} className={view==="agenda"?"calendar-view-tab active":"calendar-view-tab"}><CalendarDays size={15}/> Agenda parroquial</button>
      <button type="button" onClick={()=>setView("liturgico")} className={view==="liturgico"?"calendar-view-tab active":"calendar-view-tab"}><Church size={15}/> Año litúrgico</button>
    </div>
    {toast?<div className="toast-success">{toast}</div>:null}
    {error?<div className="toast-error">{error}</div>:null}
    {loading?<section className="surface"><div className="empty-state"><div className="empty-icon"><Clock3 size={20}/></div><strong>Cargando calendario…</strong><p>Consultando tus celebraciones y eventos.</p></div></section>:null}
    {!loading && view==="agenda" ? <AgendaCalendar
      month={month} setMonth={setMonth} today={today} prev={prev} next={next}
      days={days} firstWeekday={firstWeekday} cells={cells} events={events}
      celebrations={liturgicalEvents}
    />:null}
    {!loading && view==="liturgico" ? <LiturgicalYearView
      year={year} setYear={setYear} seasons={seasons} sections={sections} celebrations={liturgicalEvents}
      category={category} setCategory={setCategory} season={season} setSeason={setSeason}
      showFerial={showFerial} setShowFerial={setShowFerial} canManage={canManage}
      onSaved={(message:string)=>{setToast(message);setRefreshKey(refreshKey+1);}}
    />:null}
  </CalendarDataLoader>;
}

function AgendaCalendar({month,setMonth,today,prev,next,days,firstWeekday,cells,events,celebrations}:any) {
  const byDate = new Map<string,any[]>();
  for(const e of events) if(e.start_date) byDate.set(e.start_date,[...(byDate.get(e.start_date)??[]),{...e,kind:"event"}]);
  for(const c of celebrations) byDate.set(c.celebration_date,[...(byDate.get(c.celebration_date)??[]),{...c,kind:"liturgical"}]);
  const [yr,mo]=month.split("-").map(Number);
  return <>
    <section className="surface">
      <div className="surface-header">
        <div><div className="section-title" style={{textTransform:"capitalize",fontSize:15}}>{monthTitle(yr,mo)}</div><p>{events.length} eventos · {celebrations.length} celebraciones litúrgicas</p></div>
        <div style={{display:"flex",gap:7,alignItems:"center"}}>
          <button type="button" className="btn-secondary" aria-label="Mes anterior" onClick={()=>setMonth(prev)}><ChevronLeft size={15}/></button>
          <button type="button" className="btn-secondary" onClick={()=>setMonth(today.slice(0,7))}>Hoy</button>
          <button type="button" className="btn-secondary" aria-label="Mes siguiente" onClick={()=>setMonth(next)}><ChevronRight size={15}/></button>
        </div>
      </div>
      <div className="calendar-grid">
        {WEEKDAYS.map(d=><div className="calendar-weekday" key={d}>{d}</div>)}
        {Array.from({length:cells},(_,i)=>{
          const d=i-firstWeekday+1;
          const date=new Date(Date.UTC(yr,mo-1,d));
          const inMonth=d>=1&&d<=days;
          const key=`${date.getUTCFullYear()}-${String(date.getUTCMonth()+1).padStart(2,"0")}-${String(date.getUTCDate()).padStart(2,"0")}`;
          const rows=byDate.get(key)??[];
          return <div className={`calendar-day ${!inMonth?"calendar-day-muted":""}`} key={key}>
            <div className="calendar-day-number" style={key===today?{color:"#00b9e8",fontWeight:900}:undefined}>{date.getUTCDate()}</div>
            {rows.slice(0,3).map((r:any,i:number)=>r.kind==="event"
              ? <Link key={r.id} href={`/m/eventos/${r.id}`} className="calendar-event">{r.name}</Link>
              : <span key={r.id} className="calendar-event calendar-event-liturgical" title={r.rank_label}>{r.title}</span>)}
            {rows.length>3?<span className="muted" style={{fontSize:8}}>+{rows.length-3} más</span>:null}
          </div>;
        })}
      </div>
      <div className="calendar-legend"><span><i className="legend-dot" style={{background:"#00b9e8"}}/> Eventos parroquiales</span><span><i className="legend-dot" style={{background:"#c19b4d"}}/> Celebraciones litúrgicas</span></div>
    </section>
    <section className="surface" style={{marginTop:15}}>
      <div className="surface-header"><div><h2>Agenda del mes</h2><p>Actividades parroquiales y celebraciones litúrgicas del mes.</p></div></div>
      {Array.from(byDate.entries()).sort((a,b)=>a[0].localeCompare(b[0])).length===0?<div className="empty-state"><strong>Sin actividades este mes</strong><p>Cuando se registren eventos o celebraciones, aparecerán aquí.</p></div>:
        <div className="surface-body"><div className="list-stack">
          {Array.from(byDate.entries()).sort((a,b)=>a[0].localeCompare(b[0])).flatMap(([date,rows])=>rows.map((r:any)=>r.kind==="event"
            ? <Link className="list-row" href={`/m/eventos/${r.id}`} key={r.id}><span className="list-marker"><strong>{date.slice(8,10)}</strong><small>{fmtDate(date,{month:"short"})}</small></span><span className="list-copy"><strong>{r.name}</strong><small>{[r.location,r.category].filter(Boolean).join(" · ")}</small></span><span className="list-meta">{r.start_time?.slice(0,5)??"Hora pendiente"}</span></Link>
            : <div className="list-row" key={r.id}><span className="list-marker"><strong>{date.slice(8,10)}</strong><small>{fmtDate(date,{month:"short"})}</small></span><span className="list-copy"><strong>{r.title}</strong><small>{r.rank_label} · Celebración litúrgica</small></span><span className="list-meta"><span className="badge badge-warning">Liturgia</span></span></div>))}
        </div></div>}
    </section>
  </>;
}

function LiturgicalYearView({year,setYear,seasons,sections,celebrations,category,setCategory,season,setSeason,showFerial,setShowFerial,canManage,onSaved}:any) {
  const sectionMap=new Map(sections.map((s:Section)=>[s.id,s]));
  const filtered=celebrations.filter((c:Celebration)=>{
    const s=sectionMap.get(c.section_id) as Section|undefined;
    return (category==="all" || s?.slug===category) && (season==="all" || seasons.find((x:Season)=>x.id===c.season_id)?.season_key===season);
  });
  const grouped=sections.map((s:Section)=>({...s,items:filtered.filter((c:Celebration)=>c.section_id===s.id)})).filter((s:any)=>s.items.length>0);
  const selectedSeason=seasons.find((s:Season)=>s.season_key===season);
  const ordinary=seasons.filter((s:Season)=>s.season_key.includes("ordinario"));
  const ferialItems=useMemo(()=>{
    if(!showFerial) return [];
    const special=new Set(celebrations.map((c:Celebration)=>c.celebration_date));
    const result:any[]=[];
    for(const s of ordinary){
      const cursor=new Date(s.starts_on+"T12:00:00-05:00");
      const end=new Date(s.ends_on+"T12:00:00-05:00");
      while(cursor<=end){
        const date=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Panama"}).format(cursor);
        if(!special.has(date)){
          const weekday=new Intl.DateTimeFormat("es-PA",{weekday:"long",timeZone:"America/Panama"}).format(cursor);
          result.push({date,weekday,season:s.name});
        }
        cursor.setDate(cursor.getDate()+1);
      }
    }
    return result;
  },[showFerial,celebrations,ordinary]);
  return <>
    <section className="liturgical-hero">
      <div className="liturgical-hero-top"><span className="eyebrow">CALENDARIO ROMANO · PARTICULAR DE PANAMÁ</span><span className="badge badge-info">Ciclo B · Año ferial I</span></div>
      <h2>Año litúrgico 2026–2027</h2>
      <p>Del primer domingo de Adviento al sábado previo al nuevo Adviento. Las estaciones, los rangos de celebración y los días feriales se muestran por separado.</p>
      <div className="liturgical-stats"><span><strong>{seasons.length}</strong> tiempos y tramos</span><span><strong>{sections.length}</strong> secciones</span><span><strong>{celebrations.length}</strong> celebraciones cargadas</span></div>
    </section>
    <section className="liturgical-seasons">
      <div className="surface-header" style={{paddingLeft:0,paddingRight:0,border:0}}><div><h2>Tiempos litúrgicos</h2><p>El año se organiza primero por tiempo, no por el grado de cada fiesta.</p></div></div>
      <div className="season-grid">
        {seasons.map((s:Season)=><button type="button" key={s.id} className={`season-card ${season===s.season_key?"season-card-active":""}`} onClick={()=>setSeason(season===s.season_key?"all":s.season_key)} style={{borderTopColor:s.color}}>
          <span className="season-card-dot" style={{background:s.color}}/>
          <strong>{s.name}</strong>
          <small>{fmtDate(s.starts_on)} – {fmtDate(s.ends_on,{day:"numeric",month:"short",year:"numeric"})}</small>
          <span>{s.season_key.includes("ordinario")?"Tiempo Ordinario":s.name}</span>
          <i>{s.description}</i>
        </button>)}
      </div>
    </section>
    <section className="surface" style={{marginTop:16}}>
      <div className="surface-header"><div><h2>Celebraciones y categorías</h2><p>Solemnidades, fiestas, memorias y días especiales no se mezclan con el nombre del tiempo litúrgico.</p></div><Filter size={16} className="muted"/></div>
      <div className="liturgical-filterbar">
        <label>Tipo de celebración<select className="select" value={category} onChange={e=>setCategory(e.target.value)}><option value="all">Todas las categorías</option>{sections.map((s:Section)=><option key={s.id} value={s.slug}>{s.name}</option>)}</select></label>
        <label>Tiempo litúrgico<select className="select" value={season} onChange={e=>setSeason(e.target.value)}><option value="all">Todo el año</option>{seasons.map((s:Season)=><option key={s.id} value={s.season_key}>{s.name}</option>)}</select></label>
      </div>
      {grouped.length===0?<div className="empty-state"><div className="empty-icon"><Church size={19}/></div><strong>No hay celebraciones en este filtro</strong><p>Prueba otra categoría o tiempo litúrgico.</p></div>:
        <div className="liturgical-groups">
          {grouped.map((s:any)=><details className="liturgical-section" key={s.id} open>
            <summary><span className="liturgical-section-marker" style={{background:s.color}}/><span className="liturgical-section-title">{s.name}</span><span className="badge">{s.items.length}</span><span className="muted liturgical-section-hint">{s.description}</span></summary>
            <div className="liturgical-items">
              {s.items.map((c:Celebration)=><article className="liturgical-item" key={c.id}>
                <div className="liturgical-date"><strong>{fmtDate(c.celebration_date,{day:"numeric"})}</strong><small>{fmtDate(c.celebration_date,{month:"short"})}</small></div>
                <div className="liturgical-item-main"><strong>{c.title}</strong><div className="liturgical-meta"><span>{fmtDate(c.celebration_date,{weekday:"long",year:"numeric"})}</span><span>{scopeLabel[c.scope]??c.scope}</span>{c.is_transfer?<span>Trasladada desde {c.original_date?fmtDate(c.original_date):"fecha original"}</span>:null}</div>{c.notes?<p>{c.notes}</p>:null}{c.source_url?<a href={c.source_url} target="_blank" rel="noreferrer" className="source-link">{c.source_title??"Fuente litúrgica"} ↗</a>:null}</div>
                <div className="liturgical-item-tags"><span className="liturgical-rank" style={{borderColor:c.liturgical_color}}>{c.rank_label}</span>{c.verification_status==="pendiente_revision"?<span className="badge badge-warning">Verificar Ordo</span>:null}</div>
              </article>)}
            </div>
          </details>)}
        </div>}
    </section>
    <section className="surface" style={{marginTop:16}}>
      <div className="surface-header"><div><h2>Tiempo Ordinario · días feriales</h2><p>Los días sin una celebración de rango superior siguen el tiempo litúrgico en curso.</p></div><button type="button" className="btn-secondary" onClick={()=>setShowFerial(!showFerial)}>{showFerial?"Ocultar días":"Ver días feriales"}</button></div>
      <div className="surface-body"><div className="ordinary-time-note"><span className="season-card-dot" style={{background:"#268A70"}}/><div><strong>{ordinary.map((s:Season)=>s.name).join(" y ")}</strong><p>Los periodos ordinarios del ciclo son parte del año litúrgico y no significan ausencia de celebración. Los días enumerados aquí son fechas sin un registro especial cargado; no sustituyen el Ordo ni las memorias opcionales.</p></div></div>
        {showFerial?<div className="ferial-list">{ferialItems.map((d:any)=><div className="ferial-day" key={d.date}><strong>{fmtDate(d.date,{day:"numeric",month:"short"})}</strong><span>{d.weekday} · {d.season}</span><span className="badge">Feria / día ordinario sin registro especial</span></div>)}</div>:null}
      </div>
    </section>
    {canManage?<section className="surface" style={{marginTop:16}}>
      <div className="surface-header"><div><h2>Personalizar el calendario</h2><p>Añade secciones propias, fiestas patronales, aniversarios y actividades parroquiales.</p></div><ShieldCheck size={16} className="muted"/></div>
      <div className="calendar-custom-grid">
        <form action={crearSeccionLiturgica} className="calendar-custom-form">
          <h3><Plus size={14}/> Nueva sección</h3>
          <label>Nombre<input className="input" name="section_name" required placeholder="Ej. Fiestas patronales"/></label>
          <label>Descripción<input className="input" name="section_description" placeholder="Celebraciones propias de la comunidad"/></label>
          <label>Color<input className="input color-input" name="color" type="color" defaultValue="#0b8a6a"/></label>
          <button className="btn-secondary" type="submit">Añadir sección</button>
        </form>
        <form action={crearCelebracionLiturgica} className="calendar-custom-form">
          <h3><Sparkles size={14}/> Añadir celebración</h3>
          <label>Nombre<input className="input" name="title" required placeholder="Nombre de la celebración"/></label>
          <label>Fecha<input className="input" name="celebration_date" type="date" min="2026-11-29" max="2027-11-27" required/></label>
          <label>Sección<select className="select" name="section_id" required>{sections.map((s:Section)=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          <label>Tiempo litúrgico<select className="select" name="season_id"><option value="">Sin asignar</option>{seasons.map((s:Season)=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          <label>Notas<input className="input" name="notes" placeholder="Detalle, lugar o referencia"/></label>
          <button className="btn-primary" type="submit">Guardar celebración</button>
        </form>
      </div>
    </section>:null}
    <p className="muted" style={{fontSize:9,marginTop:10}}>Las fechas particulares trasladadas y las celebraciones propias locales deben cotejarse con el Ordo oficial de Panamá antes de usarse como referencia litúrgica definitiva.</p>
  </>;
}

function CalendarDataLoader({month,view,year,refreshKey,onData,children}:any) {
  const [loadedKey,setLoadedKey]=useState("");
  const key=`${month}-${view}-${year}-${refreshKey}`;
  useMemo(()=>{
    if(loadedKey===key) return null;
    setLoadedKey(key);
    const params=new URLSearchParams({mes:month,vista:view,year});
    fetch(`/api/calendar-data?${params.toString()}`,{cache:"no-store"})
      .then(r=>r.ok?r.json():Promise.reject(new Error("No se pudo cargar el calendario.")))
      .then(onData).catch((e:any)=>onData({error:e.message??"Error al cargar el calendario."}));
    return null;
  },[key,loadedKey,month,view,year,onData]);
  return children;
}
