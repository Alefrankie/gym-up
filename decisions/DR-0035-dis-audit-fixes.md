---
id: DR-0035
title: Fix design audit findings through shared UI behavior
status: proposed
tier: 1
date: 2026-11-28
owner: "@alefrank"
deciders: ["@alefrank"]
scope: local
reversibility: easy
risk_flags: []
depends_on: [DR-0025, DR-0027]
links:
  code: [apps/app/src/lib/components/, apps/app/src/routes/]
validation:
  criteria:
    - Shared controls are verified in their consumers before route-specific adoption.
    - Start, log, finish, and offline synchronization continue to work.
    - Audit findings have evidence from the build containing the correction.
---

# Fix design audit findings through shared UI behavior

Extend existing Svelte controls for focus, motion, pending states, destructive
confirmations, and row actions. Validate the shared patterns in the live workout
flow before rolling them out to the remaining routes. Verify routine UI changes
with the local Vite browser and check device-specific behavior on Android.
Keep each batch independently reversible. Preserve existing permissions, backend
contracts and persisted data. Use local test state for mutating scenarios.

## Log

- 2026-11-28: Shared patterns applied (focus, confirm dialog, busy controls, skeletons, view transitions) and checked in the local browser; evidence per route in the Traycer artifact "Inventario de componentes de Gym Up". Not merged; Android checks pending. Status stays proposed until a human accepts it.
