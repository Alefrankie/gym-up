import { MAX_SET_SECONDS } from '@gym-up/contracts';

/** Exercises done by time: a plank, a stretch, the treadmill (DR-0016). */
export const isTimed = (type: string | null | undefined): boolean => type === 'duration' || type === 'distance_duration';
/** Cardio, counted in minutes; the other timed ones are held for seconds. */
const isCardio = (type: string | null | undefined): boolean => type === 'distance_duration';

const two = (n: number) => String(n).padStart(2, '0');

/** "0:45", "12:30", "1:05:00". */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}

/**
 * Seconds from what was typed, null when it is not a time. Phone number pads have no colon, so bare digits are read as
 * on a microwave: "130" is 1:30. One or two of them are the unit the exercise is counted in: "45" is 45 seconds of
 * plank, but 45 minutes of treadmill.
 */
export function parseClock(text: string, type?: string): number | null {
  const raw = text.trim();
  let parts: number[];
  if (/^\d{1,6}$/.test(raw)) {
    if (raw.length <= 2) return inRange(isCardio(type) ? Number(raw) * 60 : Number(raw));
    parts = [Number(raw.slice(0, -4) || 0), Number(raw.slice(-4, -2) || 0), Number(raw.slice(-2))];
  } else if (/^\d{1,3}([:.,'’ ]\d{1,2}){1,2}$/.test(raw)) parts = raw.split(/[:.,'’ ]/).map(Number);
  else return null;
  return inRange(parts.reduce((total, p) => total * 60 + p, 0));
}

const inRange = (s: number): number | null => (s >= 1 && s <= MAX_SET_SECONDS ? s : null);

/**
 * Time a planned set starts from. Plans saved before times existed only have reps: a "45" on a plank was surely its
 * seconds, but the "10" every exercise starts with was not.
 */
export function plannedSeconds(type: string | undefined, plan: { reps?: number; seconds?: number } | undefined, targetReps = 0): number {
  if (plan?.seconds) return plan.seconds;
  if (isCardio(type)) return 600;
  const reps = plan?.reps ?? targetReps;
  return reps >= 15 ? reps : 30;
}
