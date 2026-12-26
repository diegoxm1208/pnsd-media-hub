"use client";

import { useEffect } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function ErrorPage({error,reset}:{error:Error & {digest?:string};reset:()=>void}){
  useEffect(()=>{console.error("PNSD Media Hub:",error);},[error]);
  return <main className="login-form-side" style={{minHeight:"70vh"}}>
    <section className="login-form-card" style={{textAlign:"center"}}>
      <span className="empty-icon" style={{margin:"0 auto 16px",color:"var(--warning)"}}><AlertTriangle size={21}/></span>
      <div className="eyebrow">INCIDENCIA DE APLICACIÓN</div>
      <h2 style={{marginTop:8}}>Algo no salió como esperábamos</h2>
      <p>El sistema registró un error al procesar esta vista. Puedes volver a intentarlo sin perder los datos guardados.</p>
      <button className="btn-primary" onClick={()=>reset()}><RefreshCw size={14}/> Volver a intentar</button>
    </section>
  </main>;
}