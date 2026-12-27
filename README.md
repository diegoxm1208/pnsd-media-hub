# PNSD Media Hub

Centro de operaciones del Equipo de Medios de la Parroquia Nuestra Señora de los Dolores.

Aplicación web en español para centralizar actividades, planificación, producción de contenidos, tareas, entregables, solicitudes y coordinación del equipo.

## Tecnología

- Next.js 16 · React 19 · TypeScript
- Tailwind CSS v4 · Lucide
- Supabase Auth · PostgreSQL · Row Level Security
- Vercel · PWA instalable

## Desarrollo local

La aplicación Next.js está dentro de `src/`. En Vercel, configura `src` como Root Directory para que el proyecto compile desde la carpeta correcta.

```bash
cd src
npm install
cp .env.example .env.local
npm run dev
```

Configura las variables del proyecto Supabase:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

No coloques claves `service_role`, tokens de WhatsApp ni credenciales privadas en el cliente.

## Despliegue

El proyecto Vercel utiliza `src` como Root Directory y Node.js 22. La rama de producción es `main`. Cuando la integración de GitHub está activa y `main` está seleccionada como Production Branch, cada nuevo commit enviado a esa rama inicia un despliegue de producción automáticamente. Para una conexión nueva, verifica también las variables de entorno de Supabase antes de dar el despliegue por válido.

## Módulos incluidos

Inicio, calendario mensual, exportación iCalendar, eventos, tareas, Mis tareas, tablero de seguimiento, producciones, entregables, campañas, solicitudes, Inbox manual, biblioteca, publicaciones, equipo, notificaciones, informes y secciones administrativas.

La interfaz es responsive, utiliza el sistema visual institucional azul/cian, permite alternar entre tema claro y oscuro y ofrece un modo PWA de shell offline sin almacenar datos personales.

## Datos y seguridad

La aplicación usa Supabase Auth y valida permisos en acciones de servidor; Row Level Security aplica controles en la base de datos. Las operaciones importantes de eventos, campañas, producciones, tareas, entregables y solicitudes dejan registro de auditoría.

El despliegue inicial se conectó a una base Supabase que ya existía. Las migraciones nuevas son incrementales; consulta [supabase/README.md](supabase/README.md) antes de aplicarlas. La base original de arranque debe exportarse antes de recrear todo en un proyecto vacío.

## Integraciones que aún requieren configuración

La conexión a servicios externos no se considera activa por tener una pantalla o un registro. Media Drop de carga directa, extracción con IA, WhatsApp Business API, Web Push, Google OAuth/Drive y publicación automática en redes requieren configurar credenciales, permisos, webhooks, políticas y pruebas operativas.

El Inbox admite registro manual; el calendario muestra eventos registrados y no inventa automáticamente un calendario litúrgico panameño. Las fechas litúrgicas locales necesitan una fuente oficial y aprobación pastoral.
