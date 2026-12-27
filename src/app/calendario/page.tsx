import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Church, Sparkles, Filter, ShieldCheck, ArrowUpRight, PencilLine, X } from "lucide-react";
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
  const [{data:events,error:eventError},{data:monthCelebrations,error:celebrationError},{data:isMember}] = await Promise.all([
    supabase.from("events").select("id,name,start_date,start_time,category,status,location").is("archived_at",null).gte("start_date",startDate).lte("start_date",endDate).neq("status","Cancelado").order("start_date").limit(250),
    supabase.from("liturgical_celebrations").select("id,celebration_date,title,rank_label,liturgical_color").eq("liturgical_year","2026-2027").gte("celebration_date",startDate).lte("celebration_date",endDate).order("celebration_date"),
    supabase.rpc("is_member")
  ]);
  const [{data:seasons},{data:sections},{data:celebrations}] = isLiturgical ? await Promise.all([
    supabase.from("liturgical_seasons").select("*").eq("liturgical_year","2026-2027").order("sort_order"),
    supabase.from("liturgical_sections").select("*").is("archived_at",null).order("sort_order"),
    supabase.from("liturgical_celebrations").select("*").eq("liturgical_year","2026-2027").order("celebration_date")
  ]) : [{data:[]},{data:[]},{data:[]}];
  return <>
    <PageHeading eyebrow="PLANIFICACIÓN · EN COMUNIDAD" title="Calendario" description="Todo lo que vive la parroquia, organizado con colores y listo para que el equipo lo mantenga al día."
      action={<><a href="/calendario.ics" className="btn-secondary">Exportar iCalendar</a>{isMember?<Link href="/m/eventos/nuevo?returnTo=calendario" className="btn-primary"><Plus size={14}/> Nuevo evento</Link>:null}</>} />
    <div className="calendar-view-tabs" role="tablist" aria-label="Vistas del calendario">
      <Link href={`/calendario?mes=${selected}`} className={`calendar-view-tab ${!isLiturgical?"active":""}`}><CalendarDays size={15}/> Agenda parroquial</Link>
      <Link href="/calendario?vista=liturgico" className={`calendar-view-tab ${isLiturgical?"active":""}`}><Church size={15}/> Año litúrgico</Link>
    </div>
    {query.guardado?<div className="toast-success">{query.guardado==="seccion"?"La nueva sección quedó creada.":query.guardado==="actualizacion"?"La celebración se actualizó para todo el equipo.":"La celebración quedó añadida al calendario."}</div>:null}
    {query.error?<div className="toast-error">No se pudo guardar. Verifica los datos y tus permisos.</div>:null}
    {!isLiturgical?<>
      <section className="surface calendar-month-surface">
        <div className="calendar-month-header">
          <div className="calendar-month-copy">
            <span className="calendar-eyebrow"><Sparkles size={13}/> TU AGENDA PARROQUIAL</span>
            <h2>{monthTitle(yr,mo)}</h2>
            <p>Una mirada clara a lo que viene. Toca cualquier actividad para abrirla y editarla.</p>
            <div className="calendar-month-kpis">
              <span><strong>{events?.length??0}</strong> eventos</span>
              <span><strong>{monthCelebrations?.length??0}</strong> celebraciones</span>
            </div>
          </div>
          <div className="calendar-month-controls">
            <Link href={`/calendario?mes=${prev}`} className="calendar-nav-button" aria-label="Mes anterior"><ChevronLeft size={17}/></Link>
            <Link href="/calendario" className="calendar-today-button">Hoy</Link>
            <Link href={`/calendario?mes=${next}`} className="calendar-nav-button" aria-label="Mes siguiente"><ChevronRight size={17}/></Link>
          </div>
        </div>
        <div className="calendar-grid calendar-grid-colorful">
          {WEEKDAYS.map(d=><div className="calendar-weekday" key={d}>{d}</div>)}
          {Array.from({length:cells},(_,i)=>{
            const day=i-firstWeekday+1;
            const date=new Date(Date.UTC(yr,mo-1,day));
            const inMonth=day>=1&&day<=days;
            const key=`${date.getUTCFullYear()}-${String(date.getUTCMonth()+1).padStart(2,"0")}-${String(date.getUTCDate()).padStart(2,"0")}`;
            const dayEvents=(events??[]).filter(e=>e.start_date===key);
            const dayCelebrations=(monthCelebrations??[]).filter(c=>c.celebration_date===key);
            const total=dayEvents.length+dayCelebrations.length;
            const completed=inMonth&&key<today;
            return <div className={`calendar-day calendar-day-card ${!inMonth?"calendar-day-muted":""} ${key===today?"calendar-day-today":""} ${completed?"calendar-day-completed":""}`} key={key}>
              <div className="calendar-day-top">
                <span className="calendar-day-number">{date.getUTCDate()}</span>
                {completed?<span className="calendar-day-completed-mark" title="Día completado" aria-label="Día completado"><X size={13}/></span>:key===today?<span className="calendar-today-label">HOY</span>:total>0?<span className="calendar-day-count">{total}</span>:null}
              </div>
              <div className="calendar-day-events">
                {dayCelebrations.slice(0,2).map(c=><Link key={c.id} href={`/calendario/celebracion/${c.id}`} className="calendar-event calendar-event-liturgical" title={`Editar ${c.title}`} aria-label={`Editar celebración: ${c.title}`}>
                  <span className="calendar-event-dot"/><span>{c.title}</span>
                </Link>)}
                {dayEvents.slice(0,2).map(e=><Link key={e.id} href={`/m/eventos/${e.id}?returnTo=calendario`} className="calendar-event calendar-event-parish" title={`Editar ${e.name}`} aria-label={`Editar evento: ${e.name}`}>
                  <span className="calendar-event-dot"/><span>{e.name}</span>
                  {e.start_time?<small>{e.start_time.slice(0,5)}</small>:null}
                </Link>)}
              </div>
              {total>4?<span className="calendar-more-events">+{total-4} más</span>:null}
            </div>;
          })}
        </div>
        <div className="calendar-legend calendar-legend-colorful">
          <span><i className="legend-dot" style={{background:"#28A7D7"}}/> Eventos parroquiales</span>
          <span><i className="legend-dot" style={{background:"#D0A34F"}}/> Celebraciones litúrgicas</span>
          <span className="calendar-edit-hint"><PencilLine size={12}/> Toca para editar</span>
        </div>
        {eventError||celebrationError?<div className="toast-error" style={{margin:14}}>No se pudieron consultar todos los eventos.</div>:null}
      </section>
      <section className="calendar-agenda-section">
        <div className="calendar-agenda-heading">
          <div><span className="calendar-eyebrow">LO QUE VIENE</span><h2>Agenda del mes</h2><p>Abre una actividad para revisar o modificar sus datos.</p></div>
          <span className="calendar-agenda-total">{(events?.length??0)+(monthCelebrations?.length??0)} actividades</span>
        </div>
        {!(events?.length)&&!(monthCelebrations?.length)?<div className="calendar-empty">
          <div className="calendar-empty-icon"><CalendarDays size={24}/></div>
          <strong>Este mes todavía está libre</strong>
          <p>Cuando agregues actividades o celebraciones, aparecerán aquí.</p>
          {isMember?<Link href="/m/eventos/nuevo" className="btn-primary"><Plus size={14}/> Agregar primer evento</Link>:null}
        </div>:
          <div className="calendar-agenda-grid">
            {[...(monthCelebrations??[]).map(c=>({id:c.id,date:c.celebration_date,title:c.title,detail:c.rank_label,href:`/calendario/celebracion/${c.id}`,time:"Celebración litúrgica",kind:"liturgical" as const})),...(events??[]).map(e=>({id:e.id,date:e.start_date??"",title:e.name,detail:[e.location,e.category].filter(Boolean).join(" · "),href:`/m/eventos/${e.id}?returnTo=calendario`,time:e.start_time?.slice(0,5)??"Hora pendiente",kind:"parish" as const}))].sort((a,b)=>a.date.localeCompare(b.date)).map(item=><Link className={`calendar-agenda-card calendar-agenda-${item.kind}`} href={item.href} key={item.kind+item.id}>
              <span className="calendar-agenda-date"><strong>{item.date.slice(8,10)}</strong><small>{item.date?dateLabel(item.date,{month:"short"}):"s/f"}</small></span>
              <span className="calendar-agenda-main">
                <small className="calendar-agenda-type">{item.kind==="liturgical"?"✦ AÑO LITÚRGICO":"● VIDA PARROQUIAL"}</small>
                <strong>{item.title}</strong>
                <span>{item.detail||"Sin detalles adicionales"}</span>
              </span>
              <span className="calendar-agenda-meta">{item.time}<span><PencilLine size={12}/> Editar <ArrowUpRight size={13}/></span></span>
            </Link>)}
          </div>}
      </section>
    </>:<LiturgicalYearView
      seasons={(seasons??[]) as Season[]} sections={(sections??[]) as Section[]} celebrations={(celebrations??[]) as Celebration[]}
      category={query.categoria??"all"} season={query.tiempo??"all"} showFerial={query.ferias==="1"} canManage={Boolean(isMember)}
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
        {seasons.map(s=><Link key={s.id} href={`/calendario?vista=liturgico&tiempo=${s.season_key}`} className={`season-card ${season===s.season_key?"season-card-active":""}`} style={{borderTopColor:s.color,background:`linear-gradient(145deg, ${s.color}22, var(--panel) 68%)`}}>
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
              {s.items.map(c=><div className="liturgical-item" key={c.id}>
                <div className="liturgical-date"><strong>{dateLabel(c.celebration_date,{day:"numeric"})}</strong><small>{dateLabel(c.celebration_date,{month:"short"})}</small></div>
                <div className="liturgical-item-main"><Link href={`/calendario/celebracion/${c.id}`} className="liturgical-event-link">{c.title}<ArrowUpRight size={13}/></Link><div className="liturgical-meta"><span>{dateLabel(c.celebration_date,{weekday:"long",year:"numeric"})}</span><span>{scopeLabel[c.scope]??c.scope}</span>{c.is_transfer&&c.original_date?<span>Trasladada desde {dateLabel(c.original_date)}</span>:null}</div>
                  {c.notes?<p>{c.notes}</p>:null}{c.source_url?<a href={c.source_url} target="_blank" rel="noreferrer" className="source-link">{c.source_title??"Fuente litúrgica"} ↗</a>:null}
                </div><div className="liturgical-item-tags"><span className="liturgical-rank" style={{borderColor:c.liturgical_color}}>{c.rank_label}</span><Link href={`/calendario/celebracion/${c.id}`} className="liturgical-edit-chip"><PencilLine size={11}/> Editar</Link>{c.verification_status==="pendiente_revision"?<span className="badge badge-warning">Verificar Ordo</span>:null}</div>
              </div>)}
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
