"use client";
import {useState} from "react";
import {KeyRound} from "lucide-react";
import {browserDb} from "@/lib/supabase-browser";
export function PasswordResetButton({email}:{email:string}){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
 async function send(){setBusy(true);setMessage("");setError("");const {error:e}=await browserDb().auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+"/restablecer-contrasena"});setBusy(false);if(e){setError("No se pudo enviar el enlace. Revisa el correo y las URL permitidas en Supabase.");return;}setMessage("Enlace enviado a "+email);}
 return <div className="profile-reset-action"><button type="button" className="btn-ghost" title="Enviar enlace para crear o cambiar contraseña" onClick={send} disabled={busy}><KeyRound size={13}/>{busy?"Enviando…":"Enviar enlace de contraseña"}</button>{message?<small className="toast-success">{message}</small>:null}{error?<small className="toast-error">{error}</small>:null}</div>;
}
