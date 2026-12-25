<script lang="ts" generics="T extends string">
  /**
   * The one segmented control (DR-0037): one track, the active segment lifts to --raised.
   * Buttons by default (`role` group or tablist); with `name` it renders a radio group for forms.
   */
  let {
    options,
    value = $bindable(),
    ariaLabel,
    name,
    role = 'group',
    style,
    onchange,
  }: {
    options: { value: T; label: string }[];
    value: T;
    ariaLabel?: string;
    name?: string;
    role?: 'group' | 'tablist';
    style?: string;
    onchange?: (value: T) => void;
  } = $props();

  function pick(next: T) {
    if (next === value) return;
    value = next;
    onchange?.(next);
  }
</script>

{#if name}
  <div class="seg" role="radiogroup" aria-label={ariaLabel} {style}>
    {#each options as o (o.value)}
      <label class:on={value === o.value}>
        <input type="radio" {name} value={o.value} checked={value === o.value} onchange={() => pick(o.value)} />
        {o.label}
      </label>
    {/each}
  </div>
{:else}
  <div class="seg" {role} aria-label={ariaLabel} {style}>
    {#each options as o (o.value)}
      {#if role === 'tablist'}
        <button type="button" role="tab" aria-selected={value === o.value} class:on={value === o.value} onclick={() => pick(o.value)}>{o.label}</button>
      {:else}
        <button type="button" aria-pressed={value === o.value} class:on={value === o.value} onclick={() => pick(o.value)}>{o.label}</button>
      {/if}
    {/each}
  </div>
{/if}

<style>
  .seg {
    display: flex;
    flex-wrap: wrap;
    gap: 2px;
    padding: 2px;
    border-radius: var(--radius-sm);
    background: var(--bg);
    box-shadow: 0 0 0 1px var(--line) inset;
  }
  .seg button,
  .seg label {
    position: relative;
    flex: 1;
    display: grid;
    place-items: center;
    min-height: 36px;
    margin: 0;
    padding: 0.3rem 0.5rem;
    border-radius: 6px;
    background: none;
    box-shadow: none;
    color: var(--muted);
    font-size: var(--t-sm);
    font-weight: 500;
    cursor: pointer;
    transition:
      background-color 160ms var(--ease),
      color 160ms var(--ease);
  }
  /* It looks 36px tall; the finger gets 44. */
  .seg button::after,
  .seg label::after {
    content: '';
    position: absolute;
    inset: -4px 0;
  }
  .seg button.on,
  .seg label.on {
    background: var(--raised);
    color: var(--text);
  }
  .seg input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
  .seg label:has(input:focus-visible) {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
</style>
