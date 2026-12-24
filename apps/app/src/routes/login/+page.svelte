<script lang="ts">
  import { t } from '#lib/i18n';
  import { goto } from '$app/navigation';
  import { sessionResponseSchema, type LoginRequest } from '@gym-up/contracts';
  import { api } from '#lib/api/client';
  import { authErrorField, authErrorMessage, type AuthErrorField } from '#lib/auth-errors';
  import { session } from '#lib/session';
  import AuthShell from '#lib/components/AuthShell.svelte';
  import AuthError from '#lib/components/AuthError.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import PasswordField from '#lib/components/PasswordField.svelte';

  let identifier = $state('');
  let password = $state('');
  let error = $state<string | null>(null);
  let errorField = $state<AuthErrorField | null>(null);
  let busy = $state(false);
  let errorMessage = $state<HTMLParagraphElement>();

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (busy) return;
    busy = true;
    try {
      const body: LoginRequest = { identifier, password };
      const res = await api('/auth/login', { body, schema: sessionResponseSchema });
      if (await session.start(res.token, res.user)) {
        const back = session.endedAt ?? '/dashboard';
        await goto(back, { replaceState: true });
        session.endedAt = null;
      }
    } catch (e) {
      const message = authErrorMessage(e);
      if (error === message && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        errorMessage?.animate(
          [{ transform: 'translateX(-5px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(-2px)' }, { transform: 'none' }],
          { duration: 300, easing: 'ease-out' },
        );
      }
      error = message;
      errorField = authErrorField(e);
    } finally {
      busy = false;
    }
  }
</script>

<svelte:head><title>{t('auth.login')} · Gym Up</title></svelte:head>

<AuthShell title={t('auth.login')} lead={session.endedAt ? t('auth.sessionEnded') : t('auth.loginLead')}>
  <form id="auth" onsubmit={submit} oninput={() => { if (!busy) { error = null; errorField = null; } }}>
    <label>
      {t('auth.identifier')}
      <input
        type="text"
        bind:value={identifier}
        placeholder={t('auth.identifierPlaceholder')}
        autocomplete="username"
        autocapitalize="none"
        autocorrect="off"
        aria-invalid={errorField === 'credentials' || errorField === 'identifier' || undefined}
        required
      />
    </label>
    <PasswordField
      bind:value={password}
      label={t('auth.password')}
      autocomplete="current-password"
      invalid={errorField === 'credentials' || errorField === 'password'}
    />
    <AuthError message={error} bind:element={errorMessage} />
  </form>

  {#snippet actions()}
    <button class="primary" type="submit" form="auth" aria-disabled={busy} aria-busy={busy} aria-label={busy ? t('auth.loggingIn') : undefined}>
      <span class="busy-label">{t('auth.login')} <Icon name="right" size={18} /></span>{#if busy}<span class="busy-spin" aria-hidden="true"></span>{/if}
    </button>
    <p class="alt">{t('auth.firstTime')} <a href="/register">{t('auth.register')}</a></p>
  {/snippet}
</AuthShell>

<style>
  form {
    gap: 0;
  }
  form > label {
    margin-bottom: 1rem;
  }
</style>
