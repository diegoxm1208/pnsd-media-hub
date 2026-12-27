"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ComponentType } from "react";
import {
  Activity, Archive, Bell, CalendarDays, CheckSquare, ChevronDown, Clapperboard, ShieldAlert,
  Command, FolderKanban, Home, Inbox, Library, LogOut, Menu, Moon, Package,
  Plus, Search, Send, Settings2, ShieldCheck, Sparkles, Sun, Users, UserRound, X
} from "lucide-react";
import { NAV_ITEMS } from "@/lib/modules";
import { ParishLogo } from "@/components/parish-logo";
import { browserDb } from "@/lib/supabase-browser";
import { StrikePopupGate } from "@/components/strike-popup-gate";

const icons: Record<string, ComponentType<{ size?: number; strokeWidth?: number }>> = {
  home: Home, calendar: CalendarDays, check: CheckSquare, clapperboard: Clapperboard,
  package: Package, megaphone: FolderKanban, send: Send, inbox: Inbox,
  sparkles: Sparkles, library: Library, users: Users, settings: Settings2, "shield-alert": ShieldAlert
};

export function AppShell({ children, userName, roleName, pendingRequests = 0 }: {
  children: React.ReactNode; userName: string; roleName: string; pendingRequests?: number;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dark, setDark] = useState(true);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // La PWA sigue funcionando como aplicación web aunque el navegador no acepte el worker.
      });
    }
    const onShortcut = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const editing = Boolean(target?.closest("input, textarea, select, [contenteditable='true']"));
      const shortcut = (event.metaKey || event.ctrlKey || event.altKey) && event.key.toLowerCase() === "k";
      const slashShortcut = event.key === "/" && !event.metaKey && !event.ctrlKey && !event.altKey;
      if ((shortcut || slashShortcut) && !editing && !event.repeat && !event.isComposing) {
        event.preventDefault();
        window.location.assign("/buscar");
      }
    };
    window.addEventListener("keydown", onShortcut);
    const saved = window.localStorage.getItem("pnsd-theme");
    const prefers = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const enabled = saved ? saved === "dark" : prefers;
    setDark(enabled);
    document.documentElement.dataset.theme = enabled ? "dark" : "light";
    return () => window.removeEventListener("keydown", onShortcut);
  }, []);

  useEffect(() => {
    const supabase = browserDb();
    const tables = ["profiles","profile_private_details","profile_link_requests","user_communities","user_role_assignments","pastorals","chapels","tasks","task_assignments","events","event_series","requests","productions","publications","campaigns","inbox_items","assets","deliverables","deliverable_links","liturgical_celebrations","liturgical_sections","liturgical_seasons","reviews","production_templates","production_template_items","media_drop_links","notifications","strikes","monthly_strike_reports"];
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => router.refresh(), 180);
    };
    let channel = supabase.channel("pnsd-live-updates");
    for (const table of tables) {
      channel = channel.on("postgres_changes", { event: "*", schema: "public", table }, refresh);
    }
    channel.subscribe();
    return () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      void supabase.removeChannel(channel);
    };
  }, [router]);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? "dark" : "light";
    window.localStorage.setItem("pnsd-theme", next ? "dark" : "light");
  }

  if (pathname === "/login" || pathname === "/activar" || pathname === "/recuperar-acceso" || pathname === "/restablecer-contrasena") return <>{children}</>;

  const groups = ["GENERAL", "TRABAJO", "COLABORACIÓN", "ORGANIZACIÓN"];
  return (
    <div className="app-frame">
      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <Link href="/" className="brand-lockup" onClick={() => setMobileOpen(false)}>
          <ParishLogo size={37}/>
          <span className="brand-copy"><strong>PNSD</strong><small>MEDIA HUB</small></span>
        </Link>
        <div className="workspace-switch">
          <span className="workspace-icon">N</span>
          <span className="workspace-copy"><strong>Equipo de Medios</strong><small>Parroquia · Panamá</small></span>
          <ChevronDown size={15} />
        </div>
        <Link href="/m/eventos/nuevo" className="sidebar-create" onClick={() => setMobileOpen(false)}>
          <Plus size={16} strokeWidth={2.5} /> Crear evento
        </Link>
        <nav className="side-nav" aria-label="Navegación principal">
          {groups.map(group => (
            <div className="nav-group" key={group}>
              <p className="nav-caption">{group}</p>
              {NAV_ITEMS.filter(item => item.group === group).map(item => {
                const Icon = icons[item.icon] ?? Activity;
                const active = item.href === "/" ? pathname === "/" : pathname === item.href || pathname.startsWith(item.href + "/");
                return (
                  <Link key={item.href} href={item.href} className={`nav-link ${active ? "nav-link-active" : ""}`} onClick={() => setMobileOpen(false)}>
                    <Icon size={17} strokeWidth={active ? 2.2 : 1.8} />
                    <span>{item.label}</span>
                    {item.href === "/m/solicitudes" && pendingRequests > 0 ? <span className="nav-pending-count" aria-label={`${pendingRequests} solicitudes pendientes`}>{pendingRequests > 99 ? "99+" : pendingRequests}</span> : null}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <Link href="/informes" className="nav-link"><Activity size={17} /> <span>Informes</span></Link>
          <Link href="/mi-perfil" className={"nav-link " + (pathname === "/mi-perfil" ? "nav-link-active" : "")}><UserRound size={17}/> <span>Mi perfil</span></Link>
          <div className="sidebar-profile">
            <span className="avatar">{userName.trim().split(/\s+/).map(p => p[0]).slice(0,2).join("").toUpperCase()}</span>
            <span className="profile-copy"><strong>{userName}</strong><small>{roleName}</small></span>
            <ShieldCheck size={15} className="profile-shield" />
          </div>
        </div>
      </aside>

      {mobileOpen && <button className="mobile-scrim" aria-label="Cerrar menú" onClick={() => setMobileOpen(false)} />}
      <div className="main-column">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button mobile-menu-button" aria-label="Abrir menú" onClick={() => setMobileOpen(!mobileOpen)}><Menu size={19} /></button>
            <div className="breadcrumb"><span>Media Hub</span><span className="breadcrumb-slash">/</span><strong>{NAV_ITEMS.find(n => n.href === pathname)?.label ?? (pathname.startsWith("/m/") ? NAV_ITEMS.find(n => n.href === pathname.split("/").slice(0,3).join("/"))?.label ?? "Espacio de trabajo" : "Espacio de trabajo")}</strong></div>
          </div>
          <div className="topbar-actions">
            <Link href="/buscar" className="search-trigger" aria-label="Buscar en todo"><Search size={15} /><span>Buscar en todo</span><kbd>Ctrl / ⌘ K · /</kbd></Link>
            <span className="topbar-divider" />
            <button className="icon-button" aria-label={dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"} onClick={toggleTheme}>{dark ? <Sun size={17} /> : <Moon size={17} />}</button>
            <Link href="/notificaciones" className="icon-button notification-button" aria-label="Notificaciones"><Bell size={17} /></Link>
            <span className="topbar-avatar">{userName.trim().split(/\s+/).map(p => p[0]).slice(0,2).join("").toUpperCase()}</span>
          </div>
        </header>
        <StrikePopupGate pathname={pathname}/>
        <main className="page-content">{children}</main>
        <footer className="app-footer"><span>© {new Date().getFullYear()} PNSD Media Hub</span><span>Hecho para servir mejor · America/Panama</span></footer>
      </div>
      <nav className="mobile-bottom-nav" aria-label="Navegación móvil">
        {NAV_ITEMS.filter(n => ["/", "/calendario", "/m/tareas", "/m/solicitudes"].includes(n.href)).map(item => {
          const Icon = icons[item.icon] ?? Home;
          return <Link key={item.href} href={item.href} className={pathname === item.href ? "mobile-bottom-active" : ""}><Icon size={19} /><span>{item.label === "Solicitudes" ? "Inbox" : item.label}</span>{item.href === "/m/solicitudes" && pendingRequests > 0 ? <i className="mobile-nav-pending" /> : null}</Link>;
        })}
        <button onClick={() => setMobileOpen(true)}><Menu size={19} /><span>Más</span></button>
      </nav>
    </div>
  );
}

export function PageHeading({ eyebrow, title, description, action }: {
  eyebrow?: string; title: string; description?: string; action?: React.ReactNode;
}) {
  return (
    <div className="page-heading">
      <div><div className="eyebrow">{eyebrow ?? "PNSD MEDIA HUB"}</div><h1>{title}</h1>{description ? <p>{description}</p> : null}</div>
      {action ? <div className="heading-action">{action}</div> : null}
    </div>
  );
}