export interface GridDay {
  date: string;
  future: boolean;
}

const DAY = 86_400_000;

/**
 * The year of the training calendar: 53 columns of 7 days, Monday first, oldest first, ending with the week of
 * `today` (YYYY-MM-DD). It holds only dates, so it is built once; what happened each day is looked up when drawing.
 */
export function yearGrid(today: string): GridDay[][] {
  const at = Date.parse(`${today}T00:00:00Z`);
  const sunday = at + (6 - ((new Date(at).getUTCDay() + 6) % 7)) * DAY;
  return Array.from({ length: 53 }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const date = new Date(sunday - ((52 - w) * 7 + (6 - d)) * DAY).toISOString().slice(0, 10);
      return { date, future: date > today };
    }),
  );
}
