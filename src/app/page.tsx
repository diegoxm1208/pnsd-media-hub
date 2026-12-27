import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, ArrowUpRight, CalendarDays, CheckCircle2, CircleAlert, Clock3, FolderOpen, Inbox, Sparkles, Users } from "lucide-react";
import { PageHeading } from "@/components/app-shell";
import { ProfileOnboarding } from "@/components/profile-onboarding";
import { db } from "@/lib/supabase";

function dayLabel(value?: string | null) {
  if (!value) return "Por confirmar";
  return new Intl.DateTimeFormat("es-PA", { day: "2-digit", month: "short", timeZone: "America/Panama" }).format(new Date(value + "T12:00:00"));
}
function timeLabel(value?: string | null) {
  if (!value) return "Hora pendiente";
  return value.slice(0,5);
}
function Stat({ label, value, note, icon: Icon, tone }: {
  label: string; value: number; note: string; icon: React.ComponentType<{size?: number}>; tone?: string;
}) {
  return <div className="surface stat-card">
    <div className="stat-top"><span>{label}</span><span className="stat-icon"><Icon size={15} /></span></div>
    <div className="stat-value">{value}</div>
    <div className="stat-note">{note}</div>
  </div>;
}
export default async function HomePage() {
  const supabase = await db();
  const { data: { user } } = await supabase.auth.getUser();
  let onboardingData: {
    profile: { id: string; first_name: string; last_name: string; avatar_url: string | null; user_id: string | null; username: string | null; specialties: string[] | null };
    birthDate: string;
    pastoralIds: string[];
    chapelId: string;
    pastorals: { id: string; name: string }[];
    chapels: { id: string; name: string }[];
    roleName: string;
  } | null = null;

  if (user) {
    const { data: linkedProfile } = await supabase.from("profiles")
      .select("id,first_name,last_name,avatar_url,user_id,username,specialties,onboarding_completed_at")
      .eq("user_id", user.id).maybeSingle();
    if (!linkedProfile) redirect("/activar");

    if (!linkedProfile.onboarding_completed_at) {
      const [{ data: details }, { data: communities }, { data: pastorals }, { data: chapels }, { data: assignment }] = await Promise.all([
        supabase.from("profile_private_details").select("birth_date").eq("profile_id", linkedProfile.id).maybeSingle(),
        supabase.from("user_communities").select("pastoral_id,chapel_id").eq("profile_id", linkedProfile.id),
        supabase.from("pastorals").select("id,name").is("archived_at", null).order("name"),
        supabase.from("chapels").select("id,name").is("archived_at", null).order("name"),
        supabase.from("user_role_assignments").select("roles(name)").eq("profile_id", linkedProfile.id).limit(1).maybeSingle()
      ]);
      const role = (assignment?.roles as unknown as { name?: string } | null)?.name ?? "Integrante";
      onboardingData = {
        profile: linkedProfile,
        birthDate: details?.birth_date ?? "",
        pastoralIds: (communities ?? []).map(item => item.pastoral_id).filter((id): id is string => Boolean(id)),
        chapelId: (communities ?? []).find(item => item.chapel_id)?.chapel_id ?? "",
        pastorals: pastorals ?? [],
        chapels: chapels ?? [],
        roleName: role
      };
    }
  }
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Panama", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const greetingHour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Panama", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
  const greeting = greetingHour < 12 ? "Buenos días" : greetingHour < 19 ? "Buenas tardes" : "Buenas noches";
  const dateLong = new Intl.DateTimeFormat("es-PA", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "America/Panama" }).format(new Date());

  const [eventsCount, openTasksCount, requestsCount, productionsCount, events, tasks, requests] = await Promise.all([
    supabase.from("events").select("id", { count: "exact", head: true }).is("archived_at", null).gte("start_date", today).neq("status", "Cancelado"),
    supabase.from("tasks").select("id", { count: "exact", head: true }).is("archived_at", null).not("status", "in", '("Completada","Cancelada","No aplica")'),
    supabase.from("requests").select("id", { count: "exact", head: true }).is("archived_at", null).in("status", ["Recibida", "En revisión"]),
    supabase.from("productions").select("id", { count: "exact", head: true }).is("archived_at", null).in("status", ["En revisión", "Correcciones"]),
    supabase.from("events").select("id,name,start_date,start_time,category,status,location").is("archived_at", null).gte("start_date", today).neq("status", "Cancelado").order("start_date").limit(5),
    supabase.from("tasks").select("id,name,due_date,priority,status").is("archived_at", null).not("status", "in", '("Completada","Cancelada","No aplica")').order("due_date", { ascending: true, nullsFirst: false }).limit(5),
    supabase.from("requests").select("id,name,needed_date,status,category").is("archived_at", null).in("status", ["Recibida", "En revisión"]).order("created_at", { ascending: false }).limit(4)
  ]);

  return (
    <>
      {onboardingData ? <ProfileOnboarding {...onboardingData} /> : null}
      <PageHeading eyebrow="VISTA GENERAL" title="Inicio" description="Una visión clara de lo que necesita atención en el equipo de medios."
        action={<Link href="/m/eventos/nuevo" className="btn-primary"><CalendarDays size={14} /> Nuevo evento</Link>} />
      <section className="hero-panel">
        <div className="hero-label"><Sparkles size={13} /> CENTRO DE OPERACIONES</div>
        <h2>{greeting}, equipo.</h2>
        <p>Organiza las celebraciones, coordina a las personas y transforma cada actividad en contenidos que acompañan la vida de nuestra comunidad.</p>
        <div className="hero-bottom"><span className="hero-date" style={{textTransform:"capitalize"}}>{dateLong}</span><Link href="/calendario" className="hero-link">Ver calendario <ArrowUpRight size={13} /></Link></div>
      </section>

      <section className="stat-grid" aria-label="Indicadores de operación">
        <Stat label="Próximas actividades" value={eventsCount.count ?? 0} note="Eventos por realizar" icon={CalendarDays} />
        <Stat label="Tareas abiertas" value={openTasksCount.count ?? 0} note="Pendientes de seguimiento" icon={CheckCircle2} />
        <Stat label="Solicitudes por revisar" value={requestsCount.count ?? 0} note="Nuevas y en revisión" icon={Inbox} />
        <Stat label="Producciones en revisión" value={productionsCount.count ?? 0} note="Esperando aprobación o ajustes" icon={FolderOpen} />
      </section>

      <section className="dashboard-grid">
        <div className="dashboard-stack">
          <section className="surface">
            <div className="surface-header"><div><h2>Próximas actividades</h2><p>Lo que viene en la agenda parroquial.</p></div><Link href="/calendario" className="btn-ghost">Ver calendario <ArrowRight size={13} /></Link></div>
            <div className="surface-body">
              {(events.data ?? []).length === 0 ? <div className="empty-state"><div className="empty-icon"><CalendarDays size={20} /></div><strong>La agenda está despejada</strong><p>Cuando registres una actividad aparecerá aquí con su fecha, lugar y estado.</p><Link href="/m/eventos/nuevo" className="btn-secondary">Registrar actividad</Link></div> :
                <div className="list-stack">{(events.data ?? []).map(event => <div className="list-row" key={event.id}>
                  <span className="list-marker"><strong>{event.start_date ? event.start_date.slice(8,10) : "—"}</strong><small>{event.start_date ? dayLabel(event.start_date).split(" ")[1] : "s/f"}</small></span>
                  <div className="list-copy"><strong>{event.name}</strong><small>{[event.location, event.category].filter(Boolean).join(" · ") || "Detalles pendientes"}</small></div>
                  <div className="list-meta">{timeLabel(event.start_time)}<br/><span className="badge badge-info" style={{marginTop:5}}>{event.status ?? "Por confirmar"}</span></div>
                </div>)}</div>}
            </div>
          </section>
          <section className="surface">
            <div className="surface-header"><div><h2>Tareas por atender</h2><p>Prioriza las próximas entregas del equipo.</p></div><Link href="/m/tareas" className="btn-ghost">Todas las tareas <ArrowRight size={13} /></Link></div>
            <div className="surface-body">
              {(tasks.data ?? []).length === 0 ? <div className="empty-state"><div className="empty-icon"><CheckCircle2 size={20}/></div><strong>Sin tareas abiertas</strong><p>Las tareas de producción aparecerán aquí cuando se creen.</p><Link href="/m/tareas/nuevo" className="btn-secondary">Crear tarea</Link></div> :
              <div className="list-stack">{(tasks.data ?? []).map(task => <div className="list-row" key={task.id}>
                <span className="list-marker"><Clock3 size={15}/></span>
                <div className="list-copy"><strong>{task.name}</strong><small>{task.priority ?? "Prioridad normal"}</small></div>
                <div className="list-meta">{dayLabel(task.due_date)}<br/><span className="badge" style={{marginTop:5}}>{task.status ?? "Pendiente"}</span></div>
              </div>)}</div>}
            </div>
          </section>
        </div>
        <div className="dashboard-stack">
          <section className="surface">
            <div className="surface-header"><div><h2>Solicitudes recientes</h2><p>Peticiones que necesitan una respuesta.</p></div><Link href="/m/solicitudes" className="btn-ghost">Ver todas <ArrowRight size={13}/></Link></div>
            <div className="surface-body">
              {(requests.data ?? []).length === 0 ? <div className="empty-state"><div className="empty-icon"><Inbox size={20}/></div><strong>Inbox al día</strong><p>No hay solicitudes pendientes de revisión.</p></div> :
              <div className="list-stack">{(requests.data ?? []).map(request => <Link href={`/m/solicitudes/${request.id}`} className="list-row" key={request.id}>
                <span className="list-marker"><Inbox size={14}/></span><div className="list-copy"><strong>{request.name}</strong><small>{request.category ?? "Solicitud de contenido"}</small></div><span className="badge badge-warning">{request.status ?? "Recibida"}</span>
              </Link>)}</div>}
            </div>
          </section>
          <section className="surface">
            <div className="surface-header"><div><h2>Accesos rápidos</h2><p>Empieza por lo que necesitas hacer.</p></div></div>
            <div className="surface-body" style={{display:"grid",gap:8}}>
              {[
                {label:"Registrar una actividad",sub:"Añade una fecha al calendario",href:"/m/eventos/nuevo",icon:CalendarDays},
                {label:"Crear una producción",sub:"Organiza una nueva entrega",href:"/m/producciones/nuevo",icon:FolderOpen},
                {label:"Enviar una solicitud",sub:"Pide apoyo al equipo de medios",href:"/m/solicitudes/nuevo",icon:Inbox},
                {label:"Consultar el equipo",sub:"Directorio de integrantes",href:"/equipo",icon:Users}
              ].map(item => <Link href={item.href} key={item.href} className="search-result"><span className="search-result-icon"><item.icon size={15}/></span><span className="search-result-copy"><strong>{item.label}</strong><small>{item.sub}</small></span><ArrowUpRight size={14} className="muted"/></Link>)}
            </div>
          </section>
          <section className="surface" style={{padding:16,background:"linear-gradient(120deg,var(--panel),color-mix(in srgb,var(--panel) 65%,#075b9c))"}}>
            <div className="hero-label"><ShieldCheckIcon/> TRABAJO EN EQUIPO</div>
            <p style={{font:"700 13px Manrope",margin:"10px 0 6px"}}>Una sola fuente de información.</p>
            <p className="muted" style={{fontSize:10,lineHeight:1.6,margin:0}}>Eventos, responsables y entregas conectados para que la información no se pierda entre conversaciones.</p>
          </section>
        </div>
      </section>
    </>
  );
}

function ShieldCheckIcon() {
  return <span style={{display:"inline-flex",width:15,height:15,borderRadius:5,background:"rgba(0,185,232,.14)",alignItems:"center",justifyContent:"center",color:"#5dd6f3"}}>✓</span>;
}