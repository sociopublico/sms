# Roles de la app (diciembre 2026)

Fuente para reescribir la ayuda por rol. Si `README.md`, `docs/historia.md` o `docs/backlog.md` dicen **Editor**, están viejos: ese nombre ya no existe.

Esto es el permiso de login (`profiles.app_role`). No es el catálogo **Roles** del menú Personas (diseño, investigación, etc.).

## Qué cambió

Antes había cuatro roles: Admin, Editor (`pm`, escribía todo el dominio), Staff (misma escritura que Editor, home en Entregables) y Lector (`member`).

Ahora hay cinco:

| DB | UI | Home al entrar |
| --- | --- | --- |
| `pmom` | PMom | `/timeline` |
| `staff` | Staff | `/staff` (Entregables) |
| `pm` | PM | `/timeline` |
| `admin` | Admin | `/timeline` |
| `member` | Lector | `/timeline` |

- **Editor desapareció.** Quien ya era Editor sigue con el valor `pm` en la base, pero la etiqueta es **PM** y el alcance es el de abajo. No se los pasó a PMom.
- **PMom es un rol nuevo.** Un admin lo asigna en Usuarios. No hay usuarios PMom hasta que alguien los marque y la migración esté aplicada en Supabase.
- Un alta de `@sociopublico.com` sin invitación previa sigue entrando como **Lector**. Si un admin lo invitó con un rol, entra con ese rol.
- Migraciones en el repo, sin aplicar a prod en el cambio: `supabase/migrations/20261202205630_app_role_pmom.sql` y `supabase/migrations/20261202205634_role_permissions_split.sql`. Prod no cambia hasta `npx supabase db push --linked --yes`.

## Menú

Armado en `components/AppShell.tsx`.

**Proyectos** (todos los roles)

- Timeline → `/timeline`
- Lista de proyectos → `/proyectos`
- Entregables → `/staff`
- Nuevo proyecto → `/proyectos/nuevo` (no aparece para PM ni Lector)

**Personas** (PMom, Staff, Admin)

- Tabla de horas → `/horas`
- Sync de horas → `/horas/sync`
- Lista de personas → `/personas`
- Workload → `/carga`
- Tareas → `/tareas`
- Roles → `/roles` (catálogo de roles de trabajo, no el permiso de la app)

**Admin** (solo Admin)

- Usuarios → `/usuarios`
- Logs → `/log`

PM y Lector que abran una URL de Personas o de Nuevo proyecto vuelven a su home. Lo mismo si alguien que no es Admin abre Usuarios o Logs.

## Qué puede hacer cada rol

**PMom** y **Staff** hacen lo mismo. La única diferencia es la pantalla de entrada: PMom abre Timeline, Staff abre Entregables.

Pueden ver y editar Proyectos y Personas: alta de proyecto, ficha, workstreams, equipo, timeline, entregables, personas, tareas, roles de trabajo, workload, tabla de horas y sync. No ven Usuarios ni Logs. Conectar Google para el sync sí pueden. Pisar la tabla de horas (reemplazarla entera) sigue siendo solo Admin.

**PM** ve Timeline, Lista de proyectos y Entregables. En lo que ya existe puede modificar la ficha (incluido un cliente nuevo desde la ficha), workstreams, equipo del workstream, semanas y tareas del timeline, y entregables (alta, edición, archivo, facturado) y cerrar el recordatorio de retención de archivos. No puede crear ni borrar el proyecto. No ve Personas ni Admin. Confirmar un proyecto o cambiar el equipo puede crear filas en la planilla de horas; eso no le abre la tabla ni el sync.

**Admin** ve los tres menús y puede todo lo anterior, más usuarios, logs y pisar la tabla de horas.

**Lector** ve Timeline, Lista de proyectos y Entregables. No hay controles de edición: no cambia fichas, timeline, equipo, entregables ni el checkbox de facturado.

## Cómo está implementado

- Flags en `lib/auth.ts`: `canEditProjects` (admin, pmom, staff, pm), `canCreateProjects` (admin, pmom, staff), `canEditPeople` (admin, pmom, staff), `isAdmin`.
- En Postgres, `can_write()` es admin, pmom y staff (personas, horas, Drive). `can_edit_projects()` suma a `pm` (ficha, clientes, workstreams, equipo, timeline, entregables, contactos). Insert y delete de la fila `projects` siguen en `can_write()`, así el PM no crea ni borra el proyecto.
- Etiquetas de UI: `lib/app-roles.ts`. Orden en el selector de Usuarios: PMom, Staff, PM, Admin, Lector.
