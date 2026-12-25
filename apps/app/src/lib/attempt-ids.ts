/**
 * The id of a thing being created, the same one each time the same content is sent. When the answer to a create is
 * lost (weak signal), trying again must find what the server already saved, not make a second one (ADR-025).
 * Call `done` once it worked, so creating the same thing again on purpose makes another.
 */
export function attemptIds() {
  const ids = new Map<string, string>();
  const key = (content: unknown) => JSON.stringify(content);
  return {
    for(content: unknown): string {
      const k = key(content);
      let id = ids.get(k);
      if (!id) ids.set(k, (id = crypto.randomUUID()));
      return id;
    },
    done(content: unknown): void {
      ids.delete(key(content));
    },
  };
}
