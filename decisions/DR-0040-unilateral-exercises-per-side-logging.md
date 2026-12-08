---
id: DR-0040
title: "Unilateral exercises with per-side set logging"
status: accepted
tier: 3
date: 2026-12-08
owner: "@alefrank"
deciders: ["@alefrank"]
decided_by: "@alefrank"

scope: system
reversibility: costly
risk_flags: []

depends_on: [DR-0017, DR-0033]
supersedes: []
superseded_by: null
conflicts_with: []

links:
  code:
    - "apps/api/db/migrations/0030_unilateral.sql"
    - "apps/api/db/catalog-unilateral.ts"
    - "apps/api/src/lib/contexts/workout-tracking/application/log-set.use-case.ts"
    - "apps/app/src/lib/offline/workout-view.svelte.ts"
    - "apps/app/src/routes/workout/[id]/[exercise]/+page.svelte"
  issues: []
  prs: []

validation:
  criteria:
    - "Every system exercise worked one arm or one leg at a time is flagged unilateral in the catalog"
    - "Logging a set of a unilateral exercise takes the same taps as today when both sides match"
    - "A set with different reps per side shows both numbers in the workout, history and share card"
    - "Volume of a unilateral set counts both sides; volume of every set logged before this change is unchanged"
    - "Sets logged offline with per-side reps sync without loss"
  review_by: 2027-03-08
  evidence: []
  validated_on: null

tags: [exercise-library, workout-tracking, schema]
---

# DR-0040 · Unilateral exercises with per-side set logging

## Context

The catalog ([DR-0017](./DR-0017-exercise-catalog.md)) has no notion of an exercise worked one side at a
time. Ten "Single Arm …" rows and a few "Single Leg …" rows exist in `apps/api/db/catalog-extra.ts`, but
only as names; "unilateral" is just a Spanish search alias in `packages/contracts/src/exercise-names.ts`.

A set in `workout_entries` stores one `reps` value. For a one-arm row the lifter cannot record that the
left arm did 10 and the right 8, and volume counts the set as if it were one side only. The owner reported
(2026-12-08) that the list lacks one-hand exercises and asked for per-side logging.

## Decision

1. **Exercise flag.** Migration `0030` adds `exercises.is_unilateral` (integer boolean, default 0). The
   catalog gains `unilateral?: true`; `gen-seed-sql.ts` and a top-up seed set it for system exercises.
   Custom exercises get a toggle in `ExerciseForm.svelte`. The contracts DTO gains `isUnilateral`.
2. **Per-side reps.** The same migration adds `workout_entries.reps_right` (nullable integer).
   - For a unilateral exercise, `reps` holds the left side and `reps_right` the right side.
   - New sets of a unilateral exercise always store `reps_right`. The input shows one reps field marked
     "per side"; a "L / R" toggle splits it into two fields. When not split, `reps_right = reps`.
   - `reps_right IS NULL` means a bilateral set or a set logged before this change.
3. **Metrics.**
   - Volume of a set = `weight × (reps + COALESCE(reps_right, 0))` when `reps_right` is set, else
     `weight × reps` as today. Old rows keep their volume.
   - Estimated 1RM and rep PRs use the weaker side: `MIN(reps, reps_right)`.
4. **Display.** Equal sides show `10 × 20 kg · per side`; unequal sides show `L 10 / R 8 × 20 kg`.
   History, previous-set hints, share card and CSV export follow the same rule.
5. **Offline.** The set command payload in the outbox gains optional `repsRight`; the API accepts its
   absence, so already-installed apps keep working.

## Alternatives considered

- **One row per side (`side` column, left/right).** Rejected: doubles set rows, breaks `set_number`
  semantics and every "sets per exercise" count, and collides with drop-set grouping (DR-0033).
- **Flag only, no per-side logging.** Rejected by the owner (2026-12-08).
- **Store the total reps of both sides in `reps`.** Rejected: loses the side imbalance, which is the reason
  to log per side, and makes e1RM wrong.

## Consequences

- Two nullable/defaulted columns: additive migration, no backfill. Old clients that ignore `repsRight`
  still log valid (bilateral-looking) sets.
- Reverting needs code removal only; the columns can stay unused. Removing them later is a D1 table
  rebuild, hence `costly`.
- Weekly volume charts rise for users who train unilateral movements, from the change date on. The
  stats screen does not annotate this.

## Open questions

1. Should the dashboard surface a side imbalance (e.g. right side under 90 % of left for 3 sessions)?
   Out of scope here.

## Log

- **2026-12-08** — proposed by Claude after the owner chose "flag + per-side logging" in session.
- **2026-12-08** — accepted by @alefrank in session. Build order changed: DR-0041's animated figures go
  first, after the owner validates their style on a canvas.
- **2026-12-08** — phase 1 built on branch `feat/unilateral-per-side` (uncommitted):
  - Migration `0030_unilateral.sql` adds both columns and backfills 36 catalog exercises. The list is the same
    as `db/catalog-unilateral.ts`, and a test keeps the two in sync.
  - Contracts and `LogSetUseCase`: an older client's edit keeps an existing split and otherwise follows
    `reps`; bilateral exercises store null; the right side accepts 0..100.
  - Volume in history, community and progress counts both sides; records use the weaker side.
  - The custom-exercise form has a "one arm or one leg" toggle.
  - The workout screen has a "Split sides" button that turns the reps column into left and right boxes. It
    stays on while any set's sides differ.
  - Decision point 4 needed no change for share or CSV: the share text only carries total volume, and there is
    no CSV export.
  - Verified on the local API and app: a 10/8 set from the server shows split, and an edited right side (7)
    reached the server through the outbox.
