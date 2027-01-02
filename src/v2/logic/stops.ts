import { exitPhotos, switchPhotos, type Photos } from '../data/photos';
import type { Exit, MapInfo, Spot } from '../types';

/** An exit by its name, as the data has no id. Some exits of Scavs carry the
 *  name of an exit for PMCs, who come first. */
export function exitOf(map: MapInfo, title: string) {
  const same = map.exits.filter((e) => e.title === title);
  return same.find((e) => e.faction !== 'scav') ?? same[0];
}

/** One step to an exit that has to be opened somewhere else first. */
export interface Stop {
  /** Counted from 1, as in the list of steps. */
  n: number;
  text: string;
  /** What is used there. Empty at the exit itself. */
  title: string;
  /** Missing when the data does not know the switch any more. */
  spot?: Spot;
  /** The switch is beside the exit, so one mark is enough for both. */
  beside: boolean;
  photos?: Photos;
}

/** In metres. Marks that are closer cover each other at any scale. */
const close = 6;

/** The way to an exit, one step after another. Empty for an exit that needs
 *  nothing done at another place. */
export function stopsOf(map: MapInfo, exit: Exit | undefined): Stop[] {
  if (!exit?.stops) return [];
  return exit.steps!.map((text, i) => {
    const title = exit.stops![i]!,
      spot = title ? map.levers.find((l) => l.title === title) : exit;
    return {
      n: i + 1,
      text,
      title,
      spot,
      beside:
        !!spot &&
        spot.floor === exit.floor &&
        Math.hypot(spot.x - exit.x, spot.y - exit.y) < close,
      photos:
        (title && switchPhotos(map, title)) || exitPhotos(map, exit.title),
    };
  });
}

/** What is written on the mark of the exit: all steps that happen there. */
export function stepsAt(stops: Stop[]) {
  const all = stops.filter((s) => s.beside).map((s) => s.n),
    [first, last] = [all[0], all.at(-1)];
  return first === last ? String(first ?? '') : first + '–' + last;
}
/** The places to show at once: the exit, and what is used away from it. */
export const placesOf = (stops: Stop[], exit: Exit): Spot[] => [
  ...stops.flatMap((s) => (s.beside ? [] : (s.spot ?? []))),
  exit,
];
/** Steps with the same picture, which are done at the same place. */
export const groupsOf = (stops: Stop[]) =>
  stops.reduce<Stop[][]>((all, stop) => {
    const last = all.at(-1);
    if (last && last[0]!.photos?.files[0]![0] === stop.photos?.files[0]![0])
      last.push(stop);
    else all.push([stop]);
    return all;
  }, []);
