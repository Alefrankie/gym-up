<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { onDestroy, onMount, tick } from 'svelte';
  import type { RoutineExerciseDto } from '@gym-up/contracts';
  import { localDay, loadSupplements, persistMark, supplementLabel, withMark } from '#lib/supplements';
  import { useWorkoutView } from '#lib/offline/workout-context';
  import { matchSpokenExercise, normalizeSupplementName, parseWorkoutVoiceCommand } from '#lib/voice-assistant';
  import { exerciseName } from '#lib/exercise-name';
  import { prepareTinyAsr, TINYASR_DOWNLOAD_BYTES, TinyAsrError, tinyAsrOnDevice, transcribeWithTinyAsr, type TinyAsrProgress } from '#lib/tinyasr/engine';
  import { coachVoice } from '#lib/coach/voice.svelte';
  import { nudge } from '#lib/nudge.svelte';
  import { setText } from '#lib/set-text';
  import { i18n, t } from '#lib/i18n';
  import { maxWeight, toDisplay, toKg } from '#lib/weight';
  import Icon from './Icon.svelte';
  import LiveDot from './LiveDot.svelte';
  import ProgressBar from './ProgressBar.svelte';
  import Sheet from './Sheet.svelte';

  /**
   * Voice commands of the workout (DR-0048): opening it listens at once, and what was understood is shown before
   * anything is saved. The recogniser runs on the device; its model is downloaded the first time, after asking.
   */
  let { onclose }: { onclose: () => void } = $props();

  const view = useWorkoutView();
  const MAX_RECORDING_MS = 20_000;
  const megabytes = Math.round(TINYASR_DOWNLOAD_BYTES / 1e6);

  type Stage = 'checking' | 'offer' | 'downloading' | 'idle' | 'recording' | 'transcribing' | 'result' | 'error';
  let stage = $state<Stage>('checking');
  let progress = $state(0);
  let transcript = $state('');
  let failure = $state('');
  /** What "Try again" does after a failure: get the model again, or listen again. */
  let retryDownload = $state(false);
  let applying = $state(false);
  let body = $state<HTMLElement>();

  let recorder: MediaRecorder | null = null;
  let stream: MediaStream | null = null;
  let stopTimer: ReturnType<typeof setTimeout> | undefined;
  let destroyed = false;

  const exercises = $derived(view.snap?.exercises ?? []);
  const onScreen = $derived(exercises.find((e) => e.exerciseId === page.params.exercise) ?? null);
  const current = $derived(onScreen ?? exercises.find((e) => view.activeSet(e) !== null) ?? null);
  const command = $derived(parseWorkoutVoiceCommand(transcript));

  // Only read when a supplement is named. Raw: it goes into IndexedDB, which cannot store a reactive proxy.
  let supplements = $state.raw<Awaited<ReturnType<typeof loadSupplements>>['data'] | 'failed' | null>(null);
  $effect(() => {
    if (command?.type !== 'mark-supplement' || !command.query || supplements) return;
    loadSupplements(localDay(), () => {}).then((r) => (supplements = r.data), () => (supplements = 'failed'));
  });

  /** What the phrase will do, said before doing it; or why it cannot be done. */
  type Plan = { title: string; detail?: string; run: () => unknown } | { why: string };

  function named(query: string | undefined): RoutineExerciseDto | string {
    if (!query) return current ?? t('voice.setUnavailable');
    const found = matchSpokenExercise(query, exercises);
    if (found.kind === 'match') return found.exercise;
    if (found.kind === 'none') return t('voice.exerciseMissing');
    return t('voice.exerciseAmbiguous', { options: found.options.map((o) => exerciseName(o.exerciseName)).join(', ') });
  }

  const open = (exerciseId?: string) => goto(`/workout/${page.params.id}${exerciseId ? `/${exerciseId}` : ''}`, { replaceState: !!onScreen });

  const plan = $derived.by((): Plan | null => {
    if (!transcript.trim()) return { why: t('voice.noTranscript') };
    if (!command) return { why: t('voice.noCommand') };

    if (command.type === 'log-set') {
      const ex = named(command.exercise);
      if (typeof ex === 'string') return { why: ex };
      const n = command.setNumber ?? view.activeSet(ex);
      const row = n ? view.row(ex.exerciseId, n) : undefined;
      // Reps mean nothing on a plank or a treadmill: its time is typed.
      if (!n || !row || !view.setNumbers(ex).includes(n) || view.isTimed(ex)) return { why: t('voice.setUnavailable') };
      const { reps, weight, weightUnit = view.unit } = command;
      if (reps < 1 || reps > 100 || (weight !== undefined && weight > maxWeight(weightUnit))) return { why: t('voice.valuesInvalid') };
      const load = weight === undefined ? row.weight : weightUnit === view.unit ? weight : toDisplay(toKg(weight, weightUnit), view.unit);
      return {
        title: setText(load, view.unit, reps),
        detail: t('voice.setOf', { exercise: exerciseName(ex.exerciseName), n }),
        run: async () => {
          row.reps = reps;
          // Said once, it counts for both sides.
          if (row.repsRight != null) row.repsRight = null;
          if (row.weight !== load) {
            row.weight = load;
            view.weightChanged(ex, n);
          }
          await view.commit(ex.exerciseId, n, true);
          // On its own screen the set is seen ticked; anywhere else it has to be said.
          if (ex !== onScreen) nudge.show(t('voice.logged', { set: setText(load, view.unit, reps), exercise: exerciseName(ex.exerciseName) }), 3500, 'confirmation');
        },
      };
    }

    if (command.type === 'next-exercise') {
      const next = (onScreen && exercises[exercises.indexOf(onScreen) + 1]) ?? exercises.find((e) => e !== onScreen && view.activeSet(e) !== null);
      return next ? { title: exerciseName(next.exerciseName), detail: t('voice.goNext'), run: () => open(next.exerciseId) } : { why: t('voice.noNext') };
    }

    if (command.type === 'go-to-exercise') {
      const ex = named(command.query);
      return typeof ex === 'string' ? { why: ex } : { title: exerciseName(ex.exerciseName), detail: t('voice.goTo'), run: () => open(ex.exerciseId) };
    }

    const query = normalizeSupplementName(command.query);
    if (!query) return { why: t('voice.supplementUnclear') };
    if (!supplements) return null;
    if (supplements === 'failed') return { why: t('voice.supplementLoadError') };
    const list = supplements;
    const matches = list.items.filter((item) =>
      // By the name it is stored under or the one on screen.
      [item.name, supplementLabel(item.name)].map(normalizeSupplementName).some((name) => name === query || name.includes(query) || query.includes(name)));
    const [match] = matches;
    if (!match) return { why: t('voice.supplementMissing') };
    if (matches.length > 1) return { why: t('voice.supplementAmbiguous') };
    if (match.taken) return { why: t('voice.supplementAlready') };
    const label = supplementLabel(match.name);
    return {
      title: label,
      detail: t('voice.markTaken'),
      run: async () => {
        await persistMark(withMark(list, match.id, true), match.id, true);
        nudge.show(t('voice.taken', { name: label }), 3500, 'confirmation');
      },
    };
  });

  function onProgress(info: TinyAsrProgress) {
    if (info.status === 'downloading') progress = info.progress * 100;
  }

  function fail(error: unknown) {
    if (destroyed) return;
    const reason = error instanceof TinyAsrError ? error.reason : 'engine';
    retryDownload = reason === 'download' || reason === 'integrity' || reason === 'storage';
    failure =
      reason === 'unsupported' ? t('voice.unsupported')
      : reason === 'storage' ? t('voice.storageError')
      : retryDownload ? t('voice.downloadError')
      : t('voice.transcriptionError');
    stage = 'error';
  }

  async function download() {
    progress = 0;
    stage = 'downloading';
    try {
      await prepareTinyAsr(onProgress);
      if (!destroyed) stage = 'idle';
    } catch (error) {
      fail(error);
    }
  }

  function releaseMic() {
    clearTimeout(stopTimer);
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    recorder = null;
  }

  async function record() {
    transcript = '';
    retryDownload = false;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      failure = t('voice.unsupported');
      stage = 'error';
      return;
    }
    // Loads while the person talks, so the answer comes sooner. A failure here is told when transcribing.
    void prepareTinyAsr().catch(() => {});
    try {
      const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } });
      if (destroyed) return mic.getTracks().forEach((track) => track.stop());
      stream = mic;
      const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((type) => MediaRecorder.isTypeSupported(type));
      const active = new MediaRecorder(mic, mime ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      active.addEventListener('dataavailable', (event) => { if (event.data.size) chunks.push(event.data); });
      active.addEventListener('stop', () => {
        releaseMic();
        if (!destroyed) void transcribe(new Blob(chunks, { type: active.mimeType }));
      });
      active.start();
      recorder = active;
      stage = 'recording';
      navigator.vibrate?.(18);
      stopTimer = setTimeout(stop, MAX_RECORDING_MS);
    } catch (error) {
      releaseMic();
      if (destroyed) return;
      failure = error instanceof DOMException && error.name === 'NotAllowedError' ? t('voice.permission') : t('voice.captureError');
      stage = 'error';
    }
  }

  function stop() {
    if (recorder?.state !== 'recording') return;
    stage = 'transcribing';
    recorder.stop();
  }

  async function transcribe(audio: Blob) {
    try {
      const { text } = await transcribeWithTinyAsr(audio, { language: i18n.locale, onProgress });
      if (destroyed) return;
      transcript = text.trim();
      stage = 'result';
    } catch (error) {
      fail(error);
    }
  }

  async function apply() {
    if (!plan || 'why' in plan || applying) return;
    applying = true;
    try {
      await plan.run();
      onclose();
    } catch {
      failure = t('voice.applyError');
      stage = 'error';
    } finally {
      applying = false;
    }
  }

  // The Coach never talks while the microphone is listening.
  $effect(() => {
    coachVoice.micBusy = stage === 'recording';
    if (stage === 'recording') coachVoice.stop();
  });

  // The button just used leaves with its step: the keyboard goes on from the next one.
  $effect(() => {
    void stage;
    void tick().then(() => {
      const focused = document.activeElement;
      if (body && (!focused || focused === document.body || focused.tagName === 'DIALOG')) body.querySelector<HTMLElement>('[data-main]')?.focus({ preventScroll: true });
    });
  });

  onMount(async () => {
    const ready = await tinyAsrOnDevice();
    if (destroyed) return;
    if (ready) void record();
    else stage = 'offer';
  });

  onDestroy(() => {
    destroyed = true;
    coachVoice.micBusy = false;
    if (recorder?.state === 'recording') recorder.stop();
    releaseMic();
  });
</script>

{#snippet speak(label: string, primary: boolean)}
  <button type="button" class:primary class="speak" data-main={primary ? '' : undefined} onclick={record}><Icon name="mic" size={18} /> {label}</button>
{/snippet}

{#snippet examples()}
  <ul class="examples" aria-label={t('voice.examples')}>
    <li>{t('voice.example1')}</li>
    <li>{t('voice.example2')}</li>
    <li>{t('voice.example3')}</li>
  </ul>
{/snippet}

<Sheet title={t('voice.title')} {onclose}>
  <div class="voice" bind:this={body}>
    {#if stage === 'offer'}
      <p>{t('voice.offer', { mb: megabytes })}</p>
      {@render examples()}
      <button type="button" class="primary" data-main onclick={download}>{t('voice.download', { mb: megabytes })}</button>
    {:else if stage === 'downloading'}
      <p>{t('voice.downloading', { percent: Math.floor(progress) })}</p>
      <ProgressBar value={progress} label={t('voice.downloadLabel')} />
      {@render examples()}
    {:else if stage === 'checking' || stage === 'recording'}
      <p class="live" role="status">{#if stage === 'recording'}<LiveDot />{t('voice.recording')}{:else}{t('voice.opening')}{/if}</p>
      {@render examples()}
      <button type="button" class="primary speak" data-main aria-disabled={stage !== 'recording'} onclick={stop}><Icon name="stop" size={18} /> {t('voice.stop')}</button>
    {:else if stage === 'idle'}
      <p role="status">{t('voice.ready')}</p>
      {@render examples()}
      {@render speak(t('voice.dictate'), true)}
    {:else if stage === 'transcribing'}
      <p role="status">{t('voice.transcribing')}</p>
      <ProgressBar value={null} />
    {:else if stage === 'result'}
      <div class="plan" role="status">
        {#if !plan}
          <p>{t('voice.supplementSearching')}</p>
        {:else if 'why' in plan}
          <p>{plan.why}</p>
        {:else}
          <strong>{plan.title}</strong>
          {#if plan.detail}<span>{plan.detail}</span>{/if}
        {/if}
      </div>
      <label class="heard">
        <span>{t('voice.transcript')}</span>
        <textarea rows="2" bind:value={transcript}></textarea>
      </label>
      {#if plan && !('why' in plan)}
        <button type="button" class="primary" data-main data-commit aria-busy={applying} onclick={apply}>{t('voice.apply')}</button>
        {@render speak(t('voice.again'), false)}
      {:else}
        {@render speak(t('voice.again'), true)}
      {/if}
    {:else}
      <p role="alert">{failure}</p>
      <button type="button" class="primary" data-main onclick={retryDownload ? download : record}>{t('voice.retry')}</button>
    {/if}
  </div>
</Sheet>

<style>
  .voice {
    display: grid;
    gap: 0.75rem;
    overflow-wrap: anywhere;
  }
  p {
    margin: 0;
    text-wrap: pretty;
  }
  .live {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  .examples {
    display: grid;
    gap: 0.25rem;
    margin: 0;
    padding: 0;
    list-style: none;
    color: var(--muted);
    font-size: var(--t-sm);
  }
  .speak {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    width: 100%;
    min-height: 48px;
  }
  .speak:not(.primary) {
    border-radius: var(--radius-pill);
  }
  .plan {
    display: grid;
    gap: 0.25rem;
  }
  .plan strong {
    font-size: var(--t-xl);
    font-variant-numeric: tabular-nums;
    line-height: 1.2;
  }
  .plan span,
  .heard span {
    color: var(--muted);
    font-size: var(--t-sm);
  }
  .heard {
    display: grid;
    gap: 0.25rem;
  }
  .heard textarea {
    width: 100%;
    resize: vertical;
  }
</style>
