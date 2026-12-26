"use client";

import {useState} from "react";

export function ParishLogo({size=42}:{size?:number}){
 const [available,setAvailable]=useState(true);
 return <span className="parish-logo" style={{width:size,height:size}}>
  {available?<img src="/logo-parroquia.png" alt="Parroquia Nuestra Señora de los Dolores" onError={()=>setAvailable(false)}/>:<span className="parish-logo-fallback">P</span>}
 </span>;
}
