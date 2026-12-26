"use client";
import {useState} from "react";
import {Copy,KeyRound,RefreshCw} from "lucide-react";
import {generarCodigoActivacion} from "@/app/actions";
export function ProfileActivationCode({profileId,linked}:{profileId:string;linked:boolean}){
 const [code,setCode]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false),[copied,setCopied]=useState(false);
 async function generate(){setBusy(true);setError("");setCode("");setCopied(false);const result=await generarCodigoActivacion(profileId);setBusy(false);if(!result.ok){setError(result.message);return;}setCode(result.code??"");}
 async function copy(){if(!code)return;try{await navigator.clipboard.writeText(code);setCopied(true);}catch{setError("No se pudo copiar automáticamente. Selecciona el código y cópialo.");}}
 return <section className="surface" style={{marginTop:14}}><div className="surface-header"><div><h2><KeyRound size={15} style={{display:"inline",verticalAlign:"-2px",marginRight:7}}/>Código de activación</h2><p>Vincula automáticamente la cuenta correcta con este perfil.</p></div><span className={linked?"badge badge-success":"badge badge-info"}>{linked?"Cuenta vinculada":"Sin vincular"}</span></div><div className="surface-body">
  {linked?<p className="muted" style={{margin:0}}>Este perfil ya tiene una cuenta. No necesita código de activación.</p>:<>
   <p className="muted" style={{marginTop:0}}>Genera un código y entrégaselo en privado a la persona. Se utiliza una sola vez y vence en 72 horas.</p>
   <button type="button" className="btn-primary" onClick={generate} disabled={busy}><RefreshCw size={14}/>{busy?"Generando…":code?"Generar otro código":"Generar código"}</button>
   {code?<div className="activation-code-result"><strong>{code}</strong><button type="button" className="btn-secondary" onClick={copy}><Copy size={14}/>{copied?"Copiado":"Copiar"}</button></div>:null}
   {error?<div className="toast-error" style={{marginTop:10}}>{error}</div>:null}
  </>}
 </div></section>;
}
