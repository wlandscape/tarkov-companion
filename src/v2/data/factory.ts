import type { Book } from '../../types/raid';
import type { Foe } from '../types';
import { factory, factoryNight } from './fixes';

/** The night version of Factory counts as Factory. */
export const mapIdOf = (id: string) => (id === factoryNight ? factory : id);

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
  p.mapId === factoryNight ? { ...p, mapId: factory } : p;
/** Records from the time when this app still had two versions of Factory, and
 *  from the current site, which has them today. */
export const oneFactory = (book: Book): Book => ({
  ...book,
  raidMap: mapIdOf(book.raidMap),
  pins: book.pins.map(moved),
  manual: book.manual.map(moved),
  routes: book.routes.map((r) =>
    r.mapId === factoryNight ? { ...moved(r), points: r.points.map(moved) } : r,
  ),
});
