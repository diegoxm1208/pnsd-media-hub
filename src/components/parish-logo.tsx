import parishLogo from "@/logo-parroquia.png";

export function ParishLogo({size=42}:{size?:number}){
 return <span className="parish-logo" style={{width:size,height:size}}>
  <img src={parishLogo.src} alt="Parroquia Nuestra Señora de los Dolores"/>
 </span>;
}
