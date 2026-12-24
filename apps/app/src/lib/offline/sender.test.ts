import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { api } = vi.hoisted(() => ({ api: vi.fn() }));
vi.mock('../api/client', () => ({ api }));
import { sendCommand } from './sender';

describe('a workout started with no signal', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 24, 9, 0));
    api.mockReset().mockResolvedValue({ workout: { id: 'w' } });
  });
  afterEach(() => vi.useRealTimers());

  const sentDate = async (extra: { date?: string; startedOn?: string }) => {
    await sendCommand({ type: 'start-workout', id: 'w', routineDayId: 'r', ...extra });
    return (api.mock.calls[0]![1] as { body: { date?: string } }).body.date;
  };

  it('sent the next morning keeps the day it was done', async () => {
    expect(await sentDate({ startedOn: '2026-12-23' })).toBe('2026-12-23');
  });
  it('sent the same day needs no date', async () => {
    expect(await sentDate({ startedOn: '2026-12-24' })).toBeUndefined();
  });
  it('too old for the server goes as today instead of being refused', async () => {
    expect(await sentDate({ startedOn: '2026-10-01' })).toBeUndefined();
  });
  it('a day picked by hand wins', async () => {
    expect(await sentDate({ date: '2026-12-20', startedOn: '2026-12-23' })).toBe('2026-12-20');
  });
});
