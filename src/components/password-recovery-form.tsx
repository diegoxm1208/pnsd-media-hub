"use client";
import {useState,type FormEvent} from "react";
import Link from "next/link";
import {browserDb} from "@/lib/supabase-browser";
export function PasswordRecoveryForm(){
 const [email,setEmail]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
 async function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();setBusy(true);setMessage("");setError("");const {error:e}=await browserDb().auth.resetPasswordForEmail(email.trim().toLowerCase(),{redirectTo:window.location.origin+"/auth/confirm?next=%2Frestablecer-contrasena"});setBusy(false);if(e){setError("No se pudo enviar el correo. Verifica la configuración de correo y las URL permitidas en Supabase.");return;}setMessage("Si existe una cuenta con ese correo, recibirás un enlace para cambiar la contraseña.");}
 return <section className="login-form-card recovery-card"><div className="eyebrow">RECUPERAR ACCESO</div><h2>Restablece tu contraseña</h2><p>Te enviaremos un enlace seguro al correo asociado a tu cuenta.</p>{message?<div className="toast-success">{message}</div>:null}{error?<div className="toast-error">{error}</div>:null}
 <form onSubmit={submit}><div className="form-field"><label htmlFor="recovery-email">Correo electrónico</label><input id="recovery-email" className="input" type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="email"/></div><button className="btn-primary" disabled={busy} style={{marginTop:18}}>{busy?"Enviando…":"Enviar enlace"}</button></form><Link href="/login" className="recovery-back">Volver al inicio de sesión</Link></section>;
}
