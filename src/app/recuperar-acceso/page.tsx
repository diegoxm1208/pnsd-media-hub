import {ParishLogo} from "@/components/parish-logo";
import Link from "next/link";
import {solicitarRecuperacion} from "@/app/actions";

export default async function RecuperarAccesoPage({searchParams}:{
 searchParams:Promise<{sent?:string;error?:string}>
}){
 const query=await searchParams;
 return <main className="recovery-page">
  <div className="activation-brand"><ParishLogo size={42}/><span className="brand-copy"><strong>PNSD</strong><small>MEDIA HUB</small></span></div>
  <section className="login-form-card recovery-card">
   <div className="eyebrow">RECUPERACIÓN DE ACCESO</div>
   <h2>Restablece tu contraseña</h2>
   <p>Escribe el correo electrónico vinculado a tu cuenta. Te enviaremos un enlace seguro para crear una contraseña nueva.</p>
   {query.sent==="1"?<div className="toast-success" style={{marginTop:14}}>Si ese correo corresponde a una cuenta, recibirás un enlace de recuperación. Revisa también la carpeta de spam.</div>:null}
   {query.error==="datos"?<div className="toast-error" style={{marginTop:14}}>Escribe un correo electrónico válido.</div>:null}
   {query.error==="envio"?<div className="toast-error" style={{marginTop:14}}>No se pudo enviar el enlace. Inténtalo más tarde o contacta al administrador técnico.</div>:null}
   <form action={solicitarRecuperacion} style={{marginTop:18}}>
    <div className="form-field"><label htmlFor="recovery-email">Correo de tu cuenta</label><input className="input" id="recovery-email" name="email" type="email" autoComplete="email" placeholder="tu-correo@ejemplo.com" required/></div>
    <button className="btn-primary" type="submit" style={{marginTop:18}}>Enviar enlace de recuperación</button>
   </form>
   <Link href="/login" className="recovery-back">Volver al inicio de sesión</Link>
  </section>
 </main>;
}
