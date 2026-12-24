/**
 * How many groups of a long list to draw: the first ones at once, the rest a couple per frame, so the screen answers
 * before the whole list is ready. Call it while a component is being set up.
 */
export function inSteps(total: () => number, first = 2): { readonly shown: number } {
  let shown = $state(first);
  $effect(() => {
    if (shown >= total()) return;
    let timer: ReturnType<typeof setTimeout>;
    // After a paint, not before it.
    const frame = requestAnimationFrame(() => (timer = setTimeout(() => (shown += 2))));
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  });
  return {
    get shown() {
      return shown;
    },
  };
}
