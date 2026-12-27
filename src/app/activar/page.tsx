import {db} from "@/lib/supabase";
import {ProfileActivation} from "@/components/profile-activation";
import {ParishLogo} from "@/components/parish-logo";

const ADMIN_PROFILE = {
 id: "d2b954de-d6d4-4662-9229-94b4ce979d40",
 first_name: "Administrador",
 last_name: "Principal",
 avatar_url: null,
 apostolados: [] as string[],
 capillas: [] as string[]
};

export default async function ActivarPage({searchParams}:{searchParams:Promise<{perfil?:string;cuenta?:string}>}){
 const params=await searchParams,sb=await db();
 const {data:profiles,error}=await sb.from("profile_directory").select("id,first_name,last_name,avatar_url,apostolados,capillas").order("last_name").order("first_name");

 // The administrator profile exists in profiles but is not currently mirrored
 // into the public profile_directory table. Include this safe directory entry
 // so the existing account recovery flow can select the real profile ID.
 const activationProfiles=[...(profiles??[])];
 if(!activationProfiles.some(profile=>profile.id===ADMIN_PROFILE.id)){
  activationProfiles.push(ADMIN_PROFILE);
 }
 activationProfiles.sort((a,b)=>
  `${a.last_name} ${a.first_name}`.localeCompare(`${b.last_name} ${b.first_name}`,"es")
 );

 return <main className="activation-page"><div className="activation-brand"><ParishLogo size={42}/><span className="brand-copy"><strong>PNSD</strong><small>MEDIA HUB</small></span></div>
 <ProfileActivation profiles={activationProfiles} initialProfileId={params.perfil??""} accountConfirmed={params.cuenta==="confirmada"} loadError={Boolean(error)}/></main>;
}
