---
id: DR-0039
title: "Sliding session renewal with a 60-day lifetime"
status: implemented
tier: 2
date: 2026-12-07
owner: "@alefrank"
deciders: ["@alefrank"]
decided_by: "@alefrank"

scope: system
reversibility: easy
risk_flags: [security]

depends_on: [DR-0027]
supersedes: []
superseded_by: null
conflicts_with: []

links:
  code:
    - "apps/api/src/nest/auth/auth.module.ts"
    - "apps/api/src/lib/contexts/auth/local-auth.service.ts"
    - "apps/api/src/lib/contexts/auth/sqlite-session.repository.ts"
    - "apps/api/src/lib/contexts/auth/auth.types.ts"
    - "apps/api/tests/auth/local-auth.service.test.ts"
  issues: []
  prs: []

validation:
  criteria:
    - "A user who opens the app at least once every 30 days is never sent back to the login screen by session expiry"
    - "A session unused for 60 days expires and the next request answers 401"
    - "An authenticated request writes to the sessions table at most once per 30 days per session"
    - "A failed renewal write does not fail the request"
  review_by: 2027-03-07
  evidence: []
  validated_on: null

tags: [auth, security, mobile]
---

# DR-0039 · Sliding session renewal with a 60-day lifetime

## Context

Since [DR-0027](./DR-0027-mobile-architecture-nestjs-sveltekit-tauri.md) the app authenticates with a bearer
token: the session id returned by `/auth/login`, stored on the device and sent on every request.

The API created every session with a fixed lifetime of 7 days (`SESSION_DURATION_MS` in
`apps/api/src/nest/auth/auth.module.ts`). `getCurrentUser` only checked `expiresAt > now` and never moved
it. So every user, however active, lost the session 7 days after their last login. The API answered 401,
`apps/app/src/lib/api/client.ts` cleared the token, and the app went back to the login screen.

## Incident that motivated this record (2026-12-07)

The production Android app (0.47.2) on the owner's phone opened on the login screen. The device crash
buffer showed no crash of `com.gymup.app`. Behind the update notice sat the "pending … to send / Retry"
notice: offline commands could not drain because the outbox stops on 401
(`apps/app/src/lib/offline/outbox.ts`). The owner reported it was not the first time, which fits a weekly
fixed expiry. The exact expiry of the lost session was not read from production data.

## Decision

1. Session lifetime goes from 7 to **60 days**.
2. **Sliding renewal**: when an authenticated request finds a valid session with less than half its
   lifetime left (under 30 days), `LocalAuthService.getCurrentUser` moves `expiresAt` to now + 60 days
   through a new `SessionRepository.extend()`.
3. The token does not change, so the client needs no change and already-installed apps benefit as soon as
   the API is deployed.
4. Renewal is best effort: a failed write is swallowed, because the session is still valid and the next
   request retries.

Existing sessions keep their stored 7-day expiry. They are renewed on their first request after the deploy,
because they always have under 30 days left.

## Alternatives considered

- **Only raise the lifetime (no sliding).** Rejected: it moves the forced logout from weekly to every few
  months but keeps it for active users.
- **Renew on every request.** Rejected: one D1 write per authenticated request for no benefit. The
  half-lifetime threshold caps it at one write per 30 days per session.
- **Refresh tokens with token rotation.** Rejected for now: needs client changes, a new endpoint and
  rotation races with the offline outbox. Sliding renewal fixes the incident with a server-only change.
- **Non-expiring sessions.** Rejected: a lost or stolen device would keep access forever.

## Consequences

- A stolen token stays usable for up to 60 days after its last use, instead of 7 days after login.
  Mitigations already present: logout deletes the session, password change can revoke all sessions via
  `deleteByUserId`. Moving the token from WebView `localStorage` to Android secure storage (DR-0027 open
  question 3) remains open and would reduce this exposure further.
- Reverting is a one-line change of the constant plus removing the renewal call; sessions already extended
  would keep their longer expiry until it passes.

## Log

- **2026-12-07** — proposed after the incident above and accepted by @alefrank in the same session, with
  instructions to implement with tests and ship via `pnpm release`. API unit suite: 49 files, 377 tests
  passing, including three new renewal tests.
- **2026-12-07** — implemented in commit `810462f` and shipped in release `v0.48.1` (Worker version
  `c028557d-132d-4afb-b86a-be636900e48e`). Server-only change: no new APK. No migrations pending.
