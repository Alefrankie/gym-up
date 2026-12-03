---
id: DR-0038
title: Add European Portuguese (pt-PT) locale support across UI, exercises, Coach (including gymrat), TTS, and voice dictation
status: implemented
tier: 1
date: 2026-12-03
owner: "@alefrank"
deciders: ["@alefrank"]
scope: local
reversibility: easy
risk_flags: []
depends_on: []
links:
  code:
    - packages/contracts/src/coach.ts
    - packages/contracts/src/studio.ts
    - packages/contracts/src/coach-content.ts
    - packages/contracts/src/exercise-names-pt.ts
    - apps/app/src/lib/i18n/
    - apps/app/src/lib/coach/
    - apps/app/src/lib/exercise-filter.ts
    - apps/app/src/lib/voice-transcriber.ts
    - apps/app/src/lib/voice-assistant.ts
    - apps/app/src-tauri/plugins/coach-voice/android/src/main/java/CoachVoices.kt
validation:
  criteria:
    - Language picker in Settings exposes System, Español, English, and Português (PT), mapping any pt* device locale to pt-PT.
    - All UI i18n keys (common, workout, programs, social, recipes), system exercises (369), creatine reminders, and weekday routines work cleanly in European Portuguese (pt-PT, AO90, tratamento por tu).
    - Coach supports pt-PT across all three tones (flower, normal, gymrat) with PT-PT content-filter rules and Voice Studio workspace support; English gymrat retains fallback to es.
    - Native Android and Web TTS prioritize pt-PT male voices and skip Deepgram Aura-2 cloud TTS for pt (no Portuguese Aura-2 model).
    - Voice dictation transcribes and parses Portuguese workout commands.
    - Workspace typecheck and unit/e2e test suites pass.
---

# Add European Portuguese (pt-PT) locale support

Adds `'pt'` (Português de Portugal, `pt-PT`, Acordo Ortográfico de 1990, tratamento por «tu»)
as a first-class locale alongside `'es'` and `'en'`.

Key choices:
- **Device auto-detection:** any `pt*` navigator language (including `pt-PT` and `pt-BR`) resolves to `'pt'` (`pt-PT` copy).
- **Zero DB migrations:** `coach_recordings`, `studio_takes`, `studio_custom_lines`, and `studio_overrides` store `locale` as unconstrained `text`, so only Zod contracts (`packages/contracts`) widen from `['es', 'en']` to `['es', 'en', 'pt']`.
- **Gymrat in PT-PT:** enabled in both `'es'` and `'pt'` (blocked only in `'en'`), backed by PT-PT safety blocklists/swearlists in `coach-content.ts` and a dedicated PT-PT Coach & Voice Studio catalog.
- **TTS fallback:** Deepgram Aura-2 on Cloudflare Workers AI only ships `-es` and `-en` models; for `'pt'`, playback prioritizes recorded Voice Studio clips and falls back directly to native `pt-PT` TTS (Android/Web) rather than attempting Cloud TTS.
- **Voice dictation:** Whisper transcription accepts `pt` and `voice-assistant.ts` parses Portuguese numbers and gym commands.
