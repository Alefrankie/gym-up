---
id: DR-0025
title: "Offline-First Live Workout — IndexedDB Outbox, Idempotent Sync"
status: implemented
tier: 3
date: 2026-10-01
owner: "@alefrank"
deciders: ["@alefrank"]
decided_by: human

scope: system
reversibility: costly
risk_flags: [data]

depends_on: []
supersedes: []
superseded_by: null
conflicts_with: []

links:
  code:
    - "apps/app/src/lib/offline/"
  issues: []
  prs: []

validation:
  criteria:
    - "A full workout can be logged with the network off and syncs without loss"
    - "Create endpoints are idempotent upserts by client-generated id"
  review_by: 2027-02-04
  evidence: []
  validated_on: null

tags: []
legacy_id: ADR-025
---
# DR-0025 · Offline-First Live Workout — IndexedDB Outbox, Idempotent Sync

## Legacy status

Accepted. Implements PI-007.

**Amended 2026-10-29 by [ADR-027](./DR-0027-mobile-architecture-nestjs-sveltekit-tauri.md) section 5 and the implementation of Phase 4 of the [mobile migration plan](../docs/planning/mobile-migration-plan.md).** The original decision assumed an Astro web app with a hand-written service worker and a PWA manifest. The app is now a static SvelteKit SPA bundled into a Tauri build, so the **service worker and the manifest are dropped** and the outbox, client ids, idempotent upserts and sync loop are kept and built. What changed is marked below; sections 3 to 6 keep their decisions.

| Piece | Original | Now |
|-------|----------|-----|
| App shell | Service worker precache | Not needed: the SPA is bundled in the Tauri app |
| Cached reads | Service worker runtime caching of GET responses | Read-through cache in IndexedDB (`cache:<path>`) |
| Outbox, client ids, idempotent upserts, sync loop | Specified | **Implemented** (core commands) |
| `updated_at` last-write-wins and tombstones | Specified | **Deferred** (section 5) |
| Playwright offline test | Specified | Not yet automated; checked manually in a browser, see Verification |

## Context

Gyms often have no signal (basements). Hevy works fully offline during a workout and syncs later. Our live workout ([ADR-015](./DR-0015-live-workout-react-island.md)) funnels every mutation through an outbox.

## Decision

### 1. Scope

Offline is guaranteed for: **an already-started live workout** (log and edit sets, timers, finish), **starting a workout from the last downloaded routine**, and **reading the last-cached screens** (today's routine, history, progress, family, nutrition and the current user). Photos, the AI analysis and settings need the network and say so. Phase 2 adds the remaining workout edits (add, remove and reorder exercises, delete a set) as outbox commands with their stories.

### 2. Shell and cached reads (amended)

- There is **no service worker and no manifest**. The Tauri build bundles the SPA, so the shell is always available; the web build is a convenience and needs the network on first load.
- GET responses are cached by `apps/app/src/lib/offline/cache.ts`: network first (10 s timeout), and when the request fails for lack of signal (`NetworkError`) the last good copy from IndexedDB is returned and flagged as stale. A 4xx or 5xx is never replaced by cached data.
- After a successful sync the workout caches are invalidated so the next read refetches.

### 3. Client-generated IDs

Every entity created on the client (workouts, sets, meals, photos; `workout_exercises` with Phase 2) gets its UUID from `crypto.randomUUID()` on the client. Create endpoints are **idempotent upserts by id**, so replaying a command is always safe. Implemented: `POST /workouts` (also resumes the workout already stored for that id), `PUT /workouts/:id/sets` (a set is also unique by `exerciseId` + `setNumber`), `POST /nutrition/entries` and `PUT /photos/:id`.

### 4. Outbox (implemented)

- IndexedDB database `gymup`, stores `outbox` (`{ seq, command, createdAt, attempts, nextAttemptAt }`), `failed` (rejected commands with the server's message and status) and `kv` (cache entries, workout snapshots and the `active-workout` pointer).
- Implemented commands: `start-workout`, `upsert-set`, `finish-workout`. Planned with their stories: `add-exercise`, `update-exercise`, `remove-exercise`, `reorder-exercises`, `delete-set`, `discard-workout`.
- The sync loop (`sync.svelte.ts`) drains in `seq` order, **one command at a time**, on app start, on the `online` event, on return to the foreground, after every enqueue, and every 15 s while something is pending. Only one drain runs at a time.
- Outcomes per command: success removes it; **network errors, 5xx, 408 and 429** keep it and delay the next try with exponential backoff (1 s, 2 s, 4 s ... capped at 5 minutes), without skipping ahead of older commands; **401** pauses draining without counting an attempt, so the queue survives a re-login; **any other 4xx** moves it to `failed` and draining continues. The UI shows the pending count, an offline state and the failed commands with **Retry** and **Discard** (`SyncBanner.svelte`).
- **Coalescing:** a new `upsert-set` for a set that already has a pending command replaces it in place, keeping its position before a later `finish-workout`.
- **Id remapping:** the API keeps one workout per user per day. If the server answers `start-workout` with a different workout id, the engine rewrites the workout id of the queued commands, moves the local snapshot and sends the user to the server's workout.
- **Local-first snapshot:** the open workout (exercises, set rows with their ids, unit, status) is written to `session:<id>` on every action, so a reload or a killed app restores it without the network. Merging server data never overwrites a set that still has a pending command.
- **Sign-out** warns about unsent changes and then clears the outbox, the cache and the snapshots, so another account never receives this user's commands.

### 5. Conflict rule (deferred)

The only realistic conflict is the same workout edited on two devices. The decided rule stands: **last-write-wins per row by `updated_at`** set by the client, the server ignoring an older upsert, and deletes tombstoned for 30 days (`deleted_at`) so a stale upsert cannot resurrect a row. **It is not implemented yet.** Today a workout is edited from one device at a time, replays are safe by the natural key, and a conflicting start is resolved by the id remapping above. Implement it with the first story that edits an existing workout from a second device or adds `delete-set`, because deletes are what need tombstones.

### 6. Starting offline

`start-workout` offline uses the last downloaded `GET /workouts/today` payload (routine exercises and target sets), stored in the cache at the last online dashboard load. The workout exists on the device immediately and the command reaches the server when there is signal. Previous values and suggestions come from the same payload, so they may be one session stale and are labelled "Sugerencia sin conexión" when Phase 2 adds them.

## Rationale

- An outbox with idempotent upserts is the simplest offline-sync model that cannot duplicate data.
- Dropping the service worker removes the stale-shell failure mode and a second caching layer; the cache is plain data in IndexedDB that the app controls.
- Coalescing, backoff and the failed store keep a flaky gym connection from turning into lost or duplicated sets.

## Trade-offs

- **Pro:** Works in basements; no data loss on reload or when the app is killed.
- **Pro:** No service-worker upgrade problems.
- **Con:** The web build is not installable as a PWA and does not load without the network the first time. Accepted: the product is the Android app.
- **Con:** Until section 5 is implemented, two devices editing the same workout offline are not reconciled.

## Consequences

- Endpoints return `200` or `201` for replays and never an error for duplicates; ownership violations return `403` or `404`.
- Tests: 12 unit tests of the outbox with `fake-indexeddb` (order, backoff, 5xx, 4xx, 401, coalescing, remap, no concurrent drains, retry and discard); API end-to-end tests for idempotent start and set upserts.
- Phase 2 stories that add commands extend `Command` in `apps/app/src/lib/offline/outbox.ts` and the sender, and add the matching idempotent endpoint.

## Validation

Checked in a real browser against the deployed API (2026-10-29): with the network simulated as down, a workout was started, two sets were logged and the workout was finished; the outbox held `start-workout`, `upsert-set`, `upsert-set`, `finish-workout`; on reconnect it drained in order with 0 failures and the server ended with the workout completed and exactly those two sets. An automated Playwright version of this check is still to be written (the original plan for story 12.3).

## Referenced by

- [workout-tracking PRD](../docs/prd/features/workout-tracking.md) (NFR-WT-P2-01..03)
- [system.md](../docs/architecture/system.md) (Offline)
- [mobile migration plan](../docs/planning/mobile-migration-plan.md) (Phase 4)

## Log

- 2026-10-01 accepted as ADR-025 (legacy record)
- 2026-10-29 amended (legacy `amended` field)
- 2026-11-04 migrated to DDE from docs/architecture/decisions/025-offline-live-workout.md; status mapped to the code as of today: implemented. Tier computed from reversibility x scope (+ risk overrides). Deciders inferred from repo ownership.
- 2026-11-04 validation.criteria derived from the Decision text at migration; no evidence recorded yet. review_by 2027-02-04 set at migration as a placeholder deadline.
- 2026-11-04 note: Legacy frontmatter had `amended: 2026-10-29`: amended by DR-0027 section 5 (no service worker or manifest; outbox, client ids, idempotent upserts and sync loop implemented; LWW and tombstones deferred). Kept as one record because the core decision stands.
- 2026-12-24 note: two gaps in the replay rule closed. (1) Removing a set or a drop now sends the later ones in their new place and then removes the last position; the old command ("remove number n and shift") removed one more set when only the answer was lost and it was sent again. (2) A command corrected or dropped while it is being sent is no longer deleted or restored by the outcome of the old one. Evidence: outbox.test.ts, workout-remove-set.test.ts, and a run against the local API with the answers lost. App versions installed earlier still send the old form.
- 2026-12-24 note: recipes, programs and set removals are now written with one D1 `batch` (all or nothing) instead of a sequence of statements. The sequence was not safe: a recipe with 15 or more ingredients went over the 100 parameters D1 accepts per statement, after the old ingredients and steps had been deleted. The test database now enforces that limit. Code: apps/api/src/lib/db/write.ts.
- 2026-12-24 note: the queue is now in order within a lane, not as a whole. All workouts share one lane; each supplement and each favorite has its own. After a plain 500 only that lane waits, so a favorite the server cannot take no longer holds back a workout. No signal, 401, 408, 429 and 502-504 still stop everything. Code: apps/app/src/lib/offline/outbox.ts.
- 2026-12-25 note: saving and deleting a meal now go through the queue too (`log-meal`, `delete-meal`), one lane per meal. The meal carries the time it was eaten by the phone's clock (`loggedAt`); the API uses its own clock when that time is in the future or older than 60 days. The photo analysis and the calorie goal still need the network. Code: apps/app/src/routes/nutrition/+page.svelte, apps/api/src/lib/contexts/nutrition/application/log-meal.use-case.ts.
- 2026-12-25 note: a saved meal can be corrected, with no signal too (`edit-meal`, same lane as the meal). `PUT /nutrition/entries/:id` replaces the figures and foods; the photo stays, and so does the moment it was eaten unless a possible one is given. The last correction to arrive wins. Code: apps/app/src/lib/meal-log.ts, apps/api/src/nest/nutrition/nutrition.controller.ts.
- 2026-12-25 note: the calorie goal goes through the queue too (`calorie-goal`, only the last one is sent). In the food section only the photo analysis, recipe likes and ratings, and writing recipes still need the network.
