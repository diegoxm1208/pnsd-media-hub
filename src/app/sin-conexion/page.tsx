import Link from "next/link";
import { WifiOff } from "lucide-react";

export default function OfflinePage(){
  return <main className="login-form-side" style={{minHeight:"100vh"}}>
    <section className="login-form-card" style={{textAlign:"center"}}>
      <span className="empty-icon" style={{margin:"0 auto 18px",width:58,height:58}}><WifiOff size={23}/></span>
      <div className="eyebrow">MODO SIN CONEXIÓN</div>
      <h2 style={{marginTop:9}}>No hay conexión</h2>
      <p>El Media Hub conserva su acceso visual básico, pero los datos del calendario, las tareas y el equipo requieren una conexión segura.</p>
      <Link href="/" className="btn-primary">Volver a intentar</Link>
    </section>
  </main>;
}