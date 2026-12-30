/**
 * Days on a person's calendar (DR-0046). Instants are stored; which day one falls on depends on the time zone, an
 * IANA name such as `America/Mexico_City`. A day is a `YYYY-MM-DD` key; arithmetic on keys needs no zone.
 */

export const UTC = 'UTC';
const DAY_MS = 86_400_000;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** True only for real YYYY-MM-DD calendar days (rejects rollovers like "2026-02-31" and "2026-99-99"). */
export function isRealCalendarDay(day: string): boolean {
  if (!DAY_RE.test(day)) return false;
  const d = new Date(`${day}T00:00:00Z`);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === day;
}

const formats = new Map<string, Intl.DateTimeFormat>();

/** One formatter per zone: building one costs far more than using it. */
function format(timeZone: string): Intl.DateTimeFormat {
  let f = formats.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
    formats.set(timeZone, f);
  }
  return f;
}

/** The zone sent by the app, or UTC when it is missing or unknown to the server. */
export function safeTimeZone(name: string | undefined): string {
  if (!name || name.length > 64) return UTC;
  try {
    format(name);
    return name;
  } catch {
    return UTC;
  }
}

/** What a clock in the zone shows at that instant, read as if it were UTC. */
function wallClock(at: number, timeZone: string): number {
  if (timeZone === UTC) return at;
  const p: Record<string, number> = {};
  for (const { type, value } of format(timeZone).formatToParts(at)) p[type] = Number(value);
  return Date.UTC(p.year!, p.month! - 1, p.day!, p.hour!, p.minute!, p.second!);
}

export function dayKey(at: Date, timeZone = UTC): string {
  return new Date(wallClock(at.getTime(), timeZone)).toISOString().slice(0, 10);
}

export function addDays(key: string, days: number): string {
  return new Date(Date.parse(key) + days * DAY_MS).toISOString().slice(0, 10);
}

/** 0 = Sunday … 6 = Saturday. */
export function weekdayOf(key: string): number {
  return new Date(Date.parse(key)).getUTCDay();
}

/** The Monday of the day's week. */
export function mondayOf(key: string): string {
  return addDays(key, -((weekdayOf(key) + 6) % 7));
}

/** The instant a clock in the zone shows that day and hour; the hour after it where the clocks jump over it. */
export function instantOf(key: string, timeZone = UTC, hour = 0): Date {
  const wanted = Date.parse(key) + hour * 3_600_000;
  const offset = (at: number) => wallClock(at, timeZone) - at;
  // The offset is needed at the answer itself, which is not known yet: the second try corrects a clock change nearby.
  const first = wanted - offset(wanted);
  const second = wanted - offset(first);
  // In a jump the two tries disagree for good, and the later one is the first moment that exists.
  return new Date(wallClock(second, timeZone) === wanted ? second : Math.max(first, second));
}

/** The first instant of the day and of the next one: the day is `from <= at < to`. */
export function dayBounds(at: Date, timeZone = UTC): { from: Date; to: Date } {
  const key = dayKey(at, timeZone);
  return { from: instantOf(key, timeZone), to: instantOf(addDays(key, 1), timeZone) };
}
