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
| Navegación principal | `AppNav` | Dock flotante solo iconos. Con el móvil apaisado (alto ≤ 500px, ancho ≥ 720px) es una columna en el margen izquierdo; `ActionBar dock` y el «+» de la biblioteca usan la misma consulta. |
| Atrás en páginas | `BackLink` | Un solo estilo. Si la pantalla anterior es ese padre, retrocede de verdad: la lista vuelve a la misma fila (`src/lib/keep-place.ts`). Con `anywhere`, para pantallas a las que se llega desde varios sitios, vuelve a la anterior; con un enlace directo va a `href`, nunca fuera de la app. Los modales usan el botón de `Overlay`. |
| Datos cortos en una línea | `Facts` | «5 días · 23 ejercicios · Intermedio». Si no caben, el siguiente dato pasa a otra línea y su punto desaparece: nunca queda un punto suelto. Donde no cabe marcado (un aviso, un `aria-label`), `facts()` de `src/lib/facts.ts`. |
| Imagen para compartir | `sharePicture` (`src/lib/share.ts`) con `drawShareCard` (entreno) o `drawYearCard` (año) de `src/lib/share-card.ts` | PNG de 1080 × 1350 con los colores del tema elegido. Repite solo lo que ya muestra la pantalla y nunca lleva el nombre de la persona. Si el teléfono no puede compartir archivos, va el texto. |
| Adornos con letra muy grande | `.fit` + `.extra` (`app.css`) | La caja lleva `.fit` (`.list` ya lo es) y lo que solo adorna (miniatura, icono, figura) lleva `.extra`: si la caja mide menos de 14 rem el adorno desaparece y las palabras largas se parten con guion. A tamaño normal no cambia nada. Nunca pongas `.extra` en algo que informa o se toca. |
| Foto de una comida | `MealPhoto` | Miniatura de 48px al inicio de la fila; carga cerca de la vista y al tocarla abre `Overlay`. Sin foto no hay hueco. |
| Antes y después | `PhotoCompare` | Dos fotos de progreso enteras (sin recortar) y del mismo tamaño, siempre la más antigua a la izquierda. Con más de dos, se marca un lado y la tira de miniaturas lo cambia. |
| Pantalla modal | `Overlay` | `hideTitle` cuando el contenido ya muestra el nombre. |
| Hoja inferior | `Sheet` | Para selectores y contenido propio. Los menús de acciones usan `ActionSheet`. |
| Menú de acciones | `ActionSheet` (+ `OverflowMenu` = botón ⋯) | El único menú de acciones (menu-acciones C + confirmación A): hoja inferior con cabecera de contexto opcional (`context`: anillo `ProgressRing` pequeño con hechas/total, nombre y línea de detalle, p. ej. "12 de 23 series · 34 min"), luego filas planas (icono + texto, separadores finos), destructivas al final en rojo. Una acción con `confirm` (`title`, `message`, `confirmLabel`) sustituye las filas por la pregunta, un botón píldora de peligro a todo el ancho y "Volver" (`common.back`), sin segundo diálogo. `selected` para opciones de radio, `header` para identidad, `href` para enlaces. Lo usan `OverflowMenu` (con `context` en el entreno en curso y en `ActiveWorkoutCard`), el ⋯ de fila de `SortableRows` (`removeConfirm`) y `ProfileMenu`. Los desplegables (tipo de serie, añadir serie) no son menús de acciones: usan `Dropdown`. |
| Confirmar / borrar | `askConfirm` + `ConfirmDialog` | Nunca un diálogo propio. Si la acción sale de un menú, usa el `confirm` de `ActionSheet`. |
| Entreno olvidado | `ActiveWorkoutCard`, `askReplace` (`src/lib/replace-workout.ts`) | De un día anterior: la tarjeta de Inicio ofrece terminarlo (abre `FinishSheet`) o descartarlo si está vacío. Empezar otra rutina guarda sus series; solo se descarta uno sin series. |
| Cambios sin guardar | `guardUnsaved` (`#lib/unsaved`) | Todo formulario que se guarda con un botón lo llama con su condición de «hay cambios»; pregunta al salir por enlace, barra o Atrás. |
| Avisos | `FloatingNotice` (+ `NudgeToast`, `UndoToast`, `SyncBanner`, `UpdateBanner`) | Isla arriba; `ms` dibuja el tiempo restante. Tapa la cabecera: solo se queda lo que pide una decisión. |
| Cambios sin enviar | `waitingText()` (`src/lib/sync-text.ts`) | El aviso sale una vez y se va; después lo dicen el punto de «Más» en `AppNav` y la tarjeta de esa pantalla. |
| Acción principal fija | `ActionBar` / `SaveBar` | Ancho completo, reserva espacio, `dock` sobre AppNav. |
| Cabecera de sección | `SectionHeader` | Título, subtítulo y acción. |
| Pantalla sin datos todavía | `FirstStep` | Icono, qué saldrá aquí y un solo paso; sin botón si ese paso ya está en pantalla. |
| Fallo al cargar | `LoadError` | Con `retry` (la pantalla no tiene nada que mostrar): tarjeta con el motivo y «Reintentar», y reintenta sola al volver la conexión. Sin `retry`: una línea; si queda fuera de la vista (se borró o guardó desde más abajo), sale también en el aviso flotante. |
| Botón redondo («+») | `IconButton` | `label` obligatorio. `pressed` para conmutadores (estrella de favorito): `aria-pressed` e icono relleno. |
| Selector segmentado | `Segmented` | Botones, pestañas o radios. |
| Lista desplegable | `Dropdown` | La única lista flotante (desplegables A): anclada a su disparador, en la capa superior (`popover`), abre abajo si cabe y si no arriba, se ajusta al viewport (8px + safe area) con scroll interno; filas de 48px, la elegida en `--surface-hi` con texto de acento y check, `sub`/`badge` o `lead` opcionales; flechas/Home/End/Enter/Escape y vuelta del foco. La usan `Select`, `SetTypeCell` (tipo de serie) y "Añadir serie" del ejercicio en curso. Nunca un popover propio. |
| Desplegable de formulario | `Select` | Campo con aspecto de input que abre `Dropdown`. Nunca `<select>` nativo. |
| Cifra | `StatTile` | `size`, `tone="ember"`, `inset` dentro de tarjeta. En `sm` la cifra larga encoge, no se parte. |
| Resumen de sesión | `SessionStats` | Sobre `StatTile`. Sin kilos, las repeticiones ocupan el lugar del volumen (`sessionTotal`, `setText`): nunca «0 kg». Si todo fue por tiempo, el lugar es de `summary.setTime`. |
| Progreso circular | `ProgressRing` | |
| Barra de progreso | `ProgressBar` | `value` null = indeterminado. |
| Conteo animado | `CountUp` | |
| Celebración | `Confetti` | Respeta movimiento reducido. |
| Carga | `Skeleton` | Con la forma del contenido final. |
| Avatar | `Avatar` | |
| Menú de perfil | `ProfileMenu` | Sobre `ActionSheet` con `header` de identidad. |
| Figura muscular | `MuscleFigure` | Busto orgánico. Fallback cuando el ejercicio no tiene patrón de movimiento. El músculo solo respira desde `size` 80: en listas queda quieto (batería). |
| Punto «en curso» | `LiveDot` | El único punto que late: tarjeta del panel, entreno de otro dispositivo y pantalla de entreno. Solo anima la opacidad. |
| Miniatura de ejercicio | `ExerciseThumb` | Pose fija de `MovementFigure` sobre `--figure-stage`, o busto si no hay patrón. Filas de biblioteca (48) y selector (44). Se dibuja al acercarse a la vista (`whenNear`); las listas largas se pintan por grupos (`inSteps`). |
| Figura en movimiento | `MovementFigure` | Perfil orgánico que hace el ejercicio ([DR-0041](../../../decisions/DR-0041-animated-movement-figures-and-library-upgrade.md)). `animate` en cabecera y Técnica; pose fija (`thumb`) en listas. Patrones y mapeo en `src/lib/movement.ts`; colores `--figure-*`. |
| Cabecera de ejercicio | `ExerciseHero` | Figura de fondo + «Técnica ›». `inset` bajo una barra superior. `onreplace` añade «Reemplazar» junto a «Técnica» (solo en el entreno, mientras quedan series). También es el título del progreso de un ejercicio. |
| Elegir ejercicio | `ExercisePicker` | Los que ya están en la lista se ven como tales y no se eligen (`present`). Al reemplazar (`insteadOf`) abre con «Los más parecidos» (`similar-exercises.ts`). En un entreno se usa `WorkoutExercisePicker`, que añade o reemplaza solo en esa sesión. |
| Técnica | `TechniqueSheet` | Lo abre `ExerciseHero`. |
| Ficha de ejercicio | `ExerciseInfo`, `ExerciseScreen` | |
| Filas de series | `SetRows` | `mode="log"` (check) o `"plan"` (quitar); mismo aspecto. `SetPlanEditor` lo envuelve para rutinas. `timed`: la celda de reps es un reloj (`clock`/`parseClock`, `src/lib/timed.ts`); `unweighted`: sin celda de peso (plan de cardio); `distance="km"`: en esa celda va la distancia, opcional (`src/lib/distance.ts`). |
| Línea de tiempo en marcha | `TimerLine` | Descanso (`RestCountdown`, se vacía) y cronómetro de serie (`setClock`, se llena; `ember` al llegar a lo previsto). Con texto grande los botones bajan a otra línea. |
| Subir de peso, repeticiones o tiempo | `.stepup` en la pantalla del ejercicio, reglas en `src/lib/progression.ts` | Sobre las series, solo si la última vez se completaron todas ([DR-0021](../../../decisions/DR-0021-progression-engine.md)). Sin peso que subir, ofrece una repetición más o cinco segundos más. Se ofrece, nunca se aplica sola; se va con la primera serie hecha. |
| Discos por lado | `PlateLine` | Bajo las series con barra ([DR-0045](../../../decisions/DR-0045-plates-per-side.md)): dibujo del extremo, discos y barra; al tocar, `Dropdown` de barras. |
| Últimas sesiones | `RecentSessions` | Única vista del historial reciente; enlaza al progreso. |
| Récords | `RecordsList` | Mejor serie de cada ejercicio ([DR-0020](../../../decisions/DR-0020-personal-records.md)), en Progreso. Cinco y «Ver los N». «Nuevo» solo si supera una marca anterior en los últimos 7 días. |
| Progreso por sesión | `SessionBars` | Solo en la pantalla de progreso. Escribe solo las etiquetas que caben (`labelStep`). `format` escribe valores que no son un número (tiempo). |
| Fila de ejercicio | `ExerciseRow` | `inset` dentro de una lista agrupada. En el resumen, las series iguales seguidas van en una ficha con su cuenta (`10 × 32,5 kg · 3 series`); un récord va solo. Series unilaterales: `I 10 / D 8 × 20 kg`, o `· por lado` si los lados coinciden. |
| Fila de historial | `WorkoutHistoryRow` | |
| Tipos de serie contados | `SetKinds` | Insignia y número de calentamientos, dropsets y series al fallo; historial y filas de la rutina. |
| Músculos objetivo | `MuscleCoverage` | |
| Lista ordenable | `SortableRows` | `grouped` para el aspecto `.list`. |
| Comando de voz | `WorkoutVoiceAssistant` | Hoja del entreno ([DR-0048](../../../decisions/DR-0048-voice-commands-with-tinyasr.md)): escucha al abrirse, muestra lo que hará y solo lo hace al tocar «Aplicar». El micrófono está junto a la acción fija del ejercicio y en la cabecera del entreno; en inglés no sale (`understandsVoice`). |
| Descanso | `RestCountdown` | Inline o tarjeta, mismo aspecto. |
| Semana | `WeekSheet` | |
