"use client";

import { useState } from "react";
import { crearStrike } from "@/app/actions";
import { AlertTriangle, UserRound, UserRoundPlus } from "lucide-react";

type MemberOption = { id:string; first_name:string; last_name:string; status:string };

const categories = [
  "Publicación sin autorización",
  "Aprobación no comunicada al equipo",
  "Uso de canales no oficiales",
  "Incumplimiento del flujo de aprobación",
  "Difusión de material sin aprobación",
  "Omisión de comunicación interna",
  "Uso inadecuado de marca o identidad",
  "Otro"
];

export function StrikeCreateForm({ members }: { members:MemberOption[] }) {
  const [mode,setMode] = useState<"profile"|"manual">("profile");
  const panamaNow = new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString().slice(0,16);

  return (
    <section className="surface strike-create-surface">
      <div className="surface-header">
        <div><h2><AlertTriangle size={16}/> Registrar un strike</h2><p>Documenta la situación con claridad, contexto y el procedimiento que debía seguirse.</p></div>
        <span className="badge badge-warning">Registro interno</span>
      </div>
      <form action={crearStrike} className="surface-body strike-form">
        <div className="strike-form-person">
          <div className="strike-form-person-head"><UserRound size={16}/><strong>¿A quién corresponde?</strong></div>
          <div className="form-field">
            <label htmlFor="strike-subject-mode">Tipo de destinatario</label>
            <select id="strike-subject-mode" name="subject_mode" className="select" value={mode} onChange={e=>setMode(e.target.value as "profile"|"manual")}>
              <option value="profile">Integrante del Equipo de Medios</option>
              <option value="manual">No aparece en el directorio / escribir nombre</option>
            </select>
          </div>
          {mode === "profile" ? (
            <div className="form-field">
              <label htmlFor="strike-subject-profile">Seleccionar integrante</label>
              <select id="strike-subject-profile" name="subject_profile_id" className="select" required>
                <option value="">Selecciona a la persona…</option>
                {members.map(member=><option key={member.id} value={member.id}>{[member.first_name,member.last_name].filter(Boolean).join(" ")}{member.status!=="activo"?" · "+member.status:""}</option>)}
              </select>
              {members.length===0?<small className="field-hint">No hay integrantes disponibles en el directorio. Puedes escribir el nombre manualmente.</small>:null}
            </div>
          ) : (
            <div className="form-field">
              <label htmlFor="strike-manual-name">Nombre de la persona</label>
              <input id="strike-manual-name" className="input" name="manual_name" required maxLength={180} placeholder="Escribe el nombre completo"/>
            </div>
          )}
        </div>

        <div className="form-grid">
          <div className="form-field">
            <label htmlFor="strike-category">Motivo / categoría</label>
            <select id="strike-category" name="category" className="select" required defaultValue="">
              <option value="" disabled>Selecciona el motivo…</option>
              {categories.map(item=><option key={item} value={item}>{item}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="strike-severity">Nivel de impacto</label>
            <select id="strike-severity" name="severity" className="select" defaultValue="Moderada">
              <option>Leve</option><option>Moderada</option><option>Grave</option>
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="strike-incident-at">Fecha y hora de la situación</label>
            <input id="strike-incident-at" name="incident_at" type="datetime-local" className="input" defaultValue={panamaNow}/>
          </div>
          <div className="form-field">
            <label htmlFor="strike-platform">Canal o plataforma involucrada</label>
            <select id="strike-platform" name="platform" className="select" defaultValue="No aplica">
              <option>No aplica</option><option>Instagram</option><option>Facebook</option><option>TikTok</option><option>WhatsApp</option><option>YouTube</option><option>Sitio web</option><option>Otro</option>
            </select>
          </div>
          <div className="form-field form-field-full">
            <label htmlFor="strike-title">Título de la incidencia</label>
            <input id="strike-title" name="title" className="input" required maxLength={180} placeholder="Ej. Publicación de flyer sin comunicar al equipo"/>
          </div>
          <div className="form-field form-field-full">
            <label htmlFor="strike-description">Descripción detallada de lo ocurrido</label>
            <textarea id="strike-description" name="description" className="textarea" required rows={5} maxLength={5000} placeholder="Explica qué ocurrió, cuándo, qué contenido se publicó, quiénes debían estar informados y cuál fue el impacto en la coordinación…"/>
          </div>
          <div className="form-field form-field-full">
            <label htmlFor="strike-expected-process">¿Cuál era el procedimiento correcto?</label>
            <textarea id="strike-expected-process" name="expected_process" className="textarea" rows={3} maxLength={3000} placeholder="Ej. Obtener aprobación por el canal oficial y comunicarlo al grupo completo antes de publicar…"/>
          </div>
          <div className="form-field form-field-full">
            <label htmlFor="strike-evidence-url">Evidencia o enlace de referencia (opcional)</label>
            <input id="strike-evidence-url" name="evidence_url" className="input" type="url" placeholder="https://…"/>
            <small className="field-hint">Puedes añadir un enlace a la publicación, captura o documento alojado en un servicio autorizado.</small>
          </div>
        </div>
        <div className="strike-form-note"><AlertTriangle size={15}/><span>El strike quedará asociado a la persona seleccionada. Si tiene una cuenta vinculada, verá un aviso privado la próxima vez que entre. El registro no muestra públicamente quién lo creó.</span></div>
        <div className="form-actions"><button className="btn-primary" type="submit"><UserRoundPlus size={15}/> Registrar strike</button></div>
      </form>
    </section>
  );
}
