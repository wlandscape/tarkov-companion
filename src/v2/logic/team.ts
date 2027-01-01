import type { Book, Mode } from '../../types/raid';
import { cleanName } from '../data/useSite';
import type { Catalog, MapInfo, Task } from '../types';
import { codesOf } from './codes';
import { progressOf } from './progress';

/** What one teammate wants to do on one map, and when that was written down. */
export interface Plan {
  tasks: string[];
  at: number;
}
/** An entry without a name holds tasks that belong to nobody in particular. */
export interface Mate {
  name: string;
  plans: Record<string, Plan>;
}
/** A group in the game has four players at most. */
export const mateLimit = 3;
export const named = (team: Mate[]) => team.filter((m) => m.name);

export const byName = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Who needs which task on a map. Names come in the same order everywhere. */
export function needsOn(team: Mate[], mapId: string) {
  const needs = new Map<string, string[]>(),
    names: string[] = [];
  for (const m of [...team].sort((a, b) => byName(a.name, b.name))) {
    const plan = m.plans[mapId];
    if (!plan) continue;
    if (m.name) names.push(m.name);
    for (const id of plan.tasks)
      needs.set(id, [...(needs.get(id) ?? []), m.name]);
  }
  return { names, needs };
}

/** One letter per person, with a number where two names start alike. */
export function initialsOf(names: string[]) {
  const first = (n: string) => [...n][0]!.toUpperCase();
  const all = [...new Set(names)].sort(byName);
  return new Map(
    all.map((n) => {
      const alike = all.filter((x) => first(x) === first(n));
      return [
        n,
        first(n) + (alike.length > 1 ? String(alike.indexOf(n) + 1) : ''),
      ] as const;
    }),
  );
}

/** Takes tasks out of everybody's plan for a map. */
export const without = (team: Mate[], mapId: string, ids: string[]): Mate[] =>
  team.map((m) => {
    const plan = m.plans[mapId];
    return plan
      ? {
          ...m,
          plans: {
            ...m.plans,
            [mapId]: {
              ...plan,
              tasks: plan.tasks.filter((t) => !ids.includes(t)),
            },
          },
        }
      : m;
  });

export interface Person {
  name: string;
  at: number;
  tasks: Task[];
}
/**
 * Puts the plans of a link into the team. The newer plan of a person counts,
 * so it does not matter in which order four people open each other's links.
 */
export function joined(
  team: Mate[],
  mapId: string,
  people: Person[],
  own: string,
  leaving: string[] = [],
): Mate[] {
  const next = team.filter((m) => !leaving.includes(m.name));
  for (const p of people) {
    if (p.name && p.name === own) continue;
    const i = next.findIndex((m) => m.name === p.name),
      held = next[i]?.plans[mapId];
    if (p.name && held && held.at > p.at) continue;
    const ids = p.tasks.map((t) => t.id);
    const mate = {
      name: p.name,
      plans: {
        ...next[i]?.plans,
        [mapId]: {
          // Tasks without a name only add up, as nobody can take them back.
          tasks: p.name ? ids : [...new Set([...(held?.tasks ?? []), ...ids])],
          at: p.at,
        },
      },
    };
    if (i < 0) next.push(mate);
    else next[i] = mate;
  }
  return next;
}

/** Everything but letters and digits is escaped, as chats cut links at some
 *  signs and the dot separates the fields. */
const safe = (text: string) =>
  encodeURIComponent(text).replace(
    /[!'()*._~-]/g,
    (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase(),
  );

/** The id of a place in a few letters. Everybody's browser gets the same. */
export function shortId(id: string) {
  let n = 2166136261;
  for (const c of id) n = Math.imul(n ^ c.codePointAt(0)!, 16777619);
  return (n >>> 0).toString(36);
}

/** A plan as a link: mode, map, exit, places, and the tasks of each person. */
export const planPath = (
  mode: Mode,
  map: MapInfo,
  exit: string,
  people: { name: string; at: number; codes: string[] }[],
  spots: string[] = [],
  /** Pictures, see pack(). */
  pictures = '',
) =>
  [
    'join',
    mode,
    map.key,
    exit ? safe(exit) : '-',
    ...(spots.length ? ['at-' + spots.map(shortId).join('-')] : []),
    ...(pictures ? ['pic-' + pictures] : []),
    ...people.map(
      (p) => p.codes.join('-') + '.' + p.at.toString(36) + '.' + safe(p.name),
    ),
  ].join('/');

export function readPlan(parts: string[], catalog: Catalog) {
  const [mode, key, exit = '-', ...rest] = parts;
  const map = catalog.maps.find((m) => m.key === key);
  if ((mode !== 'regular' && mode !== 'pve') || !map) return null;
  const byCode = new Map(
    [...codesOf(catalog)].map(([id, code]) => [code, id] as const),
  );
  const index = new Map(catalog.tasks.map((t) => [t.id, t]));
  let unknown = 0;
  const spots = (rest.find((p) => /^at(-[0-9a-z]{1,7})+$/.test(p)) ?? '')
    .split('-')
    .slice(1, 100);
  const people = new Map<string, Person>();
  for (const part of rest) {
    // Four players, and the tasks that belong to nobody.
    if (people.size > mateLimit + 1) break;
    const [, list, at, name] = /^([^.]*)\.(\w{1,8})\.(.*)$/.exec(part) ?? [];
    if (list === undefined) continue;
    const wanted = [...new Set(list.toUpperCase().split('-'))]
      .filter((c) => /^[A-Z]\d{1,3}$/.test(c))
      .slice(0, 60);
    const tasks = wanted.flatMap((c) => index.get(byCode.get(c) ?? '') ?? []);
    unknown += wanted.length - tasks.length;
    const person = {
      name: cleanName(name!),
      // A wrong clock must not keep its plan on top for ever.
      at: Math.min(parseInt(at!, 36) || 0, Math.floor(Date.now() / 1000)),
      tasks,
    };
    people.set(person.name, person);
  }
  if (!people.size) return null;
  return {
    mode: mode as Mode,
    map,
    exit: map.exits.find((e) => e.title === exit),
    people: [...people.values()],
    /** Short ids of the places that the group wants to visit. */
    spots,
    pictures: rest.find((p) => /^pic-[\w-]+$/.test(p))?.slice(4) ?? '',
    unknown,
  };
}

/** Goals of teammates' tasks that are done in this raid, by task. */
export type Guests = Map<string, string[]>;

/**
 * The records as the raid needs them. A teammate's task counts as held and
 * chosen here, even if the own copy of it is locked or was finished long ago.
 * This copy is only for reading and is never saved.
 */
export function withGuests(book: Book, guests: Guests, tasks: Task[]): Book {
  const progress = { ...book.progress };
  for (const t of tasks) {
    const done = guests.get(t.id);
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
