// src/lib/contexts/auth/sqlite-session.repository.ts
//
// SQLite implementation of SessionRepository.
// Handles session storage operations using Drizzle ORM.

import { eq, and, gt, isNull } from 'drizzle-orm';
import type { Db } from '@/lib/db/client';
import { profiles, sessions } from '@db/schema';
import type { SessionRepository, User } from './auth.types';

/**
 * SQLite implementation of SessionRepository.
 * Stores sessions in the sessions table.
 */
export class SqliteSessionRepository implements SessionRepository {
  constructor(private readonly db: Db) {}

  /**
   * Create a new session.
   */
  async create(sessionId: string, userId: string, expiresAt: Date): Promise<void> {
    await this.db.insert(sessions).values({
      id: sessionId,
      userId,
      expiresAt,
    });
  }

  /**
   * The session and its user in one query: undefined if it is missing, expired, or of a deleted profile.
   */
  async findActive(sessionId: string): Promise<{ expiresAt: Date; user: User } | undefined> {
    const rows = await this.db
      .select({
        expiresAt: sessions.expiresAt,
        user: {
          id: profiles.id,
          email: profiles.email,
          displayName: profiles.displayName,
          routineType: profiles.routineType,
          weightUnit: profiles.weightUnit,
          bodyWeightKg: profiles.bodyWeightKg,
          coachTone: profiles.coachTone,
          addressForm: profiles.addressForm,
          addressFormChosen: profiles.addressFormChosen,
          createdAt: profiles.createdAt,
          lastAccessAt: profiles.lastAccessAt,
        },
      })
      .from(sessions)
      .innerJoin(profiles, eq(sessions.userId, profiles.id))
      .where(and(eq(sessions.id, sessionId), gt(sessions.expiresAt, new Date()), isNull(profiles.deletedAt)))
      .limit(1);
    const row = rows[0];
    return row && { expiresAt: row.expiresAt, user: row.user as User };
  }

  /**
   * Move a session's expiry forward (sliding renewal, DR-0039).
   */
  async extend(sessionId: string, expiresAt: Date): Promise<void> {
    await this.db.update(sessions).set({ expiresAt }).where(eq(sessions.id, sessionId));
  }

  /**
   * Delete a session by ID.
   */
  async delete(sessionId: string): Promise<void> {
    await this.db.delete(sessions).where(eq(sessions.id, sessionId));
  }

  /**
   * Delete all sessions for a user.
   */
  async deleteByUserId(userId: string): Promise<void> {
    await this.db.delete(sessions).where(eq(sessions.userId, userId));
  }
}
