<script lang="ts" generics="T extends string">
  import Dropdown from './Dropdown.svelte';
  import Icon from './Icon.svelte';

  /** A form field that picks one value: the field-look trigger opens the app's one Dropdown list. */
  let {
    value = $bindable(),
    options,
    label,
    onchange,
  }: {
    value: T;
    options: { value: T; label: string }[];
    label?: string;
    onchange?: (value: T) => void;
  } = $props();

  let open = $state(false);
  let trigger = $state<HTMLButtonElement>();
  const uid = $props.id();

  const current = $derived(options.find((o) => o.value === value));

  function choose(v: T) {
    const changed = v !== value;
    value = v;
    open = false;
    if (changed) onchange?.(v);
  }
</script>

<div class="select">
  <button
    bind:this={trigger}
    type="button"
    id={`${uid}-trigger`}
    class="trigger"
    class:open
    aria-haspopup="listbox"
    aria-expanded={open}
    aria-controls={open ? `${uid}-list` : undefined}
    aria-label={label && `${label}: ${current?.label ?? ''}`}
    onclick={() => (open = !open)}
    onkeydown={(e) => {
      if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        e.preventDefault();
        open = true;
      }
    }}
  >
    <span class="value">{current?.label ?? ''}</span>
    <span class="chev"><Icon name="down" size={16} /></span>
  </button>
  {#if open && trigger}
    <Dropdown id={`${uid}-list`} anchor={trigger} {options} selected={value} ariaLabel={label} onpick={choose} onclose={() => (open = false)} />
  {/if}
</div>

<style>
  .select {
    min-width: 0;
  }
  .trigger {
    width: 100%;
    min-height: var(--control);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    padding: 0.5rem 0.75rem;
    border-radius: var(--radius-sm);
    background: var(--surface);
    border: 2px solid var(--control-edge);
    box-shadow: none;
    color: var(--text);
    font-weight: 400;
    text-align: left;
  }
  .trigger.open,
  .trigger:focus-visible {
    border-color: var(--accent);
    box-shadow: none;
    outline: none;
  }
  .value {
    min-width: 0;
    overflow-wrap: anywhere;
    hyphens: auto;
  }
  .trigger .chev {
    flex: none;
    display: grid;
    color: var(--muted);
    transition: transform 260ms var(--ease);
  }
  .open .chev {
    transform: rotate(180deg);
  }
  @media (forced-colors: active) {
    .trigger.open, .trigger:focus-visible { border-color: Highlight; }
  }
  @media (prefers-reduced-motion: reduce) {
    .trigger .chev { transition: none; }
  }
</style>
