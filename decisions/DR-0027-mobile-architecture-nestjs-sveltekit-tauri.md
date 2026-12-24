---
id: DR-0027
title: "Mobile Architecture — NestJS API, SvelteKit Static SPA, Tauri 2"
status: implemented
tier: 3
date: 2026-10-29
owner: "@alefrank"
deciders: ["@alefrank"]
decided_by: human

scope: system
reversibility: costly
risk_flags: [cost, data]

depends_on: []
supersedes: [DR-0001, DR-0002, DR-0010]
superseded_by: null
conflicts_with: []

links:
  code:
    - "apps/api/"
    - "apps/app/"
    - "packages/contracts/"
    - "turbo.json"
  issues: []
  prs: []

validation:
  criteria:
    - "API runs on Cloudflare Workers with D1 and R2"
    - "The same SvelteKit build ships as web app and Tauri Android app"
  review_by: 2027-02-04
  evidence: []
  validated_on: null

tags: []
legacy_id: ADR-027
---
# DR-0027 · Mobile Architecture — NestJS API, SvelteKit Static SPA, Tauri 2

## Legacy status

Accepted on 2026-10-29 and implemented through Phase 4 of the migration plan (monorepo, API on Workers, Svelte app, offline workouts). The product owner decided on 2026-10-29: NestJS, SvelteKit SPA, Tauri 2, a Turborepo monorepo, remote push notifications **out of scope** for the first release, and Phase 2 features **built directly in the new stack**. Authentication stays simple (email and password, no OAuth). **Cloudflare is the platform** (Workers for the API and web, D1 database, R2 photos); Supabase is dropped. The Phase 0 deploy checks in [Cloudflare evaluation](#cloudflare-evaluation) can still send us to a fallback. Items under [Open questions](#open-questions) that are still open (token storage in the Tauri build) block only Phase 5. Execution order is in the [migration plan](../docs/planning/mobile-migration-plan.md).

## Context

Gym Up is an Astro app (`output: 'server'`, Vercel adapter) with React islands, cookie sessions (argon2, SQLite sessions), Drizzle on `better-sqlite3`, Gemini calls from the server, and `/api/*` routes living inside the Astro project. The goal is a **mobile app** (Android first). The app is highly interactive (live workout, timers, charts, offline logging), which is where Astro's content-first model helps least.

Constraints found while evaluating Tauri 2 mobile against the current code:

| Constraint | Effect on the current design |
|------------|------------------------------|
| Tauri serves a **static bundle** from a custom scheme (`tauri://localhost` on iOS, `http://tauri.localhost` on Android) | No SSR in the mobile build. Pages that read the DB on the server must load data from an API. |
| Service workers are **not reliable** under those schemes | The PWA shell and runtime caching of [ADR-025](./DR-0025-offline-live-workout.md) cannot be the offline mechanism. |
| The app origin differs from the API origin | Cookie sessions do not work cross-origin. Auth needs bearer tokens and CORS. |
| `better-sqlite3` is process-local and synchronous | It does not fit a stateless serverless API and cannot run in the app. |
| WebView is suspended when the screen is off | Rest-timer alerts need OS-scheduled local notifications. |

## Decision

### 1. Three deployables in one monorepo (pnpm workspace + Turborepo)

`turbo.json` defines the task graph (`build`, `dev`, `lint`, `typecheck`, `test`) with caching, so `packages/contracts` builds before `apps/api` and `apps/app`. The existing repo `Alefrankie/gym-up` is adapted in place (no new repository); work lands through branches and pull requests.

```
apps/api        NestJS (Express adapter) — the only server
apps/app        SvelteKit static SPA + src-tauri (Tauri 2) — web build and Android/iOS build from one codebase
packages/contracts   zod schemas + inferred types shared by api and app (request/response DTOs)
```

**Astro is removed in Phase 1** (decided 2026-10-29: everything becomes SvelteKit). There are no production users, only development data, so there is no reason to run two apps in parallel and no strangler period. The commit on `main` before the migration is tagged `pre-migration` and is the behavioral reference for the rewrite (`git show pre-migration:src/pages/dashboard.astro`). What moves and what is deleted:

| Part | Fate |
|------|------|
| `src/lib/contexts/*` (domain, use cases, repositories), `tests/`, `db/schema.ts`, `db/migrations` | Move to `apps/api` |
| `src/pages`, `src/components`, `src/layouts`, `src/styles` (Astro pages, Astro and React components) | Deleted; rewritten in SvelteKit from the tag |
| `src/lib/db/client.ts`, `src/lib/env.ts` | Rewritten for D1 |
| Supabase repositories, `src/lib/supabase`, `STORAGE_BACKEND`, `supabase/` | Deleted |
| `astro`, `@astrojs/*`, `@astrojs/vercel`, `react`, `react-dom`, `react-chartjs-2`, `@supabase/supabase-js`, native `argon2` | Removed from the dependencies |

### 2. Backend: NestJS

- NestJS on the **Express** adapter (`@nestjs/platform-express`), TypeScript, one Nest module per bounded context (`auth`, `workout-tracking`, `progress`, `private-photos`, `public-view`, `nutrition`, plus the Phase 2 contexts as they are built).
- The existing hexagonal layout ([ADR-013](./DR-0013-hexagonal-architecture.md)) carries over: `domain` and `application` code (use cases, repository ports) move **unchanged**; Nest controllers replace Astro API routes; Nest providers replace the hand-written `*.composition.ts` files ([ADR-010](./DR-0010-per-context-composition.md)). Abstract classes stay as interfaces ([ADR-011](./DR-0011-implements-not-extends.md)) and are used as Nest injection tokens.
- Drizzle remains the data layer ([ADR-012](./DR-0012-drizzle-orm.md)). Production target is **D1** (SQLite). The Drizzle schema stays SQLite; the `STORAGE_BACKEND` switch and the Supabase repositories are deleted.
- Validation: zod schemas from `packages/contracts`, applied at the controller boundary. OpenAPI generated with `@nestjs/swagger`.
- Auth stays **simple**: email and password as today (decided 2026-10-29, no OAuth). The cookie session of `LocalAuthService` is replaced by an opaque bearer token stored server-side in the `sessions` table (same model as today, sent in the `Authorization` header), because cookies do not work cross-origin from the Tauri app. Password hashing: see [section 7](#7-password-hashing-decided-2026-10-29).
- Idempotent upserts by client-generated UUID, `updated_at` last-write-wins, and tombstones from [ADR-025](./DR-0025-offline-live-workout.md) §3 and §5 are implemented in the API from the first workout endpoint.
- Secrets (`GEMINI_API_KEY`, DB URL) exist only in the API environment.

### 3. Frontend: SvelteKit as a static SPA

- SvelteKit with `@sveltejs/adapter-static`, `ssr = false`, `prerender = false`, SPA fallback `index.html`. This is the setup the Tauri documentation prescribes.
- Svelte 5 with runes. Live workout state is a single rune-based store with a reducer, replacing the React island of [ADR-015](./DR-0015-live-workout-react-island.md); the outbox contract of ADR-015 does not change.
- Chart.js is used directly (no wrapper); it supersedes the React-island part of [ADR-002](./DR-0002-chartjs-react-island.md).
- API client: one typed module built on `fetch` and the `packages/contracts` types. It attaches the bearer token, refreshes it once on 401, and **reads through an IndexedDB cache** (see §5).
- No server-only code or `$env/*/private` in the app.

### 4. Shell: Tauri 2

- Same SvelteKit build is the web app and the Tauri webview content. Platform differences go behind a small `platform` module (camera, notifications, secure storage) so web keeps working.
- Official plugins first: local notifications, haptics, dialog, deep-link, store/os. Rust is limited to `lib.rs` plugin registration, `tauri.conf.json` and `capabilities/*.json`. **Remote push notifications are out of scope** for the first release (decided 2026-10-29); only OS-scheduled local notifications are used (rest timer). The social feed and weekly coach summary are visible in-app only.
- Android first. iOS needs a Mac with Xcode and an Apple Developer account and is a later phase.
- Dev loop: `tauri android dev` with Vite HMR on a USB or emulator device.

### 5. Offline model (amends ADR-025)

| ADR-025 element | Status under this ADR |
|-----------------|-----------------------|
| IndexedDB `outbox`, `outbox_failed`, `sessions` stores | **Kept** unchanged |
| Client-generated UUIDs, idempotent upserts, last-write-wins, tombstones | **Kept** unchanged |
| Service worker, precache, `manifest.webmanifest` | **Dropped** from the SPA. In Tauri the assets are bundled in the app. A web PWA is optional and out of scope. |
| Runtime SWR caching of `GET /api/exercises`, `GET /api/routines/*`, last-cached pages | **Replaced** by a read-through cache in the API client (IndexedDB, keyed by URL, versioned). |
| "Starting offline" from cached next-routine payload | **Kept**, served from the client cache |

ADR-025 should be marked as partially superseded when this ADR is accepted.

### 6. Versions

Use the latest stable releases at implementation time and pin exact versions in the lockfile. Registry check on 2026-10-29:

| Package | Latest |
|---------|--------|
| `svelte` | 5.57.3 |
| `@sveltejs/kit` | 3.1.0 |
| `@sveltejs/adapter-static` | 4.0.0 |
| `@sveltejs/vite-plugin-svelte` | 7.3.1 |
| `vite` | 8.3.5 |
| `@tauri-apps/cli` / `@tauri-apps/api` | 2.12.4 |
| `@nestjs/core`, `@nestjs/platform-express` | 12.3.2 |
| `@nestjs/cli` | 12.0.11 |
| `@nestjs/config` / `@nestjs/swagger` / `@nestjs/jwt` | 12.0.1 / 12.0.5 / 12.0.3 |
| `drizzle-orm` | 0.45.4 |
| `zod` | 4.6.7 |
| `typescript` | 7.0.2 |
| `vitest` | 5.0.5 |
| `chart.js` | 4.6.1 |
| `argon2` | 0.45.1 |
| Node (dev machine) | 26.12.1 |

These are the newest releases the registry reported, not a tested combination. Phase 0 of the plan must install them together and confirm peer dependencies (notably the Nest 12 and Vite 8 toolchains against TypeScript 7, and `drizzle-orm` against the chosen Postgres driver). Where a package forces an older release of another, record the exception in this ADR.

### 7. Password hashing (decided 2026-10-29)

- **Algorithm:** argon2id with the OWASP minimum parameters `m=19456` KiB (19 MiB), `t=2`, `p=1`, 16-byte random salt, 32-byte hash, stored as a PHC string (`$argon2id$v=19$m=19456,t=2,p=1$...`).
- **Library:** `argon2-wasm-edge` (MIT, community package, version pinned), vendored with one patch: a **single shared WASM instance**, runs serialized by a mutex, and the linear memory **zeroed before every run**. The stock library instantiates a new WASM module per hash and exhausts the 128 MB Worker limit after about five hashes; a reused instance without zeroing returns wrong hashes. Evidence in the [password hashing results](#password-hashing-on-workers-2026-10-29).
- **Required tests:** the patched build matches the stock build for several parameter sets; a known-answer vector produced by an independent implementation (`@noble/hashes`) verifies; a deployed Worker with Nest booted completes at least 40 consecutive hashes without a `503`.
- **No legacy hashes:** existing hashes (argon2id with `m=65536, t=3, p=4` in `profiles.password_hash`) come from development data only; the owner confirmed on 2026-10-29 that there are no real users. The development database is reset. There is no verification path for old hashes, no rehash-on-login, and no separate hashing Worker. If real users with old hashes ever exist, verifying 64 MiB hashes needs its own Worker (they failed inside the API isolate once Nest was loaded) and this decision must be revisited.
- **Login rate limiting is required.** A hash takes about 80 ms and runs one at a time per isolate.
- **Fallback:** WebCrypto PBKDF2, which is stable but capped at 100 000 iterations in production, below OWASP guidance.

## Rationale

- A separate API is the only way to serve both the web build and a static Tauri bundle; SSR cannot exist inside the app.
- NestJS gives modules, DI and a standard structure that map one-to-one to the existing bounded contexts, and keeps the domain code reusable.
- SvelteKit static SPA removes SSR we cannot use on mobile, and Svelte's fine-grained reactivity suits timers, live sets and charts.
- One frontend codebase for web and mobile avoids maintaining two UIs.
- Keeping the ADR-025 outbox protocol means the offline sync design does not have to be redone, only its transport and caching layer.

## Trade-offs

- **Pro:** One API, one UI codebase, shared contracts, domain logic reused.
- **Pro:** Secrets and Gemini stay server-side.
- **Con:** Rewrite of every Astro page and React island into Svelte. The live workout is the largest piece.
- **Con:** With Astro removed in Phase 1 there is **no runnable UI until the first Svelte pages land in Phase 3**. Between Phases 1 and 3 the API is exercised through the moved unit tests, contract tests and HTTP calls, and behavior is read from the `pre-migration` tag.
- **Con:** A server that must be hosted (Cloudflare Workers, see the Cloudflare evaluation), unlike the current Vercel-only setup.
- **Con:** Tauri mobile needs the Rust toolchain, Android Studio with SDK and NDK, and has fewer mobile plugins than Capacitor. Remote push in particular has no first-party plugin.
- **Con:** Stack is on very recent majors (Nest 12, Kit 3, Vite 8, TypeScript 7); ecosystem lag is likely.

## Alternatives

| Option | Why not chosen |
|--------|----------------|
| Capacitor around the current stack | Lower risk and mature plugins, but the owner chose Tauri 2. Remains the fallback if Phase 0 or Phase 5 shows a blocking Tauri gap. |
| React Native + Expo | Full UI rewrite to native components; no reuse of the web UI. |
| Astro + Svelte islands, static | Keeps Astro for a highly interactive app where it adds little; two routing models. |
| Backend inside SvelteKit | Would couple the API to the web app; the mobile build is static and cannot host it. |

## Cloudflare evaluation

Decided 2026-10-29: replace Supabase with Cloudflare so API, database, storage and web hosting live in one place. The table records fit and risk; the Phase 0 gate validates the unverified rows on a real deployment.

| Piece | Cloudflare product | Fit |
|-------|--------------------|-----|
| API | Workers | **Main risk.** Workers is not Node. NestJS needs the `nodejs_compat` flag and the Express adapter. **Verified locally 2026-10-29, see the next section.** Not yet verified on deployed Cloudflare, with D1, or at startup under real load. |
| Database | D1 (SQLite) | **Good fit.** The code already runs on SQLite and Drizzle ([ADR-012](./DR-0012-drizzle-orm.md)), and Drizzle supports D1. It removes the Postgres versus SQLite split. Limits: no interactive transactions (only batched statements), per-database size cap, single primary region. Every multi-statement use case must be checked for this. |
| Photos | R2 | Good fit. S3-compatible, presigned URLs replace Supabase signed URLs ([ADR-005](./DR-0005-private-photos.md)). |
| Web hosting | Workers static assets / Pages | Good fit for the SvelteKit static build. |
| Auth | none first-party | Cloudflare has no end-user auth service like Supabase Auth (Cloudflare Access targets internal apps). Auth is built in the API with a library (for example Better Auth or Arctic) on D1. |
| Gemini calls | Workers `fetch` | Works; key stored as a Worker secret. |
| `argon2` | n/a | Native addon, does not run on Workers. Email+password uses argon2id compiled to WASM with a single shared instance (see [section 7](#7-password-hashing-decided-2026-10-29)). |

Consequences if adopted:
- Supabase is dropped (database, storage, and its RLS). Row-level visibility rules of [ADR-004](./DR-0004-rls-visibility.md) must live in the API; they have to exist there anyway.
- Existing SQLite data migrates with little dialect change.
- Build: Wrangler bundles with esbuild, which cannot emit decorator metadata. The API is therefore **transpiled with SWC first** (`decoratorMetadata: true`) and Wrangler only bundles the resulting JavaScript. **Verified on a deployed Worker** (see spike result).
- Fallbacks if Nest does not run acceptably on Workers: (a) keep Nest on a Node host and use D1 over its HTTP API or move to Postgres; (b) keep the hexagonal domain and replace Nest controllers with Hono, which is native to Workers. Either is chosen at the Phase 0 gate.

### Nest on Workers: spike result (2026-10-29)

A throwaway project (outside the repo) ran NestJS 12.3.2 with `@nestjs/platform-express` and Express 5 on Wrangler 4.155.0 in local mode (workerd), `compatibility_date` 2026-10-01 and the `nodejs_compat` flag, entry through `httpServerHandler` from `cloudflare:node`.

| Check | Result |
|-------|--------|
| Nest boots, router serves `GET /hello` with a provider injected | Works (`200`, ~20–100 ms locally) |
| Unknown route returns Nest's `404` JSON | Works |
| Bundle size | 3.1 MiB raw, 642 KiB gzip |
| Bundling | Fails until the optional packages Nest loads lazily (`@nestjs/microservices`, `@nestjs/websockets` modules) are aliased to an empty stub in `wrangler.jsonc` `alias`; `class-validator` and `class-transformer` are also resolved at bundle time |
| Constructor injection **without** `@Inject(Token)` | **Silently injects `undefined`.** esbuild (used by Wrangler) does not emit `emitDecoratorMetadata`. |

Rules that follow: every constructor parameter uses an explicit `@Inject(Token)`, or the API is compiled with SWC/tsc before Wrangler; an ESLint rule must catch implicit injection. Boot Nest lazily inside the first request, not at module scope.

#### Deployed check, run 1 (real Cloudflare account, 2026-10-29)

Same app, now **transpiled with SWC** (`decoratorMetadata: true`, `legacyDecorator: true`, ES modules out) and bundled by Wrangler from the compiled JavaScript. Deployed with `wrangler deploy`, D1 bound, then deleted (Worker and database removed afterwards).

| Check | Result |
|-------|--------|
| Implicit constructor injection (no `@Inject`) after SWC | **Works** (`svcIsDefined: true`) |
| Worker startup time reported by Wrangler | 58 ms |
| First request, includes lazy Nest boot | ~120 ms measured from the dev machine; later requests ~50–60 ms |
| Drizzle (`drizzle-orm/d1`) select, insert, `db.run` | Works |
| Interactive `db.transaction()` on D1 | **Fails**: D1 rejects `BEGIN TRANSACTION` |
| `db.batch([...])` | **Atomic**: a batch with a duplicate key rolled back the whole batch (no partial rows) |
| WebCrypto PBKDF2 | Capped at **100 000 iterations** (600 000 is rejected); below the usual OWASP guidance for SHA-256 |

The current code has **no** `.transaction(` calls (searched `src/` and `db/`), so D1's limitation does not block porting today. Multi-statement writes must use `db.batch`; read-then-write logic that needs isolation must be redesigned (for example with conditional updates or a Durable Object).

#### Deployed check, run 2: real code on D1 (2026-10-29)

A second, independent run used the **repository's real code unchanged**: `db/schema.ts`, all five migrations in `db/migrations`, `SqliteWorkoutRepository` and `CompleteWorkoutUseCase`. Only a Nest controller and factory providers were written (the use case is a plain class, so it is bound with `useFactory` and the domain code stays free of Nest decorators). Build: SWC to ES modules with path aliases resolved, Wrangler bundling the output. Deployed to a Worker with a D1 binding in region WEUR (colo LIS), then the Worker was deleted.

| Check | Result |
|-------|--------|
| Implicit constructor injection after SWC (`design:paramtypes` emitted) | **Works** |
| `wrangler d1 migrations apply` with the five existing SQLite migrations | Applied unchanged, local and remote |
| `SqliteWorkoutRepository` and the use case against D1 | Work with no code changes (the repository was already `async`; only a type-only `Db` import needed an alias) |
| `POST /workouts/:id/complete` | `201` complete, `201` on repeat (AC-2.6-05 holds), `400` no entries, `403` other user, `404` unknown id: same error mapping as today |
| Worker startup time reported by Wrangler | 50 ms on the first deploy, 52 ms on a redeploy (limit 1 s) |
| Bundle | 2.5 MiB, 533 KiB gzip |
| First request after deploy (lazy Nest boot) | 168 ms from the dev machine, against about 37 ms warm: roughly 130 ms of cold overhead |
| Warm `complete-workout`, 15 runs, from the dev machine | min 107 ms, median 118 ms, max 153 ms (four sequential D1 queries) |
| Interactive `db.transaction()` | **Fails** with `D1_ERROR: To execute a transaction, please use the state.storage.transaction() ... APIs instead of the SQL BEGIN TRANSACTION or SAVEPOINT statements` |
| `db.batch([...])` with one failing statement | **Atomic**: the whole batch rolled back, no partial row |
| WebCrypto PBKDF2 on the deployed Worker | `100000` iterations ok; `100001`, `210000` and `600000` rejected with "iteration counts above 100000 are not supported" |

Notes:
- **`wrangler dev --local` does not enforce the PBKDF2 cap** (600 000 iterations ran locally and failed in production). Any check involving Workers limits must run on a deployed Worker.
- `Date.now()` is frozen inside a Worker until I/O happens, so timing Nest's boot from inside the Worker reads 0 ms. Cold overhead is inferred from first versus later requests instead.
- Both runs agree on SWC, D1 transactions, `db.batch` and the PBKDF2 cap. Their startup figures differ slightly (58 ms against 50 and 52 ms), which is normal variation.

#### Password hashing on Workers (2026-10-29)

Measured on a deployed Worker, from the dev machine (roughly 30 ms of the figures is network).

| Algorithm | Time | Result |
|-----------|------|--------|
| PBKDF2, 100 000 iterations (WebCrypto) | 45-85 ms | Stable; iteration cap of 100 000 |
| scrypt, N=2^15, r=8 (pure JS, 32 MiB) | about 220 ms | Worked in isolation |
| scrypt, N=2^16, r=8 (pure JS, 64 MiB) | about 400 ms | Later requests failed with `503 Worker exceeded resource limits` |
| argon2id, OWASP params (pure JS, `@noble/hashes`) | about 260 ms | Failed once after scrypt in the same isolate |
| argon2id, OWASP params (WASM, stock `argon2-wasm-edge`) | 100-140 ms | **Fails with `503` after about 5 consecutive hashes**, then the isolate hangs |
| argon2id, OWASP params (WASM, one shared instance, memory zeroed) | median 75 ms | **40 of 40** sequential, **8 of 8** in parallel (queued, up to about 460 ms) |
| Same, with Nest booted in the isolate | median 82 ms | **30 of 30** sequential |

Cause: `argon2-wasm-edge` calls `WebAssembly.instantiate` on every hash, creating a new linear memory of `m` KiB that is only freed when the garbage collector runs. About 5 to 7 hashes of 19 MiB reach the 128 MB isolate limit.

Further findings:
- A shared instance **without** zeroing its memory produced different hashes from the stock library in 5 of 6 cases. With `fill(0)` before each run, the output matched the stock library in 6 of 6 parameter sets (1 MiB to 64 MiB, `p` 1 to 4, repeated and shrinking sizes).
- A hash with the repository's current parameters (`m=65536, t=3, p=4`), generated by `@noble/hashes`, verified correctly with the stock library on the Worker (about 400 ms; right password `true`, wrong password `false`).
- With the shared instance, the repository's current parameters ran 3 of 3 times in a fresh isolate (270-300 ms, WASM memory stable at 64 MiB), but only 2 of 8 with Nest booted in the same isolate. The exact cause of the third failure is not established.
- Only the hashing endpoints and the Nest boot were measured together; the full module set under load was not.

Still not verified: R2 presigned uploads, authentication end to end, the real module set under load, and Tauri against this API.

## Open questions

These are **not decided** and must be answered before the marked phase starts.

1. ~~Cloudflare versus Supabase~~ **Resolved 2026-10-29: Cloudflare.** The deploy gate passed on 2026-10-29 for SWC, startup time, D1 and batch (see the spike results); R2, the password hash and Tauri remain open in Phase 0. The fallbacks above stay available.
2. ~~Password hashing on Workers~~ **Resolved 2026-10-29:** argon2id WASM with OWASP parameters and one shared instance; no legacy hashes (see section 7).
3. **Token storage in the app (before Phase 3).** Options: OS-backed secure storage via a plugin versus `plugin-store`. Web build needs a separate answer (memory plus refresh cookie versus storage).
4. ~~Photo storage~~ **Resolved: R2** with presigned URLs.

Resolved 2026-10-29: remote push is out of scope for the first release; Phase 2 contexts (routines, exercise library, progression, body metrics, social) are built directly in Nest and Svelte, so Phase 2 delivery pauses until the new stack can host them.

## Consequences

- New workspace layout and a `docs/planning/mobile-migration-plan.md`.
- Astro, its Vercel deployment and the Supabase code are deleted in Phase 1. `better-sqlite3` may stay as a **test-only** dependency if the moved tests keep their in-memory SQLite driver; whether to move tests to D1 through Miniflare is decided in Phase 1.
- [ADR-001](./DR-0001-supabase-client-side.md) (browser talks to Supabase) is superseded in practice: the app talks only to the API.
- [ADR-002](./DR-0002-chartjs-react-island.md) and [ADR-015](./DR-0015-live-workout-react-island.md) are superseded by the Svelte equivalents; [ADR-025](./DR-0025-offline-live-workout.md) is partially superseded (§5 above).
- Auth contract changes from cookie sessions to a bearer session token; existing development hashes are discarded and the development database is reset (see section 7).
- CORS allow-list for the web origin and the Tauri origins (`tauri://localhost`, `http://tauri.localhost`).
- Stories in `docs/stories/phase-2` need re-scoping against the new stack.

## Log

- 2026-10-29 accepted as ADR-027 (legacy record)
- 2026-11-04 migrated to DDE from docs/architecture/decisions/027-mobile-architecture-nestjs-sveltekit-tauri.md; status mapped to the code as of today: implemented. Tier computed from reversibility x scope (+ risk overrides). Deciders inferred from repo ownership.
- 2026-11-04 validation.criteria derived from the Decision text at migration; no evidence recorded yet. review_by 2027-02-04 set at migration as a placeholder deadline.
- 2026-11-04 note: Partially supersedes DR-0015..DR-0026 for implementation detail only (islands, Astro, Supabase, RLS, service worker); their domain decisions stand.
- 2026-11-04 note: Also records the 2026-10-29 rows of the old docs/trace decisions log (Cloudflare replaces Supabase, auth stays email+password with argon2id, Astro removed, remote push out of scope).
- 2026-12-24 note: section 5 now also covers the profile at start-up: the saved copy opens the screen and `/auth/me` checks it in the background. A 401 still signs out.
