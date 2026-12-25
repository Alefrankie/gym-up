import { describe, expect, it } from 'vitest';
import { isForeignKeyError, isUniqueError } from '@/lib/shared/sqlite-errors';

const wrapped = (reason: string) => new Error('Failed query: insert into "profiles" …', { cause: new Error(`D1_ERROR: ${reason}: SQLITE_CONSTRAINT`) });

describe('sqlite errors', () => {
  it('recognises the reason on its own and inside the error Drizzle throws', () => {
    expect(isUniqueError(new Error('UNIQUE constraint failed: workouts.user_id'))).toBe(true);
    expect(isUniqueError(wrapped('UNIQUE constraint failed: profiles.email'))).toBe(true);
    expect(isForeignKeyError(wrapped('FOREIGN KEY constraint failed'))).toBe(true);
  });

  it('tells which column was taken', () => {
    expect(isUniqueError(wrapped('UNIQUE constraint failed: profiles.email'), 'profiles.email')).toBe(true);
    expect(isUniqueError(wrapped('UNIQUE constraint failed: profiles.email'), 'profiles.username')).toBe(false);
  });

  it('leaves every other error alone', () => {
    expect(isUniqueError(wrapped('FOREIGN KEY constraint failed'))).toBe(false);
    expect(isForeignKeyError(new Error('Some other error'))).toBe(false);
    expect(isUniqueError('not an error')).toBe(false);
    expect(isForeignKeyError(undefined)).toBe(false);
  });
});
