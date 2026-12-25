<script lang="ts">
  import { onMount } from 'svelte';
  import { PATTERNS, progressAt, scene, type Movement, type Paint, type Shape } from '#lib/movement';

  /**
   * Side-view figure performing the exercise (DR-0041). Animated in the exercise header and technique sheet, a still
   * end pose in lists. Reduced motion always shows the still pose. The loop pauses while off screen or hidden.
   */
  let {
    movement,
    size = 120,
    animate = false,
    thumb = false,
    label,
  }: {
    movement: Movement;
    size?: number;
    animate?: boolean;
    /** Tighter frame for list thumbnails. */
    thumb?: boolean;
    label?: string;
  } = $props();

  const uid = $props.id();
  let el = $state<SVGSVGElement>();
  let t = $state(1);
  const shapes = $derived(scene(movement.pattern, movement.implement, t));
  const box = $derived((thumb ? PATTERNS[movement.pattern].thumb : PATTERNS[movement.pattern].box).join(' '));

  const fills: Record<Paint, string> = {
    skin: `url(#${uid}-skin)`,
    far: 'var(--figure-far)',
    hot: `url(#${uid}-hot)`,
    halo: 'var(--accent)',
    plate: 'var(--figure-plate)',
    iron: 'var(--figure-iron)',
    ironDim: 'var(--figure-iron-dim)',
    bench: 'var(--figure-bench)',
  };
  const fill = (s: Shape) => ('paint' in s ? fills[s.paint] : 'none');

  onMount(() => {
    if (!animate || !el) return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    let visible = true;
    let raf = 0;
    let start = performance.now();
    let pausedAt = 0;
    let drawn = 0;
    const frame = (now: number) => {
      // 30 drawings a second are enough for a slow repetition. The figure stays on screen for a whole exercise,
      // and following a 120 Hz phone would redraw it four times as often.
      if (now - drawn > 30) {
        drawn = now;
        t = progressAt(movement.pattern, (now - start) / 1000);
      }
      raf = requestAnimationFrame(frame);
    };
    const sync = () => {
      const run = visible && !document.hidden && !reduce.matches;
      if (run && !raf) {
        if (pausedAt) start += performance.now() - pausedAt;
        pausedAt = 0;
        raf = requestAnimationFrame(frame);
      } else if (!run && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
        pausedAt = performance.now();
        if (reduce.matches) t = 1;
      }
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      sync();
    });
    io.observe(el);
    document.addEventListener('visibilitychange', sync);
    reduce.addEventListener('change', sync);
    sync();
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener('visibilitychange', sync);
      reduce.removeEventListener('change', sync);
    };
  });
</script>

<svg
  bind:this={el}
  class="mfig"
  class:thumb
  viewBox={box}
  width={size}
  height={size}
  role={label ? 'img' : undefined}
  aria-label={label}
  aria-hidden={label ? undefined : 'true'}
>
  <defs>
    <linearGradient id={`${uid}-skin`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" style="stop-color: var(--figure-skin-hi)" />
      <stop offset="1" style="stop-color: var(--figure-skin-lo)" />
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
  {#snippet draw(list: Shape[])}
    {#each list as s, i (i)}
      {#if s.k === 'path'}
        <path d={s.d} style:fill={fill(s)} />
      {:else if s.k === 'circle'}
        <circle cx={s.cx} cy={s.cy} r={s.r} style:fill={s.hollow ? 'none' : fill(s)} style:stroke={s.stroke ? fills[s.stroke] : undefined} stroke-width={s.sw} />
      {:else if s.k === 'ellipse'}
        <ellipse cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} transform={`rotate(${s.rot} ${s.cx} ${s.cy})`} style:fill={fill(s)} />
      {:else if s.k === 'rect'}
        <rect x={s.x} y={s.y} width={s.w} height={s.h} rx={s.rx} style:fill={fill(s)} style:stroke={s.stroke ? fills[s.stroke] : undefined} stroke-width={s.sw} />
      {:else if s.k === 'line'}
        <line x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} style:stroke={fills[s.paint]} stroke-width={s.sw} />
      {:else if s.k === 'floor'}
        {#if !thumb}<line class="floor" x1="8" y1={s.y} x2="192" y2={s.y} />{/if}
      {:else if s.k === 'glow'}
        <g filter={`url(#${uid}-glow)`} opacity={s.opacity}>{@render draw(s.shapes)}</g>
      {/if}
    {/each}
  {/snippet}
  {@render draw(shapes)}
</svg>

<style>
  .mfig {
    flex: none;
    display: block;
    overflow: hidden;
  }
  .floor {
    stroke: var(--figure-floor);
    stroke-width: 1.2;
    stroke-linecap: round;
  }
</style>
