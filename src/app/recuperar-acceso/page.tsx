import {ParishLogo} from "@/components/parish-logo";
import Link from "next/link";
import {solicitarRecuperacion,verificarCodigoRecuperacion} from "@/app/actions";

export default async function RecuperarAccesoPage({searchParams}:{
 searchParams:Promise<{sent?:string;error?:string}>
}){
 const query=await searchParams;
 return <main className="recovery-page">
  <div className="activation-brand"><ParishLogo size={42}/><span className="brand-copy"><strong>PNSD</strong><small>MEDIA HUB</small></span></div>
  <section className="login-form-card recovery-card">
   <div className="eyebrow">RECUPERACIÓN DE ACCESO</div>
   <h2>Restablece tu contraseña</h2>
   <p>Solicita un código por correo y escríbelo aquí. Así no dependemos de abrir enlaces que pueden ser consumidos por filtros de seguridad.</p>
   {query.sent==="1"?<div className="toast-success" style={{marginTop:14}}>Si el correo corresponde a una cuenta, recibirás un mensaje con un código de seis dígitos. Revisa también Spam.</div>:null}
   {query.error==="datos"?<div className="toast-error" style={{marginTop:14}}>Escribe un correo electrónico válido.</div>:null}
   {query.error==="envio"?<div className="toast-error" style={{marginTop:14}}>No se pudo enviar el correo. Inténtalo más tarde.</div>:null}
   {query.error==="codigo"?<div className="toast-error" style={{marginTop:14}}>El código no es válido, ya se utilizó o venció. Solicita uno nuevo.</div>:null}
   <form action={solicitarRecuperacion} style={{marginTop:18}}>
    <div className="form-field"><label htmlFor="recovery-email">Correo de tu cuenta</label><input className="input" id="recovery-email" name="email" type="email" autoComplete="email" placeholder="tu-correo@ejemplo.com" required/></div>
    <button className="btn-primary" type="submit" style={{marginTop:18}}>Enviar código de recuperación</button>
   </form>
   {query.sent==="1"?<form action={verificarCodigoRecuperacion} style={{marginTop:22,paddingTop:18,borderTop:"1px solid var(--line)"}}>
    <div className="eyebrow">VERIFICAR CÓDIGO</div>
    <div className="form-field" style={{marginTop:12}}><label htmlFor="recovery-verify-email">Correo de tu cuenta</label><input className="input" id="recovery-verify-email" name="email" type="email" autoComplete="email" placeholder="El mismo correo" required/></div>
    <div className="form-field" style={{marginTop:12}}><label htmlFor="recovery-token">Código de seis dígitos</label><input className="input" id="recovery-token" name="token" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} placeholder="000000" required/></div>
    <button className="btn-primary" type="submit" style={{marginTop:18}}>Verificar código</button>
   </form>:null}
   <Link href="/login" className="recovery-back">Volver al inicio de sesión</Link>
  </section>
 </main>;
}
