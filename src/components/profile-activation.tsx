"use client";

import {useEffect,useMemo,useState,type FormEvent} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {Search,UserRound,CheckCircle2,ShieldCheck,ArrowLeft} from "lucide-react";
import {browserDb} from "@/lib/supabase-browser";
import {solicitarVinculacion} from "@/app/actions";

type Person={id:string;first_name:string;last_name:string;avatar_url:string|null;apostolados:string[]|null;capillas:string[]|null};

export function ProfileActivation({profiles,initialProfileId,accountConfirmed,loadError}:{profiles:Person[];initialProfileId:string;accountConfirmed:boolean;loadError:boolean}){
 const router=useRouter();
 const [search,setSearch]=useState("");
 const [selectedId,setSelectedId]=useState(initialProfileId);
 const [mode,setMode]=useState<"crear"|"entrar">("crear");
 const [username,setUsername]=useState("");
 const [password,setPassword]=useState("");
 const [confirm,setConfirm]=useState("");
 const [activationCode,setActivationCode]=useState("");
 const [userId,setUserId]=useState<string|null>(null);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState(accountConfirmed?"": "");
 const [error,setError]=useState("");

 useEffect(()=>{
  const sb=browserDb();
  sb.auth.getUser().then(({data})=>setUserId(data.user?.id??null));
  const {data}=sb.auth.onAuthStateChange((_e,s)=>setUserId(s?.user?.id??null));
  return()=>data.subscription.unsubscribe();
 },[]);

 const filtered=useMemo(()=>{
  const t=search.trim().toLocaleLowerCase("es");
  return !t?profiles:profiles.filter(p=>(p.first_name+" "+p.last_name).toLocaleLowerCase("es").includes(t)||(p.apostolados??[]).some(x=>x.toLocaleLowerCase("es").includes(t))||(p.capillas??[]).some(x=>x.toLocaleLowerCase("es").includes(t)));
 },[profiles,search]);
 const selected=profiles.find(p=>p.id===selectedId)??null;

 async function requestLink(id:string,code:string){
  setBusy(true);setError("");
  const result=await solicitarVinculacion(id,code);
  setBusy(false);
  if(!result.ok){setError(result.message);return;}
  setMessage(result.message);if(result.ok){router.replace("/");}else{router.refresh();}
 }

 async function account(event:FormEvent<HTMLFormElement>){
  event.preventDefault();setError("");setMessage("");
  if(!selected){setError("Primero selecciona tu perfil.");return;}
  const normalizedUsername=username.trim().toLowerCase();
  if(!/^[a-z0-9][a-z0-9._-]{2,23}$/.test(normalizedUsername)){
   setError("El usuario debe tener entre 3 y 24 caracteres: letras, números, punto, guion o guion bajo.");return;
  }
  if(!/^PNSD-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}$/.test(activationCode.trim().toUpperCase())){setError("Introduce el código de activación entregado por administración.");return;}
  if(password.length<10){setError("La contraseña debe tener al menos 10 caracteres.");return;}
  if(mode==="crear"&&password!==confirm){setError("Las contraseñas no coinciden.");return;}

  setBusy(true);
  const sb=browserDb();
  const internalEmail=normalizedUsername+"@accounts.pnsd.invalid";

  if(mode==="crear"){
   const {data:created,error:createError}=await sb.functions.invoke("create-account",{body:{profile_id:selected.id,username:normalizedUsername,password,activation_code:activationCode.trim().toUpperCase()}});
   if(createError||created?.error){
    setBusy(false);setError(created?.error??"No se pudo crear el acceso. Inténtalo nuevamente.");return;
   }
   const {data,error:signInError}=await sb.auth.signInWithPassword({email:internalEmail,password});
   setBusy(false);
   if(signInError){
    setMessage("La cuenta quedó creada y el perfil ya está vinculado. Entra con tu usuario desde el inicio.");
    return;
   }
   setUserId(data.user?.id??null);
   setMessage(created?.message??"Cuenta creada y perfil vinculado automáticamente.");
   router.replace("/");router.refresh();
   return;
  }

  const {data,error:signInError}=await sb.auth.signInWithPassword({email:internalEmail,password});
  if(signInError){setBusy(false);setError("No pudimos iniciar sesión. Revisa tu usuario y contraseña.");return;}
  setUserId(data.user?.id??null);
  const result=await solicitarVinculacion(selected.id,activationCode);
  setBusy(false);
  if(!result.ok){setError(result.message);return;}
  setMessage(result.message);router.replace("/");router.refresh();
 }

 return <div className="activation-content">
  <div className="activation-heading"><div className="eyebrow">PRIMER ACCESO</div><h1>Encuentra tu perfil</h1><p>Busca tu nombre, introduce el código de activación que te entregó administración y crea tu usuario. Tu perfil quedará vinculado automáticamente.</p></div>
  {loadError?<div className="toast-error">No se pudo cargar el directorio. Inténtalo nuevamente más tarde.</div>:null}
  {message?<div className="toast-success activation-message"><CheckCircle2 size={17}/><span>{message}</span></div>:null}
  {error?<div className="toast-error">{error}</div>:null}
  <div className="activation-search"><Search size={17}/><input className="input" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar por nombre, apostolado o capilla…"/><span>{filtered.length}</span></div>
  <div className="activation-directory">{filtered.map(p=>{
   const selectedRow=selectedId===p.id;
   return <button type="button" key={p.id} className={"activation-person"+(selectedRow?" activation-person-selected":"")} onClick={()=>{setSelectedId(p.id);setError("");setMessage("");}}>
    {p.avatar_url?<img className="activation-avatar" src={p.avatar_url} alt=""/>:<span className="activation-avatar activation-avatar-fallback">{(p.first_name[0]+p.last_name[0]).toUpperCase()||<UserRound size={20}/>}</span>}
    <span className="activation-person-copy"><strong>{p.first_name} {p.last_name}</strong><small>{(p.apostolados??[]).join(" · ")||"Apostolado por completar"}</small><small>{(p.capillas??[]).join(" · ")||"Capilla por completar"}</small></span>
    {selectedRow?<CheckCircle2 size={18}/>:null}
   </button>;
  })}
  {!filtered.length?<div className="activation-empty">No encontramos coincidencias. Prueba con otro nombre.</div>:null}</div>
  {selected?<section className="surface activation-account">
   <div className="surface-header"><div><h2>Este es mi perfil</h2><p>{selected.first_name} {selected.last_name}</p></div><button type="button" className="btn-secondary" onClick={()=>{setSelectedId("");setError("");setMessage("");}}><ArrowLeft size={13}/> Volver a buscar</button></div>
   {userId?<div className="surface-body"><p className="muted">Ya iniciaste sesión. Introduce el código de un solo uso que te entregó administración y tu perfil quedará vinculado automáticamente.</p><div className="form-field"><label htmlFor="activation-code-signed">Código de activación</label><input id="activation-code-signed" className="input" value={activationCode} onChange={e=>setActivationCode(e.target.value.toUpperCase())} placeholder="PNSD-XXXX-XXXX-XXXX-XXXX" autoComplete="off"/></div><button type="button" className="btn-primary" disabled={busy} style={{marginTop:12}} onClick={()=>requestLink(selected.id,activationCode)}>{busy?"Vinculando…":"Vincular perfil automáticamente"}</button></div>:
   <div className="surface-body">
    <div style={{display:"flex",gap:7,marginBottom:16}}><button type="button" className={mode==="crear"?"btn-primary":"btn-secondary"} onClick={()=>setMode("crear")}>Crear mi usuario</button><button type="button" className={mode==="entrar"?"btn-primary":"btn-secondary"} onClick={()=>setMode("entrar")}>Ya tengo usuario</button></div>
    <form onSubmit={account}>
     <div className="form-field"><label htmlFor="activation-code">Código de activación</label><input id="activation-code" className="input" required value={activationCode} onChange={e=>setActivationCode(e.target.value.toUpperCase())} placeholder="PNSD-XXXX-XXXX-XXXX-XXXX" autoComplete="off"/><small className="muted">Código de un solo uso entregado por administración.</small></div>
     <div className="form-field" style={{marginTop:12}}><label htmlFor="activation-username">Usuario</label><input id="activation-username" className="input" type="text" required minLength={3} maxLength={24} value={username} onChange={e=>setUsername(e.target.value.toLowerCase())} autoComplete="username" placeholder="Ej. juan.perez"/></div>
     <div className="form-field" style={{marginTop:12}}><label htmlFor="activation-pass">Contraseña</label><input id="activation-pass" className="input" type="password" required minLength={10} value={password} onChange={e=>setPassword(e.target.value)} autoComplete={mode==="crear"?"new-password":"current-password"}/><small className="muted">Mínimo 10 caracteres.</small></div>
     {mode==="crear"?<div className="form-field" style={{marginTop:12}}><label htmlFor="activation-confirm">Confirmar contraseña</label><input id="activation-confirm" className="input" type="password" required minLength={10} value={confirm} onChange={e=>setConfirm(e.target.value)} autoComplete="new-password"/></div>:null}
     <button className="btn-primary" type="submit" disabled={busy} style={{marginTop:18}}>{busy?"Procesando…":mode==="crear"?"Crear usuario y solicitar acceso":"Entrar y solicitar vinculación"}</button>
    </form>
   </div>}
  </section>:null}
  <div className="activation-footer"><span><ShieldCheck size={14}/> La vinculación se realiza con un código de un solo uso entregado por administración.</span><Link href="/login"><ArrowLeft size={13}/> Volver al inicio de sesión</Link></div>
 </div>;
}
