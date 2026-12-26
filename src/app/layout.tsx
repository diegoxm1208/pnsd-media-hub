import type { Metadata, Viewport } from "next";
import "./globals.css";
import { db } from "@/lib/supabase";
import { AppShell } from "@/components/app-shell";

export const metadata: Metadata = {
  title: { default: "PNSD Media Hub", template: "%s · PNSD Media Hub" },
  description: "Centro de operaciones del Equipo de Medios de la Parroquia Nuestra Señora de los Dolores.",
  applicationName: "PNSD Media Hub",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/icon.svg" }
};

export const viewport: Viewport = {
  themeColor: "#071C35",
  width: "device-width",
  initialScale: 1
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  let userName = "Mi cuenta";
  let roleName = "Integrante";
  try {
    const sb = await db();
    const { data: { user } } = await sb.auth.getUser();
    if (user) {
      const { data: profile } = await sb.from("profiles").select("id,first_name,last_name").eq("user_id", user.id).maybeSingle();
      if (profile) userName = [profile.first_name, profile.last_name].filter(Boolean).join(" ");
      if (profile?.id) {
        const { data: assignment } = await sb.from("user_role_assignments").select("roles(name)").eq("profile_id", profile.id).limit(1).maybeSingle();
        const role = assignment?.roles as unknown as { name?: string } | null;
        roleName = role?.name ?? "Integrante";
      }
    }
  } catch {
    // Auth and connectivity errors are surfaced by the protected page itself.
  }

  return (
    <html lang="es" suppressHydrationWarning>
      <body><AppShell userName={userName} roleName={roleName}>{children}</AppShell></body>
    </html>
  );
}