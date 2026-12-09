import { describe, expect, it } from 'vitest';
import { t } from '#lib/i18n';
import { ApiRequestError, NetworkError } from './api/errors';
import { authErrorMessage } from './auth-errors';

describe('authErrorMessage', () => {
  it('never shows the API’s English message', () => {
    const e = new ApiRequestError(400, 'email: Invalid email', 'ValidationError', 'email');
    expect(authErrorMessage(e)).toBe(t('auth.error.email'));
    expect(authErrorMessage(e)).not.toContain('Invalid');
  });

  it('maps each validation field to its own text', () => {
    const cases: [string, Parameters<typeof t>[0]][] = [
      ['identifier', 'auth.error.identifier'],
      ['username', 'auth.error.username'],
      ['password', 'auth.error.password'],
      ['displayName', 'auth.error.name'],
    ];
    for (const [field, key] of cases) {
      expect(authErrorMessage(new ApiRequestError(400, 'x', 'ValidationError', field))).toBe(t(key));
    }
  });

  it('tells wrong credentials, taken email, taken username and throttling apart', () => {
    expect(authErrorMessage(new ApiRequestError(401, 'x', 'InvalidCredentialsError'))).toBe(t('auth.error.credentials'));
    expect(authErrorMessage(new ApiRequestError(409, 'x', 'EmailAlreadyRegisteredError'))).toBe(t('auth.error.emailTaken'));
    expect(authErrorMessage(new ApiRequestError(409, 'x', 'UsernameAlreadyRegisteredError'))).toBe(t('auth.error.usernameTaken'));
    expect(authErrorMessage(new ApiRequestError(429, 'Too many attempts, try again later'))).toBe(t('auth.error.tooMany'));
  });

  it('falls back by status for an API that sends no code', () => {
    expect(authErrorMessage(new ApiRequestError(401, 'Invalid email or password'))).toBe(t('auth.error.credentials'));
    expect(authErrorMessage(new ApiRequestError(500, 'Internal server error'))).toBe(t('auth.error.server'));
  });

  it('separates no signal from anything else', () => {
    expect(authErrorMessage(new NetworkError())).toBe(t('auth.noServer'));
    expect(authErrorMessage(new Error('boom'))).toBe(t('auth.error.server'));
  });
});
