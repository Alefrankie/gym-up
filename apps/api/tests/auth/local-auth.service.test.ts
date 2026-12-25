// tests/auth/local-auth.service.test.ts
//
// Tests for LocalAuthService.
// Tests registration, login, logout, and getCurrentUser.
//
// IMPORTANT: LocalAuthService accepts an injected db parameter.
// Tests use an in-memory SQLite database to avoid polluting local.db.

import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { LocalAuthService } from '../../src/lib/contexts/auth/local-auth.service';
import type { SessionRepository, PasswordHasher } from '../../src/lib/contexts/auth/auth.types';
import * as schema from '@db/schema';

// ---------- In-memory test DB ----------
const DDL = `
  CREATE TABLE profiles (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    username TEXT UNIQUE,
    password_hash TEXT NOT NULL,
    display_name TEXT NOT NULL,
    routine_type TEXT NOT NULL,
    weight_unit TEXT NOT NULL DEFAULT 'kg',
    body_weight_kg REAL,
    coach_tone TEXT NOT NULL DEFAULT 'normal',
    address_form TEXT NOT NULL DEFAULT 'm',
    address_form_chosen INTEGER NOT NULL DEFAULT 0,
    active_program_id TEXT,
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    last_access_at INTEGER,
    deleted_at INTEGER
  );
`;

function createTestDb() {
  const sqlite = new Database(':memory:');
  sqlite.pragma('foreign_keys = ON');
  sqlite.exec(DDL);
  const db = drizzle(sqlite, { schema }) as BetterSQLite3Database<typeof schema>;
  return { db, sqlite };
}

// Mock implementations
const mockSessionRepository: SessionRepository = {
  create: async () => {},
  findActive: async () => undefined,
  extend: async () => {},
  delete: async () => {},
  deleteByUserId: async () => {},
};

const mockPasswordHasher: PasswordHasher = {
  hash: async (password: string) => `hashed_${password}`,
  verify: async (password: string, hash: string) => hash === `hashed_${password}`,
};

describe('LocalAuthService', () => {
  let authService: LocalAuthService;
  let testDb: ReturnType<typeof createTestDb>;

  beforeEach(() => {
    testDb = createTestDb();
    authService = new LocalAuthService(
      mockSessionRepository,
      mockPasswordHasher,
      7 * 24 * 60 * 60 * 1000, // 7 days
      testDb.db, // inject in-memory DB instead of production local.db
    );
  });

  afterAll(() => {
    testDb?.sqlite.close();
  });

  describe('register', () => {
    it('should register a new user successfully', async () => {
      const timestamp = Date.now();
      const input = {
        email: `test${timestamp}@example.com`,
        password: 'password123',
        displayName: 'Test User',
        routineType: 'hombre' as const,
        weightUnit: 'kg' as const,
      };

      const session = await authService.register(input);

      expect(session).toBeDefined();
      expect(session.sessionId).toBeDefined();
      expect(session.user.email).toBe(input.email);
      expect(session.user.displayName).toBe(input.displayName);
      expect(session.user.routineType).toBe(input.routineType);
      expect(session.user.weightUnit).toBe(input.weightUnit);
      expect(session.expiresAt).toBeInstanceOf(Date);
    });

    it('should throw error for duplicate email', async () => {
      const timestamp = Date.now();
      const input = {
        email: `duplicate${timestamp}@example.com`,
        password: 'password123',
        displayName: 'Test User',
        routineType: 'hombre' as const,
        weightUnit: 'kg' as const,
      };

      // First registration should succeed
      await authService.register(input);

      // Second registration with same email should fail
      await expect(authService.register(input)).rejects.toThrow('Email already registered');
    });

    it('answers the same when both registrations arrive at once', async () => {
      const input = { email: 'twice@example.com', password: 'password123', displayName: 'Test User', routineType: 'hombre' as const, weightUnit: 'kg' as const };
      const [first, second] = await Promise.allSettled([authService.register(input), authService.register(input)]);
      expect(first.status).toBe('fulfilled');
      expect(second).toMatchObject({ status: 'rejected', reason: { name: 'EmailAlreadyRegisteredError' } });

      const named = (email: string) => authService.register({ ...input, email, username: 'sameuser' });
      const [, taken] = await Promise.allSettled([named('one@example.com'), named('two@example.com')]);
      expect(taken).toMatchObject({ status: 'rejected', reason: { name: 'UsernameAlreadyRegisteredError' } });
    });
  });

  describe('login', () => {
    it('should login an existing user successfully', async () => {
      const timestamp = Date.now();
      const registerInput = {
        email: `login${timestamp}@example.com`,
        password: 'password123',
        displayName: 'Test User',
        routineType: 'hombre' as const,
        weightUnit: 'kg' as const,
      };

      // Register user first
      await authService.register(registerInput);

      // Login should succeed
      const loginInput = {
        email: registerInput.email,
        password: 'password123',
      };

      const session = await authService.login(loginInput);

      expect(session).toBeDefined();
      expect(session.sessionId).toBeDefined();
      expect(session.user.email).toBe(loginInput.email);
      expect(session.expiresAt).toBeInstanceOf(Date);
    });

    it('should throw error for invalid credentials', async () => {
      const loginInput = {
        email: 'nonexistent@example.com',
        password: 'wrongpassword',
      };

      await expect(authService.login(loginInput)).rejects.toThrow('Invalid email or password');
    });
  });

  describe('getCurrentUser', () => {
    it('should return null for invalid session', async () => {
      const user = await authService.getCurrentUser('invalid-session-id');
      expect(user).toBeNull();
    });
  });

  // DR-0039: sliding session renewal.
  describe('getCurrentUser session renewal', () => {
    const DAY = 24 * 60 * 60 * 1000;
    const DURATION = 60 * DAY;

    async function setup(expiresInMs: number, extendImpl?: () => Promise<void>) {
      const extended: Array<{ sessionId: string; expiresAt: Date }> = [];
      const repo: SessionRepository = {
        ...mockSessionRepository,
        findActive: async () => ({ user, expiresAt: new Date(Date.now() + expiresInMs) }),
        extend: extendImpl ?? (async (sessionId, expiresAt) => { extended.push({ sessionId, expiresAt }); }),
      };
      const registrar = new LocalAuthService(mockSessionRepository, mockPasswordHasher, DURATION, testDb.db);
      const { user } = await registrar.register({
        email: `renew${Date.now()}${Math.random()}@example.com`,
        password: 'password123',
        displayName: 'Renew',
        routineType: 'hombre',
        weightUnit: 'kg',
      });
      const userId = user.id;
      const service = new LocalAuthService(repo, mockPasswordHasher, DURATION, testDb.db);
      return { service, extended, userId };
    }

    it('extends the session to a full lifetime once less than half is left', async () => {
      const { service, extended, userId } = await setup(10 * DAY);
      const before = Date.now();
      const user = await service.getCurrentUser('sid-1');
      expect(user?.id).toBe(userId);
      expect(extended).toHaveLength(1);
      expect(extended[0].sessionId).toBe('sid-1');
      expect(extended[0].expiresAt.getTime()).toBeGreaterThanOrEqual(before + DURATION);
      expect(extended[0].expiresAt.getTime()).toBeLessThanOrEqual(Date.now() + DURATION);
    });

    it('does not write while more than half the lifetime is left', async () => {
      const { service, extended } = await setup(45 * DAY);
      expect(await service.getCurrentUser('sid-2')).not.toBeNull();
      expect(extended).toHaveLength(0);
    });

    it('still authenticates when the renewal write fails', async () => {
      const { service } = await setup(DAY, async () => { throw new Error('D1 unavailable'); });
      expect(await service.getCurrentUser('sid-3')).not.toBeNull();
    });
  });
});
