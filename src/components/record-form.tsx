import Link from "next/link";
import { ArrowLeft, Save, UserRoundCheck, Users } from "lucide-react";
import { guardarRegistro } from "@/app/actions";
import type { Field, ModuleConfig } from "@/lib/modules";

type TeamMember = { id: string; name: string; status: string; hasAccess: boolean };

function displayValue(value: unknown, type?: string): string {
  if (value == null) return "";
  if (type === "datetime-local" && typeof value === "string") {
    const d = new Date(value);
    const parts = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "America/Panama", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    }).format(d);
    return parts.replace(" ", "T");
  }
  return String(value);
}

function FormField({ field, value }: { field: Field; value?: unknown }) {
  const common = { id: field.name, name: field.name, required: !!field.required, defaultValue: displayValue(value, field.type), className: "input" };
  return (
    <div className={`form-field ${field.type === "textarea" ? "form-field-full" : ""}`}>
      <label htmlFor={field.name}>{field.label}{field.required ? " *" : ""}</label>
      {field.type === "textarea" ? <textarea {...common} className="textarea" rows={4} /> :
       field.type === "select" ? (
        <select {...common} className="select">
          <option value="">Seleccionar…</option>
          {(field.options ?? []).map(option => <option value={option} key={option}>{option}</option>)}
        </select>
       ) : <input {...common} type={field.type ?? "text"} />}
      {field.hint ? <small className="field-hint">{field.hint}</small> : null}
    </div>
  );
}

function TaskAssignees({ members, primaryId, collaboratorIds }: { members: TeamMember[]; primaryId: string; collaboratorIds: string[] }) {
  return (
    <div className="form-field form-field-full task-assignment-picker">
      <div className="task-assignment-title"><UserRoundCheck size={16}/><span>Asignación de la tarea</span></div>
      <div className="task-primary-assignee">
        <label htmlFor="primary_assignee_id">Responsable principal</label>
        <select id="primary_assignee_id" name="primary_assignee_id" className="select" defaultValue={primaryId}>
          <option value="">Sin responsable principal</option>
          {members.map(member => <option value={member.id} key={member.id}>{member.name}{member.status !== "activo" ? " · no activo" : !member.hasAccess ? " · sin acceso" : ""}</option>)}
        </select>
      </div>
      <div className="task-assignee-subheading"><Users size={14}/><span>Colaboradores adicionales</span></div>
      <p className="field-hint">Puedes sumar varias personas. El responsable principal también aparecerá en “Mis tareas”.</p>
      {members.length === 0 ? (
        <div className="task-assignee-empty"><Users size={17}/><span>No hay integrantes disponibles para asignar esta tarea.</span></div>
      ) : (
        <div className="task-assignee-grid">
          {members.map(member => {
            const checked = collaboratorIds.includes(member.id);
            const inactive = member.status !== "activo";
            return (
              <label className={`task-assignee-option ${checked ? "task-assignee-selected" : ""}`} key={member.id}>
                <input type="checkbox" name="collaborator_ids" value={member.id} defaultChecked={checked} />
                <span className="task-assignee-avatar">{member.name.split(/\s+/).map(part => part[0]).slice(0,2).join("").toUpperCase()}</span>
                <span className="task-assignee-copy"><strong>{member.name}</strong><small>{inactive ? "Asignación existente · integrante no activo" : member.hasAccess ? "Integrante activo" : "Activo · aún sin cuenta de acceso"}</small></span>
                {checked ? <span className="task-assignee-check">✓</span> : null}
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}


const PUBLICATION_TARGETS = ["Instagram Reels", "Facebook Reels", "TikTok", "YouTube Shorts"];

function recordObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
function editorialText(value: unknown): string {
  return value == null ? "" : String(value);
}
function editorialLines(value: unknown): string {
  return Array.isArray(value) ? value.map(item => String(item)).join("\n") : "";
}

function PublicationEditorialFields({ record }: { record?: Record<string, unknown> }) {
  const editorial = recordObject(record?.editorial_data);
  const hook = recordObject(editorial.hook);
  const script = recordObject(editorial.guion);
  const closure = recordObject(editorial.cierre);
  const selectedTargets = Array.isArray(record?.target_platforms) ? record.target_platforms.map(String) : PUBLICATION_TARGETS;
  return (
    <section className="form-field form-field-full publication-editorial-form">
      <div className="publication-editorial-heading">
        <div><strong>Ficha creativa y de producción</strong><p>Guion, hook, planos, recursos y notas de revisión. Todos estos campos quedan guardados con la publicación.</p></div>
        {record?.source_id ? <span className="badge badge-info">{String(record.source_id)}</span> : null}
      </div>
      <input type="hidden" name="source_id" value={String(record?.source_id ?? "")} />
      <input type="hidden" name="editorial_data_json" value={JSON.stringify(editorial)} />
      <div className="publication-target-picker">
        <strong>Canales donde se publicará</strong>
        <div className="publication-target-grid">
          {PUBLICATION_TARGETS.map(target => <label className="publication-target-option" key={target}>
            <input type="checkbox" name="target_platforms" value={target} defaultChecked={selectedTargets.includes(target)} />
            <span>{target}</span>
          </label>)}
        </div>
      </div>
      <div className="publication-editorial-grid">
        <div className="form-field"><label htmlFor="editorial_fecha_sugerida">Fecha / ventana indicada en el plan</label><input id="editorial_fecha_sugerida" name="editorial_fecha_sugerida" className="input" defaultValue={editorialText(editorial.fecha_publicacion_sugerida)} /></div>
        <div className="form-field"><label htmlFor="editorial_categoria">Categoría</label><input id="editorial_categoria" name="editorial_categoria" className="input" defaultValue={editorialText(editorial.categoria)} /></div>
        <div className="form-field form-field-full"><label htmlFor="editorial_celebracion">Celebración o referencia</label><input id="editorial_celebracion" name="editorial_celebracion" className="input" defaultValue={editorialText(editorial.celebracion_o_referencia)} /></div>
        {textarea("editorial_concepto","Concepto creativo",editorial.concepto_creativo)}
        {textarea("editorial_objetivo","Objetivo catequético / comunicacional",editorial.objetivo)}
        <div className="form-field"><label htmlFor="editorial_duracion">Duración objetivo</label><input id="editorial_duracion" name="editorial_duracion" className="input" defaultValue={editorialText(editorial.duracion_objetivo)} /></div>
        <div className="form-field"><label htmlFor="editorial_formato">Formato de origen</label><input id="editorial_formato" name="editorial_formato" className="input" defaultValue={editorialText(editorial.formato)} /></div>
      </div>
      <div className="publication-editorial-subheading">Hook alineado: visual + verbal + texto</div>
      <div className="publication-editorial-grid">
        {textarea("editorial_hook_visual","Hook visual",hook.visual)}
        {textarea("editorial_hook_hablado","Primera frase / hook hablado",hook.hablado)}
        {textarea("editorial_hook_texto","Texto en pantalla",hook.texto_en_pantalla)}
        {textarea("editorial_hook_audio","Entrada de audio / sonido",hook.audio_y_sonido)}
      </div>
      <div className="publication-editorial-subheading">Guion</div>
      <div className="publication-editorial-grid">
        <div className="form-field form-field-full"><label htmlFor="editorial_guion_voz">Voz principal</label><input id="editorial_guion_voz" name="editorial_guion_voz" className="input" defaultValue={editorialText(script.voz_principal)} /></div>
        {textarea("editorial_guion_dialogo","Diálogo completo",script.dialogo_completo)}
        {textarea("editorial_guion_entrega","Indicaciones de interpretación / entrega",script.indicacion_de_entrega)}
      </div>
      <div className="publication-editorial-subheading">Cierre y llamada a la acción</div>
      <div className="publication-editorial-grid">
        {textarea("editorial_cierre_dialogo","Diálogo de cierre",closure.dialogo)}
        <div className="form-field"><label htmlFor="editorial_cierre_texto">Texto final en pantalla</label><input id="editorial_cierre_texto" name="editorial_cierre_texto" className="input" defaultValue={editorialText(closure.texto_final)} /></div>
        {textarea("editorial_cierre_cta","Llamado a la acción",closure.llamado_a_la_accion)}
      </div>
      <div className="publication-editorial-subheading">Grabación, edición y revisión</div>
      <div className="publication-editorial-grid">
        {textarea("editorial_planos","Planos y montaje (una indicación por línea)",editorialLines(editorial.planos_y_montaje),"Se guardarán como lista, conservando cada toma o bloque de edición.")}
        {textarea("editorial_utileria","Utilería / elementos necesarios (uno por línea)",editorialLines(editorial.utileria))}
        {textarea("editorial_motion","Motion graphics opcionales",editorial.motion_graphics_opcionales)}
        {textarea("editorial_audio","Audio y música",editorial.audio)}
        {textarea("editorial_subtitulos","Subtítulos",editorial.subtitulos)}
        <div className="form-field"><label htmlFor="editorial_dificultad">Dificultad de producción</label><input id="editorial_dificultad" name="editorial_dificultad" className="input" defaultValue={editorialText(editorial.dificultad_de_produccion)} /></div>
        {textarea("editorial_pastoral","Notas pastorales, litúrgicas y de verificación",editorial.notas_pastorales_y_de_verificacion)}
      </div>
      <p className="publication-editorial-footnote">La ficha conserva también los datos originales que no aparecen como campo editable. Revisa el calendario local y las notas pastorales antes de aprobar la publicación.</p>
    </section>
  );
}

function textarea(name: string, label: string, value: unknown, hint?: string) {
  return (
    <div className="form-field form-field-full">
      <label htmlFor={name}>{label}</label>
      <textarea id={name} name={name} className="textarea" rows={3} defaultValue={editorialText(value)} />
      {hint ? <small className="field-hint">{hint}</small> : null}
    </div>
  );
}

export function RecordForm({ config, moduleKey, record, returnTo, teamMembers = [], assignedMemberIds = [] }: {
  config: ModuleConfig; moduleKey: string; record?: Record<string, unknown>; returnTo?: string;
  teamMembers?: TeamMember[]; assignedMemberIds?: string[];
}) {
  const editing = !!record?.id;
  const returnHref = returnTo ?? `/m/${moduleKey}`;
  return (
    <section className="surface">
      <div className="surface-header">
        <div><h2>{editing ? "Editar registro" : `Nuevo ${config.singular}`}</h2><p>Los campos marcados con * son obligatorios.</p></div>
        <Link href={returnHref} className="btn-ghost"><ArrowLeft size={15} /> Volver</Link>
      </div>
      <form action={guardarRegistro} className="surface-body">
        <input type="hidden" name="_module" value={moduleKey} />
        <input type="hidden" name="_id" value={editing ? String(record?.id) : ""} />
        <input type="hidden" name="_return_to" value={returnTo === "/calendario" ? "calendario" : ""} />
        <div className="form-grid">
          {config.fields.map(field => <FormField key={field.name} field={field} value={record?.[field.name]} />)}
          {moduleKey === "publicaciones" ? <PublicationEditorialFields record={record} /> : null}
          {moduleKey === "tareas" ? <TaskAssignees members={teamMembers} primaryId={String(record?.owner_id ?? "")} collaboratorIds={assignedMemberIds.filter(memberId => memberId !== String(record?.owner_id ?? ""))}/> : null}
        </div>
        <div className="form-actions">
          <Link className="btn-secondary" href={returnHref}>Cancelar</Link>
          <button className="btn-primary" type="submit"><Save size={14} /> Guardar {config.singular}</button>
        </div>
      </form>
    </section>
  );
}