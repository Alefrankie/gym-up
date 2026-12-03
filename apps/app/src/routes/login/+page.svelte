<script lang="ts">
  import { t } from '#lib/i18n';
  import { goto } from '$app/navigation';
  import { sessionResponseSchema, type LoginRequest } from '@gym-up/contracts';
  import { api, ApiRequestError } from '#lib/api/client';
  import { tokenStore } from '#lib/api/token';
  import { session } from '#lib/session';
  import AuthShell from '#lib/components/AuthShell.svelte';
  import AuthError from '#lib/components/AuthError.svelte';
  import PasswordField from '#lib/components/PasswordField.svelte';

  let identifier = $state('');
  let password = $state('');
  let error = $state<string | null>(null);
  let busy = $state(false);
  let errorMessage = $state<HTMLParagraphElement>();

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (busy) return;
    busy = true;
    try {
      const body: LoginRequest = { identifier, password };
      const res = await api('/auth/login', { body, schema: sessionResponseSchema });
      tokenStore.set(res.token);
      await session.set(res.user);
      await goto('/dashboard', { replace: true });
    } catch (e) {
      const message = (e instanceof ApiRequestError && e.message) || t('auth.noServer');
      if (error === message && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        errorMessage?.animate([{ borderColor: 'var(--danger)' }, { borderColor: 'var(--danger-edge)' }], {
          duration: 420,
          easing: 'ease-out',
        });
      }
      error = message;
    } finally {
      busy = false;
    }
  }
</script>

<svelte:head><title>{t('auth.login')} · Gym Up</title></svelte:head>

<AuthShell title={t('auth.login')} lead={t('auth.loginLead')} integrated>
  <form id="auth" onsubmit={submit} oninput={() => { if (!busy) error = null; }}>
    <label>
      {t('auth.identifier')}
      <input
        type="text"
        bind:value={identifier}
        placeholder={t('auth.identifierPlaceholder')}
        autocomplete="username"
        autocapitalize="none"
        autocorrect="off"
        required
      />
    </label>
    <PasswordField bind:value={password} label={t('auth.password')} autocomplete="current-password" />
    <AuthError message={error} bind:element={errorMessage} />
  </form>

  {#snippet actions()}
    <button class="primary" type="submit" form="auth" aria-disabled={busy} aria-busy={busy} aria-label={busy ? t('auth.loggingIn') : undefined}>
      <span class="busy-label">{t('auth.login')}</span>{#if busy}<span class="busy-spin" aria-hidden="true"></span>{/if}
    </button>
    <p class="alt">{t('auth.firstTime')} <a href="/register">{t('auth.register')}</a></p>
  {/snippet}
</AuthShell>

<style>
  form {
    gap: 0;
  }
  form > label {
    margin-bottom: 1.1rem;
  }
</style>
