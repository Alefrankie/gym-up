<script lang="ts" module>
  type Region = { muscle: string; view: 'front' | 'back'; d: string; mirror: boolean };

  // Organic figure (DR-0037). One half is drawn (left side of the figure) and mirrored.
  // Coordinates live in a 100 x 200 box, figure centred on x = 50.
  const ARM_UPPER = 'M21 52 C24 52 27 51 29 50 C29 57 28 63 27 68 C24 68 21 67 19 66 C19 61 20 56 21 52 Z';
  const FOREARM = 'M19 70 C22 71 25 71 27 71 C26 80 25 88 23 95 C20 95 17 94 15 93 C16 85 17 77 19 70 Z';
  const SHOULDER = 'M27 35 C23 38 21 44 21 50 C24 50 27 48 29 45 C31 41 33 38 34 36 C31 35 29 35 27 35 Z';
  export const REGIONS: Region[] = [
    // front
    { muscle: 'traps', view: 'front', d: 'M44 28 C46 27 49 27 50 27 L50 31 C47 31 44 31 41 31 C42 30 43 29 44 28 Z', mirror: true },
    { muscle: 'shoulders', view: 'front', d: SHOULDER, mirror: true },
    { muscle: 'chest', view: 'front', d: 'M35 36 C40 34 46 34 49.5 36 L49.5 51 C44 55 37 54 33.5 49 C32.5 44 33 39 35 36 Z', mirror: true },
    { muscle: 'biceps', view: 'front', d: ARM_UPPER, mirror: true },
    { muscle: 'forearms', view: 'front', d: FOREARM, mirror: true },
    { muscle: 'abdominals', view: 'front', d: 'M40 56 C43 56 47 56 49.5 56 L49.5 92 C46 94 42 93 40.5 90 C40 79 39.5 67 40 56 Z', mirror: true },
    { muscle: 'abductors', view: 'front', d: 'M32.5 99 C34 99 35 99 36 99 C36 109 36 119 36 128 C34 127 33 126 32 125 C32 116 32 107 32.5 99 Z', mirror: true },
    { muscle: 'quadriceps', view: 'front', d: 'M37 100 C41 101 45 102 48 103 C48 116 47.5 129 46.5 141 C43 143 40 143 37.5 141 C37 127 36.8 113 37 100 Z', mirror: true },
    { muscle: 'adductors', view: 'front', d: 'M48.6 106 L49.6 106 L49.6 129 C47.5 130 46 131 45 131 C46.5 122 47.8 114 48.6 106 Z', mirror: true },
    { muscle: 'calves', view: 'front', d: 'M37 148 C40 147 43 147 46 148 C45.5 161 45 173 44 185 C42 186 39.5 186 37.5 185 C37 172 36.8 160 37 148 Z', mirror: true },
    // Cardio works no single muscle: the heart lights up.
    { muscle: 'cardio', view: 'front', d: 'M50 53 C43 48.5 42.5 43 46 41.8 C48 41.2 49.3 42.6 50 44 C50.7 42.6 52 41.2 54 41.8 C57.5 43 57 48.5 50 53 Z', mirror: false },
    // back
    { muscle: 'traps', view: 'back', d: 'M44 26 C46 26 49 26 50 26 L50 50 C45 46 39 41 34 37 C37 32 41 28 44 26 Z', mirror: true },
    { muscle: 'shoulders', view: 'back', d: SHOULDER, mirror: true },
    { muscle: 'upper_back', view: 'back', d: 'M37 41 C41 45 46 49 49.5 51 L49.5 62 C45 62 41 61 38 60 C37 54 36.5 47 37 41 Z', mirror: true },
    { muscle: 'lats', view: 'back', d: 'M33.5 50 C35 55 37 60 38.5 64 C39.5 69 40.5 73 41 77 C38 74 36 71 34.5 68 C32.5 62 32 56 33.5 50 Z', mirror: true },
    { muscle: 'lower_back', view: 'back', d: 'M42 66 C44.5 66 47 66 49.5 66 L49.5 92 C46.5 93 43.5 93 41.5 92 C41.5 83 41.5 74 42 66 Z', mirror: true },
    { muscle: 'triceps', view: 'back', d: ARM_UPPER, mirror: true },
    { muscle: 'forearms', view: 'back', d: FOREARM, mirror: true },
    { muscle: 'glutes', view: 'back', d: 'M34 96 C39 95 45 95 49.5 96 L49.5 117 C44 123 37 122 33.5 115 C33 108 33 102 34 96 Z', mirror: true },
    { muscle: 'hamstrings', view: 'back', d: 'M34.5 121 C39 121 44 122 48.4 123 C48 132 47.5 140 46.5 148 C43 149 39.5 149 36.5 148 C35.5 139 35 130 34.5 121 Z', mirror: true },
    { muscle: 'abductors', view: 'back', d: 'M30.5 99 L33 99 L33 117 C32 116.5 31 116 30.5 115.5 Z', mirror: true },
    { muscle: 'calves', view: 'back', d: 'M37 152 C40 151 43 151 46 152 C45.5 164 45 175 44 185 C42 186 39.5 186 37.5 185 C37 173 36.8 162 37 152 Z', mirror: true },
  ];

  /** The view that shows a muscle best. */
  export function viewFor(muscle: string): 'front' | 'back' {
    return ['traps', 'upper_back', 'lats', 'lower_back', 'glutes', 'hamstrings', 'triceps'].includes(muscle) ? 'back' : 'front';
  }

  // Bust (DR-0037 canvas): one smooth silhouette in a 120 x 150 box, centred on x = 60. Only worked muscles are drawn.
  const BUST_HEAD = 'M60 6c9 0 15 7 15 16s-6 17-15 17-15-8-15-17S51 6 60 6z';
  const BUST_BODY =
    'M44 38c-14 3-26 9-30 22-3 10-4 30-3 46 1 6 9 6 10 0l3-32 6 16c0 18 2 38 6 54h48c4-16 6-36 6-54l6-16 3 32c1 6 9 6 10 0 ' +
    '1-16 0-36-3-46-4-13-16-19-30-22-5 6-10 9-16 9s-11-3-16-9z';
  // Left side shapes (mirrored around x = 60) and centred ones.
  const BUST: Record<string, { d: string; mirror: boolean }[]> = {
    chest: [{ d: 'M38 56c6-4 14-5 20-2v22c-8 2-17 0-22-6-3-4-2-11 2-14z', mirror: true }],
    shoulders: [{ d: 'M30 46c-6 3-9 9-9 15l9-2c2-5 4-9 8-12z', mirror: true }],
    traps: [{ d: 'M47 40c3 5 8 8 13 8v-6c-5 0-8-2-10-5z', mirror: true }],
    biceps: [{ d: 'M15 62c2-2 6-2 8 0l-1 26c-2 2-5 2-7 0z', mirror: true }],
    triceps: [{ d: 'M15 62c2-2 6-2 8 0l-1 26c-2 2-5 2-7 0z', mirror: true }],
    forearms: [{ d: 'M13 92c2-1 6-1 8 0l-1 12c-2 1-5 1-7 0z', mirror: true }],
    abdominals: [{ d: 'M52 80h16v34c-5 3-11 3-16 0z', mirror: false }],
    upper_back: [{ d: 'M40 50c6 4 13 6 20 6v16c-8 0-15-4-20-10z', mirror: true }],
    lats: [{ d: 'M34 64c4 8 8 16 18 22l-2 14c-8-6-14-14-16-24z', mirror: true }],
    cardio: [{ d: 'M60 80C46 70 45 59 52.5 57C56.5 56 59 58.5 60 61.5C61 58.5 63.5 56 67.5 57C75 59 74 70 60 80Z', mirror: false }],
    lower_back: [{ d: 'M50 96h20v20c-6 3-14 3-20 0z', mirror: false }],
  };

  // Left half of the body outline; mirrored for the right half.
  export const HALF =
    'M50 24 C46 24 45 27 44 29 C38 30 30 31 26 35 C21 39 20 46 20 52 L18 70 C17 78 15 88 14 96 ' +
    'C13 101 15 105 18 104 C21 103 22 99 23 94 C25 84 27 76 28 68 L30 56 C31 62 32 70 32 78 ' +
    'C32 86 31 92 32 98 C31 112 33 128 35 142 C36 156 35 170 37 186 C38 192 44 194 47 191 ' +
    'C47 180 47 166 47 152 C47 140 48 120 50 108 Z';
</script>

<script lang="ts">
  let {
    primary,
    secondary = [],
    view = 'auto',
    size = 56,
    label,
  }: {
    primary: string;
    secondary?: string[];
    view?: 'auto' | 'front' | 'back' | 'both';
    size?: number;
    label?: string;
  } = $props();

  const uid = $props.id();
  // Only a figure that leads its screen breathes. A list draws dozens, and moving that many blurs kept the phone busy at rest.
  const glow = $derived(size >= 80 ? 'glow alive' : 'glow');
  const views = $derived<Array<'front' | 'back'>>(
    view === 'both' ? ['front', 'back'] : [view === 'auto' ? viewFor(primary) : view],
  );

  // A single view is framed on the worked area, like the design: a bust for upper-body muscles, the legs otherwise.
  // At small sizes a whole body reads as a chubby doll; a close frame reads as anatomy.
  const LEGS = ['quadriceps', 'hamstrings', 'glutes', 'calves', 'adductors', 'abductors'];
  const frame = $derived(views.length === 2 ? null : LEGS.includes(primary) ? { x: 22, y: 90, w: 56, h: 102 } : { x: 6, y: 0, w: 88, h: 104 });
  const box = $derived(frame ? `${frame.x} ${frame.y} ${frame.w} ${frame.h}` : '0 0 210 200');
  // Same footprint callers already reserve: the frame fills the width, the height follows the frame.
  const width = $derived(!frame ? size * 2.1 : LEGS.includes(primary) ? size : size * 1.25);
  const height = $derived(frame ? (width * frame.h) / frame.w : size * 2);

  const bust = $derived(views.length === 1 && !LEGS.includes(primary));
  const bustParts = $derived(
    [primary, ...secondary.filter((m) => m !== primary)].flatMap((m) => (BUST[m] ?? []).map((part) => ({ ...part, hot: m === primary }))),
  );

  const tone = (m: string) => (m === primary ? 'p' : secondary.includes(m) ? 's' : 'n');
  const primaryRegions = (v: 'front' | 'back') => REGIONS.filter((r) => r.view === v && r.muscle === primary);
</script>

{#if bust}
  <svg
    class="fig"
    viewBox="0 0 120 150"
    width={size * 1.25}
    height={size * 1.25 * 1.25}
    role={label ? 'img' : undefined}
    aria-label={label}
    aria-hidden={label ? undefined : 'true'}
  >
    <defs>
      <linearGradient id={`${uid}-bskin`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#3a322d" />
        <stop offset="1" stop-color="#231e1b" />
      </linearGradient>
      <radialGradient id={`${uid}-bhot`} cx="50%" cy="40%" r="60%">
        <stop offset="0" style="stop-color: color-mix(in oklab, var(--accent-hi) 70%, white)" />
        <stop offset="0.55" style="stop-color: var(--accent)" />
        <stop offset="1" style="stop-color: var(--accent-deep)" />
      </radialGradient>
      <filter id={`${uid}-bglow`} x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="6" />
      </filter>
    </defs>
    <path d={BUST_HEAD} fill={`url(#${uid}-bskin)`} />
    <path d={BUST_BODY} fill={`url(#${uid}-bskin)`} />
    {#each bustParts.filter((p) => p.hot) as part}
      <path d={part.d} class={glow} filter={`url(#${uid}-bglow)`} />
      {#if part.mirror}<path d={part.d} class={glow} filter={`url(#${uid}-bglow)`} transform="translate(120 0) scale(-1 1)" />{/if}
    {/each}
    {#each bustParts as part}
      <path d={part.d} style={`fill: ${part.hot ? `url(#${uid}-bhot)` : 'var(--done-edge)'}`} opacity={part.hot ? 1 : 0.85} />
      {#if part.mirror}<path d={part.d} style={`fill: ${part.hot ? `url(#${uid}-bhot)` : 'var(--done-edge)'}`} opacity={part.hot ? 1 : 0.85} transform="translate(120 0) scale(-1 1)" />{/if}
    {/each}
  </svg>
{:else}
<svg
  class="fig"
  viewBox={box}
  {width}
  {height}
  role={label ? 'img' : undefined}
  aria-label={label}
  aria-hidden={label ? undefined : 'true'}
>
  <defs>
    <linearGradient id={`${uid}-skin`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3d342e" />
      <stop offset="1" stop-color="#241f1c" />
    </linearGradient>
    <radialGradient id={`${uid}-hot`} cx="50%" cy="35%" r="70%">
      <stop offset="0" style="stop-color: color-mix(in oklab, var(--accent-hi) 70%, white)" />
      <stop offset="0.55" style="stop-color: var(--accent)" />
      <stop offset="1" style="stop-color: var(--accent-deep)" />
    </radialGradient>
    <filter id={`${uid}-glow`} x="-60%" y="-60%" width="220%" height="220%">
      <feGaussianBlur stdDeviation="4" />
    </filter>
  </defs>
  {#each views as v, i}
    <g transform={`translate(${i * 110} 0)`}>
      <ellipse cx="50" cy="13" rx="8" ry="9.5" fill={`url(#${uid}-skin)`} />
      <path d={HALF} fill={`url(#${uid}-skin)`} />
      <path d={HALF} fill={`url(#${uid}-skin)`} transform="translate(100 0) scale(-1 1)" />
      <!-- Soft glow behind the worked muscle. -->
      {#each primaryRegions(v) as r}
        <path d={r.d} class={glow} filter={`url(#${uid}-glow)`} />
        {#if r.mirror}<path d={r.d} class={glow} filter={`url(#${uid}-glow)`} transform="translate(100 0) scale(-1 1)" />{/if}
      {/each}
      <!-- Untrained muscles are left out: one smooth silhouette, and a list of figures stays light. -->
      {#each REGIONS.filter((r) => r.view === v && tone(r.muscle) !== 'n') as r}
        <path d={r.d} class={`m ${tone(r.muscle)}`} fill={tone(r.muscle) === 'p' ? `url(#${uid}-hot)` : undefined} />
        {#if r.mirror}
          <path d={r.d} class={`m ${tone(r.muscle)}`} fill={tone(r.muscle) === 'p' ? `url(#${uid}-hot)` : undefined} transform="translate(100 0) scale(-1 1)" />
        {/if}
      {/each}
    </g>
  {/each}
</svg>
{/if}

<style>
  .fig {
    flex: none;
    display: block;
    overflow: hidden;
  }
  .m {
    stroke-linejoin: round;
  }
  .m.s {
    fill: var(--done-edge);
    stroke: rgb(0 0 0 / 0.25);
    stroke-width: 0.6;
  }
  .m.p {
    stroke: none;
  }
  .glow {
    fill: var(--accent);
    opacity: 0.55;
  }
  /* The worked muscle of a large figure breathes softly: it reads alive, not printed. */
  @media (prefers-reduced-motion: no-preference) {
    .alive {
      animation: breathe 2.6s ease-in-out infinite;
    }
  }
  @keyframes breathe {
    50% {
      opacity: 0.25;
    }
  }
</style>
