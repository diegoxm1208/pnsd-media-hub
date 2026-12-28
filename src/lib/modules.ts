export type Field = {
  name: string;
  label: string;
  type?: "text" | "textarea" | "date" | "time" | "datetime-local" | "url" | "select" | "email";
  required?: boolean;
  options?: string[];
  hint?: string;
};

export type ModuleConfig = {
  title: string;
  singular: string;
  description: string;
  table: string;
  permission: string;
  icon: string;
  fields: Field[];
};

const statusEvents = ["Tentativo", "Por confirmar", "Confirmado", "En preparación", "En curso", "Completado", "Pospuesto", "Cancelado"];
const statusTasks = ["Pendiente", "Asignada", "En producción", "En revisión", "Correcciones", "Completada", "Bloqueada", "Cancelada", "No aplica"];
const priority = ["Baja", "Normal", "Alta", "Urgente"];

export const MODULES: Record<string, ModuleConfig> = {
  eventos: {
    title: "Eventos", singular: "evento", description: "Actividades parroquiales, celebraciones y coberturas.",
    table: "events", permission: "operacion.administrar", icon: "calendar",
    fields: [
      { name: "name", label: "Nombre del evento", required: true },
      { name: "description", label: "Descripción", type: "textarea" },
      { name: "start_date", label: "Fecha de inicio", type: "date" },
      { name: "end_date", label: "Fecha de finalización", type: "date" },
      { name: "start_time", label: "Hora", type: "time" },
      { name: "location", label: "Ubicación" },
      { name: "category", label: "Categoría", type: "select", options: ["Litúrgico", "Parroquial", "Pastoral juvenil", "Reunión", "Cobertura", "Campaña", "Publicación", "Otro"] },
      { name: "status", label: "Estado", type: "select", options: statusEvents },
      { name: "priority", label: "Prioridad", type: "select", options: priority },
      { name: "source", label: "Origen de la información" }
    ]
  },
  tareas: {
    title: "Tareas", singular: "tarea", description: "Responsabilidades, fechas límite y seguimiento del equipo.",
    table: "tasks", permission: "operacion.administrar", icon: "check",
    fields: [
      { name: "name", label: "Nombre de la tarea", required: true },
      { name: "description", label: "Descripción", type: "textarea" },
      { name: "due_date", label: "Fecha límite", type: "date" },
      { name: "priority", label: "Prioridad", type: "select", options: priority },
      { name: "status", label: "Estado", type: "select", options: statusTasks }
    ]
  },
  producciones: {
    title: "Producciones", singular: "producción", description: "Procesos creativos, contenidos y entregas audiovisuales.",
    table: "productions", permission: "operacion.administrar", icon: "clapperboard",
    fields: [
      { name: "name", label: "Nombre de la producción", required: true },
      { name: "description", label: "Descripción", type: "textarea" },
      { name: "objective", label: "Objetivo", type: "textarea" },
      { name: "started_at", label: "Fecha de inicio", type: "date" },
      { name: "due_date", label: "Fecha límite", type: "date" },
      { name: "priority", label: "Prioridad", type: "select", options: priority },
      { name: "status", label: "Estado", type: "select", options: statusTasks }
    ]
  },
  entregables: {
    title: "Entregables", singular: "entregable", description: "Piezas finales, evidencias y estado de aprobación.",
    table: "deliverables", permission: "operacion.administrar", icon: "package",
    fields: [
      { name: "name", label: "Nombre del entregable", required: true },
      { name: "description", label: "Descripción", type: "textarea" },
      { name: "deliverable_type", label: "Tipo", type: "select", options: ["Flyer", "Historia de Instagram", "Carrusel", "Reel", "Video", "Fotografías", "Galería", "Copy", "Programa", "Invitación", "Transmisión", "Identidad gráfica", "Otro"] },
      { name: "due_date", label: "Fecha límite", type: "date" },
      { name: "status", label: "Estado", type: "select", options: statusTasks },
      { name: "approval_status", label: "Aprobación", type: "select", options: ["No requerida", "Pendiente", "En revisión", "Aprobado", "Correcciones solicitadas", "Rechazado"] },
      { name: "delivery_method", label: "Método de entrega", type: "select", options: ["Drive", "Pic-Time", "WhatsApp", "Canva", "Entrega presencial", "Otro", "Sin evidencia registrada"] }
    ]
  },
  campanas: {
    title: "Campañas", singular: "campaña", description: "Iniciativas y temporadas con una planificación unificada.",
    table: "campaigns", permission: "operacion.administrar", icon: "megaphone",
    fields: [
      { name: "name", label: "Nombre de la campaña", required: true },
      { name: "description", label: "Descripción", type: "textarea" },
      { name: "objective", label: "Objetivo", type: "textarea" },
      { name: "start_date", label: "Fecha inicial", type: "date" },
      { name: "end_date", label: "Fecha final", type: "date" },
      { name: "status", label: "Estado", type: "select", options: ["Planificada", "Activa", "En pausa", "Completada", "Cancelada"] }
    ]
  },
  solicitudes: {
    title: "Solicitudes", singular: "solicitud", description: "Peticiones de contenido recibidas por el equipo.",
    table: "requests", permission: "member", icon: "inbox",
    fields: [
      { name: "name", label: "Asunto de la solicitud", required: true },
      { name: "description", label: "Detalle", type: "textarea" },
      { name: "requester_name", label: "Solicitante" },
      { name: "requester_contact", label: "Contacto" },
      { name: "category", label: "Tipo de contenido", type: "select", options: ["Diseño", "Fotografía", "Video", "Publicación", "Cobertura", "Otro"] },
      { name: "needed_date", label: "Fecha requerida", type: "date" },
      { name: "priority", label: "Prioridad", type: "select", options: priority },
      { name: "status", label: "Estado", type: "select", options: ["Recibida", "En revisión", "Aprobada", "En producción", "Completada", "Rechazada"] }
    ]
  },
  biblioteca: {
    title: "Biblioteca", singular: "recurso", description: "Recursos institucionales y referencias multimedia.",
    table: "assets", permission: "operacion.administrar", icon: "library",
    fields: [
      { name: "name", label: "Nombre del recurso", required: true },
      { name: "description", label: "Descripción", type: "textarea" },
      { name: "url", label: "Enlace", type: "url", hint: "Admite enlaces de Drive, Canva, Pic-Time y otros servicios." },
      { name: "provider", label: "Proveedor" },
      { name: "resource_type", label: "Tipo", type: "select", options: ["Imagen", "Video", "Documento", "Audio", "Plantilla", "Enlace"] },
      { name: "category", label: "Categoría" }
    ]
  },
  publicaciones: {
    title: "Calendario editorial", singular: "publicación", description: "Planificación, producción, revisión y publicación de contenidos en redes y canales.",
    table: "publications", permission: "operacion.administrar", icon: "send",
    fields: [
      { name: "title", label: "Título", required: true },
      { name: "platform", label: "Plataforma principal", type: "select", required: true, options: ["Multiplataforma", "Instagram", "Facebook", "TikTok", "WhatsApp", "Sitio web", "YouTube"] },
      { name: "format", label: "Formato", type: "select", options: ["Reel", "Feed", "Carrusel", "Historia", "Video largo", "Transmisión en vivo", "Aviso institucional"] },
      { name: "scheduled_date", label: "Fecha sugerida de publicación", type: "date", hint: "No agregues una hora si no está confirmada." },
      { name: "scheduled_at", label: "Fecha y hora exacta (opcional)", type: "datetime-local" },
      { name: "publication_status", label: "Estado de publicación", type: "select", options: ["Planificada", "En preparación", "En revisión", "Aprobada", "Publicada", "Cancelada"] },
      { name: "design_status", label: "Estado del diseño", type: "select", options: ["Pendiente", "En diseño", "Listo", "No requiere diseño"] },
      { name: "copy_status", label: "Estado del copy", type: "select", options: ["Pendiente", "En redacción", "Listo", "No requiere copy"] },
      { name: "approval_status", label: "Aprobación pastoral", type: "select", options: ["Pendiente", "En revisión", "Aprobado", "Correcciones solicitadas", "Rechazado", "No requerida"] },
      { name: "published_url", label: "Enlace publicado", type: "url" },
      { name: "notes", label: "Notas operativas", type: "textarea" }
    ]
  },
  inbox: {
    title: "Inbox inteligente", singular: "elemento de inbox", description: "Recibe información desordenada y prepara borradores para revisión humana.",
    table: "inbox_items", permission: "member", icon: "sparkles",
    fields: [
      { name: "title", label: "Asunto o actividad", required: true },
      { name: "source", label: "Origen", type: "select", options: ["Texto pegado", "WhatsApp", "Flyer", "PDF", "Documento", "Manual"] },
      { name: "original_text", label: "Texto original", type: "textarea", hint: "La plataforma lo conserva como referencia; no crea un evento definitivo automáticamente." },
      { name: "status", label: "Estado", type: "select", options: ["Recibido", "Pendiente de revisión", "Aprobado", "Convertido", "Rechazado", "Archivado", "Error"] }
    ]
  }
};

export const NAV_ITEMS = [
  { label: "Inicio", href: "/", icon: "home", group: "GENERAL" },
  { label: "Calendario", href: "/calendario", icon: "calendar", group: "GENERAL" },
  { label: "Mis tareas", href: "/mis-tareas", icon: "check", group: "TRABAJO" },
  { label: "Tareas", href: "/m/tareas", icon: "check", group: "TRABAJO" },
  { label: "Tablero", href: "/tablero", icon: "check", group: "TRABAJO" },
  { label: "Producciones", href: "/m/producciones", icon: "clapperboard", group: "TRABAJO" },
  { label: "Entregables", href: "/m/entregables", icon: "package", group: "TRABAJO" },
  { label: "Campañas", href: "/m/campanas", icon: "megaphone", group: "TRABAJO" },
  { label: "Publicaciones", href: "/m/publicaciones", icon: "send", group: "TRABAJO" },
  { label: "Solicitudes", href: "/m/solicitudes", icon: "inbox", group: "COLABORACIÓN" },
  { label: "Inbox inteligente", href: "/m/inbox", icon: "sparkles", group: "COLABORACIÓN" },
  { label: "Media Drop", href: "/media-drop", icon: "inbox", group: "COLABORACIÓN" },
  { label: "Biblioteca", href: "/m/biblioteca", icon: "library", group: "COLABORACIÓN" },
  { label: "Equipo", href: "/equipo", icon: "users", group: "ORGANIZACIÓN" },
  { label: "Strikes", href: "/strikes", icon: "shield-alert", group: "ORGANIZACIÓN" },
  { label: "Centro de Control", href: "/admin", icon: "settings", group: "ORGANIZACIÓN" }
];