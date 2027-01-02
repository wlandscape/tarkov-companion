import type { Book } from '../../types/raid';
import type { Foe } from '../types';
import { factory, factoryNight, groundZero, tutorial } from './fixes';

/** The night version of Factory counts as Factory. */
export const mapIdOf = (id: string) => (id === factoryNight ? factory : id);
/** Where records belong that were made on a map this app no longer lists. */
export const homeOf = (id: string) =>
  id === tutorial ? groundZero : mapIdOf(id);

/** Enemies of Factory by day, with what is different at night. */
export function dayAndNight(day: Foe[], night: Foe[]): Foe[] {
  const at = (f: Foe) => f.name + f.spots.map((s) => '/' + s.x + '/' + s.y),
    percent = (f: Foe) => Math.round(f.chance * 100) + '%';
  return [
    ...day.map((f) => {
      const late = night.find((n) => at(n) === at(f));
      return late && late.chance !== f.chance
        ? {
            ...f,
            night: late.chance,
            lines: ['夜の確率は' + percent(late) + 'です。', ...f.lines],
          }
        : f;
    }),
    ...night
      .filter((n) => !day.some((f) => at(f) === at(n)))
      .map((f) => ({ ...f, time: '夜のみ' })),
  ];
}

const moved = <T extends { mapId: string }>(p: T): T =>
  p.mapId === homeOf(p.mapId) ? p : { ...p, mapId: homeOf(p.mapId) };
/** Records from the time when this app still had two versions of Factory and
 *  the tutorial, and from the current site, which has them today. */
export const oneFactory = (book: Book): Book => ({
  ...book,
  raidMap: homeOf(book.raidMap),
  pins: book.pins.map(moved),
  manual: book.manual.map(moved),
  routes: book.routes.map((r) =>
    r.mapId === homeOf(r.mapId)
      ? r
      : { ...moved(r), points: r.points.map(moved) },
  ),
});
