/** Drizzle wraps the database error ("Failed query: …"): the reason is then in `cause`. */
function reasonMatches(err: unknown, reason: RegExp): boolean {
  for (let e = err; e instanceof Error; e = e.cause) if (reason.test(e.message)) return true;
  return false;
}

/** Another row already has that value. `column` (as in `profiles.email`) tells which one when a table has several. */
export const isUniqueError = (err: unknown, column = ''): boolean =>
  reasonMatches(err, new RegExp(`UNIQUE constraint failed: .*${column.replace('.', '\\.')}`, 'i'));

export const isForeignKeyError = (err: unknown): boolean => reasonMatches(err, /FOREIGN KEY constraint failed/i);
