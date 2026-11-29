<script lang="ts">
  import { onMount } from 'svelte';

  /**
   * A short, quiet burst of confetti in the accent colours (DR-0037 celebrations), drawn on a canvas
   * that ignores touches. Skipped entirely with reduced motion.
   */
  let { pieces = 90, duration = 1800 }: { pieces?: number; duration?: number } = $props();

  let canvas = $state<HTMLCanvasElement>();
  let gone = $state(false);

  onMount(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gone = true;
      return;
    }
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = (canvas.width = window.innerWidth * dpr);
    const h = (canvas.height = window.innerHeight * dpr);
    const css = getComputedStyle(document.documentElement);
    const colors = ['--accent', '--accent-hi', '--ember', '--text'].map((v) => css.getPropertyValue(v).trim() || '#ff6a2b');
    const bits = Array.from({ length: pieces }, () => ({
      x: w / 2 + (Math.random() - 0.5) * w * 0.2,
      y: h * 0.32,
      vx: (Math.random() - 0.5) * 14 * dpr,
      vy: (-Math.random() * 14 - 6) * dpr,
      r: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.3,
      s: (Math.random() * 6 + 5) * dpr,
      c: colors[Math.floor(Math.random() * colors.length)]!,
    }));
    const start = performance.now();
    let frame = 0;
    const draw = (now: number) => {
      const t = (now - start) / duration;
      ctx.clearRect(0, 0, w, h);
      ctx.globalAlpha = Math.max(0, 1 - t * t);
      for (const b of bits) {
        b.vy += 0.45 * dpr;
        b.vx *= 0.985;
        b.x += b.vx;
        b.y += b.vy;
        b.r += b.vr;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.r);
        ctx.fillStyle = b.c;
        ctx.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2);
        ctx.restore();
      }
      if (t < 1) frame = requestAnimationFrame(draw);
      else gone = true;
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  });
</script>

{#if !gone}<canvas bind:this={canvas} class="confetti" aria-hidden="true"></canvas>{/if}

<style>
  .confetti {
    position: fixed;
    inset: 0;
    z-index: 70;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
</style>
