---
id: DR-0047
title: "Each week is measured with the goal it had"
status: implemented
tier: 1
date: 2026-12-24
owner: "@alefrank"
deciders: ["@alefrank"]
decided_by: "@alefrank"
scope: local
reversibility: easy
risk_flags: []
depends_on: [DR-0044]
links:
  code:
    - "apps/api/src/lib/contexts/progress/infrastructure/sqlite/sqlite-progress.repository.ts"
    - "apps/api/src/lib/contexts/progress/application/keep-week-goal.use-case.ts"
    - "apps/api/db/migrations/0037_week_goals.sql"
    - "apps/api/tests/nest/progress-family.e2e.test.ts"
validation:
  criteria:
    - "Adding a fifth day to a four-day plan keeps the streak of the past weeks"
    - "The current week is measured with the new goal"
    - "An account that never changed its goal sees the same streak as before"
---

# DR-0047 · Each week is measured with the goal it had

## Context

[DR-0044](./DR-0044-weekly-streak.md) measures every past week with today's goal, because old goals are not stored.
In a simulated use, a person who trained four days a week for more than five weeks added a fifth day to the plan and
the streak went to 0. Asking more of yourself erased what was done.

## Decision

Store the goal when it changes, in a new table `week_goals` keyed by `(user_id, from_week)`.

- `from_week` is the Monday of the change, on the person's calendar. A week uses the latest goal at or before it.
- The first change also stores the previous goal for all earlier weeks.
- Saving, activating or archiving a program is what can change the goal; reading the streak writes nothing.
- The rest of DR-0044 stays: Monday to Sunday, the current week never breaks the streak, frozen days count.

## Alternatives considered

- **Keep today's goal for every week.** Simplest, and what happens now; it punishes raising the goal and rewards
  lowering it.
- **Count any week with one workout.** No storage, but the streak stops saying that the plan was followed.

## Consequences

- One added table and migration; nothing existing changes shape. Undoing it is to stop reading the table.
- Goals changed before this ships stay unknown: those weeks keep being measured with the first goal stored.

## Log

- 2026-12-24: Proposed during the improvement loop. Not built.
- 2026-12-25: Accepted by @alefrank ("Acepto DR-0047: guarda la meta de cada semana").
- 2026-12-25: Built. A first plan stores nothing, because there was no goal to keep; a stretch without a plan is stored as one day, as DR-0044 already measured it. The three criteria are covered by tests; not yet checked with a real account.
