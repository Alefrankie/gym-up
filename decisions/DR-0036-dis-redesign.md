---
id: DR-0036
title: Redesign workout surfaces within the established Gym Up art direction
status: proposed
tier: 1
date: 2026-11-28
owner: "@alefrank"
deciders: ["@alefrank"]
scope: local
reversibility: easy
risk_flags: []
depends_on: [DR-0035]
links:
  code: [apps/app/src/routes/, apps/app/src/lib/components/]
validation:
  criteria:
    - Compare two compositions for key screens while preserving the accepted visual identity.
    - Target reps and previous load are readable together during set logging.
    - Validate UI details and DIS corrections with representative states in the local browser and device-specific behavior on Android.
---

# Redesign workout surfaces within the established Gym Up art direction

Expand the DIS corrections plan to include screen composition and visual
execution. Establish the patterns in shared controls and the active workout
flow before applying them across other routes. Keep the existing visual identity,
offline behavior, backend contracts, and data semantics.

## Log

- 2026-11-28: Owner chose compositions for set logging (B without references + set-type menu), routine (A, up next) and home (B, week card); implemented and checked in the local browser. Not merged; Android checks pending.
