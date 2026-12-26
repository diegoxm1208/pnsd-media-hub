import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";

export default function NotFound(){
  return <main className="login-form-side" style={{minHeight:"70vh"}}>
    <section className="login-form-card" style={{textAlign:"center"}}>
      <span className="empty-icon" style={{margin:"0 auto 16px"}}><Compass size={21}/></span>
      <div className="eyebrow">404 · PÁGINA NO DISPONIBLE</div>
      <h2 style={{marginTop:8}}>No encontramos esta página</h2>
      <p>Es posible que el enlace haya cambiado o que tu rol no tenga acceso a este espacio.</p>
      <Link href="/" className="btn-primary"><ArrowLeft size={14}/> Volver al inicio</Link>
    </section>
  </main>;
}