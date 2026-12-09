---
id: DR-0042
title: "Auth flow hardening: expired session handling, translated errors, account switch and login throttle"
status: accepted
tier: 2
date: 2026-12-09
owner: "@alefrank"
deciders: ["@alefrank"]
decided_by: "@alefrank"

scope: system
reversibility: easy
risk_flags: [security, privacy]

depends_on: [DR-0027, DR-0039]
supersedes: []
superseded_by: null
conflicts_with: []

links:
  code:
    - "apps/app/src/lib/api/token.ts"
    - "apps/app/src/lib/api/client.ts"
    - "apps/app/src/lib/api/binary.ts"
    - "apps/app/src/lib/session.svelte.ts"
    - "apps/app/src/lib/auth-errors.ts"
    - "apps/app/src/routes/login/+page.svelte"
    - "apps/app/src/routes/register/+page.svelte"
    - "apps/api/src/nest/common/domain-exception.filter.ts"
    - "apps/api/src/nest/common/zod-validation.pipe.ts"
    - "packages/contracts/src/common.ts"
    - "apps/api/wrangler.jsonc"
  issues: []
  prs: []

validation:
  criteria:
    - "When the server rejects the stored token while the app is open, the app goes to /login within one request, and unsent changes are kept"
    - "A late 401 for a token that a new login already replaced does not sign the new session out"
    - "A wrong password on /login does not clear a valid stored token"
    - "Login and register never show the API's English or technical message; every error text comes from the es/en/pt catalog"
    - "After a 401, logging in with a different account never sends the previous account's unsent changes or shows its cached reads"
    - "In production, more than 10 login attempts per minute for the same IP and identifier answer 429"
  review_by: 2027-03-09
  evidence: []
  validated_on: null

tags: [auth, security, privacy, mobile, i18n]
---

# DR-0042 · Auth flow hardening

## Context

A review of the auth flow on 2026-12-09 (bearer session tokens from [DR-0027](./DR-0027-mobile-architecture-nestjs-sveltekit-tauri.md),
60-day sliding sessions from [DR-0039](./DR-0039-sliding-session-renewal.md)) found four defects:

1. **Expired session left the app half signed in.** On a 401, `apps/app/src/lib/api/client.ts` cleared the token,
   but `session.user` stayed in memory and `session.require()` returns early when a user is loaded. Every later
   request went out without a token and failed, and the outbox stopped on 401, until the app was restarted.
   A wrong password on `/login` also cleared any stored token, because every 401 did.
2. **Server text shown to the user.** Login and register showed `ApiRequestError.message` as is: English, and
   for validation errors in Zod's technical form (`email: Invalid email`). The UI is Spanish, English and
   Portuguese. HTML `type="email"` accepts `a@b`, which Zod rejects, so this was reachable with normal input.
3. **Account switch on one device.** A 401 keeps the cached reads, open workouts and the outbox, so the same
   person can sign in again without losing work. Nothing checked that the next login was the same account:
   another person signing in on that device would have the previous account's unsent changes sent under
   their own account, and see its cached reads offline.
4. **No throttle in production.** `AuthController` rate limits login and register through the optional
   `LOGIN_LIMITER` binding, but `apps/api/wrangler.jsonc` did not declare it, so the limiter was undefined and
   brute force against the memory-hard Argon2 hashing was unthrottled.

The review also found that no password recovery or change exists, and that DR-0039 assumed a password
change would revoke sessions through `deleteByUserId`, which nothing calls. Those are product work outside
this record.

## Decision

1. **Expired session.** `rejectToken(sentToken)` in `token.ts` forgets the stored token only when it is still
   the token the rejected request carried, and notifies `onSessionExpired` listeners. `Session` sets
   `user = null` and navigates to `/login` (unless already on an auth route). A 401 with code
   `InvalidCredentialsError` (wrong password) does not reject the stored token. Cached reads and the outbox stay.
2. **Error codes.** Every API error body may carry `code` (the domain error name, or `ValidationError`) and
   `field` (the first invalid field path), both optional in `apiErrorSchema`. The app maps them in
   `authErrorMessage()` to catalog keys `auth.error.*` in es, en and pt, falling back on the status code for an
   older API.
3. **Account switch.** Login and register go through `session.start(token, user)`. When the cached
   `/auth/me` belongs to another user id, it discards cached reads, open workouts and the outbox before storing
   the new token. If there are unsent changes it asks first; declining closes the new session on the server
   and keeps the data.
4. **Throttle.** `apps/api/wrangler.jsonc` declares `LOGIN_LIMITER` (Workers Rate Limiting, namespace `1001`,
   10 calls per 60 s per key, key = kind + client IP + identifier). Workers Rate Limiting is not a billed item
   on the Workers pricing page, so it fits the no-paid-services constraint.

## Alternatives considered

- **Match the API's English messages on the client.** Rejected: brittle against any wording change; a stable
  `code` costs two optional fields.
- **Scope the outbox and cache per user id.** Rejected for now: larger change to the offline store. Discarding
  on a confirmed account switch covers the risk; the confirmation protects the rare case of a wrong account.
- **Throttle per identifier only.** Rejected: an attacker could lock a known user out by failing on purpose.
  Per IP + identifier keeps the existing key.

## Consequences

- Older app builds ignore `code` and `field`; older APIs without them still get translated text by status.
- The limiter counts per Cloudflare location and is approximate (see Cloudflare's rate limiting docs); it slows
  brute force, it does not guarantee a hard cap.
- Reverting is per item: remove the listener, the mapping, the `start()` check or the binding.

## Log

- **2026-12-09** — proposed after the auth review in the "Revisión flujo autenticación" session and accepted
  by @alefrank in the same session ("Corregir en rama + PR"). Implemented on branch `fix/auth-flow`. Local
  checks: `pnpm typecheck` 4/4, `pnpm test` app 179, api 388, contracts 7 passing, including new
  `client.test.ts`, `auth-errors.test.ts` and e2e assertions for `code` and `field`. Not yet deployed.
