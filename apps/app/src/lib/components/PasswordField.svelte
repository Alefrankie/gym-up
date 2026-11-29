<script lang="ts">
  import { tick } from 'svelte';
  import { t } from '#lib/i18n';
  import Icon from './Icon.svelte';

  let {
    value = $bindable(''),
    label,
    autocomplete,
    minlength,
  }: { value: string; label: string; autocomplete: 'current-password' | 'new-password'; minlength?: number } = $props();

  const id = $props.id();
  let input: HTMLInputElement;
  let shown = $state(false);

  async function toggle() {
    const { selectionStart, selectionEnd, selectionDirection } = input;
    shown = !shown;
    await tick();
    input.focus({ preventScroll: true });
    input.setSelectionRange(selectionStart, selectionEnd, selectionDirection ?? undefined);
  }
</script>

<div class="password">
  <label for={id}>{label}</label>
  <span class="field">
    <input {id} bind:this={input} type={shown ? 'text' : 'password'} bind:value {autocomplete} {minlength} required />
    <button type="button" class="eye" aria-pressed={shown} aria-label={shown ? t('auth.hidePassword') : t('auth.showPassword')}
      onpointerdown={(event) => {
        if (document.activeElement === input) event.preventDefault();
      }}
      onclick={toggle}>
      <Icon name={shown ? 'eyeOff' : 'eye'} size={22} />
    </button>
  </span>
</div>

<style>
  .password {
    display: grid;
    gap: 0.35rem;
  }
  .field {
    position: relative;
    display: block;
  }
  input {
    width: 100%;
    padding-right: 3.2rem;
  }
  input::-ms-reveal {
    display: none;
  }
  .eye {
    position: absolute;
    top: 0;
    right: 0;
    width: 3rem;
    min-height: 48px;
    padding: 0;
    display: grid;
    place-items: center;
    background: none;
    box-shadow: none;
    color: var(--muted);
  }
</style>
