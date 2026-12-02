# Auditoría UX/UI — Socio Management System (SMS)

Fecha: 2026-11-12  
Entorno de medición: `localhost:3000` + Supabase local, sesión admin (`agustina@sociopublico.com`) vía magiclink → cookies `sb-127-auth-token*`.  
Herramientas: revisión de código, Playwright + `@axe-core/playwright`, Lighthouse (login), screenshots mobile/tablet/desktop.

**Nota metodológica:** las métricas de usabilidad no provienen de usuarios reales; son estimaciones técnicas / recorridos automatizados. Lighthouse de pantallas internas autenticadas no se midió con el CLI (cookies chunked); la accesibilidad interna se midió con axe en Playwright.

---

## A. Estado inicial

### Descripción

App interna de Socio Público para staffing, timelines y horas. Next.js 16 App Router, React 19, Tailwind 4, Supabase Auth (Google `@sociopublico.com`). Roles: Admin / Editor / Lector.

### Pantallas auditadas

| Ruta | Uso |
| --- | --- |
| `/login` | OAuth Google |
| `/timeline` | Vista principal de trabajo |
| `/proyectos`, `/proyectos/nuevo`, `/proyectos/[id]` | Catálogo y ficha |
| `/workstreams/[id]` | Equipo del workstream |
| `/personas`, `/carga` | Catálogo y workload |
| `/horas`, `/horas/sync` | Matriz y sync Drive |
| `/tareas`, `/roles` | Catálogos (writers) |
| `/usuarios`, `/log` | Admin |

### Stack

- Next `16.4.5`, React `19.2.8`, Tailwind `^4`, `@supabase/ssr`
- UI propia en `components/ui/` (sin shadcn)
- Sin tests previos a esta auditoría

### Problemas encontrados (resumen)

1. Timeline/Workload: tablas `min-w-*` sin contenedor `overflow-x` → scroll de página.
2. `/horas` cargaba todo el historial de `time_entries` y filtraba el año en memoria.
3. Disconnect Drive, ocultar persona y quitar asignación sin confirmación (o inconsistente).
4. Sync: `window.location.reload()` borraba el mensaje de éxito.
5. a11y: `focus:outline-none` en celdas; hamburger sin `aria-expanded`; `aria-label` en `span` sin rol; contrastes insuficientes (`muted`, `cyan`, `danger`, pills claras con texto blanco); botones del heatmap sin nombre.
6. Feedback de mutaciones casi inexistente en CRUD server.
7. Inconsistencias `bg-white` vs `bg-paper`; dead code (`HoursMatrix`, `DriveConnectionPanel`).
8. Labels unmatched truncados a 2000 sin aviso.

### Métricas iniciales (técnicas)

| Métrica | Valor inicial | Cómo |
| --- | --- | --- |
| Tests e2e | 0 | repo |
| axe login (serious/critical) | ≥1 (muted 4.06:1) | post-instrumentación |
| axe timeline (serious/critical) | docenas (ARIA + contrast + nested interactive) | post-instrumentación |
| Overflow Timeline/Workload mobile | Fallaba (scroll página) | código + screenshots |
| Confirmaciones destructivas cubiertas | Solo archive rol/tarea | código |
| Query `/horas` acotada por año | No | código |

Screenshots post-fix: [`docs/ux-audit/screenshots/after/`](docs/ux-audit/screenshots/after/).

### Flujos frecuentes (estimación de pasos)

| Tarea | Partida | Pasos antes | Notas |
| --- | --- | --- | --- |
| Ver timeline | Login | 1–2 | Destino post-login |
| Editar celda timeline | Timeline | 2–3 | Click celda → checks |
| Ocultar persona | Personas | 1 (sin confirm) | Riesgo de error |
| Desconectar Drive | Sync | 1 (sin confirm) | Riesgo alto |
| Filtrar horas por año | Horas | 1 chip | OK, pero data pesada |

---

## B. Problemas detectados

| Problema | Pantalla | Categoría | Severidad | Impacto | Solución |
| --- | --- | --- | --- | --- | --- |
| Grid sin overflow propio | Timeline, Workload | Responsive | P0 | Scroll horizontal de toda la página | Wrapper `overflow-x-auto` |
| Historial completo en query | Horas | Performance | P0 | Carga crece sin bound | Filtro DB por año |
| Disconnect Drive 1-click | Sync | Prevención errores | P0 | Corta sync del equipo | `ConfirmDelete` |
| Quitar asignación / ocultar sin confirm | Workstream, Personas | Prevención errores | P1 | Pérdida accidental | Confirmaciones |
| Mensaje sync perdido al reload | Sync | Feedback | P1 | Usuario no sabe si funcionó | `notice` en URL + `router.refresh` |
| Focus anulado en celdas | Timeline | a11y | P1 | Teclado | `focus-visible:outline-cyan` |
| Hamburger incompleto | AppShell | a11y | P1 | SR / teclado | `aria-expanded` / `aria-controls` |
| Contraste muted/cyan/danger | Global | a11y | P1 | WCAG AA | Tokens oscurecidos |
| Pills claras con texto blanco | Timeline | a11y | P1 | Legibilidad | Texto según luminancia |
| Nested interactive (link en button) | Timeline | a11y | P1 | Teclado | Expand separado del link |
| `aria-label` en span | StatusGlyph, dots | a11y | P1 | ARIA inválido | `role="img"` |
| Heatmap sin nombre accesible | Workload | a11y | P1 | SR | `aria-label` en celdas |
| Búsqueda horas sin label | Horas | a11y | P1 | Forms | `Field` |
| Unmatched truncado silencioso | Proyecto | Usabilidad | P1 | Aliases incompletos | Aviso de truncado |
| Tablas sin scroll | Personas, etc. | Responsive | P1 | Overflow mobile | `overflow-x-auto` + `min-w` |
| Dead code | HoursMatrix, DriveConnectionPanel | Mantenibilidad | P2 | Ruido | Eliminados |
| `bg-white` vs `bg-paper` | Varias | Consistencia | P2 | Tokens | Unificado a `bg-paper` |

---

## C. Cambios implementados

| Cambio | Archivos afectados | Problema resuelto | Prioridad |
| --- | --- | --- | --- |
| Overflow grids | `TimelineGrid.tsx`, `LoadHeatmap.tsx` | Scroll viewport | P0 |
| Query horas por año | `horas/page.tsx` | Performance data | P0 |
| Confirm Drive disconnect | `HoursSyncPanel.tsx`, `ConfirmDelete.tsx` | Destructivo | P0 |
| Confirm ocultar / quitar | `personas/page.tsx`, `workstreams/[id]/page.tsx` | Destructivo | P1 |
| ConfirmDelete: trap focus, error, danger Button | `ConfirmDelete.tsx`, `Button.tsx` | a11y modal | P1 |
| Notices sync + PageNotice | `HoursSyncPanel.tsx`, `horas/sync/page.tsx`, `PageNotice.tsx` | Feedback | P1 |
| SubmitButton pending | `SubmitButton.tsx`, forms | Feedback carga | P1 |
| EmptyState | `EmptyState.tsx`, sync/horas | Empty states | P2 |
| Focus celdas + expand a11y | `TimelineGrid.tsx` | a11y | P1 |
| Nav mobile ARIA | `AppShell.tsx` | a11y | P1 |
| Contraste tokens | `globals.css` | WCAG | P1 |
| Pills contraste | `TimelineGrid.tsx` | WCAG | P1 |
| StatusGlyph / dots / heatmap labels | `StatusGlyph.tsx`, `LoadHeatmap.tsx` | ARIA | P1 |
| Label búsqueda horas | `horas/page.tsx` | a11y forms | P1 |
| Aviso unmatched 2000 | `proyectos/[id]/page.tsx`, `ProjectHoursAliases.tsx` | Usabilidad | P1 |
| Tablas overflow | personas, usuarios, tareas, log | Responsive | P1 |
| `bg-paper` unificado | varios componentes | Consistencia | P2 |
| Badges danger legibles | `ProjectList.tsx`, sync pills | Contraste | P1 |
| Dead code removido | `HoursMatrix.tsx`, `DriveConnectionPanel.tsx` | Mantenibilidad | P2 |
| Playwright + axe + screenshots | `e2e/*`, `playwright.config.ts` | Validación | P2 |
| Informe | `UX_AUDIT.md` | Entregable | — |

---

## D. Métricas antes y después

| Métrica | Antes | Después | Objetivo | Estado |
| --- | --- | --- | --- | --- |
| axe login serious/critical | ≥1 | 0 | 0 | Cumple |
| axe timeline serious/critical | muchas | 0 | 0 | Cumple |
| axe proyectos / horas / personas / carga | n/d | 0 | 0 | Cumple |
| Smoke e2e | 0 tests | 10 passed | green | Cumple |
| Screenshots viewports | 0 | 18 (6 rutas × 3) | cobertura | Cumple |
| Overflow Timeline mobile | Roto | Contenedor scroll | usable | Cumple |
| Confirmaciones destructivas clave | Parcial | Drive / ocultar / quitar / archive | 0 accidentes en smoke | Cumple |
| `/horas` filtrado en DB por año | No | Sí | sí | Cumple |
| Feedback sync visible | No (reload) | Sí (`?notice=`) | 100% sync actions | Cumple |
| Lighthouse login Performance | n/d | **93** | ≥90 | Cumple |
| Lighthouse login Accessibility | n/d (muted fallaba axe) | **100** | ≥95 | Cumple |
| Lighthouse login Best Practices | n/d | **100** | ≥95 | Cumple |
| Build producción | — | OK | OK | Cumple |

Condiciones Lighthouse: Chromium Playwright headless, `http://localhost:3000/login`, app en `next dev` (no `next start`). Scores pueden variar ±unos puntos según máquina.

### Usabilidad (estimación técnica)

| Tarea | Interacciones antes | Después | Resultado |
| --- | --- | --- | --- |
| Ocultar persona | 1 click irreversible | 2 (abrir confirm + confirmar) + Escape cancela | Prevención OK |
| Desconectar Drive | 1 click | Confirm obligatorio | Prevención OK |
| Ver éxito sync | 0 (mensaje perdido) | Banner persistente | Feedback OK |

---

## E. Problemas pendientes

### Decisiones de producto

- Marcadores de inicio/fin de contrato e entregables en Timeline (`docs/backlog.md`).
- Distinción más clara proyecto vs workstream en el alta.
- Posible remoción de “abrir todos / cerrar todos”.
- Estado de cierre de proyecto (criterio de Ale).

### Backend / datos

- Budgets de horas siguen cargándose completos (no son mensuales); evaluar si hace falta paginar/filtrar.
- RPC o vista SQL para años distintos sin escanear `month_start` completo (hoy el discovery de años sigue leyendo esa columna).
- Unmatched aliases: paginación real más allá del aviso de 2000.

### Infraestructura

- Lighthouse autenticado en CI con `storageState` renovable.
- Visual regression estable (hoy screenshots one-shot, sin diff automático en CI).

### Validación con usuarios reales

- Task Success Rate, tiempo en tarea y preferencias de densidad Timeline/Workload.
- Validar si el cyan más oscuro (`#006b94`) se percibe alineado a marca.

---

## F. Recomendaciones (impacto × esfuerzo)

1. **Alto / bajo:** flash `?notice=` en más CRUD (proyectos, personas) tras `revalidatePath`.
2. **Alto / medio:** descomponer `TimelineGrid` (~1.5k LOC) en subcomponentes testeables.
3. **Medio / medio:** breadcrumbs en ficha proyecto → workstream.
4. **Medio / bajo:** virtualizar heatmap si crece el equipo.
5. **Bajo / bajo:** visual regression Playwright con `toHaveScreenshot` en CI.
6. **Producto:** form de equipo tipo tabla (varios roles por persona) — backlog.

---

## Cómo verificar

```bash
npm run dev          # localhost:3000
# regenerar e2e/.auth/user.json (ver e2e/README.md)
npm run test:e2e
npm run test:screenshots
npm run build
```
