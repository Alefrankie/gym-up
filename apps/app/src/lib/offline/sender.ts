import { startWorkoutResponseSchema } from '@gym-up/contracts';
import { localDay } from '#lib/dates';
import { api } from '../api/client';
import { ApiRequestError } from '../api/errors';
import type { Command, Sender } from './outbox';

/** Sends one command to the API. Every endpoint is idempotent, so a replay never duplicates data. */
export const sendCommand: Sender = async (command: Command) => {
  switch (command.type) {
    case 'start-workout': {
      // Started with no signal and sent on a later day: it still belongs to the day it was done.
      // The server refuses days older than 60; better dated today than lost.
      const oldest = localDay(new Date(Date.now() - 59 * 86_400_000));
      const late = command.startedOn && command.startedOn < localDay() && command.startedOn >= oldest;
      const date = command.date ?? (late ? command.startedOn : undefined);
      const res = await api('/workouts', {
        body: { id: command.id, routineDayId: command.routineDayId, ...(date ? { date } : {}) },
        schema: startWorkoutResponseSchema,
      });
      // One workout per user per day: if the server already had one, our local id is replaced by its id.
      if (res.workout.id !== command.id) return { remap: { from: command.id, to: res.workout.id } };
      return;
    }
    case 'upsert-set':
      await api(`/workouts/${command.workoutId}/sets`, { method: 'PUT', body: command.set });
      return;
    case 'remove-set':
      await api(`/workouts/${command.workoutId}/sets/${command.exerciseId}/${command.setNumber}${command.drop ? `?drop=${command.drop}` : ''}`, { method: 'DELETE' });
      return;
    case 'discard-workout':
      // Already gone, or it never got there: nothing left to cancel.
      await api(`/workouts/${command.workoutId}`, { method: 'DELETE' }).catch((e) => {
        if (!(e instanceof ApiRequestError && e.status === 404)) throw e;
      });
      return;
    case 'finish-workout':
      await api(`/workouts/${command.workoutId}/complete`, {
        method: 'POST',
        body: command.durationSeconds ? { durationSeconds: command.durationSeconds } : undefined,
      });
      return;
    case 'mark-supplement':
      await api(`/supplements/${command.supplementId}/log`, { method: 'PUT', body: { day: command.day, taken: command.taken } });
      return;
    case 'favorite-exercise':
      await api(`/exercises/${command.exerciseId}/favorite`, { method: 'PUT', body: { favorite: command.favorite } });
      return;
    case 'set-exercise-note':
      await api(`/exercises/${encodeURIComponent(command.exerciseId)}/note`, { method: 'PUT', body: { note: command.note } });
      return;
    case 'log-meal':
      // It may carry its photo.
      await api('/nutrition/entries', { body: command.meal, timeoutMs: 45_000 });
      return;
    case 'edit-meal':
      await api(`/nutrition/entries/${command.mealId}`, { method: 'PUT', body: command.changes }).catch((e) => {
        // Deleted on another device: nothing left to correct.
        if (!(e instanceof ApiRequestError && e.status === 404 && e.code === 'NutritionEntryNotFoundError')) throw e;
      });
      return;
    case 'calorie-goal':
      await api('/nutrition/goal', { method: 'PUT', body: { dailyCalorieGoal: command.goal } });
      return;
    case 'delete-meal':
      await api(`/nutrition/entries/${command.mealId}`, { method: 'DELETE' }).catch((e) => {
        if (!(e instanceof ApiRequestError && e.status === 404)) throw e;
      });
      return;
  }
};
