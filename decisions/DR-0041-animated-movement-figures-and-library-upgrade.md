---
id: DR-0041
title: "Animated movement figures, catalog expansion and grouped exercise list"
status: accepted
tier: 1
date: 2026-12-08
owner: "@alefrank"
deciders: ["@alefrank"]
decided_by: "@alefrank"

scope: local
reversibility: easy
risk_flags: []

depends_on: [DR-0017, DR-0037, DR-0040]
supersedes: []
superseded_by: null
conflicts_with: []

links:
  code:
    - "apps/app/src/lib/movement.ts"
    - "apps/app/src/lib/components/MovementFigure.svelte"
    - "apps/app/src/lib/components/ExerciseHero.svelte"
    - "apps/app/src/lib/components/TechniqueSheet.svelte"
  issues: []
  prs: []

validation:
  criteria:
    - "Every system exercise maps to a movement pattern, and its figure performs that movement"
    - "With reduced motion on, figures show a still end pose and never animate"
    - "Every system exercise has Spanish instructions"
    - "The library and picker show exercises grouped by primary muscle, with recent and favourite exercises first in the picker"
    - "Scrolling the full library on the owner's Android phone stays smooth (no visible jank)"
  review_by: 2027-03-08
  evidence: []
  validated_on: null

tags: [exercise-library, ui, motion]
---

# DR-0041 · Animated movement figures, catalog expansion and grouped exercise list

## Context

The owner reported (2026-12-08) that the exercise list is basic, the "animations" are not right, and
exercises are missing.

- `MuscleFigure.svelte` draws one static organic figure (DR-0037) and pulses the worked muscle. Every
  exercise of the same muscle looks identical; nothing shows the movement.
- 367 system exercises; 256 of them (`catalog-extra.ts`) have no instructions.
- Library and picker are flat lists. The picker caps at 80 results and has no recents or favourites.
- Missing families: gym machines (plate-loaded and selectorized variants), unilateral variants
  ([DR-0040](./DR-0040-unilateral-exercises-per-side-logging.md)), cable variants, and mobility /
  stretching.

DR-0017 §4 and `PRODUCT.md` exclude hosted video. This record keeps that: no hosted media.

## Decision

1. **Movement patterns.** A new `movement` field on the catalog entry (not stored in D1; derived in the
   app from a contracts map keyed by exercise name, with a fallback per primary muscle) assigns one of about
   16 patterns: horizontal press, vertical press, fly, row, vertical pull, curl, triceps extension, lateral
   raise, squat, hinge, lunge, hip thrust, leg extension/curl, calf raise, crunch/rotation, carry/hold.
   Variables per exercise: implement (barbell, dumbbell, cable, machine, body), body position (standing,
   seated, lying, incline) and side (bilateral, left).
2. **Animated figure.** `MuscleFigure.svelte` gains a pose mode: joint angles per pattern keyframe,
   interpolated with CSS/SVG transforms on the existing organic limb shapes. Implement drawn as simple
   shapes. Loop ~2.4 s, eased concentric/eccentric. `prefers-reduced-motion` shows the end pose only.
   List rows use a still pose; the hero and technique sheet animate.
3. **Catalog.** Add about 80 exercises across the four missing families, all with Spanish and Portuguese
   names and Spanish instructions. Write Spanish instructions for the 256 extras. Top-up seed SQL for
   existing databases, applied by the release pipeline.
4. **List.**
   - Library and picker group by primary muscle with sticky headers; the 80 cap becomes a windowed list.
   - Picker opens on "Recent" (last 10 used) and "Favourites" (star on the detail page, stored per user).
   - Rows show the still pose, equipment badge and a "unilateral" badge.
   - Favourites need a `user_favourite_exercises` table (migration with DR-0040's `0030` or `0031`).

## Alternatives considered

- **free-exercise-db photos (two frames).** Rejected by the owner: hosting, partial coverage, and conflicts
  with DR-0017 §4.
- **Lottie or GIF per exercise.** Rejected: no free source covers the catalog with a consistent style.
- **Keep the static figure, improve the pulse.** Rejected: does not show the movement, which is the
  complaint.

## Consequences

- Pose keyframes are hand-tuned data; ~16 patterns × variants must look right on a phone.
- The app bundle grows by the pose data and instruction text (estimate under 150 kB gzip). Verify.

## Log

- **2026-12-08** — proposed by Claude after the owner chose the SVG approach, all four list improvements
  and all four missing families in session.
- **2026-12-08** — accepted by @alefrank in session. The animated figures are built first; their style is
  validated on a canvas of 3–4 patterns before any app code changes.
- **2026-12-08** — owner approved the canvas style, asking for thicker limbs and more contrast in list
  thumbnails. First slice built (uncommitted): `movement.ts` (4 patterns: squat, horizontal press, one-arm row,
  curl; 22 catalog exercises mapped), `MovementFigure.svelte`, used animated in `ExerciseHero` and
  `TechniqueSheet`; unmapped exercises keep `MuscleFigure`. The pattern map lives in the app, not in contracts
  as §1 said: only the app needs it. List thumbnails come with the list work in §4.
- **2026-12-08** — owner approved six more patterns on the canvas (hinge, lunge, vertical press, vertical pull,
  lateral raise, triceps pushdown). Added to `movement.ts` with two-bone IK for planted feet, cable implements
  (bar and rope to a fixed pulley) and a front view for the lateral raise, the only frontal-plane movement.
  10 patterns now cover 42 catalog exercises (the first slice covered 20, not 22 as logged above); the rest
  keep the bust. Committed as `4759116` on `feat/animated-exercise-figures`.
- **2026-12-08** — phase 2 (catalog) built on `feat/unilateral-per-side`, uncommitted:
  - 81 new system exercises: 23 machines, 20 cable, 15 unilateral and 23 mobility drills. 37 carry the
    unilateral flag (DR-0040).
  - Mobility became a style collection (`mobility`) next to calisthenics, so the library filter reaches it.
  - Spanish instructions for the 246 extras that had none: every system exercise now has numbered steps.
  - Delivered to existing databases by generated migrations `0031_more_exercises.sql` (inserts only when the
    catalog is already seeded) and `0032_extra_instructions.sql` (fills only NULL instructions). The
    generator is `apps/api/scripts/gen-phase2-migrations.ts`, and tests fail if the sources and the files drift.
  - The text was drafted by agents and checked by script for names, format and length; the biomechanics was
    not reviewed by a person.
- **2026-12-08** — phase 3 (list) built on the same branch, uncommitted:
  - The library and the picker group exercises by primary muscle under sticky `SectionHeader`s; a search keeps
    one list ranked by relevance. The picker's 80-row cap is gone. Off-screen groups use
    `content-visibility: auto` instead of a windowed list.
  - Favourites: migration `0033_favorite_exercises.sql`, `PUT /exercises/:id/favorite` (idempotent, sent
    through the offline outbox), and a star `IconButton` on the exercise page.
  - Recents come from the caller's completed sets. The list and detail responses now carry `isFavorite` and
    `lastUsedAt`, so no extra request is needed.
  - With no filter, the picker opens on Favourites and Recent (last 10), then the muscle groups.
  - Rows show `ExerciseThumb`: the still pose when the exercise has a pattern, the bust otherwise, plus a
    "unilateral" mark.
- **2026-12-08** — third batch of patterns, on the owner's request to give more exercises a pose:
  - 17 new patterns: leg press, leg extension, seated leg curl, hip thrust, calf raise, push-up, pull-up,
    crunch, bent-over row, seated cable row, overhead extension, front raise, dip, incline press, goblet,
    front and bodyweight squat. The engine gained arm IK (hands held on a bar or the floor), a selectable bend
    direction for IK joints, a moving foot for the calf raise, slanted pads, and the roller, platform and bar
    pieces.
  - 27 patterns now cover 97 catalog exercises (previously 42). Every pose was checked start and end in a
    render of the real `scene()`; the owner did not review this batch on a canvas first.
  - Shipped in PR #24 (`v0.50.0`) and PR #25 (`v0.51.0`, migrations 0030–0033 applied by the release).
- **2026-12-08** — fourth batch on branch `feat/more-figure-variants`: Single Leg Press (the free leg rests on the
  seat), Lying Leg Curl (face down with roller), Glute Bridge and Barbell Glute Bridge, Decline Push Up (feet on
  a bench) and Seated Calf Raise. 33 patterns cover 103 exercises. Shipped in PR #26 (`v0.52.0`).
- **2026-12-09** — every exercise gets a figure, on the owner's request:
  - 41 more patterns live in `apps/app/src/lib/movement-patterns/` (upper, core, lower, cardio), one file per
    area. Agents drafted the poses with a render of the real `scene()`, and the lead reviewed all of them.
  - `movementFor(name, { primary, equipment })` now resolves in three steps: the hand-checked map (103
    exercises), then ordered name rules (344), then the pattern of the primary muscle (3).
  - The implement comes from the equipment, and a cable on a pattern without a pulley draws nothing.
  - A test in `apps/api/tests/db/catalog.test.ts` fails if any system exercise is left without a figure.
    Custom exercises resolve the same way.
  - Weakest reads, limited by the side view: the chest fly, the Russian twist, and side bends, which fall back
    to the crunch. Shipped in PR #28 (`v0.53.0`).
- **2026-12-09** — the three weak reads move to the front view, which now supports a sideways lean of the upper
  body (`tilt`), seated legs, joined hands by IK, and chest or obliques as the worked muscle:
  - Every fly, crossover and the pec deck use `chest_fly_front`: the arms close until the hands cross in front of
    the body.
  - The Russian twist is seated with the knees up: the torso leans side to side and the joined hands touch down
    beside each hip.
  - Side bends get their own `side_bend` pattern: a weight in one hand, the torso bending toward it.
  - The lateral raise renders as before; the side-view chest fly is removed.
