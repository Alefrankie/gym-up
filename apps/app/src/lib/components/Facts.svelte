<script lang="ts">
  import { unbroken, type Fact } from '#lib/facts';

  /**
   * Short facts in one line: "Pecho + Espalda · 6 ejercicios · ≈ 40 min". When they do not fit, the next one starts
   * a new line and its dot disappears, so no line begins or ends with a loose dot.
   */
  let { of }: { of: Fact[] } = $props();
  const shown = $derived(of.filter((f): f is string => !!f).map(unbroken));
</script>

<span class="facts"><span class="run">{#each shown as fact, i}<span class="fact">{#if i}<span class="dot">{' · '}</span>{/if}{fact}</span>{/each}</span></span>

<style>
  /* Each dot sits in the space before its fact; at the start of a line that space is outside the box, and cut. */
  .facts {
    display: block;
    min-width: 0;
    overflow-x: clip;
    overflow-wrap: anywhere;
  }
  .run {
    display: block;
    margin-left: -0.55em;
  }
  .fact {
    position: relative;
    display: inline-block;
    max-width: 100%;
    padding-left: 0.55em;
  }
  .dot {
    position: absolute;
    left: 0;
    width: 0.55em;
    text-align: center;
    white-space: nowrap;
  }
</style>
