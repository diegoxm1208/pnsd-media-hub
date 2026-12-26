import {redirect} from "next/navigation";
import {PageHeading} from "@/components/app-shell";
import {ProfileEditor} from "@/components/profile-editor";
import {db} from "@/lib/supabase";
export default async function MiPerfilPage(){
 const sb=await db(),{data:{user}}=await sb.auth.getUser();
 if(!user)redirect("/login");
 const {data:profile}=await sb.from("profiles").select("id,first_name,last_name,avatar_url,user_id,specialties").eq("user_id",user.id).maybeSingle();
 if(!profile)redirect("/activar");
 const [{data:details},{data:communities},{data:pastorals},{data:chapels},{data:assignment}]=await Promise.all([
  sb.from("profile_private_details").select("birth_date").eq("profile_id",profile.id).maybeSingle(),
  sb.from("user_communities").select("pastoral_id,chapel_id").eq("profile_id",profile.id),
  sb.from("pastorals").select("id,name").is("archived_at",null).order("name"),
  sb.from("chapels").select("id,name").is("archived_at",null).order("name"),
  sb.from("user_role_assignments").select("roles(name)").eq("profile_id",profile.id).limit(1).maybeSingle()
 ]);
 const role=(assignment?.roles as unknown as {name?:string}|null)?.name??"Integrante";
 return <><PageHeading eyebrow="CUENTA PERSONAL" title="Mi perfil" description="Actualiza tu información, foto y comunidad parroquial."/>
 <ProfileEditor profile={profile} birthDate={details?.birth_date??""} pastoralIds={(communities??[]).map(x=>x.pastoral_id).filter(Boolean)} chapelId={(communities??[]).find(x=>x.chapel_id)?.chapel_id??""} pastorals={pastorals??[]} chapels={chapels??[]} roleName={role}/></>;
}
