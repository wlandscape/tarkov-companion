import type { Book, Member } from '../../types/raid';
import type { Catalog, Goal, MapInfo, Need, Role, Spot, Task } from '../types';
import { placesOf } from './codes';
import { countOf, goalDone, progressOf } from './progress';
import type { Verdict } from './unlock';

export const outside = (goal: Goal) =>
  ['give', 'build', 'other'].includes(goal.kind);

/** The hours that some of these goals are bound to, each once. */
export const timesOf = (goals: Goal[]) => [
  ...new Set(goals.flatMap((g) => g.time ?? [])),
];

/** Goals of this map, done or not, including goals that work on any map. */
export const goalsAt = (task: Task, mapId: string) =>
  task.goals.filter(
    (g) => !outside(g) && (!g.maps.length || g.maps.includes(mapId)),
  );
/** Why a goal has no mark on the map. Empty if it has one, or needs none. */
export const nowhere = (goal: Goal) =>
  goal.spots.length || goal.place || outside(goal)
    ? ''
    : goal.kind === 'kill'
      ? '場所の指定はありません'
      : goal.kind === 'leave'
        ? 'どの脱出地点でも可'
        : 'ゲームデータに場所がないため、地図には表示できません';

/** The ones that are still to do. */
export function goalsOn(task: Task, mapId: string, book: Book) {
  return goalsAt(task, mapId).filter((g) => !goalDone(book, task, g));
}
export const manualOn = (book: Book, task: Task, mapId: string) =>
  book.manual.filter((m) => m.taskId === task.id && m.mapId === mapId);

/** True when the map itself matters for the task. */
export const belongsTo = (task: Task, mapId: string, book: Book) =>
  goalsOn(task, mapId, book).some((g) => g.maps.length) ||
  manualOn(book, task, mapId).length > 0;

/** Like belongsTo, but finished goals count as well. */
export const touches = (task: Task, mapId: string, book: Book) =>
  task.goals.some((g) => !outside(g) && g.maps.includes(mapId)) ||
  manualOn(book, task, mapId).length > 0;

export const anywhere = (task: Task, book: Book) =>
  task.goals.some(
    (g) => !outside(g) && !g.maps.length && !goalDone(book, task, g),
  );

export interface MapChoice {
  map: MapInfo;
  active: number;
  ready: number;
  chosen: number;
  friends: number;
}
/** Without the variants of maps that are there as well. */
export const apart = (maps: MapInfo[]) =>
  maps.filter((m) => !maps.some((o) => o.id === m.of));

export function rankMaps(
  catalog: Catalog,
  verdicts: Map<string, Verdict>,
  book: Book,
  friends: Member[],
): MapChoice[] {
  return apart(catalog.maps)
    .map((map) => {
      const here = catalog.tasks.filter((t) => belongsTo(t, map.id, book));
      const count = (state: string) =>
        here.filter((t) => verdicts.get(t.id)?.state === state).length;
      return {
        map,
        active: count('active'),
        ready: count('ready') + count('open'),
        chosen: here.filter((t) => progressOf(book, t.id).chosen).length,
        friends: friends.filter((m) =>
          catalog.tasks.some((t) => {
            const p = progressOf(m.book, t.id);
            return (
              p.status !== 'done' &&
              (p.chosen || p.status === 'active') &&
              belongsTo(t, map.id, m.book)
            );
          }),
        ).length,
      };
    })
    .sort((a, b) => b.active - a.active || b.ready - a.ready);
}

export interface PackRow {
  key: string;
  role: Role;
  need: Need;
  count: number;
  optional: boolean;
  /** Name in the saved checklist. Changing it would untick saved items. */
  label: string;
  /** The same name as shown on screen. */
  title: string;
  from: { task: Task; goal: Goal }[];
}
const kindsOf = (need: Need) => need.names.length + need.more;
const times = (count: number) => (count > 1 ? ' ×' + count : '');
export const packLabel = (need: Need, count: number) => {
  const suffix =
    (kindsOf(need) > 1 ? '(' + kindsOf(need) + ' 種のどれか)' : '') +
    times(count);
  return need.names[0]!.slice(0, 100 - suffix.length) + suffix;
};
export const packTitle = (need: Need, count: number) =>
  need.names[0]! +
  (kindsOf(need) > 1 ? '（' + kindsOf(need) + '種のいずれか）' : '') +
  times(count);
const summed: Role[] = ['tool', 'find', 'hand'];

/** What the chosen tasks ask for on this map, merged across tasks. */
export function pack(tasks: Task[], mapId: string, book: Book): PackRow[] {
  const rows = new Map<string, PackRow>();
  for (const task of tasks) {
    const here = new Set(goalsOn(task, mapId, book));
    // An item that is found first and handed over later is one entry.
    const found = new Set<string>();
    for (const goal of task.goals) {
      if (goalDone(book, task, goal)) continue;
      if (!outside(goal) && !here.has(goal)) continue;
      const left = goal.count - countOf(book, task, goal);
      for (const need of goal.needs) {
        const id = need.role + '/' + need.names.join('/');
        const names = need.names.join('/');
        if (goal.kind === 'give' && found.has(names)) continue;
        if (goal.kind === 'get') found.add(names);
        const count = need.count > 1 ? Math.min(left, need.count) : need.count;
        const row = rows.get(id);
        if (!row)
          rows.set(id, {
            key: id,
            role: need.role,
            need,
            count,
            optional: goal.optional,
            label: '',
            title: '',
            from: [{ task, goal }],
          });
        else {
          row.count = summed.includes(need.role)
            ? row.count + count
            : Math.max(row.count, count);
          row.optional &&= goal.optional;
          row.from.push({ task, goal });
        }
      }
    }
  }
  return [...rows.values()].map((r) => ({
    ...r,
    label: packLabel(r.need, r.count),
    title: packTitle(r.need, r.count),
  }));
}
export const carried: Role[] = ['key', 'weapon', 'mod', 'gear', 'tool'];

const plain = (name: string) => name.replace(/ ×[\d,]+$/, '');
/** Every name the app itself can write into the checklist. */
export const packNames = (catalog: Catalog) =>
  new Set([
    ...catalog.tasks.flatMap((t) =>
      t.goals.flatMap((g) => g.needs.map((n) => packLabel(n, 1))),
    ),
    ...catalog.maps.flatMap((m) => [
      ...m.exits.flatMap((e) => e.bring ?? []),
      ...m.locks.map((l) => l.title),
    ]),
  ]);
/**
 * Ticks and hand-written entries share one list. A ticked entry with a name
 * the app writes itself is a leftover tick of another plan, unless the user
 * typed that name.
 */
export function splitChecklist(
  book: Book,
  rows: PackRow[],
  names: Set<string>,
  typed: string[],
  /** What the exit takes, and the keys chosen by hand. */
  bring: string[] = [],
) {
  const labels = new Set([...rows.map((r) => r.label), ...bring]),
    bases = new Set([...labels].map(plain));
  return {
    packed: new Set(
      book.checklist
        .filter((c) => c.done && labels.has(c.name))
        .map((c) => c.name),
    ),
    own: book.checklist.filter(
      (c) =>
        typed.includes(c.name) ||
        (!bases.has(plain(c.name)) && !(c.done && names.has(plain(c.name)))),
    ),
  };
}
export const setPacked =
  (label: string, done: boolean) =>
  (book: Book): Book => ({
    ...book,
    checklist: [
      ...book.checklist.filter((c) => plain(c.name) !== plain(label)),
      ...(done ? [{ name: label, done }] : []),
    ],
  });

/**
 * The checklist after a raid. Keys and what was prepared for other maps stay
 * ticked. The rest was used up or may be lost, so it is checked again.
 */
export function unpacked(
  book: Book,
  catalog: Catalog,
  /** Names that the player typed. They stay, but without the tick. */
  own: ReadonlySet<string>,
  /** Nothing came back from the raid, so the keys are checked again too. */
  lost = false,
): Book['checklist'] {
  const tasks = catalog.tasks.filter((t) => progressOf(book, t.id).chosen),
    // Goals that were done in the raid took something along as well.
    before = { ...book, progress: {} };
  const named = (mapId: string, keys: boolean) =>
    pack(tasks, mapId, before)
      .filter((r) => (r.role === 'key') === keys)
      .map((r) => plain(r.label));
  const used = new Set([
    ...named(book.raidMap, true),
    ...(catalog.maps.find((m) => m.id === book.raidMap)?.locks ?? []).map((l) =>
      plain(l.title),
    ),
  ]);
  const taken = new Set(named(book.raidMap, false)),
    keys = new Set(
      catalog.maps.flatMap((m) => [
        ...m.locks.map((l) => l.title),
        ...named(m.id, true),
      ]),
    ),
    later = new Set(
      catalog.maps
        .filter((m) => m.id !== book.raidMap)
        .flatMap((m) => [
          ...named(m.id, false),
          ...m.exits.flatMap((e) => e.bring ?? []),
        ]),
    );
  return book.checklist.flatMap((c) => {
    const name = plain(c.name);
    if (own.has(c.name)) return { ...c, done: false };
    if (lost && used.has(name)) return [];
    return keys.has(name) || (later.has(name) && !taken.has(name)) ? c : [];
  });
}

export interface TaskSpot extends Spot {
  task: Task;
  goal?: Goal;
  /** Tells the places of one task apart: the "a" in S12a. */
  letter: string;
  /** Of a place that was added by hand. */
  at?: number;
}
/** Places still to visit, or all the places the task ever had. */
export function spotsOn(
  task: Task,
  mapId: string,
  book: Book,
  all = false,
): TaskSpot[] {
  const letters = placesOf(task, mapId);
  return [
    ...(all ? goalsAt(task, mapId) : goalsOn(task, mapId, book)).flatMap(
      (goal) =>
        goal.spots
          .filter((s) => s.mapId === mapId)
          .map((s) => ({ ...s, task, goal, letter: letters.get(s)! })),
    ),
    ...manualOn(book, task, mapId).map((m) => ({
      x: m.x,
      y: m.y,
      mapId: m.mapId,
      floor: m.floor,
      altitude: m.altitude,
      title: m.source,
      candidate: m.certainty === '候補',
      task,
      letter: '',
      at: m.at,
    })),
  ];
}
