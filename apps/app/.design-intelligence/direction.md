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

- Selector de ejercicios: lista compacta con filtros visibles, densa, legible y táctil. No ocultar los filtros principales en un panel. Detalles y estados pendientes de shape.
