import { describe, expect, it } from 'vitest';
import { t } from '#lib/i18n';
import { apiMessage } from './messages';

describe('apiMessage', () => {
  it('says known errors in the app’s language', () => {
    expect(apiMessage(400, 'name: Too small: expected string to have >=1 characters', 'ValidationError')).toBe(t('api.invalid'));
    expect(apiMessage(409, 'You can have at most 20 programs', 'ProgramLimitError')).toBe(t('api.programLimit'));
  });

  it('tells the program rules apart', () => {
    expect(apiMessage(400, 'A routine that already has workouts cannot be removed', 'InvalidProgramError')).toBe(t('api.programDayUsed'));
    expect(apiMessage(400, 'Unknown or archived exercise: x', 'InvalidProgramError')).toBe(t('api.programExerciseGone'));
    expect(apiMessage(400, 'Duplicate routine id', 'InvalidProgramError')).toBe(t('api.invalid'));
  });

  it('hides crashes and keeps texts without a code (studio, admin)', () => {
    expect(apiMessage(500, 'Internal server error')).toBe(t('auth.error.server'));
    expect(apiMessage(400, 'The recording is empty')).toBe('The recording is empty');
  });
});
