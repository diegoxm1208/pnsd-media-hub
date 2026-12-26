import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Church, Sparkles, Filter, ShieldCheck } from "lucide-react";
import { PageHeading } from "@/components/app-shell";
import { db } from "@/lib/supabase";
import { crearCelebracionLiturgica, crearSeccionLiturgica } from "@/app/actions";

type EventRow = { id:string; name:string; start_date:string|null; start_time:string|null; category:string|null; status:string|null; location:string|null };
type Season = { id:string; season_key:string; name:string; starts_on:string; ends_on:string; color:string; description:string|null; sort_order:number; lectionary_sunday_cycle:string|null; lectionary_weekday_cycle:string|null };
type Section = { id:string; name:string; slug:string; rank_key:string; description:string|null; color:string; sort_order:number; is_system:boolean };
type Celebration = { id:string; celebration_date:string; title:string; section_id:string; season_id:string|null; rank_label:string; scope:string; liturgical_color:string; notes:string|null; source_title:string|null; source_url:string|null; verification_status:string; original_date:string|null; is_transfer:boolean; is_custom:boolean };
type Props = { searchParams:Promise<{mes?:string;vista?:string;categoria?:string;tiempo?:string;ferias?:string;guardado?:string;error?:string}> };

const WEEKDAYS=["LUN","MAR","MIÉ","JUE","VIE","SÁB","DOM"];
const scopeLabel:Record<string,string>={universal:"Iglesia universal",panama:"Propia de Panamá",latinoamerica:"América Latina",regional:"Calendario particular",parroquia:"Propia de la parroquia",custom:"Personalizada"};
function dateLabel(value:string,options:Intl.DateTimeFormatOptions={day:"numeric",month:"long"}) {
  return new Intl.DateTimeFormat("es-PA",{...options,timeZone:"America/Panama"}).format(new Date(value+"T12:00:00-05:00"));
}
function monthTitle(year:number,month:number) {
  return new Intl.DateTimeFormat("es-PA",{month:"long",year:"numeric",timeZone:"America/Panama"}).format(new Date(Date.UTC(year,month-1,15)));
}
function toMonth(date:Date) { return `${date.getUTCFullYear()}-${String(date.getUTCMonth()+1).padStart(2,"0")}`; }

export default async function CalendarPage({searchParams}:Props) {
  const query=await searchParams;
  const supabase=await db();
  const today=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Panama",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  const selected=/^\d{4}-(0[1-9]|1[0-2])$/.test(query.mes??"")?query.mes!:today.slice(0,7);
  const [yr,mo]=selected.split("-").map(Number);
  const first=new Date(Date.UTC(yr,mo-1,1));
  const firstWeekday=(first.getUTCDay()+6)%7;
  const days=new Date(Date.UTC(yr,mo,0)).getUTCDate();
  const cells=Math.ceil((firstWeekday+days)/7)*7;
  const startDate=`${selected}-01`,endDate=`${selected}-${String(days).padStart(2,"0")}`;
  const prev=toMonth(new Date(Date.UTC(yr,mo-2,1))),next=toMonth(new Date(Date.UTC(yr,mo,1)));
  const isLiturgical=query.vista==="liturgico";
  const [{data:events,error:eventError},{data:monthCelebrations,error:celebrationError}] = await Promise.all([
    supabase.from("events").select("id,name,start_date,start_time,category,status,location").is("archived_at",null).gte("start_date",startDate).lte("start_date",endDate).neq("status","Cancelado").order("start_date").limit(250),
    supabase.from("liturgical_celebrations").select("id,celebration_date,title,rank_label,liturgical_color").eq("liturgical_year","2026-2027").gte("celebration_date",startDate).lte("celebration_date",endDate).order("celebration_date")
  ]);
  const [{data:seasons},{data:sections},{data:celebrations},{data:canManage}] = isLiturgical ? await Promise.all([
    supabase.from("liturgical_seasons").select("*").eq("liturgical_year","2026-2027").order("sort_order"),
    supabase.from("liturgical_sections").select("*").is("archived_at",null).order("sort_order"),
    supabase.from("liturgical_celebrations").select("*").eq("liturgical_year","2026-2027").order("celebration_date"),
    supabase.rpc("has_perm",{p:"calendario.administrar"})
  ]) : [{data:[]},{data:[]},{data:[]},{data:false}];
  return <>
    <PageHeading eyebrow="PLANIFICACIÓN" title="Calendario" description="Agenda parroquial y año litúrgico, con los tiempos y las celebraciones claramente separados."
      action={<><a href="/calendario.ics" className="btn-secondary">Exportar iCalendar</a><Link href="/m/eventos/nuevo" className="btn-primary"><Plus size={14}/> Nuevo evento</Link></>} />
    <div className="calendar-view-tabs" role="tablist" aria-label="Vistas del calendario">
      <Link href={`/calendario?mes=${selected}`} className={`calendar-view-tab ${!isLiturgical?"active":""}`}><CalendarDays size={15}/> Agenda parroquial</Link>
      <Link href="/calendario?vista=liturgico" className={`calendar-view-tab ${isLiturgical?"active":""}`}><Church size={15}/> Año litúrgico</Link>
    </div>
    {query.guardado?<div className="toast-success">{query.guardado==="seccion"?"La nueva sección quedó creada.":"La celebración quedó añadida al calendario."}</div>:null}
    {query.error?<div className="toast-error">No se pudo guardar. Verifica los datos y tus permisos.</div>:null}
    {!isLiturgical?<>
      <section className="surface">
        <div className="surface-header">
          <div><div className="section-title" style={{textTransform:"capitalize",fontSize:15}}>{monthTitle(yr,mo)}</div><p>{events?.length??0} eventos · {monthCelebrations?.length??0} celebraciones litúrgicas</p></div>
          <div style={{display:"flex",gap:7,alignItems:"center"}}>
            <Link href={`/calendario?mes=${prev}`} className="btn-secondary" aria-label="Mes anterior"><ChevronLeft size={15}/></Link>
            <Link href="/calendario" className="btn-secondary">Hoy</Link>
            <Link href={`/calendario?mes=${next}`} className="btn-secondary" aria-label="Mes siguiente"><ChevronRight size={15}/></Link>
          </div>
        </div>
        <div className="calendar-grid">
          {WEEKDAYS.map(d=><div className="calendar-weekday" key={d}>{d}</div>)}
          {Array.from({length:cells},(_,i)=>{
            const day=i-firstWeekday+1;
            const date=new Date(Date.UTC(yr,mo-1,day));
            const inMonth=day>=1&&day<=days;
            const key=`${date.getUTCFullYear()}-${String(date.getUTCMonth()+1).padStart(2,"0")}-${String(date.getUTCDate()).padStart(2,"0")}`;
            const dayEvents=(events??[]).filter(e=>e.start_date===key);
            const dayCelebrations=(monthCelebrations??[]).filter(c=>c.celebration_date===key);
            return <div className={`calendar-day ${!inMonth?"calendar-day-muted":""}`} key={key}>
              <div className="calendar-day-number" style={key===today?{color:"#00b9e8",fontWeight:900}:undefined}>{date.getUTCDate()}</div>
              {dayCelebrations.slice(0,2).map(c=><span key={c.id} className="calendar-event calendar-event-liturgical" title={c.rank_label}>{c.title}</span>)}
              {dayEvents.slice(0,3).map(e=><Link key={e.id} href={`/m/eventos/${e.id}`} className="calendar-event">{e.name}</Link>)}
              {dayEvents.length+dayCelebrations.length>4?<span className="muted" style={{fontSize:8}}>+{dayEvents.length+dayCelebrations.length-4} más</span>:null}
            </div>;
          })}
        </div>
        <div className="calendar-legend"><span><i className="legend-dot" style={{background:"#00b9e8"}}/> Eventos parroquiales</span><span><i className="legend-dot" style={{background:"#c19b4d"}}/> Celebraciones litúrgicas</span></div>
        {eventError||celebrationError?<div className="toast-error" style={{margin:14}}>No se pudieron consultar todos los eventos.</div>:null}
      </section>
      <section className="surface" style={{marginTop:15}}>
        <div className="surface-header"><div><h2>Agenda del mes</h2><p>Eventos parroquiales y celebraciones litúrgicas registrados.</p></div></div>
        {!(events?.length)&&!(monthCelebrations?.length)?<div className="empty-state"><strong>Sin actividades este mes</strong><p>Los eventos y las celebraciones del calendario litúrgico aparecerán aquí.</p></div>:
          <div className="surface-body"><div className="list-stack">
            {[...(monthCelebrations??[]).map(c=>({date:c.celebration_date,title:c.title,detail:c.rank_label,href:"/calendario?vista=liturgico",time:"Liturgia"})),...(events??[]).map(e=>({date:e.start_date??"",title:e.name,detail:[e.location,e.category].filter(Boolean).join(" · "),href:`/m/eventos/${e.id}`,time:e.start_time?.slice(0,5)??"Hora pendiente"}))].sort((a,b)=>a.date.localeCompare(b.date)).map((item,i)=><Link className="list-row" href={item.href} key={item.title+i}>
              <span className="list-marker"><strong>{item.date.slice(8,10)}</strong><small>{item.date?dateLabel(item.date,{month:"short"}):"s/f"}</small></span>
              <span className="list-copy"><strong>{item.title}</strong><small>{item.detail}</small></span><span className="list-meta">{item.time}</span>
            </Link>)}
          </div></div>}
      </section>
    </>:<LiturgicalYearView
      seasons={(seasons??[]) as Season[]} sections={(sections??[]) as Section[]} celebrations={(celebrations??[]) as Celebration[]}
      category={query.categoria??"all"} season={query.tiempo??"all"} showFerial={query.ferias==="1"} canManage={Boolean(canManage)}
    />}
  </>;
}

function LiturgicalYearView({seasons,sections,celebrations,category,season,showFerial,canManage}:{
  seasons:Season[];sections:Section[];celebrations:Celebration[];category:string;season:string;showFerial:boolean;canManage:boolean;
}) {
  const sectionMap=new Map(sections.map(s=>[s.id,s]));
  const filtered=celebrations.filter(c=>{
    const s=sectionMap.get(c.section_id);
    return (category==="all"||s?.slug===category)&&(season==="all"||seasons.find(x=>x.id===c.season_id)?.season_key===season);
  });
  const groups=sections.map(s=>({...s,items:filtered.filter(c=>c.section_id===s.id)})).filter(s=>s.items.length>0);
  const ordinary=seasons.filter(s=>s.season_key.includes("ordinario"));
  const ferialItems:{date:string;weekday:string;season:string;isSunday:boolean}[]=[];
  if(showFerial){
    const special=new Set(celebrations.map(c=>c.celebration_date));
    for(const s of ordinary){
      const cursor=new Date(s.starts_on+"T12:00:00-05:00"),end=new Date(s.ends_on+"T12:00:00-05:00");
      while(cursor<=end){
        const date=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Panama",year:"numeric",month:"2-digit",day:"2-digit"}).format(cursor);
        const weekday=new Intl.DateTimeFormat("es-PA",{weekday:"long",timeZone:"America/Panama"}).format(cursor);
        if(!special.has(date)) ferialItems.push({date,weekday,season:s.name,isSunday:weekday==="domingo"});
        cursor.setDate(cursor.getDate()+1);
      }
    }
  }
  return <>
    <section className="liturgical-hero">
      <div className="liturgical-hero-top"><span className="eyebrow">CALENDARIO ROMANO · PROPIO DE PANAMÁ</span><span className="badge badge-info">Ciclo B · Año ferial I</span></div>
      <h2>Año litúrgico 2026–2027</h2>
      <p>Del primer domingo de Adviento al sábado previo al nuevo Adviento. Primero se muestra el tiempo litúrgico; luego, el rango de cada celebración.</p>
      <div className="liturgical-stats"><span><strong>{seasons.length}</strong> tiempos y tramos</span><span><strong>{sections.length}</strong> secciones</span><span><strong>{celebrations.length}</strong> celebraciones cargadas</span></div>
    </section>
    <section className="liturgical-seasons">
      <div className="surface-header" style={{paddingLeft:0,paddingRight:0,border:0}}><div><h2>Tiempos litúrgicos</h2><p>Adviento, Navidad, Tiempo Ordinario, Cuaresma, Semana Santa, Triduo y Pascua.</p></div></div>
      <div className="season-grid">
        {seasons.map(s=><Link key={s.id} href={`/calendario?vista=liturgico&tiempo=${s.season_key}`} className={`season-card ${season===s.season_key?"season-card-active":""}`} style={{borderTopColor:s.color}}>
          <span className="season-card-dot" style={{background:s.color}}/><strong>{s.name}</strong>
          <small>{dateLabel(s.starts_on)} – {dateLabel(s.ends_on,{day:"numeric",month:"short",year:"numeric"})}</small>
          <span>{s.season_key.includes("ordinario")?"Tiempo Ordinario":s.name}</span><i>{s.description}</i>
        </Link>)}
      </div>
    </section>
    <section className="surface" style={{marginTop:16}}>
      <div className="surface-header"><div><h2>Celebraciones por categoría</h2><p>Solemnidades, fiestas, memorias, domingos, Triduo y ferias se mantienen separados.</p></div><Filter size={16} className="muted"/></div>
      <form action="/calendario" method="get" className="liturgical-filterbar">
        <input type="hidden" name="vista" value="liturgico"/>
        <label>Tipo de celebración<select className="select" name="categoria" defaultValue={category}><option value="all">Todas las categorías</option>{sections.map(s=><option key={s.id} value={s.slug}>{s.name}</option>)}</select></label>
        <label>Tiempo litúrgico<select className="select" name="tiempo" defaultValue={season}><option value="all">Todo el año</option>{seasons.map(s=><option key={s.id} value={s.season_key}>{s.name}</option>)}</select></label>
        <button className="btn-secondary" type="submit">Aplicar filtros</button>
        <Link href="/calendario?vista=liturgico" className="btn-ghost">Limpiar</Link>
      </form>
      {groups.length===0 && !(category==="ferias-del-tiempo" && showFerial)?<div className="empty-state"><strong>No hay celebraciones para este filtro</strong><p>Prueba otra categoría o tiempo litúrgico.</p></div>:
        <div className="liturgical-groups">
          {groups.map(s=><details className="liturgical-section" key={s.id} open>
            <summary><span className="liturgical-section-marker" style={{background:s.color}}/><span className="liturgical-section-title">{s.name}</span><span className="badge">{s.items.length}</span><span className="muted liturgical-section-hint">{s.description}</span></summary>
            <div className="liturgical-items">
              {s.items.map(c=><article className="liturgical-item" key={c.id}>
                <div className="liturgical-date"><strong>{dateLabel(c.celebration_date,{day:"numeric"})}</strong><small>{dateLabel(c.celebration_date,{month:"short"})}</small></div>
                <div className="liturgical-item-main"><strong>{c.title}</strong><div className="liturgical-meta"><span>{dateLabel(c.celebration_date,{weekday:"long",year:"numeric"})}</span><span>{scopeLabel[c.scope]??c.scope}</span>{c.is_transfer&&c.original_date?<span>Trasladada desde {dateLabel(c.original_date)}</span>:null}</div>
                  {c.notes?<p>{c.notes}</p>:null}{c.source_url?<a href={c.source_url} target="_blank" rel="noreferrer" className="source-link">{c.source_title??"Fuente litúrgica"} ↗</a>:null}
                </div><div className="liturgical-item-tags"><span className="liturgical-rank" style={{borderColor:c.liturgical_color}}>{c.rank_label}</span>{c.verification_status==="pendiente_revision"?<span className="badge badge-warning">Verificar Ordo</span>:null}</div>
              </article>)}
            </div>
          </details>)}
        </div>}
    </section>
    <section className="surface" style={{marginTop:16}}>
      <div className="surface-header"><div><h2>Tiempo Ordinario · días feriales</h2><p>Los días comunes permanecen dentro de su tiempo y no se presentan como fiestas.</p></div>
        <Link href={`/calendario?vista=liturgico&ferias=${showFerial?"0":"1"}&categoria=ferias-del-tiempo`} className="btn-secondary">{showFerial?"Ocultar días":"Ver días feriales"}</Link>
      </div>
      <div className="surface-body"><div className="ordinary-time-note"><span className="season-card-dot" style={{background:"#268A70"}}/><div><strong>{ordinary.map(s=>s.name).join(" y ")}</strong><p>Las ferias son los días del tiempo litúrgico que no tienen una celebración de rango superior registrada. La vista identifica esos días en Tiempo Ordinario sin sustituir el Ordo ni las memorias opcionales.</p></div></div>
        {showFerial?<div className="ferial-list">{ferialItems.map(d=><div className="ferial-day" key={d.date}><strong>{dateLabel(d.date,{day:"numeric",month:"short"})}</strong><span>{d.weekday} · {d.season}</span><span className="badge">{d.isSunday?"Domingo del Tiempo Ordinario":"Feria del Tiempo Ordinario"}</span></div>)}</div>:null}
      </div>
    </section>
    {canManage?<section className="surface" style={{marginTop:16}}>
      <div className="surface-header"><div><h2>Personalizar el calendario</h2><p>Añade secciones propias, fiestas patronales, aniversarios y celebraciones de la parroquia.</p></div><ShieldCheck size={16} className="muted"/></div>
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
          <label>Sección<select className="select" name="section_id" required>{sections.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          <label>Tiempo litúrgico<select className="select" name="season_id"><option value="">Sin asignar</option>{seasons.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          <label>Notas<input className="input" name="notes" placeholder="Detalle, lugar o referencia"/></label>
          <button className="btn-primary" type="submit">Guardar celebración</button>
        </form>
      </div>
    </section>:null}
    <p className="muted" style={{fontSize:9,marginTop:10}}>Las fechas trasladadas y las celebraciones propias deben cotejarse con el Ordo oficial de Panamá antes de usarse como referencia litúrgica definitiva.</p>
  </>;
}
