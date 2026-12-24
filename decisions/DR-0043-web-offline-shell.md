---
id: DR-0043
title: "Web app opens offline: a service worker saves every screen of each release"
status: proposed
tier: 1
date: 2026-12-24
owner: "@alefrank"
deciders: ["@alefrank"]
scope: local
reversibility: easy
risk_flags: []
depends_on: [DR-0025, DR-0027]
links:
  code:
    - "apps/app/static/sw.js"
    - "apps/app/scripts/precache.mjs"
    - "apps/app/src/routes/+layout.svelte"
validation:
  criteria:
    - "After one online visit, the web app opens with the network off and a workout can be started"
    - "A browser holding the previous worker gets the new one after a release without the user doing anything"
    - "APK downloads and update.json always come from the server"
---

# DR-0043 · Web app opens offline

## Context

[DR-0025](./DR-0025-offline-live-workout.md) dropped the service worker because the Android build bundles its files.
The web build later got one (`static/sw.js`), but it never saved the app: it copied each response after handing it to
the page, when it can no longer be copied. Measured on production on 2026-12-24: 0 app files saved, and the web app
does not open without a connection. The saved `/index.html` was also a redirect, which browsers refuse for a page.

## Decision

- After each build, `scripts/precache.mjs` writes the list of built files and a version into `sw.js`. The worker saves
  them all when it installs (about 1.5 MB uncompressed), so screens never visited also open offline.
- Files over 300 KB are left out: they are the speech libraries of the voice tools.
- The app page is served from the saved copy first. It opens at once on a bad signal, and a new release shows on the
  next open instead of the current one.
- The previous version's files are kept, so a tab open during a release can still load its screens.
- The worker keeps its URL, `/sw.js`, so browsers holding the broken one replace it by themselves.
- An HTML answer is never saved as a script: the host answers unknown paths with `index.html` and a 200.

## Alternatives

- SvelteKit's own service worker: its file list has no sizes, so the speech libraries could not be left out, and the
  worker's URL would change.
- Network first for the page: always the latest release, but opening hangs on the weak signal this app is meant for.

## Log

- 2026-12-24: Proposed with the change, committed to `main`. Checked in Chromium against a local copy of the
  build: the home screen opened offline in 248 ms, a workout started offline, and the previous worker was replaced.
  Not checked on a phone.
- 2026-12-24: The install asks for 8 files at a time, gives each 20 s and tries it twice. One answer that never came
  used to leave it half done. Checked in Chromium with a local server that hangs on one file: it finished and the app
  opened offline.
