# Componentes validados · Gym Up

Fuente única de cada patrón de interfaz ([DR-0037](../../../decisions/DR-0037-outfit-dock-organic-figures.md)). Antes de crear marcado o CSS para algo de esta lista, usa el componente. Si le falta algo, extiéndelo con una prop; no lo copies. Al validar un componente nuevo, añádelo aquí en el mismo cambio. `dis-lint` (`node ~/.agents/skills/design-intelligence-skill/tools/dis-lint.mjs --app apps/app --all`) detecta las copias locales que puede probar.

## Globales (`src/app.css`)

| Clase / token | Para qué |
|---|---|
| `--radius-sm` (8px), `--radius` (12px), `--radius-md` (16px), `--radius-lg` (18px), `--radius-card` (22px), `--radius-dock` (24px: dock, sheet top, floating notice), `--radius-pill` | Radios. Nada de px sueltos de 10px o más. |
| `--surface`, `--surface-hi`, `--raised`, `--line`, `--muted`, `--faint` | Superficies y texto. |
| `--accent*`, `--accent-rgb`, `--done*`, `--ember`, `--danger`, `--ok` | Acento por tema, estados en su familia, ámbar para datos. |
| `.card`, `.card.hero` | Tarjeta y tarjeta destacada con brillo de acento. |
| `.list` | Filas hermanas en un contenedor con separadores finos. |
| `.chip`, `.badge` | Etiquetas y pastillas pequeñas. |
| `.empty` | Estado vacío. |
| `.chev` | Flecha de fila navegable. |
| `.danger-link`, `.add-row`, `.sr-only` | Acción destructiva suelta, fila «añadir», texto solo para lectores. |

## Componentes (`src/lib/components`)

| Patrón | Componente | Notas |
|---|---|---|
| Navegación principal | `AppNav` | Dock flotante solo iconos. |
| Atrás en páginas | `BackLink` | Un solo estilo. Los modales usan el botón de `Overlay`. |
| Pantalla modal | `Overlay` | `hideTitle` cuando el contenido ya muestra el nombre. |
| Hoja inferior | `Sheet` | Para selectores y menús. |
| Confirmar / borrar | `askConfirm` + `ConfirmDialog` | Nunca un diálogo propio. |
| Avisos | `FloatingNotice` (+ `NudgeToast`, `UndoToast`, `SyncBanner`, `UpdateBanner`) | Isla arriba; `ms` dibuja el tiempo restante. |
| Acción principal fija | `ActionBar` / `SaveBar` | Ancho completo, reserva espacio, `dock` sobre AppNav. |
| Cabecera de sección | `SectionHeader` | Título, subtítulo y acción. |
| Botón redondo («+») | `IconButton` | `label` obligatorio. |
| Selector segmentado | `Segmented` | Botones, pestañas o radios. |
| Desplegable | `Select` | Nunca `<select>` nativo. |
| Cifra | `StatTile` | `size`, `tone="ember"`, `inset` dentro de tarjeta. |
| Resumen de sesión | `SessionStats` | Sobre `StatTile`. |
| Progreso circular | `ProgressRing` | |
| Barra de progreso | `ProgressBar` | `value` null = indeterminado. |
| Conteo animado | `CountUp` | |
| Celebración | `Confetti` | Respeta movimiento reducido. |
| Carga | `Skeleton` | Con la forma del contenido final. |
| Avatar | `Avatar` | |
| Menú de perfil | `ProfileMenu` | |
| Figura muscular | `MuscleFigure` | Busto orgánico. |
| Cabecera de ejercicio | `ExerciseHero` | Figura de fondo + «Técnica ›». `inset` bajo una barra superior. |
| Técnica | `TechniqueSheet` | Lo abre `ExerciseHero`. |
| Ficha de ejercicio | `ExerciseInfo`, `ExerciseScreen` | |
| Filas de series | `SetRows` | `mode="log"` (check) o `"plan"` (quitar); mismo aspecto. `SetPlanEditor` lo envuelve para rutinas. |
| Últimas sesiones | `RecentSessions` | Única vista del historial reciente; enlaza al progreso. |
| Progreso por sesión | `SessionBars` | Solo en la pantalla de progreso. |
| Fila de ejercicio | `ExerciseRow` | `inset` dentro de una lista agrupada. |
| Fila de historial | `WorkoutHistoryRow` | |
| Músculos objetivo | `MuscleCoverage` | |
| Lista ordenable | `SortableRows` | `grouped` para el aspecto `.list`. |
| Descanso | `RestCountdown` | Inline o tarjeta, mismo aspecto. |
| Semana | `WeekSheet` | |
