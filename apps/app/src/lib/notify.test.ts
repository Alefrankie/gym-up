import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const bridge = vi.hoisted(() => ({ invoke: vi.fn(), locale: 'es' as 'es' | 'en' | 'pt' }));
vi.mock('@tauri-apps/api/core', () => ({ invoke: bridge.invoke }));
vi.mock('#lib/i18n', () => ({
  t: (key: string) => key,
  i18n: {
    get locale() {
      return bridge.locale;
    },
  },
}));

import {
  cancelCreatineReminder, cancelRestEnd, clearRestCountdown, scheduleCreatineReminder, scheduleRestEnd,
} from './notify';

type NativeNotification = {
  id: number;
  channelId: string;
  title?: string;
  body: string;
  schedule: { at: { date: Date; repeating: boolean; allowWhileIdle: boolean } };
  sourceJson: string;
};

const batches = () => bridge.invoke.mock.calls
  .filter(([command]) => command === 'plugin:notification|batch')
  .map(([, args]) => args.notifications as NativeNotification[]);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 10, 3, 8, 30));
  bridge.locale = 'es';
  bridge.invoke.mockReset();
  bridge.invoke.mockResolvedValue(undefined);
  // The public sendNotification API is fire-and-forget, not a native acknowledgement.
  const Notification = Object.assign(vi.fn(function () {}), { permission: 'granted' });
  vi.stubGlobal('window', { __TAURI_INTERNALS__: { invoke: bridge.invoke }, Notification });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('native rest end alert', () => {
  type Shown = { id: number; channelId?: string; ongoing?: boolean; schedule?: { at: { date: Date; allowWhileIdle: boolean } } };
  const shown = () => vi.mocked(window.Notification).mock.calls.map(([, options]) => options as unknown as Shown);
  const calls = (command: string) => bridge.invoke.mock.calls.filter(([name]) => name === `plugin:notification|${command}`);

  it('schedules the alert apart from the countdown, on a channel that pops up over other apps', async () => {
    await scheduleRestEnd(90);
    const [countdown, done] = shown();
    expect(shown()).toHaveLength(2);
    expect(countdown).toMatchObject({ ongoing: true });
    expect(countdown!.schedule).toBeUndefined();
    // Android's plugin dismisses the shown notification that has the id it schedules, and never alerts for an update.
    expect(done!.id).not.toBe(countdown!.id);
    expect(done!.schedule!.at).toMatchObject({ date: new Date(Date.now() + 90_000), allowWhileIdle: true });
    expect(done!.channelId).not.toBe(countdown!.channelId);
    expect(calls('create_channel').map(([, channel]) => channel)).toContainEqual({
      id: done!.channelId, name: 'workout.notificationRestDone', importance: 4, vibration: true,
    });
  });

  it('removes the countdown and the pending alert when the rest is skipped', async () => {
    await scheduleRestEnd(90);
    const ids = shown().map((n) => n.id);
    bridge.invoke.mockClear();
    await cancelRestEnd();
    expect(calls('cancel').map(([, args]) => args)).toEqual([{ notifications: ids }]);
  });

  it('keeps the alert when the rest runs out, and only removes the countdown', async () => {
    await scheduleRestEnd(90);
    const [countdown] = shown();
    bridge.invoke.mockClear();
    await clearRestCountdown();
    expect(calls('cancel')).toHaveLength(0);
    expect(calls('remove_active').map(([, args]) => args)).toEqual([{ notifications: [{ id: countdown!.id }] }]);
  });

  it('clears after a schedule that is still in flight, so nothing is created after being removed', async () => {
    let accept!: () => void;
    bridge.invoke.mockImplementationOnce(() => new Promise<void>((resolve) => { accept = resolve; }));
    const scheduling = scheduleRestEnd(90);
    const skipping = cancelRestEnd();
    await vi.waitFor(() => expect(accept).toBeTypeOf('function'));
    expect(shown()).toHaveLength(0);
    accept();
    await Promise.all([scheduling, skipping]);
    expect(shown()).toHaveLength(2);
    expect(calls('cancel')).toHaveLength(2);
  });
});

describe('native creatine reminders', () => {
  it('awaits the Android batch and stores a restorable source for every alarm', async () => {
    expect(await scheduleCreatineReminder(false)).toBe(true);
    expect(batches()).toHaveLength(1);
    const notifications = batches()[0]!;
    expect(notifications).toHaveLength(30 * 14);
    expect(new Set(notifications.map((n) => n.id)).size).toBe(notifications.length);
    for (const n of notifications) {
      const at = n.schedule.at;
      expect(at.date.getTime()).toBeGreaterThan(Date.now());
      expect(at.date.getHours()).toBeGreaterThanOrEqual(9);
      expect(at.date.getHours()).toBeLessThanOrEqual(22);
      expect(at).toMatchObject({ repeating: false, allowWhileIdle: true });
      // Android's restore receiver parses sourceJson after a reboot, not the JS objects.
      expect(JSON.parse(n.sourceJson)).toMatchObject({
        id: n.id, channelId: n.channelId,
        schedule: { at: { date: at.date.toISOString() } },
      });
    }
    expect(bridge.invoke.mock.calls.some(([command]) => command === 'plugin:notification|notify')).toBe(false);
    expect(bridge.invoke.mock.calls.find(([command]) => command === 'plugin:notification|create_channel')?.[1]).toEqual({
      id: notifications[0]!.channelId, name: 'supplements.reminderChannel', importance: 3, vibration: true,
    });
  });

  it('uses Portuguese (pt-PT) reminder copy when locale is pt', async () => {
    bridge.locale = 'pt';
    expect(await scheduleCreatineReminder(false)).toBe(true);
    const notifications = batches()[0]!;
    expect(notifications[0]!.title).toBe('Creatina');
    expect(notifications[0]!.body).toBe('Já tomaste a tua creatina hoje?');
  });

  it('does not report success before Android accepts the alarms', async () => {
    let accept!: () => void;
    const accepted = new Promise<void>((resolve) => { accept = resolve; });
    bridge.invoke.mockImplementation((command) => command === 'plugin:notification|batch' ? accepted : Promise.resolve());
    let completed = false;
    const result = scheduleCreatineReminder(false).then((ok) => { completed = true; return ok; });
    await vi.waitFor(() => expect(batches()).toHaveLength(1));
    expect(completed).toBe(false);
    accept();
    expect(await result).toBe(true);
  });

  it('reports native scheduling failures instead of showing a false enabled state', async () => {
    bridge.invoke.mockImplementation((command) => command === 'plugin:notification|batch'
      ? Promise.reject(new Error('Alarm rejected')) : Promise.resolve());
    expect(await scheduleCreatineReminder(false)).toBe(false);
  });

  it('does not replace alarms when cancellation fails', async () => {
    bridge.invoke.mockRejectedValue(new Error('Native bridge unavailable'));
    expect(await scheduleCreatineReminder(false)).toBe(false);
    expect(batches()).toHaveLength(0);
  });

  it('reports cancellation failures so the caller can retain its enabled preference', async () => {
    bridge.invoke.mockRejectedValue(new Error('Native bridge unavailable'));
    expect(await cancelCreatineReminder()).toBe(false);
  });

  it('skips today after taking creatine, then resumes tomorrow at 09:00', async () => {
    expect(await scheduleCreatineReminder(true)).toBe(true);
    const notifications = batches()[0]!;
    expect(notifications).toHaveLength(29 * 14);
    expect(notifications[0]!.schedule.at.date).toEqual(new Date(2026, 10, 4, 9));
  });

  it('only schedules future slots when opened during or after the reminder window', async () => {
    vi.setSystemTime(new Date(2026, 10, 3, 15));
    await scheduleCreatineReminder(false);
    expect(batches()[0]![0]!.schedule.at.date).toEqual(new Date(2026, 10, 3, 16));
    vi.setSystemTime(new Date(2026, 10, 3, 23));
    await scheduleCreatineReminder(false);
    expect(batches()[1]![0]!.schedule.at.date).toEqual(new Date(2026, 10, 4, 9));
  });

  it('serializes refreshes and cancellation so switching off wins over an in-flight refresh', async () => {
    let accept!: () => void;
    const accepted = new Promise<void>((resolve) => { accept = resolve; });
    bridge.invoke.mockImplementation((command) => command === 'plugin:notification|batch' ? accepted : Promise.resolve());
    const refresh = scheduleCreatineReminder(false);
    await vi.waitFor(() => expect(batches()).toHaveLength(1));
    const cancel = cancelCreatineReminder();
    await Promise.resolve();
    expect(bridge.invoke.mock.calls.filter(([c]) => c === 'plugin:notification|cancel')).toHaveLength(1);
    accept();
    await Promise.all([refresh, cancel]);
    expect(bridge.invoke.mock.calls.at(-1)?.slice(0, 2)).toEqual(['plugin:notification|cancel', {
      notifications: expect.arrayContaining([7002, 7100, 7519]),
    }]);
  });

  it('applies a newly taken dose after an in-flight cached refresh', async () => {
    let accept!: () => void;
    const accepted = new Promise<void>((resolve) => { accept = resolve; });
    bridge.invoke.mockImplementation((command) => command === 'plugin:notification|batch' ? accepted : Promise.resolve());
    const refresh = scheduleCreatineReminder(false);
    await vi.waitFor(() => expect(batches()).toHaveLength(1));
    const taken = scheduleCreatineReminder(true);
    await Promise.resolve();
    expect(batches()).toHaveLength(1);
    accept();
    await Promise.all([refresh, taken]);
    expect(batches()).toHaveLength(2);
    expect(batches()[1]![0]!.schedule.at.date).toEqual(new Date(2026, 10, 4, 9));
  });

  it('does not schedule without permission or outside the installed app', async () => {
    Object.defineProperty(window.Notification, 'permission', { value: 'denied' });
    window.Notification.requestPermission = vi.fn(async () => 'denied' as const);
    expect(await scheduleCreatineReminder(false)).toBe(false);
    vi.stubGlobal('window', {});
    expect(await scheduleCreatineReminder(false)).toBe(false);
    expect(batches()).toHaveLength(0);
  });
});
