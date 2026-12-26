"use client";

import {useState,type FormEvent} from "react";
import {KeyRound,Save,ShieldCheck} from "lucide-react";
import {browserDb} from "@/lib/supabase-browser";

export function ProfileCredentials({profileId,username,linked}:{profileId:string;username:string|null;linked:boolean}){
 const [password,setPassword]=useState("");
 const [confirm,setConfirm]=useState("");
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const [error,setError]=useState("");

 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();setError("");setMessage("");
  if(password.length<10){setError("La contraseña debe tener al menos 10 caracteres.");return;}
  if(password!==confirm){setError("Las contraseñas no coinciden.");return;}
  setBusy(true);
  const {data,error:invokeError}=await browserDb().functions.invoke("admin-reset-password",{body:{profile_id:profileId,password}});
  setBusy(false);
  if(invokeError||data?.error){setError(data?.error??"No se pudo restablecer la contraseña.");return;}
  setPassword("");setConfirm("");setMessage("La contraseña fue actualizada. No se envió ningún correo.");
 }

 return <section className="surface profile-credentials">
  <div className="surface-header"><div><h2>Credenciales de acceso</h2><p>Gestiona el usuario y restablece la contraseña sin correo electrónico.</p></div><span className="badge badge-info"><ShieldCheck size={12}/> Administración</span></div>
  <div className="surface-body">
   <div className="profile-credential-username"><span>USUARIO</span><strong>{username?"@"+username:"Todavía no asignado"}</strong></div>
   {!linked?<p className="muted">El integrante aún no ha creado su cuenta ni solicitado la vinculación. Cuando lo haga, aparecerá aquí su usuario.</p>:
    <form onSubmit={submit} className="profile-credential-form">
     <div className="form-field"><label htmlFor="admin-new-password">Nueva contraseña</label><input id="admin-new-password" className="input" type="password" minLength={10} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} required/><small className="muted">Mínimo 10 caracteres. Comunícala directamente al integrante.</small></div>
     <div className="form-field"><label htmlFor="admin-confirm-password">Confirmar contraseña</label><input id="admin-confirm-password" className="input" type="password" minLength={10} autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} required/></div>
     {message?<div className="toast-success">{message}</div>:null}{error?<div className="toast-error">{error}</div>:null}
     <button type="submit" className="btn-primary" disabled={busy}><KeyRound size={14}/>{busy?"Actualizando…":"Restablecer contraseña"} <Save size={13}/></button>
    </form>}
  </div>
 </section>;
}
