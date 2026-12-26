import {notFound} from "next/navigation";
import Link from "next/link";
import {ArrowLeft} from "lucide-react";
import {PageHeading} from "@/components/app-shell";
import {ProfileEditor} from "@/components/profile-editor";
import {ProfileCredentials} from "@/components/profile-credentials";
import {ProfileActivationCode} from "@/components/profile-activation-code";
import {db} from "@/lib/supabase";
export default async function EditarPerfilEquipoPage({params}:{params:Promise<{id:string}>}){
 const {id}=await params,sb=await db(),{data:allowed}=await sb.rpc("has_perm",{p:"equipo.administrar"});
 if(!allowed)notFound();
 const [{data:profile},{data:details},{data:communities},{data:pastorals},{data:chapels},{data:assignment}]=await Promise.all([
  sb.from("profiles").select("id,first_name,last_name,avatar_url,email,user_id,username,specialties").eq("id",id).maybeSingle(),
  sb.from("profile_private_details").select("birth_date").eq("profile_id",id).maybeSingle(),
  sb.from("user_communities").select("pastoral_id,chapel_id").eq("profile_id",id),
  sb.from("pastorals").select("id,name").is("archived_at",null).order("name"),
  sb.from("chapels").select("id,name").is("archived_at",null).order("name"),
  sb.from("user_role_assignments").select("roles(name)").eq("profile_id",id).limit(1).maybeSingle()
 ]);
 if(!profile)notFound();
 const role=(assignment?.roles as unknown as {name?:string}|null)?.name??"Integrante";
 return <><PageHeading eyebrow="ADMINISTRACIÓN DEL EQUIPO" title={profile.first_name+" "+profile.last_name} description="Edita los datos personales y la comunidad del integrante." action={<Link href="/equipo" className="btn-secondary"><ArrowLeft size={14}/> Volver al equipo</Link>}/>
 <ProfileEditor profile={profile} birthDate={details?.birth_date??""} pastoralIds={(communities??[]).map(x=>x.pastoral_id).filter(Boolean)} chapelId={(communities??[]).find(x=>x.chapel_id)?.chapel_id??""} pastorals={pastorals??[]} chapels={chapels??[]} roleName={role} adminMode/>
 <ProfileCredentials profileId={profile.id} username={profile.username??null} linked={Boolean(profile.user_id)}/>
 <ProfileActivationCode profileId={profile.id} linked={Boolean(profile.user_id)}/></>;
}
