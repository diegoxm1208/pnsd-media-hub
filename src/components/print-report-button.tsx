"use client";

import { Printer } from "lucide-react";

export function PrintReportButton() {
  return <button type="button" className="btn-secondary" onClick={()=>window.print()}><Printer size={14}/> Imprimir / Guardar PDF</button>;
}
