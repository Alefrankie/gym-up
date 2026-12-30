---
id: DR-0048
title: "Voice commands are recognised on the device with TinyASR"
status: accepted
tier: 2
date: 2026-12-30
owner: "@alefrank"
deciders: ["@alefrank"]
scope: local
reversibility: easy
risk_flags: [security, privacy]
depends_on: [DR-0038]
links:
  code:
    - "apps/app/src/lib/tinyasr/engine.ts"
    - "apps/app/src/lib/tinyasr/recognizer.ts"
    - "apps/app/src/lib/tinyasr/README.md"
    - "apps/app/src/lib/voice-assistant.ts"
    - "apps/app/src/lib/components/WorkoutVoiceAssistant.svelte"
    - "apps/app/src/routes/voice-benchmark/+page.svelte"
validation:
  criteria:
    - "On the owner's phone, with the «Gimnasio» ambient of the comparison screen, TinyASR is marked right on more command phrases than Whisper base and Vosk"
    - "On that phone a command is transcribed in under two seconds once the model is on the device"
    - "In airplane mode, with the model on the device, a command is still transcribed"
    - "Commands spoken in Portuguese by a person are understood"
---

# DR-0048 · Voice commands with TinyASR

## Context

Voice commands were taken off the workout screen on 2026-11-02 (commit `3ef8139`); the owner reports that they never
recognised the words well. The parser (`voice-assistant.ts`) and the component stayed in the code, and a comparison
screen (More → Compare speech recognition) was added to choose a recogniser from measurements. Dictation today is
Whisper base through RunOnWeb ([DR-0038](./DR-0038-portuguese-pt-locale.md)).

[TinyASR](https://huggingface.co/TelegramMessenger/TinyASR) is Telegram's on-device recogniser (Apache-2.0): a
0.9 MB WebAssembly module and one 34 MB download for English, Spanish, Italian and Portuguese.

### What was measured

120 recordings: 24 Spanish workout commands read by 5 synthetic voices (Piper), each also mixed with two other
people talking (10 dB and 5 dB below the speaker) and with a simulated gym (room echo, voices at 5 dB, noise). A
command counts as understood when the app's parser reads from the transcription the same command as from the
written phrase, with exercise names matched against a six-exercise workout.

| Understood, of 120                    | Silence | Voices 10 dB | Voices 5 dB | Simulated gym |
| ------------------------------------- | ------- | ------------ | ----------- | ------------- |
| TinyASR, beam search of 4 (as built)  | 112     | 101          | 83          | 59            |
| TinyASR, greedy                       | 109     | 100          | 77          | 62            |
| Whisper base, 8-bit (today's engine)  | 79      | 64           | 40          | 19            |

These figures use the parser as changed here. With the parser as it was, greedy TinyASR understood 88, 81, 64
and 54, and Whisper 64, 52, 35 and 14. The parser now reads what a recogniser writes for a spoken set: `IC8` for
"hice 8", `30 y 2,5` for 32,5, `8,75 kilos` for "8 con 75 kilos".

On a desktop PC, in Chrome, a 3.5 s command took 0.3 to 0.4 s once the model was loaded, and 0.6 to 0.8 s more to
load it from the device. In Node on the same PC, in silence, Whisper base with native code took about 0.9 s per
command and TinyASR in WebAssembly about 0.4 s; the runs shared the machine, so both are approximate. The loaded
model holds about 115 MB of memory.

### What was not measured

- A person's voice in a gym. The voices and the noise are synthetic.
- Time and memory on a phone.
- Portuguese. Twelve commands by the one synthetic pt-PT voice available were understood 2 times by TinyASR and
  once by Whisper; that voice is too poor to judge either.
- Vosk on these recordings. It is on the comparison screen only.

## Decision

Recognise voice commands with TinyASR in place of Whisper base. RunOnWeb stays for the Coach's voice.

- The WebAssembly module is vendored from a fixed commit of the public repository. It imports one function, a
  clock, and a test fails if an update asks for more.
- The model is downloaded on first use from a fixed Hugging Face revision, checked by size and SHA-256, and kept on
  the device. The recording is processed on the device and is not sent anywhere.
- Voice commands return to the workout screen with this engine. Where the button goes, and whether it listens
  hands-free with the library's streaming mode, is designed when this is accepted.

## Alternatives considered

- **Keep Whisper base.** It understood fewer commands in every condition above, and its 8-bit files are 77 MB.
- **Vosk limited to the command vocabulary.** It cannot write a word outside its list, so exercise and supplement
  names would need the free-dictation model as well. Not measured on these recordings.
- **The phone's own speech recognition.** Not evaluated.

## Consequences

- The app carries 1.8 MB more (two builds of the module; a device fetches one). First use needs a connection and
  34 MB of storage.
- A third-party binary runs inside the app. Updating it means vendoring the new files and their hashes
  (`tinyasr/README.md`).
- English commands stay unsupported: the parser reads Spanish and Portuguese only.
- Undoing it is pointing the assistant back to `transcribeWorkoutAudio`.

## Log

- 2026-12-30: Proposed. Built so far, to measure it on a phone: the engine (`lib/tinyasr`), the parser reading
  what it writes, and TinyASR as a fourth engine on the comparison screen. Not built: voice commands on the
  workout screen. Not accepted.
- 2026-12-30: Accepted by @alefrank ("Sí, acepto el DR entonces para que utilice Tiny ASR"). Built the same day: a
  microphone beside the fixed action of the exercise screen and in the header of the workout opens a sheet that
  listens at once, shows what it understood and does it only on "Aplicar". It asks before the 34 MB download. Not
  hands-free. Hidden in English. Tried in a desktop browser with synthetic voices; nothing of the validation list
  has been checked on a phone yet.
