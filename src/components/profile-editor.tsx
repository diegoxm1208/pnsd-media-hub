"use client";
import {useRef,useState,type FormEvent} from "react";
import {useRouter} from "next/navigation";
import {Camera,UserRound,Save,CalendarDays,ArrowLeft,ArrowRight,Check,BriefcaseBusiness,Sparkles} from "lucide-react";
import {browserDb} from "@/lib/supabase-browser";
import {actualizarPerfil} from "@/app/actions";

type Choice={id:string;name:string};
type Profile={id:string;first_name:string;last_name:string;avatar_url:string|null;email?:string|null;user_id?:string|null;username?:string|null;specialties?:string[]|null};
const mediaRoles=["Fotógrafo","Diseño gráfico","Coordinación de medios","Contenido","Escritor o guionista","Videógrafo"];
function panamaToday(){const p=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Panama",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());const v=Object.fromEntries(p.map(x=>[x.type,x.value]));return `${v.year}-${v.month}-${v.day}`;}
function getAge(value:string):number|null{const m=/^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(value);if(!m)return null;const y=+m[1],mo=+m[2],d=+m[3],parsed=new Date(Date.UTC(y,mo-1,d));if(parsed.getUTCFullYear()!==y||parsed.getUTCMonth()+1!==mo||parsed.getUTCDate()!==d)return null;const p=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Panama",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());const t=Object.fromEntries(p.map(x=>[x.type,+x.value]));let a=t.year-y;if(t.month<mo||(t.month===mo&&t.day<d))a--;return a>=1&&a<=110?a:null;}
async function compressPhoto(file:File):Promise<File>{
 if(!file.type.startsWith("image/"))throw new Error("Selecciona un archivo de imagen.");
 const bitmap=await createImageBitmap(file);
 const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
 const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
 const ctx=canvas.getContext("2d");if(!ctx)throw new Error("No pudimos procesar la imagen.");
 ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
 let blob:Blob|null=null;
 for(const quality of [0.84,0.76,0.68,0.60]){
  blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/webp",quality));
  if(blob&&blob.size<=1.8*1024*1024)break;
 }
 if(!blob)throw new Error("No pudimos convertir la imagen.");
 return new File([blob],file.name.replace(/\\.[^.]+$/,"")+".webp",{type:"image/webp",lastModified:Date.now()});
}
export function ProfileEditor({profile,birthDate,pastoralIds=[],chapelId,pastorals,chapels,roleName="Integrante",adminMode=false}:{profile:Profile;birthDate:string;pastoralIds?:string[];chapelId:string;pastorals:Choice[];chapels:Choice[];roleName?:string;adminMode?:boolean}){
 const router=useRouter(),formRef=useRef<HTMLFormElement>(null),photoRef=useRef<HTMLInputElement>(null);
 const [photo,setPhoto]=useState<File|null>(null),[preview,setPreview]=useState(profile.avatar_url??""),[birth,setBirth]=useState(birthDate),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState(""),[step,setStep]=useState(0);
 const mediaPastoral=pastorals.find(x=>x.name==="Pastoral de Medios");
 const [selectedPastorals,setSelectedPastorals]=useState<string[]>(Array.from(new Set([...pastoralIds,...(mediaPastoral?[mediaPastoral.id]:[])])));
 const [selectedSpecialties,setSelectedSpecialties]=useState<string[]>(profile.specialties??[]);
 const steps=[{title:"Tus datos",subtitle:"Primero, confirmemos quién eres."},{title:"Tu foto",subtitle:"Una imagen que te represente."},{title:"Tu comunidad",subtitle:"Cuéntanos dónde sirves."},{title:"Tu servicio en medios",subtitle:"¿En qué área del equipo colaboras?"}];
 function toggle(list:string[],value:string,setter:(v:string[])=>void){setter(list.includes(value)?list.filter(x=>x!==value):[...list,value]);}
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!formRef.current)return;
  if(step!==3){setStep(s=>Math.min(3,s+1));return;}
  setBusy(true);setError("");setMessage("");
  const data=new FormData(formRef.current);
  if(photo){
   try{
    const optimized=await compressPhoto(photo);
    const path=profile.id+"/"+crypto.randomUUID()+".webp",sb=browserDb();
    const {error:uploadError}=await sb.storage.from("profile-photos").upload(path,optimized,{contentType:"image/webp",cacheControl:"3600",upsert:false});
    if(uploadError)throw new Error("No se pudo subir la foto. Inténtalo otra vez.");
    data.set("avatar_url",sb.storage.from("profile-photos").getPublicUrl(path).data.publicUrl);
   }catch(e){setBusy(false);setError(e instanceof Error?e.message:"No pudimos procesar la foto.");return;}
  }
  data.delete("pastoral_ids");selectedPastorals.forEach(id=>data.append("pastoral_ids",id));
  data.delete("specialties");selectedSpecialties.forEach(value=>data.append("specialties",value));
  const result=await actualizarPerfil(data);setBusy(false);if(!result.ok){setError(result.message);return;}setMessage(result.message);setPhoto(null);router.refresh();
 }
 return <form ref={formRef} onSubmit={submit} className="surface profile-editor profile-wizard">
  <input type="hidden" name="profile_id" value={profile.id}/><input type="hidden" name="avatar_url" value={preview}/>{!adminMode?<input type="hidden" name="complete_setup" value="true"/>:null}
  <div className="surface-header"><div><h2>{adminMode?"Editar integrante":"Configura tu perfil"}</h2><p>{adminMode?"Actualiza los datos personales y comunidad.":"Un perfil completo ayuda al equipo a organizarse mejor."}</p></div>{adminMode?<span className="badge badge-info">Administración</span>:<span className="badge badge-success">Tu perfil</span>}</div>
  <div className="surface-body">
   {message?<div className="toast-success">{message}</div>:null}{error?<div className="toast-error">{error}</div>:null}
   <div className="profile-wizard-progress"><div className="profile-wizard-progress-track"><span style={{width:`${((step+1)/steps.length)*100}%`}}/></div><div className="profile-wizard-step-label"><span>PASO {step+1} DE {steps.length}</span><strong>{steps[step].title}</strong><small>{steps[step].subtitle}</small></div></div>
   <div className="profile-wizard-card" hidden={step!==0}>
    <div className="profile-wizard-kicker"><Sparkles size={15}/> EMPECEMOS POR TI</div>
    <div className="form-grid">
     <div className="form-field"><label htmlFor="profile-first-name">Tu nombre</label><input id="profile-first-name" className="input" name="first_name" required maxLength={80} defaultValue={profile.first_name}/></div>
     <div className="form-field"><label htmlFor="profile-last-name">Tus apellidos</label><input id="profile-last-name" className="input" name="last_name" required maxLength={100} defaultValue={profile.last_name}/></div>
     {adminMode&&!profile.user_id?<div className="form-field form-field-full"><label htmlFor="profile-email">Correo de contacto (opcional)</label><input id="profile-email" className="input" type="email" name="email" defaultValue={profile.email??""} placeholder="nombre@correo.com"/><small className="muted">No se utiliza para iniciar sesión.</small></div>:null}
     {adminMode&&profile.user_id?<div className="form-field form-field-full"><label>Usuario de acceso</label><div className="profile-age-value">{profile.username?"@"+profile.username:"Sin usuario"}</div></div>:null}
     <div className="form-field"><label htmlFor="profile-birth-date">¿Cuándo naciste?</label><input id="profile-birth-date" className="input" type="date" name="birth_date" value={birth} max={panamaToday()} onChange={e=>setBirth(e.target.value)}/><small className="muted">Puedes volver a abrir el calendario cuando quieras.</small></div>
     <div className="form-field"><label>Tu edad</label><div className="profile-age-value"><CalendarDays size={15}/>{getAge(birth)===null?"Por completar":getAge(birth)+(getAge(birth)===1?" año":" años")}</div></div>
    </div>
   </div>
   <div className="profile-wizard-card" hidden={step!==1}>
    <div className="profile-wizard-kicker"><Camera size={15}/> TU FOTO DE PERFIL</div>
    <div className="profile-wizard-photo"><div className="profile-photo-wrap">{preview?<img className="profile-photo-preview" src={preview} alt="Foto de perfil"/>:<span className="profile-photo-preview profile-photo-fallback"><UserRound size={38}/></span>}</div><div><strong>Esta imagen aparecerá en tu perfil</strong><p className="muted">Aceptamos fotos de tu dispositivo. Si pesa demasiado, la convertimos automáticamente a WEBP y reducimos su tamaño para que cargue rápido.</p><button type="button" className="btn-secondary" onClick={()=>photoRef.current?.click()}><Camera size={14}/> Elegir foto</button><input ref={photoRef} type="file" accept="image/*" hidden onChange={e=>{const f=e.target.files?.[0]??null;setPhoto(f);if(f)setPreview(URL.createObjectURL(f));}}/>{photo?<small className="muted" style={{display:"block",marginTop:8}}>Imagen seleccionada: {photo.name}</small>:null}</div></div>
   </div>
   <div className="profile-wizard-card" hidden={step!==2}>
    <div className="profile-wizard-kicker"><UsersIcon/> TU COMUNIDAD PARROQUIAL</div>
    <div className="form-field"><label>¿En qué pastoral o apostolado sirves?</label><p className="muted">Puedes elegir más de uno. Pastoral de Medios se mantiene para todos los integrantes.</p><div className="profile-choice-grid">{pastorals.map(item=><label className={"profile-choice"+(selectedPastorals.includes(item.id)?" profile-choice-active":"")} key={item.id}><input type="checkbox" checked={selectedPastorals.includes(item.id)} disabled={item.id===mediaPastoral?.id} onChange={()=>toggle(selectedPastorals,item.id,setSelectedPastorals)}/><span>{item.name}</span>{selectedPastorals.includes(item.id)?<Check size={14}/>:null}</label>)}</div></div>
    <div className="form-field" style={{marginTop:22}}><label htmlFor="profile-chapel">¿En qué capilla o comunidad participas?</label><select id="profile-chapel" className="input" name="chapel_id" defaultValue={chapelId}><option value="">Selecciona tu capilla o comunidad</option>{chapels.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
   </div>
   <div className="profile-wizard-card" hidden={step!==3}>
    <div className="profile-wizard-kicker"><BriefcaseBusiness size={15}/> TU LUGAR EN EL EQUIPO</div>
    <div className="profile-role-display"><span>ROL EN MEDIA HUB</span><strong>{roleName}</strong><small>Este rol lo asigna administración según tus permisos.</small></div>
    <div className="form-field" style={{marginTop:20}}><label>¿A qué te dedicas en el Equipo de Medios?</label><p className="muted">Marca todas las áreas en las que puedes colaborar.</p><div className="profile-choice-grid">{mediaRoles.map(value=><label className={"profile-choice"+(selectedSpecialties.includes(value)?" profile-choice-active":"")} key={value}><input type="checkbox" checked={selectedSpecialties.includes(value)} onChange={()=>toggle(selectedSpecialties,value,setSelectedSpecialties)}/><span>{value}</span>{selectedSpecialties.includes(value)?<Check size={14}/>:null}</label>)}</div></div>
   </div>
   <div className="profile-wizard-actions">{step>0?<button type="button" className="btn-secondary" onClick={()=>setStep(s=>Math.max(0,s-1))}><ArrowLeft size={14}/> Anterior</button>:<span/>}{step<3?<button type="button" className="btn-primary" onClick={()=>setStep(s=>Math.min(3,s+1))}>Siguiente <ArrowRight size={14}/></button>:<button className="btn-primary" type="submit" disabled={busy}><Save size={14}/>{busy?"Guardando…":"Guardar mi perfil"}</button>}</div>
  </div>
 </form>;
}
function UsersIcon(){return <UserRound size={15}/>;}
