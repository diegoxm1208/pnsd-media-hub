"use client";

import { useState } from "react";
import { eliminarStrike } from "@/app/actions";
import { Trash2 } from "lucide-react";

export function DeleteStrikeButton({strikeId}:{strikeId:string}) {
  const [busy,setBusy]=useState(false);
  return <form action={eliminarStrike} onSubmit={event=>{
    if(!window.confirm("¿Eliminar definitivamente este strike? Esta acción solo puede realizarla el Superadministrador y no se puede deshacer.")) event.preventDefault();
    else setBusy(true);
  }}>
    <input type="hidden" name="strike_id" value={strikeId}/>
    <button className="btn-danger" type="submit" disabled={busy}><Trash2 size={13}/>{busy?"Eliminando…":"Eliminar definitivamente"}</button>
  </form>;
}
