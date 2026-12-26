import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "PNSD Media Hub",
    short_name: "PNSD Hub",
    description: "Centro de operaciones del Equipo de Medios parroquial.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    background_color: "#071C35",
    theme_color: "#071C35",
    lang: "es-PA",
    orientation: "any",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }
    ],
    shortcuts: [
      { name: "Calendario", short_name: "Calendario", description: "Abrir el calendario litúrgico y parroquial", url: "/calendario", icons: [{src:"/icon.svg",sizes:"any"}] },
      { name: "Solicitudes", short_name: "Solicitudes", description: "Ver las solicitudes del equipo", url: "/m/solicitudes", icons: [{src:"/icon.svg",sizes:"any"}] },
      { name: "Nueva solicitud", short_name: "Nueva solicitud", description: "Crear una solicitud", url: "/m/solicitudes/nuevo", icons: [{src:"/icon.svg",sizes:"any"}] },
      { name: "Mis tareas", short_name: "Mis tareas", description: "Abrir mis tareas", url: "/mis-tareas", icons: [{src:"/icon.svg",sizes:"any"}] }
    ]
  };
}
