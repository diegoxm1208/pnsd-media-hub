import Link from "next/link";
import { ArrowLeft, Save, UserRoundCheck, Users } from "lucide-react";
import { guardarRegistro } from "@/app/actions";
import type { Field, ModuleConfig } from "@/lib/modules";

type TeamMember = { id: string; name: string; status: string };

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

function TaskAssignees({ members, selectedIds }: { members: TeamMember[]; selectedIds: string[] }) {
  return (
    <div className="form-field form-field-full task-assignment-picker">
      <div className="task-assignment-title"><Users size={16}/><span>Responsables y colaboradores</span></div>
      <p className="field-hint">Selecciona una o varias personas. La primera marcada será la responsable principal; las demás aparecerán como colaboradores.</p>
      {members.length === 0 ? (
        <div className="task-assignee-empty"><UserRoundCheck size={17}/><span>No hay integrantes activos disponibles para asignar esta tarea.</span></div>
      ) : (
        <div className="task-assignee-grid">
          {members.map(member => {
            const checked = selectedIds.includes(member.id);
            const inactive = member.status !== "activo";
            return (
              <label className={`task-assignee-option ${checked ? "task-assignee-selected" : ""}`} key={member.id}>
                <input type="checkbox" name="assignee_ids" value={member.id} defaultChecked={checked} />
                <span className="task-assignee-avatar">{member.name.split(/\s+/).map(part => part[0]).slice(0,2).join("").toUpperCase()}</span>
                <span className="task-assignee-copy"><strong>{member.name}</strong><small>{inactive ? "Asignación existente · integrante no activo" : "Integrante activo"}</small></span>
                {checked ? <span className="task-assignee-check">✓</span> : null}
              </label>
            );
          })}
        </div>
      )}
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
          {moduleKey === "tareas" ? <TaskAssignees members={teamMembers} selectedIds={assignedMemberIds}/> : null}
        </div>
        <div className="form-actions">
          <Link className="btn-secondary" href={returnHref}>Cancelar</Link>
          <button className="btn-primary" type="submit"><Save size={14} /> Guardar {config.singular}</button>
        </div>
      </form>
    </section>
  );
}