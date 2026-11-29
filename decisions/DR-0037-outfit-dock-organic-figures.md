---
id: DR-0037
title: Adopt Outfit type, an icon-only floating dock and organic muscle figures across the app
status: proposed
tier: 1
date: 2026-11-28
owner: "@alefrank"
deciders: ["@alefrank"]
scope: local
reversibility: easy
risk_flags: []
depends_on: [DR-0036]
links:
  code: [apps/app/src/app.css, apps/app/src/lib/components/AppNav.svelte, apps/app/src/lib/components/MuscleFigure.svelte, apps/app/src/routes/]
validation:
  criteria:
    - The owner reviewed the redesigned flow (home, routine in progress, exercise, set-type menu) in the Traycer canvas "Flujo rediseñado" and chose Tablero home, Outfit, dock A and anatomy A.
    - The redesigned flow ships first and is checked in the local browser and on the owner's Android phone before other screens follow.
    - Every other screen is aligned to the same type, colour roles, dock and figures, with no screen left on the old look.
    - Icon-only dock items keep accessible names, a 44 px target and a visible active state.
---

# Adopt Outfit type, an icon-only floating dock and organic muscle figures across the app

The owner found the app flat and robotic: Inter and Barlow Condensed felt heavy and
mechanical, the bottom bar plain, and the block-shaped muscle figures toy-like.
Compared in the canvas, they chose:

- Outfit (sans, no serifs) for text and numerals, self-hosted.
- A floating dock with icons only (no labels); the active item is filled in fire orange.
- Organic muscle figures with a glow on the worked group instead of rectangles.
- Warm charcoal surfaces, fire orange kept for action and "now", burnt tones for done,
  amber for streaks and volume.
- The Tablero home layout.

Order: the workout flow first (home, routine in progress, exercise, set-type menu), then
the rest of the app in the same direction. Backend contracts, offline sync and data stay
as they are. Reverting means restoring the previous tokens and components.
