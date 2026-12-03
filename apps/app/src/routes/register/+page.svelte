<script lang="ts">
  import { t } from '#lib/i18n';
  import { goto } from '$app/navigation';
  import { sessionResponseSchema } from '@gym-up/contracts';
  import { api, ApiRequestError } from '#lib/api/client';
  import { tokenStore } from '#lib/api/token';
  import { session } from '#lib/session';
  import AuthShell from '#lib/components/AuthShell.svelte';
  import AuthError from '#lib/components/AuthError.svelte';
  import PasswordField from '#lib/components/PasswordField.svelte';
  import Segmented from '#lib/components/Segmented.svelte';

  let email = $state('');
  let username = $state('');
  let password = $state('');
  let displayName = $state('');
  let routineType = $state<'hombre' | 'mujer'>('hombre');
  let error = $state<string | null>(null);
  let busy = $state(false);
  let errorMessage = $state<HTMLParagraphElement>();

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (busy) return;
    busy = true;
    try {
      const body = { email, username, password, displayName, routineType };
      const res = await api('/auth/register', { body, schema: sessionResponseSchema });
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

<svelte:head><title>{t('auth.register')} · Gym Up</title></svelte:head>

<AuthShell title={t('auth.register')} lead={t('auth.registerLead')} integrated>
  <form id="auth" onsubmit={submit} oninput={() => { if (!busy) error = null; }}>
    <label>
      {t('auth.name')}
      <input bind:value={displayName} autocomplete="name" required />
    </label>
    <label>
      {t('auth.username')}
      <input
        bind:value={username}
        autocomplete="username"
        autocapitalize="none"
        autocorrect="off"
        minlength="3"
        maxlength="30"
        pattern="[A-Za-z0-9_]+"
        aria-describedby="username-hint"
        required
      />
      <small id="username-hint">{t('auth.usernameHint')}</small>
    </label>
    <label>
      {t('auth.email')}
      <input type="email" bind:value={email} autocomplete="email" inputmode="email" required />
    </label>
    <PasswordField bind:value={password} label={t('auth.passwordMin')} autocomplete="new-password" minlength={8} />
    <fieldset>
      <legend>{t('auth.initialPlan')}</legend>
      <Segmented
        name="routine"
        bind:value={routineType}
        options={[
          { value: 'hombre', label: t('auth.planMen') },
          { value: 'mujer', label: t('auth.planWomen') },
        ]}
      />
    </fieldset>
    <AuthError message={error} bind:element={errorMessage} />
  </form>

  {#snippet actions()}
    <button class="primary" type="submit" form="auth" aria-disabled={busy} aria-busy={busy} aria-label={busy ? t('auth.creating') : undefined}>
      <span class="busy-label">{t('auth.register')}</span>{#if busy}<span class="busy-spin" aria-hidden="true"></span>{/if}
    </button>
    <p class="alt">{t('auth.haveAccount')} <a href="/login">{t('auth.login')}</a></p>
  {/snippet}
</AuthShell>

<style>
  form {
    gap: 0;
  }
  form > label {
    margin-bottom: 1.1rem;
  }
  fieldset {
    margin-top: 1.1rem;
  }
  fieldset {
    margin-inline: 0;
    margin-bottom: 0;
    padding: 0;
    border: 0;
    min-width: 0;
  }
  legend {
    padding: 0;
    margin-bottom: 0.35rem;
    color: var(--muted);
    font-size: var(--t-sm);
    font-weight: 500;
  }
</style>
