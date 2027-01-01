import { blank, type Book, type Member } from '../../types/raid';
import { markerColorOptions } from '../../types/domain';
import { belongsTo, touches } from '../logic/plan';
import { mateLimit, withGuests, type Mate } from '../logic/team';
import type { Catalog } from '../types';
import type { Person } from './person';
import type { Crew } from './store';

/** A player in the room, as the screens need them. */
export interface Crewmate extends Crew {
  /** Like the one in the person, but different from all other names. */
  name: string;
  color: Member['color'];
  /** Their tasks with what is done of them. */
  book: Book;
  mate: Mate;
  member: Member;
}

/** Everybody gets the same color in every browser. */
export const colorOf = (turn: number) =>
  markerColorOptions[turn % markerColorOptions.length]!;

const bookOf = (person: Person, catalog: Catalog): Book => {
  const book = withGuests(
    blank(),
    new Map(Object.entries(person.tasks)),
    catalog.tasks,
  );
  for (const id of person.held)
    book.progress[id] ??= { status: 'active', chosen: false, counts: {} };
  return book;
};

/** The other players who are in the same game mode, at most three. */
export function crewOf(
  people: Crew[],
  turn: number,
  mode: Person['mode'],
  own: string,
  catalog: Catalog,
): Crewmate[] {
  const taken = new Set([own]);
  return people
    .map((p, i) => ({ ...p, color: colorOf(i < turn ? i : i + 1) }))
    .filter((p) => p.person.mode === mode)
    .sort((a, b) => Number(b.online) - Number(a.online))
    .slice(0, mateLimit)
    .map((p) => {
      let name = p.person.name;
      for (let n = 2; taken.has(name); n++) name = p.person.name + n;
      taken.add(name);
      const { person } = p,
        book = bookOf(person, catalog);
      const ids = Object.keys(person.tasks);
      const tasks = catalog.tasks.filter((t) => ids.includes(t.id));
      const plans: Mate['plans'] = {};
      for (const map of catalog.maps) {
        const here = tasks.filter(
          (t) =>
            belongsTo(t, map.id, book) ||
            // Like the own ones, they stay in the list until the raid is over.
            (person.raid?.mapId === map.id && touches(t, map.id, book)),
        );
        if (here.length)
          plans[map.id] = { tasks: here.map((t) => t.id), at: p.at };
      }
      return {
        ...p,
        name,
        book,
        mate: { name, plans },
        member: {
          userId: p.id,
          name,
          color: p.color,
          online: p.online,
          fix: p.online ? person.fix : null,
          book: {
            ...blank(),
            pins: person.pins,
            routes: person.routes,
            // Tasks in the raid come with the plan of the group.
            progress: Object.fromEntries(
              Object.entries(book.progress).filter(([, v]) => !v.chosen),
            ),
          },
        },
      };
    });
}

/** Who added which place on a map. */
export function placesOfCrew(crew: Crewmate[], mapId: string) {
  const places = new Map<string, string[]>();
  for (const c of crew)
    for (const id of c.person.spots[mapId] ?? [])
      places.set(id, [...(places.get(id) ?? []), c.name]);
  return places;
}
/** Places that somebody has done in a raid on this map, with the names. */
export function seenByCrew(crew: Crewmate[], mapId: string) {
  const seen = new Map<string, string[]>();
  for (const c of crew)
    if (c.person.raid?.mapId === mapId)
      for (const id of c.person.seen)
        seen.set(id, [...(seen.get(id) ?? []), c.name]);
  return seen;
}
