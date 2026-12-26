import {db} from "@/lib/supabase";
import {ProfileActivation} from "@/components/profile-activation";
import {ParishLogo} from "@/components/parish-logo";
export default async function ActivarPage({searchParams}:{searchParams:Promise<{perfil?:string;cuenta?:string}>}){
 const params=await searchParams,sb=await db();
 const {data:profiles,error}=await sb.from("profile_directory").select("id,first_name,last_name,avatar_url,apostolados,capillas").order("last_name").order("first_name");
 return <main className="activation-page"><div className="activation-brand"><ParishLogo size={42}/><span className="brand-copy"><strong>PNSD</strong><small>MEDIA HUB</small></span></div>
 <ProfileActivation profiles={profiles??[]} initialProfileId={params.perfil??""} accountConfirmed={params.cuenta==="confirmada"} loadError={Boolean(error)}/></main>;
}
