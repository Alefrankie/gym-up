import { t, type MessageKey } from '#lib/i18n';
import { ApiRequestError, NetworkError } from '#lib/api/errors';

/** Contract fields of the login and register bodies, mapped to the text that tells the person what to fix. */
const FIELD_MESSAGES: Record<string, MessageKey> = {
  email: 'auth.error.email',
  identifier: 'auth.error.identifier',
  username: 'auth.error.username',
  password: 'auth.error.password',
  displayName: 'auth.error.name',
};

/**
 * Text for a failed login or register, always in the app's language. The API's own message is English
 * and technical (`email: Invalid email`), so it is never shown as is.
 */
export function authErrorMessage(error: unknown): string {
  if (error instanceof NetworkError) return t('auth.noServer');
  if (!(error instanceof ApiRequestError)) return t('auth.error.server');
  const { status, code, field } = error;
  if (code === 'InvalidCredentialsError' || status === 401) return t('auth.error.credentials');
  if (code === 'UsernameAlreadyRegisteredError') return t('auth.error.usernameTaken');
  if (code === 'EmailAlreadyRegisteredError' || status === 409) return t('auth.error.emailTaken');
  if (status === 429) return t('auth.error.tooMany');
  if (status === 400 && field) {
    const key = FIELD_MESSAGES[field.split('.')[0]!];
    if (key) return t(key);
  }
  return t('auth.error.server');
}
