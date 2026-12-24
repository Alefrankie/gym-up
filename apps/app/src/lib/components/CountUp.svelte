<script lang="ts">
  import { dateLocale } from '#lib/i18n';
  import { fixedNumber } from '#lib/number-format';

  /**
   * A number that counts up to its value when it first shows, then follows changes (DR-0037 "life").
   * Reduced motion shows the value at once. Screen readers always get the final value.
   */
  let { value, decimals = 0, duration = 700 }: { value: number; decimals?: number; duration?: number } = $props();

  let shown = $state(0);
  let from = 0;

  $effect(() => {
    const to = value;
    if (typeof matchMedia === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      shown = to;
      from = to;
      return;
    }
    const start = performance.now();
    const origin = from;
    let frame = 0;
    const step = (now: number) => {
      // A frame may carry a time before `start`: without the floor the count opens below zero.
      const p = Math.min(1, Math.max(0, (now - start) / duration));
      const eased = 1 - (1 - p) ** 3;
      shown = origin + (to - origin) * eased;
      if (p < 1) frame = requestAnimationFrame(step);
      else from = to;
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  });

  const text = $derived(fixedNumber(shown, dateLocale(), decimals));
  const final = $derived(fixedNumber(value, dateLocale(), decimals));
</script>

<span class="count"><span class="sr-only">{final}</span><span aria-hidden="true">{text}</span></span>

<style>
  .count {
    position: relative; /* holds the .sr-only number in place */
    font-variant-numeric: tabular-nums;
  }
</style>
