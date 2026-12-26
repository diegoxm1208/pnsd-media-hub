import {notFound} from "next/navigation";
import Link from "next/link";
import {ArrowLeft} from "lucide-react";
import {PageHeading} from "@/components/app-shell";
import {ProfileEditor} from "@/components/profile-editor";
import {ProfileCredentials} from "@/components/profile-credentials";
import {db} from "@/lib/supabase";
export default async function EditarPerfilEquipoPage({params}:{params:Promise<{id:string}>}){
 const {id}=await params,sb=await db(),{data:allowed}=await sb.rpc("has_perm",{p:"equipo.administrar"});
 if(!allowed)notFound();
 const [{data:profile},{data:details},{data:community},{data:pastorals},{data:chapels}]=await Promise.all([
  sb.from("profiles").select("id,first_name,last_name,avatar_url,email,user_id,username").eq("id",id).maybeSingle(),
  sb.from("profile_private_details").select("birth_date").eq("profile_id",id).maybeSingle(),
  sb.from("user_communities").select("pastoral_id,chapel_id").eq("profile_id",id).limit(1).maybeSingle(),
  sb.from("pastorals").select("id,name").is("archived_at",null).order("name"),
  sb.from("chapels").select("id,name").is("archived_at",null).order("name")
 ]);
 if(!profile)notFound();
 return <><PageHeading eyebrow="ADMINISTRACIÓN DEL EQUIPO" title={profile.first_name+" "+profile.last_name} description="Edita los datos personales y la comunidad del integrante." action={<Link href="/equipo" className="btn-secondary"><ArrowLeft size={14}/> Volver al equipo</Link>}/>
 <ProfileEditor profile={profile} birthDate={details?.birth_date??""} pastoralId={community?.pastoral_id??""} chapelId={community?.chapel_id??""} pastorals={pastorals??[]} chapels={chapels??[]} adminMode/>
 <ProfileCredentials profileId={profile.id} username={profile.username??null} linked={Boolean(profile.user_id)}/></>;
}
