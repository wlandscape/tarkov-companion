import table from '../data/codes.json';
import type { Catalog, Spot, Task } from '../types';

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

/**
 * Outlines that tell the tasks of a raid apart. Each can be seen both against
 * the white of a tag and against the dark map.
 */
export const outlines = [
  '#e0313c',
  '#2b6ff2',
  '#b98900',
  '#7a3df0',
  '#1f9d48',
  '#d631b6',
  '#0d9c9c',
  '#ef6a00',
  '#85522a',
];
/**
 * A colour for each task of the raid. It only depends on the codes, so a group
 * with the same tasks sees the same colours. A task keeps the colour that its
 * code stands for, unless another one in the raid has it already.
 */
export function colorsOf(ids: Iterable<string>, codes: Map<string, string>) {
  const colors = new Map<string, string>(),
    rows = [...ids]
      .flatMap((id) => {
        const code = codes.get(id);
        return code ? [{ id, code }] : [];
      })
      .sort((a, b) => (a.code < b.code ? -1 : 1));
  rows.forEach(({ id, code }, i) => {
    // With more tasks than colours, every colour comes again in turn.
    const turn = i - (i % outlines.length),
      used = new Set(rows.slice(turn, i).map((r) => colors.get(r.id)));
    let n = (code.charCodeAt(0) + Number(code.slice(1))) % outlines.length;
    while (used.has(outlines[n])) n = (n + 1) % outlines.length;
    colors.set(id, outlines[n]!);
  });
  return colors;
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

/** Whether the letters of a task mean the same places wherever it is shown. */
export const oneMap = (task: Task) =>
  new Set(task.goals.flatMap((g) => g.spots.map((s) => s.mapId))).size < 2;

/** What somebody typed when they mean a code: "s12", "S 12", "S12a". */
export const codeIn = (words: string) =>
  /^([a-z])[\s-]?(\d{1,3})[a-z]{0,2}$/i
    .exec(words.normalize('NFKC').trim())
    ?.slice(1)
    .join('')
    .toUpperCase();
