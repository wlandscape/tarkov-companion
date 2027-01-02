import { emptyProgress, type Book } from '../../types/raid';
import type { Patch } from './progress';

type Fields = Record<string, unknown>;
const isRecord = (x: unknown): x is Fields =>
  typeof x === 'object' && x !== null && !Array.isArray(x);

export function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) && Array.isArray(b))
    return a.length === b.length && a.every((x, i) => same(x, b[i]));
  return (
    isRecord(a) &&
    isRecord(b) &&
    [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) =>
      same(a[k], b[k]),
    )
  );
}

/** What tells the entries of a list apart. A stop of a route only has a place. */
function nameOf(x: unknown) {
  if (!isRecord(x)) return String(x);
  return String(
    x.id ?? x.at ?? ('x' in x ? [x.x, x.y, x.floor].join() : x.name),
  );
}
/** The entries of a list by name. The same one can be in a route twice. */
function named(list: unknown[]) {
  const all = new Map<string, unknown>();
  for (const x of list) {
    const name = nameOf(x);
    let n = 0;
    while (all.has(name + '#' + n)) n++;
    all.set(name + '#' + n, x);
  }
  return all;
}
function listBack(before: unknown[], after: unknown[], now: unknown[]) {
  const was = named(before),
    then = named(after),
    names = [...was.keys()];
  const out = [...named(now)].flatMap(([k, x]): [string, unknown][] =>
    !then.has(k)
      ? [[k, x]]
      : was.has(k)
        ? [[k, takeBack(was.get(k), then.get(k), x)]]
        : [],
  );
  names.forEach((k, i) => {
    const at = (name?: string) => out.findIndex(([other]) => other === name);
    if (then.has(k) || at(k) >= 0) return;
    // Back to where it was, counted from the nearest one that is still there.
    const left = names.slice(0, i).reverse(),
      step = left.findIndex((n) => at(n) >= 0),
      right = at(names.slice(i + 1).find((n) => at(n) >= 0));
    const place = Math.min(
      step < 0 ? Infinity : at(left[step]) + step + 1,
      right < 0 ? Infinity : right,
    );
    out.splice(place, 0, [k, was.get(k)]);
  });
  return out.map(([, x]) => x);
}

/**
 * Takes a single change back out of what became of it: `before` and `after`
 * are what the change found and what it left. Whatever was changed since then
 * stays, so older changes can be undone as well. Doing it twice is harmless.
 */
export function takeBack<T>(before: T, after: T, now: T): T {
  if (same(before, after)) return now;
  if (same(now, after)) return before;
  if (Array.isArray(before) && Array.isArray(after) && Array.isArray(now))
    return listBack(before, after, now) as T;
  if (isRecord(before) && isRecord(after) && isRecord(now)) {
    const out: Fields = { ...now };
    for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) {
      const value = takeBack(before[k], after[k], now[k]);
      if (value === undefined) delete out[k];
      else out[k] = value;
    }
    return out as T;
  }
  return now;
}

/** The same for the records. Tasks without any progress are not in them. */
export const revert =
  (before: Book, after: Book): Patch =>
  (book) => {
    const ids = Object.keys({ ...before.progress, ...after.progress }).filter(
      (id) => !same(before.progress[id], after.progress[id]),
    );
    const filled = (b: Book): Book => ({
      ...b,
      progress: {
        ...b.progress,
        ...Object.fromEntries(
          ids.map((id) => [id, b.progress[id] ?? emptyProgress]),
        ),
      },
    });
    const next = takeBack(filled(before), filled(after), filled(book));
    const progress = { ...next.progress };
    for (const id of ids)
      if (!before.progress[id] && same(progress[id], emptyProgress))
        delete progress[id];
    return { ...next, progress };
  };
