---
id: DR-0045
title: "A barbell exercise shows the plates to load on each side"
status: proposed
tier: 1
date: 2026-12-24
owner: "@alefrank"
deciders: ["@alefrank"]
scope: local
reversibility: easy
risk_flags: []
depends_on: [DR-0006, DR-0025]
links:
  code:
    - "apps/app/src/lib/plates.ts"
    - "apps/app/src/lib/components/PlateLine.svelte"
validation:
  criteria:
    - "The plates of both sides, the bar and what is reported missing always add up to the weight of the set"
    - "It works with no signal and adds no tap to logging a set"
    - "Another bar can be picked and is remembered for that exercise on the device"
---

# DR-0045 · Plates per side

## Context

Between sets people work out in their head which plates make the weight on the screen. The app already knows the
weight of the next set and that the exercise uses a barbell.

## Decision

- Under the sets of a barbell exercise, one line says the plates of each side for the next set to do, with the end of
  the bar drawn. It hides with no weight typed and when every set is done.
- The logged weight is taken as the total, bar included.
- Plates: 20, 15, 10, 5, 2.5 and 1.25 kg, or 45, 35, 25, 10, 5 and 2.5 lbs. There is no 25 kg plate: not every gym
  has it and 20 kg ones are always there. What plates cannot reach is said ("1 kg short"), never rounded.
- The bar is 20 kg (45 lbs) until another is picked; the choice is kept per exercise on the device, not in the account.

## Consequences

- Someone who logs only the plates, without the bar, reads a line that does not fit them.
- The list of plates is fixed. A gym with other plates would need a setting, left out until someone asks.

## Log

- 2026-12-24: Built and shipped during the improvement loop, where the owner asked for new proposals. Waiting for the
  owner to accept it; removing it is deleting one component and its line on the exercise screen.
