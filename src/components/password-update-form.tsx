"use client";
import {useEffect,useState,type FormEvent} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {browserDb} from "@/lib/supabase-browser";
export function PasswordUpdateForm(){
 const router=useRouter();const [password,setPassword]=useState(""),[confirm,setConfirm]=useState(""),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
 useEffect(()=>{const sb=browserDb();sb.auth.getSession().then(({data})=>setReady(Boolean(data.session)));const {data}=sb.auth.onAuthStateChange((_e,s)=>setReady(Boolean(s)));return()=>data.subscription.unsubscribe();},[]);
 async function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();setError("");setMessage("");if(password.length<8){setError("Usa al menos 8 caracteres.");return;}if(password!==confirm){setError("Las contraseñas no coinciden.");return;}setBusy(true);const {error:e}=await browserDb().auth.updateUser({password});setBusy(false);if(e){setError("No pudimos cambiar la contraseña. Abre nuevamente el enlace de tu correo.");return;}setMessage("Tu contraseña quedó actualizada. Ya puedes entrar.");router.replace("/login");}
 return <section className="login-form-card recovery-card"><div className="eyebrow">SEGURIDAD DE LA CUENTA</div><h2>Crea tu nueva contraseña</h2>{!ready?<p>Abre esta página desde el enlace que te enviamos al correo. Si ya expiró, solicita uno nuevo.</p>:<form onSubmit={submit}>
 <div className="form-field"><label htmlFor="new-password">Nueva contraseña</label><input id="new-password" className="input" type="password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)} autoComplete="new-password"/></div>
 <div className="form-field" style={{marginTop:12}}><label htmlFor="confirm-password">Confirmar contraseña</label><input id="confirm-password" className="input" type="password" minLength={8} required value={confirm} onChange={e=>setConfirm(e.target.value)} autoComplete="new-password"/></div>
 {error?<div className="toast-error" style={{marginTop:12}}>{error}</div>:null}{message?<div className="toast-success" style={{marginTop:12}}>{message}</div>:null}
 <button className="btn-primary" disabled={busy} style={{marginTop:18}}>{busy?"Guardando…":"Guardar contraseña"}</button></form>}<Link href="/login" className="recovery-back">Volver al inicio de sesión</Link></section>;
}
