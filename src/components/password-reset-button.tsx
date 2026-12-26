"use client";
import {useState} from "react";
import {KeyRound} from "lucide-react";
import {browserDb} from "@/lib/supabase-browser";
export function PasswordResetButton({email}:{email:string}){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
 async function send(){
  setBusy(true);setMessage("");setError("");
  const {error:e}=await browserDb().auth.signInWithOtp({email,options:{shouldCreateUser:true,emailRedirectTo:window.location.origin+"/auth/confirm?next=%2Frestablecer-contrasena"}});
  setBusy(false);
  if(e){setError("No se pudo enviar el enlace. Revisa el correo y las URL permitidas en Supabase.");return;}
  setMessage("Enlace de acceso enviado a "+email);
 }
 return <div className="profile-reset-action"><button type="button" className="btn-ghost" title="Enviar enlace para crear acceso y establecer contraseña" onClick={send} disabled={busy}><KeyRound size={13}/>{busy?"Enviando…":"Enviar enlace de acceso"}</button>{message?<small className="toast-success">{message}</small>:null}{error?<small className="toast-error">{error}</small>:null}</div>;
}
