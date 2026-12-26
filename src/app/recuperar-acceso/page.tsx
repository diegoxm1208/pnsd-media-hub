import {ParishLogo} from "@/components/parish-logo";
import Link from "next/link";
export default function RecuperarAccesoPage(){
 return <main className="recovery-page">
  <div className="activation-brand"><ParishLogo size={42}/><span className="brand-copy"><strong>PNSD</strong><small>MEDIA HUB</small></span></div>
  <section className="login-form-card recovery-card">
   <div className="eyebrow">RECUPERACIÓN DE ACCESO</div>
   <h2>¿Olvidaste tu contraseña?</h2>
   <p>Por seguridad, solicita al administrador del Equipo de Medios que restablezca tu contraseña. No necesitas correo electrónico.</p>
   <Link href="/login" className="btn-primary" style={{marginTop:18}}>Volver al inicio de sesión</Link>
  </section>
 </main>;
}
