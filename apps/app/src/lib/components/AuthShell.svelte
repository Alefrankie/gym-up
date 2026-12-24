<script lang="ts">
  import type { Snippet } from 'svelte';
  import authHero from '../assets/auth-hero.jpg';

  let {
    title,
    lead,
    children,
    actions,
    compact = false,
  }: { title: string; lead: string; children: Snippet; actions: Snippet; compact?: boolean } = $props();
</script>

<div class="shell" class:compact>
  <div class="hero-backdrop" aria-hidden="true">
    <img class="hero-photo" src={authHero} alt="" decoding="async" />
    <div class="hero-fade"></div>
  </div>

  <header class="brand">
    <span class="mark" aria-hidden="true">
      <svg viewBox="0 0 48 48" width="34" height="34" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 26v-8M11 29V15M37 29V15M42 26v-8M11 22h26"/><path d="M24 40V28M19 33l5-5 5 5"/></svg>
    </span>
    <span class="word">Gym Up</span>
  </header>

  <!-- role, not <main>: the app's <main> brings the padding and entrance of the signed-in screens. -->
  <div class="body" role="main">
    <div class="accent-bar" aria-hidden="true"></div>
    <h1>{title}</h1>
    <p class="lead">{lead}</p>
    {@render children()}
    <div class="actions">{@render actions()}</div>
  </div>
</div>

<style>
  .shell {
    position: relative;
    min-height: 100dvh;
    max-width: 29rem;
    margin: 0 auto;
    padding: calc(env(safe-area-inset-top) + 1.5rem) 1.375rem calc(2rem + env(safe-area-inset-bottom));
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 2rem;
    overflow-x: clip;
  }
  .shell.compact {
    justify-content: flex-start;
    gap: 1.5rem;
  }

  .hero-backdrop {
    position: absolute;
    inset: 0 0 auto 0;
    height: 27rem;
    overflow: hidden;
    pointer-events: none;
  }
  .compact .hero-backdrop {
    height: 17rem;
  }
  .hero-photo {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: 42% 28%;
    filter: contrast(1.06) brightness(0.92);
    transform-origin: 50% 35%;
  }
  .hero-fade {
    position: absolute;
    inset: 0;
    background: linear-gradient(
      180deg,
      var(--auth-hero-scrim-top) 0%,
      rgb(15 14 13 / 0.08) 28%,
      var(--auth-hero-scrim-mid) 56%,
      var(--auth-hero-scrim-low) 82%,
      var(--bg) 100%
    );
  }

  .brand {
    position: relative;
    z-index: 2;
    display: flex;
    align-items: center;
    gap: 0.625rem;
  }
  .mark {
    display: grid;
    place-items: center;
    width: 2.125rem;
    height: 2.125rem;
    border-radius: 10px;
    background: var(--accent);
    color: var(--accent-ink);
    box-shadow: var(--shadow-mark);
  }
  .mark svg {
    width: 1.2rem;
    height: 1.2rem;
  }
  .word {
    font-weight: 700;
    font-size: var(--t-md);
    letter-spacing: -0.02em;
    text-shadow: 0 2px 12px rgb(0 0 0 / 0.65);
  }

  .body {
    position: relative;
    z-index: 2;
    margin-top: auto;
    padding-top: 8.5rem;
  }
  .compact .body {
    margin-top: 0;
    padding-top: 2.5rem;
  }
  @media (max-height: 700px) {
    .body {
      padding-top: 3.5rem;
    }
    .compact .body {
      padding-top: 1.25rem;
    }
  }

  .accent-bar {
    width: 1.875rem;
    height: 3px;
    border-radius: var(--radius-pill);
    background: var(--accent);
    margin-bottom: 0.875rem;
  }
  h1 {
    margin: 0;
    font-family: var(--font-body);
    font-weight: 700;
    font-size: var(--t-hero);
    letter-spacing: -0.045em;
    line-height: 1.02;
    text-wrap: balance;
  }
  .compact h1 {
    font-size: var(--t-num);
    letter-spacing: -0.035em;
  }
  .lead {
    margin: 0.625rem 0 1.625rem;
    color: var(--muted);
    font-size: var(--t-base);
    line-height: 1.45;
  }
  .compact .lead {
    margin: 0.5rem 0 1.35rem;
  }

  /* Open editorial fields on warm charcoal */
  .body :global(label),
  .body :global(legend) {
    font-size: var(--t-sm);
    font-weight: 500;
    color: var(--muted);
    letter-spacing: 0.005em;
  }
  .body :global(input:not([type='radio'])) {
    min-height: 52px;
    padding: 0 1rem;
    border: 0;
    border-radius: var(--radius-field);
    background: var(--auth-field-bg);
    box-shadow: 0 0 0 1px var(--line-strong) inset;
    color: var(--text);
    font-size: var(--t-base);
    transition:
      box-shadow 180ms var(--ease),
      background-color 180ms var(--ease);
  }
  .body :global(input:not([type='radio'])::placeholder) {
    color: var(--faint);
    opacity: 1;
  }
  .body :global(input:not([type='radio']):focus) {
    outline: none;
    background: var(--auth-field-focus);
    box-shadow:
      0 0 0 1.5px var(--accent) inset,
      0 0 0 4px var(--accent-soft);
  }
  .body :global(input:not([type='radio'])[aria-invalid='true']) {
    box-shadow:
      0 0 0 1.5px var(--danger) inset,
      0 0 0 4px var(--danger-soft);
  }
  /* Browser autofill stays on the warm charcoal palette. */
  .body :global(input:-webkit-autofill) {
    -webkit-text-fill-color: var(--text);
    caret-color: var(--accent);
    box-shadow:
      0 0 0 1px var(--line-strong) inset,
      0 0 0 100px var(--surface) inset;
  }
  .body :global(label small) {
    color: var(--faint);
    font-size: var(--t-xs);
    line-height: 1.4;
  }
  .body :global(.seg) {
    padding: 4px;
    border-radius: var(--radius-field);
    background: var(--auth-field-bg);
    box-shadow: 0 0 0 1px var(--line-strong) inset;
  }
  .body :global(.seg label) {
    min-height: 44px;
    border-radius: 10px;
    font-weight: 600;
  }

  .actions {
    display: grid;
    gap: 0.75rem;
    padding-top: 1.35rem;
  }
  .actions :global(.primary) {
    margin-top: 0;
    min-height: 54px;
    border-radius: var(--radius-pill);
    background: var(--accent);
    color: var(--accent-ink);
    box-shadow: var(--shadow-cta);
    font-size: var(--t-base);
    font-weight: 700;
    letter-spacing: -0.01em;
    gap: 0.4rem;
  }
  .actions :global(.primary:active:not(:disabled, [aria-busy='true'])) {
    background: var(--accent-hi);
  }
  .actions :global(.alt) {
    margin: 0.25rem 0 0;
    text-align: center;
    color: var(--muted);
    font-size: var(--t-sm);
  }
  .actions :global(.alt a) {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    padding: 0 0.25rem;
    color: var(--text);
    font-weight: 600;
    text-decoration-line: underline;
    text-decoration-thickness: 1.5px;
    text-underline-offset: 0.3em;
    text-decoration-color: var(--accent);
  }

  @media (min-width: 520px) {
    .shell {
      padding-inline: 2rem;
    }
    .hero-backdrop {
      mask-image: linear-gradient(90deg, transparent 0%, black 12%, black 88%, transparent 100%);
    }
  }
  @media (forced-colors: active) {
    .body :global(input:not([type='radio'])) {
      border: 1px solid CanvasText;
    }
    .body :global(input:not([type='radio']):focus) {
      border-color: Highlight;
    }
  }
</style>
