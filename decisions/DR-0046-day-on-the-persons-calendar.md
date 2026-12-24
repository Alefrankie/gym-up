---
id: DR-0046
title: "A workout belongs to the day on the person's own calendar, not the UTC day"
status: implemented
tier: 2
date: 2026-12-24
owner: "@alefrank"
deciders: ["@alefrank"]
decided_by: "@alefrank"
scope: system
reversibility: easy
risk_flags: [privacy]
depends_on: [DR-0025, DR-0032, DR-0044]
links:
  code:
    - "apps/api/src/lib/shared/calendar-day.ts"
    - "apps/api/src/nest/common/time-zone.ts"
    - "apps/app/src/lib/api/client.ts"
    - "apps/api/src/lib/contexts/progress/infrastructure/sqlite/sqlite-progress.repository.ts"
    - "apps/api/src/lib/contexts/workout-tracking/infrastructure/sqlite/sqlite-workout.repository.ts"
    - "apps/app/src/routes/progress/+page.svelte"
validation:
  criteria:
    - "A workout at 20:30 in Mexico City shows on that day in the calendar, the week, the streak and the history"
    - "A workout at 00:30 in Madrid counts for the day that has just begun"
    - "Installed versions that do not send a time zone keep working as they do today"
---

# DR-0046 · The day of the person's calendar

## Context

The server stores the instant of a workout and turns it into a day in UTC. In Spain and Portugal that is wrong only for
the first one or two hours after midnight. In America it is wrong every evening: checked on 2026-12-24 with the phone
at 20:30 in Mexico City, Progress offers the 25th as today, and by the code an evening workout counts for the next day
in the calendar and the streak. Home and History already use the phone's calendar, so the screens disagree.

The same UTC day decides which workout is "today's", the calories of the day, the streak freeze and the date of a record.

## Decision

- The app sends its time zone name (for example `America/Mexico_City`) in a request header.
- The server uses it to turn instants into days wherever it asks "which day is this": today's workout, calendar,
  streak and freeze, records, exercise history and calories. Without the header, or with an unknown name, it uses UTC.
- The time zone is used for the request and never stored or logged.
- Stored data does not change: only the instants are kept, so past workouts move to their right day by themselves.

## Alternatives

- Send only the offset in minutes. It says less about the person, but past workouts near midnight would change day
  when the clocks change.
- Store the local day with each workout. Exact, but it needs a migration and cannot repair what is already stored.

## Consequences

- A time zone hints at the country of the person, so it is personal data on its way to our own server.
- Some past workouts change day, and with them a streak may go up or down once.
- Someone who travels sees past workouts by the zone they are in now.

## Log

- 2026-12-24: Proposed after finding the problem in the improvement loop. Nothing built: it needs the owner's decision.
- 2026-12-24: Accepted by the owner and built the same day. The dates of the Community follow the same rule, on the
  calendar of the person looking.
- 2026-12-24: A workout started with no signal and sent on a later day now keeps the day it was done; before, it took the
  day it reached the server.
- 2026-12-24: Cloudflare can record every request with its headers, so `invocation_logs` is off in `wrangler.jsonc` to
  keep the promise that the zone is not logged. Errors written by the API are still kept.
