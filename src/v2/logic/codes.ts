import type { Book, Mode } from '../../types/raid';
import table from '../data/codes.json';
import type { Catalog, MapInfo, Spot, Task } from '../types';
import { progressOf } from './progress';

/**
 * Every task has one code, such as S12, that two people can say to each other.
 * It must never depend on what somebody chose, finished or typed in, so it is
 * read from a fixed table. The table is never sorted again or shortened: that
 * would give a task another code in a browser that still has the old page.
 */
const initials: Record<string, string> = {
  '54cb50c76803fa8b248b4571': 'P', // Prapor
  '54cb57776803fa99248b456e': 'T', // Therapist
  '579dc571d53a0658a154fbec': 'F', // Fence
  '58330581ace78e27b8b10cee': 'S', // Skier
  '5935c25fb3acc3127c3d8cd9': 'K', // Peacekeeper
  '5a7c2eca46aef81a7ca2145d': 'M', // Mechanic
  '5ac3b934156ae10c4430e83c': 'R', // Ragman
  '5c0647fdd443bc2504c2d371': 'J', // Jaeger
  '638f541a29ffd1183d187f57': 'L', // Lightkeeper
  '656f0f98d80a697f855d34b1': 'B', // BTR driver
  '6617beeaa9cfa777ca915b7c': 'A', // Ref (Arena)
};
const known = new Map(
  Object.entries(table).flatMap(([letter, ids]) =>
    ids.map((id, i) => [id, letter + (i + 1)] as const),
  ),
);
/** 100 to 999, the same for everyone because it only uses the id. */
const hash = (id: string) => {
  let n = 0;
  for (const c of id) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return 100 + (n % 900);
};

/** Codes of all tasks. Tasks newer than the table get one with three digits. */
export function codesOf(catalog: Catalog) {
  const codes = new Map<string, string>(),
    used = new Set<string>();
  const fresh: Task[] = [];
  for (const t of catalog.tasks) {
    const code = known.get(t.id);
    if (code) codes.set(t.id, code);
    else fresh.push(t);
  }
  for (const t of fresh.sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const letter = initials[t.trader] ?? 'X';
    let n = hash(t.id);
    while (used.has(letter + n)) n = n === 999 ? 100 : n + 1;
    used.add(letter + n);
    codes.set(t.id, letter + n);
  }
  return codes;
}

/** a, b, c … z, aa. */
const small = (n: number): string =>
  (n >= 26 ? small(Math.floor(n / 26) - 1) : '') +
  String.fromCharCode(97 + (n % 26));

/**
 * A letter for each place of a task on one map, so that S12a and S12b can be
 * told apart. Finished goals keep theirs. Goals at the same place share one,
 * and a task with a single place needs none.
 */
export function placesOf(task: Task, mapId: string): Map<Spot, string> {
  const all = task.goals.flatMap((g) =>
    g.spots.filter((s) => s.mapId === mapId),
  );
  const groups: Spot[] = [];
  const at = all.map((s) => {
    const same = groups.findIndex(
      (g) => g.floor === s.floor && Math.hypot(g.x - s.x, g.y - s.y) <= 3,
    );
    return same < 0 ? groups.push(s) - 1 : same;
  });
  return new Map(
    all.map((s, i) => [s, groups.length > 1 ? small(at[i]!) : '']),
  );
}

/** What somebody typed when they mean a code: "s12", "S 12", "S12a". */
export const codeIn = (words: string) =>
  /^([a-z])[\s-]?(\d{1,3})[a-z]{0,2}$/i
    .exec(words.normalize('NFKC').trim())
    ?.slice(1)
    .join('')
    .toUpperCase();

/** A plan as a link: map and tasks only, nothing about the person. */
export const planPath = (mode: Mode, map: MapInfo, codes: string[]) =>
  'join/' + mode + '/' + map.key + '/' + codes.join('-');
export function readPlan(parts: string[], catalog: Catalog) {
  const [mode, key, list = ''] = parts;
  if (mode !== 'regular' && mode !== 'pve') return null;
  const byCode = new Map(
    [...codesOf(catalog)].map(([id, code]) => [code, id] as const),
  );
  const wanted = [...new Set(list.toUpperCase().split('-'))]
    .filter((c) => /^[A-Z]\d{1,3}$/.test(c))
    .slice(0, 60);
  const ids = wanted.flatMap((c) => byCode.get(c) ?? []);
  return {
    mode: mode as Mode,
    map: catalog.maps.find((m) => m.key === key),
    tasks: ids.flatMap((id) => catalog.tasks.find((t) => t.id === id) ?? []),
    unknown: wanted.length - ids.length,
  };
}

/** Tasks of a teammate, with the goals that are done in this raid. */
export type Guests = Record<string, string[]>;

/**
 * The records as the raid needs them. A teammate's task counts as held and
 * chosen here, even if the own copy of it is locked or was finished long ago.
 * This copy is only for reading and is never saved.
 */
export function withGuests(book: Book, guests: Guests, tasks: Task[]): Book {
  const progress = { ...book.progress };
  for (const t of tasks) {
    const done = guests[t.id];
    if (done)
      progress[t.id] = {
        ...progressOf(book, t.id),
        status: 'active',
        chosen: true,
        counts: Object.fromEntries(
          t.goals
            .filter((g) => done.includes(g.id))
            .map((g) => [g.id, g.count]),
        ),
      };
  }
  return { ...book, progress };
}
