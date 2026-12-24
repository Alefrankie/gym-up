/** Consecutive sets that read exactly the same become one entry with a count. A record always stands alone. */
export function groupSets<S extends { n: number; record?: boolean }>(sets: S[]): { set: S; count: number }[] {
  const looks = ({ n: _n, ...rest }: S) => JSON.stringify(rest);
  const groups: { set: S; count: number }[] = [];
  for (const set of sets) {
    const last = groups.at(-1);
    if (last && !set.record && looks(last.set) === looks(set)) last.count++;
    else groups.push({ set, count: 1 });
  }
  return groups;
}
