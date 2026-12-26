"use client";
import {useRef,useState,type FormEvent} from "react";
import {useRouter} from "next/navigation";
import {Camera,UserRound,Save,CalendarDays} from "lucide-react";
import {browserDb} from "@/lib/supabase-browser";
import {actualizarPerfil} from "@/app/actions";
type Choice={id:string;name:string};type Profile={id:string;first_name:string;last_name:string;avatar_url:string|null};
function getAge(value:string):number|null{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(value);if(!m)return null;const y=+m[1],mo=+m[2],d=+m[3],parsed=new Date(Date.UTC(y,mo-1,d));if(parsed.getUTCFullYear()!==y||parsed.getUTCMonth()+1!==mo||parsed.getUTCDate()!==d)return null;const p=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Panama",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());const t=Object.fromEntries(p.map(x=>[x.type,+x.value]));let a=t.year-y;if(t.month<mo||(t.month===mo&&t.day<d))a--;return a>=1&&a<=110?a:null;}
export function ProfileEditor({profile,birthDate,pastoralId,chapelId,pastorals,chapels,adminMode=false}:{profile:Profile;birthDate:string;pastoralId:string;chapelId:string;pastorals:Choice[];chapels:Choice[];adminMode?:boolean}){
 const router=useRouter(),formRef=useRef<HTMLFormElement>(null),photoRef=useRef<HTMLInputElement>(null);
 const [photo,setPhoto]=useState<File|null>(null),[preview,setPreview]=useState(profile.avatar_url??""),[birth,setBirth]=useState(birthDate),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
 async function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();if(!formRef.current)return;setBusy(true);setError("");setMessage("");const data=new FormData(formRef.current);
  if(photo){if(!["image/jpeg","image/png","image/webp"].includes(photo.type)||photo.size>5*1024*1024){setBusy(false);setError("La foto debe ser JPG, PNG o WEBP y pesar máximo 5 MB.");return;}const ext=photo.type==="image/png"?"png":photo.type==="image/webp"?"webp":"jpg",path=profile.id+"/"+crypto.randomUUID()+"."+ext,sb=browserDb();const {error:uploadError}=await sb.storage.from("profile-photos").upload(path,photo,{contentType:photo.type,cacheControl:"3600",upsert:false});if(uploadError){setBusy(false);setError("No se pudo subir la foto.");return;}data.set("avatar_url",sb.storage.from("profile-photos").getPublicUrl(path).data.publicUrl);}
  const result=await actualizarPerfil(data);setBusy(false);if(!result.ok){setError(result.message);return;}setMessage(result.message);setPhoto(null);router.refresh();}
 return <form ref={formRef} onSubmit={submit} className="surface profile-editor"><input type="hidden" name="profile_id" value={profile.id}/><input type="hidden" name="avatar_url" value={preview}/>
  <div className="surface-header"><div><h2>{adminMode?"Editar integrante":"Mi información"}</h2><p>{adminMode?"Actualiza los datos personales y comunidad.":"Mantén actualizados tus datos dentro del equipo."}</p></div>{adminMode?<span className="badge badge-info">Administración</span>:<span className="badge badge-success">Tu perfil</span>}</div>
  <div className="surface-body">{message?<div className="toast-success">{message}</div>:null}{error?<div className="toast-error">{error}</div>:null}
   <div className="profile-editor-identity"><div className="profile-photo-wrap">{preview?<img className="profile-photo-preview" src={preview} alt="Foto de perfil"/>:<span className="profile-photo-preview profile-photo-fallback"><UserRound size={33}/></span>}
    <button type="button" className="btn-secondary" onClick={()=>photoRef.current?.click()}><Camera size={14}/> Cambiar foto</button><input ref={photoRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e=>{const f=e.target.files?.[0]??null;setPhoto(f);if(f)setPreview(URL.createObjectURL(f));}}/>{photo?<small className="muted">Nueva foto lista para guardar</small>:null}</div>
    <div className="profile-editor-intro"><strong>{profile.first_name} {profile.last_name}</strong><p>Tu fecha de nacimiento se mantiene privada. La edad se calcula automáticamente.</p></div></div>
   <div className="form-grid">
    <div className="form-field"><label htmlFor="profile-first-name">Nombre</label><input id="profile-first-name" className="input" name="first_name" required maxLength={80} defaultValue={profile.first_name}/></div>
    <div className="form-field"><label htmlFor="profile-last-name">Apellido</label><input id="profile-last-name" className="input" name="last_name" required maxLength={100} defaultValue={profile.last_name}/></div>
    <div className="form-field"><label htmlFor="profile-birth-date">Fecha de nacimiento</label><input id="profile-birth-date" className="input" type="date" name="birth_date" value={birth} max={new Date().toISOString().slice(0,10)} onChange={e=>setBirth(e.target.value)}/><small className="muted">La edad se calcula automáticamente con esta fecha.</small></div>
    <div className="form-field"><label>Edad calculada</label><div className="profile-age-value"><CalendarDays size={15}/>{getAge(birth)===null?"Por completar":getAge(birth)+(getAge(birth)===1?" año":" años")}</div></div>
    <div className="form-field"><label htmlFor="profile-pastoral">Apostolado</label><select id="profile-pastoral" className="input" name="pastoral_id" defaultValue={pastoralId}><option value="">Selecciona tu apostolado</option>{pastorals.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
    <div className="form-field"><label htmlFor="profile-chapel">Capilla</label><select id="profile-chapel" className="input" name="chapel_id" defaultValue={chapelId}><option value="">Selecciona tu capilla</option>{chapels.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
   </div><div className="form-actions" style={{marginTop:20}}><button className="btn-primary" type="submit" disabled={busy}><Save size={14}/>{busy?"Guardando…":"Guardar cambios"}</button></div>
  </div></form>;
}
