# Supabase · PNSD Media Hub

La base viva del proyecto fue preexistente. Las migraciones de esta carpeta registran la expansión funcional aplicada el 26 de diciembre de 2026:

1. `20261226015416_media_hub_foundation_2027.sql`: tablas de organización, calendario/serie, reglas litúrgicas editables, plantillas, asignaciones, revisión, Inbox, publicaciones, notificaciones, auditoría, papelera e integraciones; ampliaciones aditivas a las tablas originales y datos iniciales de plantillas.
2. `20261226020030_media_hub_security_and_indexes.sql`: funciones de permisos privadas, RLS de las tablas nuevas, índices de consulta y auditoría de cambios.
3. `20261226020101_media_hub_archive_and_editing.sql`: campos de archivado para Inbox y publicaciones.
4. `20261226020658_media_hub_default_team_roles.sql`: perfiles operativos adicionales sin permisos globales automáticos.
5. `20261226021026_media_hub_superadmin_global_permissions.sql`: acceso explícito del Superadministrador a configuración e integraciones globales, con gestión de notificaciones para roles de dirección.
6. `20261226022847_liturgical_calendar_panama_2026_2027_profiles.sql`: catálogo del año litúrgico 2026–2027, tiempos, secciones, celebraciones, bucket privado de avatares y protección para evitar dejar el equipo sin Superadministrador activo.
7. `20261227231400_reels_2027_publication_fields.sql`: campos aditivos para fechas sugeridas, canales, identificadores de importación y fichas completas de producción; conserva los registros anteriores.

## Importante para una instalación nueva

Estas migraciones son incrementales y presuponen la base inicial del Media Hub (tablas `profiles`, `roles`, `permissions`, `role_permissions`, `user_role_assignments`, `events`, `tasks`, `productions`, `deliverables`, `requests`, `assets`, entre otras) y las funciones base `public.has_perm(text)` y `public.is_member()`. Esa base inicial existía antes de que este repositorio tuviera código fuente; debe exportarse como una migración inicial aparte antes de recrear el proyecto en un Supabase vacío.

El plan anual de 60 Reels 2027 se conserva en `public.campaigns.editorial_framework` y `public.publications.editorial_data`. El seed reproducible e idempotente está en `supabase/seeds/reels_2027.sql`; utiliza `source_id` para no duplicar publicaciones.

No ejecutar estas migraciones sobre una base vacía. No guardes aquí claves de Supabase ni secretos de integraciones.
