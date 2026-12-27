import { redirect } from "next/navigation";
import Link from "next/link";
import { iniciarSesion } from "@/app/actions";
import { db } from "@/lib/supabase";
import { ParishLogo } from "@/components/parish-logo";

export default async function LoginPage({ searchParams }: {
  searchParams: Promise<{ error?: string; next?: string; setup?: string }>;
}) {
  const query = await searchParams;
  try {
    const { data: { user } } = await (await db()).auth.getUser();
    if (user) redirect("/");
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
  }
  return (
    <main className="login-layout">
      <section className="login-brand-panel">
        <div className="brand-lockup"><ParishLogo size={46}/><span className="brand-copy"><strong>PNSD</strong><small>MEDIA HUB</small></span></div>
        <div className="login-brand-message">
          <div className="eyebrow">PARROQUIA NUESTRA SEÑORA DE LOS DOLORES</div>
          <h1>Comunicar.<br/>Conectar.<br/><span style={{color:"#64d9f5"}}>Servir.</span></h1>
          <p>El espacio de trabajo del Equipo de Medios. Una plataforma para coordinar actividades, personas y contenidos con claridad y propósito.</p>
        </div>
        <div className="login-verse">PNSD MEDIA HUB <span style={{opacity:.5}}>·</span> EQUIPO DE MEDIOS <span style={{opacity:.5}}>·</span> PANAMÁ</div>
      </section>
      <section className="login-form-side">
        <div className="login-form-card">
          <div className="eyebrow" style={{marginBottom:12}}>BIENVENIDO DE VUELTA</div>
          <h2>Ingresa a tu espacio</h2>
          <p>Utiliza las credenciales que te proporcionó la administración del equipo.</p>
          {query.error === "credenciales" ? <div className="toast-error">No pudimos iniciar sesión. Revisa tu usuario o correo y la contraseña.</div> : null}
          {query.error === "datos" ? <div className="toast-error">Escribe un usuario o correo válido y tu contraseña.</div> : null}
          {query.error === "config" ? <div className="toast-error">La cuenta administradora necesita configuración. Contacta al administrador técnico.</div> : null}
          {query.setup ? <div className="toast-error">Falta configurar la conexión con Supabase en las variables de entorno.</div> : null}
          <form action={iniciarSesion}>
            <input type="hidden" name="next" value={query.next ?? "/"} />
            <div className="form-field"><label htmlFor="username">Usuario o correo</label><input className="input" id="username" name="username" type="text" autoComplete="username" placeholder="admin o tu correo electrónico" required /></div>
            <div className="form-field" style={{marginTop:14}}><label htmlFor="password">Contraseña</label><input className="input" id="password" name="password" type="password" autoComplete="current-password" placeholder="Tu contraseña" required /></div>
            <button className="btn-primary" type="submit" style={{marginTop:22}}>Entrar al Media Hub <span aria-hidden>→</span></button>
          </form>
          <p className="login-help" style={{marginTop:13}}>¿Olvidaste tu contraseña? <Link href="/recuperar-acceso" style={{color:"var(--accent)",fontWeight:700}}>Recupérala aquí.</Link></p>
          <Link href="/activar" className="btn-secondary" style={{width:"100%",justifyContent:"center",marginTop:12}}>Buscar mi perfil</Link>
          <div className="login-help">¿Necesitas acceso? Solicítalo al administrador del Equipo de Medios.<br/>Tu cuenta y permisos son gestionados de forma segura.</div>
        </div>
      </section>
    </main>
  );
}