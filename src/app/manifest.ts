import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PNSD Media Hub",
    short_name: "PNSD Hub",
    description: "Centro de operaciones del Equipo de Medios parroquial.",
    start_url: "/",
    display: "standalone",
    background_color: "#071C35",
    theme_color: "#071C35",
    lang: "es-PA",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any maskable" }]
  };
}