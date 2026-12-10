---
decision: DR-0037
accepted: 2026-11-29
components: components.md
---

# Dirección visual · Gym Up

Contexto: [PRODUCT.md](../PRODUCT.md), con intención de producto en [PRODUCT.md raíz](../../../PRODUCT.md). Decisión de origen: [DR-0037](../../../decisions/DR-0037-outfit-dock-organic-figures.md), que extiende [DR-0036](../../../decisions/DR-0036-dis-redesign.md).

Aceptada por el propietario: «Tablero» premium sobre carbón cálido.

- Tipografía Outfit, cálida y sin serifas. Números grandes en tabular, unidades pequeñas y apagadas.
- Acento por tema (Fuego por defecto; Azul, Lima, Violeta) para acción y «ahora». Ámbar (`--ember`) solo para datos y récords. Los estados hecho, activo y pendiente usan la familia del acento, diferenciados por luminosidad.
- Dock flotante solo con iconos. Sin botón de atrás donde existe el gesto nativo.
- Figuras musculares orgánicas tipo busto «gordito», como fondo de la cabecera del ejercicio.
- Listas de elementos hermanos agrupadas en un contenedor con separadores finos. Una sola acción principal por pantalla, en la barra fija inferior compartida.
- Avisos en isla arriba; lo pasajero se va solo con una línea de tiempo.
- Vida: transiciones entre pantallas, conteos animados, confeti en logros, siempre con movimiento reducido respetado.

Componentes validados: [components.md](components.md). Reutilizarlos siempre; no crear variantes locales.

## Sub-decisiones

- Figuras de ejercicio ([DR-0041](../../../decisions/DR-0041-animated-movement-figures-and-library-upgrade.md)): vista de perfil que ejecuta el movimiento, misma piel orgánica y músculo trabajado en acento con halo que sube en la contracción. El busto queda como fallback.

## Preferencias confirmadas

- Las figuras de ejercicio muestran el movimiento real, no solo el músculo (2026-12-08).
- Estilo de figura en movimiento validado en canvas: perfil orgánico grueso, implemento simple, extremidades lejanas más oscuras (2026-12-08).
- Las miniaturas de lista llevan la pose fija con contraste suficiente sobre un fondo propio (2026-12-08).
- Los movimientos en el plano frontal (elevación lateral) se dibujan de frente; el resto de perfil. Las poleas son un cable recto a una polea fija, sin dibujar la máquina (2026-12-08).
- Las pantallas de entrada (login, registro) siguen la dirección «Editorial»: foto macro de hierro/barra en estudio fundida hacia carbón cálido, marca flotante arriba a la izquierda, barra corta de acento y titular directo, campos oscuros abiertos sin tarjeta envolvente, errores inline con borde en rojo y CTA píldora ancho completo — limpio, sobrio y funcional, sin gimmicks ni figuras animadas (2026-12-09).
- Comenzar una rutina desde el plan abre la rutina en curso (`/workout/:id`), no su primer ejercicio (2026-12-10).

## Sub-decisiones (cont.)

- Selector de ejercicios: lista compacta con filtros visibles, densa, legible y táctil. No ocultar los filtros principales en un panel. Detalles y estados pendientes de shape.
