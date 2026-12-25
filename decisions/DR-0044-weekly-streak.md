---
id: DR-0044
title: "The streak shown counts weeks that reached the training goal"
status: accepted
tier: 1
date: 2026-12-24
owner: "@alefrank"
deciders: ["@alefrank"]
decided_by: "@alefrank"
scope: local
reversibility: easy
risk_flags: []
depends_on: [DR-0031, DR-0032]
links:
  code:
    - "apps/api/src/lib/contexts/progress/infrastructure/sqlite/sqlite-progress.repository.ts"
    - "packages/contracts/src/progress.ts"
    - "apps/app/src/routes/progress/+page.svelte"
validation:
  criteria:
    - "With a program without weekdays, training its number of routines each week keeps the streak, whichever the days"
    - "The current week never breaks the streak before it ends"
    - "A frozen day counts as one of the week's days"
    - "A program without weekdays never offers to freeze a day"
---

# DR-0044 · The streak shown counts weeks

## Context

The streak counts planned training days in a row ([DR-0032](./DR-0032-streak-freeze.md)). A program whose routines
have no weekday has no planned rest days, so every day off broke it: four workouts a week for five weeks showed
"0 days", and the app offered to freeze an ordinary day off.

## Decision

- The streak on the Progress screen is the number of Monday-to-Sunday weeks in a row that reached the goal.
- The goal is the active program's planned weekdays, or its number of routines when it has none. Without a program,
  one workout keeps the week.
- The current week counts once it reaches the goal; until then it neither adds nor breaks.
- A frozen day counts as one of the week's training days.
- Freezing a day is only offered when the program has weekdays or there is no program.
- The API still returns the streak in days (`current`) for installed app versions.

## Consequences

- The goal is today's: changing program measures past weeks with the new goal, because old goals are not stored.
- Weeks follow UTC days, like the rest of the streak code.

## Log

- 2026-12-24: Proposed during the improvement loop and accepted by the owner in the conversation.
- 2026-12-25: Past weeks are now measured with the goal they had, not today's ([DR-0047](./DR-0047-weekly-goal-history.md)).
