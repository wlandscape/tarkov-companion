import type { Worth } from '../data/keys';
import type { Signal } from '../room/person';
import type { Danger, Way } from '../types';

const shapes = {
  // The running person of emergency exit signs.
  run: 'M12 2.6a1.3 1.3 0 1 1-2.6 0 1.3 1.3 0 0 1 2.6 0M4 7.4 6 5.2 9.2 5.5 7.2 9.4 10.2 11.4 9.3 14.6M9.2 5.5 10.6 7.8 13.2 7.8M7.2 9.4 5.6 12 2.4 12',
  transit: 'M2 5h11M10 2l3 3-3 3M14 11H3M6 8l-3 3 3 3',
  closed: 'M8 2a6 6 0 1 0 0 12A6 6 0 1 0 8 2M4.5 8h7',
  lock: 'M7.5 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0H14v3M11 8v2.5',
  boss: 'M8 2a5 5 0 0 0-3 9v2.5h6V11a5 5 0 0 0-3-9ZM6 7.4v.1M10 7.4v.1',
  hazard: 'M8 1.8 15 14H1ZM8 6.4v3.4M8 11.8v.1',
  flag: 'M4 14V2.5h8.5l-2.5 3 2.5 3H4',
  alert: 'M8 3v6.5M8 12.7v.1',
  supply: 'M2.5 5 8 2l5.5 3v6L8 14l-5.5-3ZM2.5 5 8 8l5.5-3M8 8v6',
  pin: 'M8 14.3C5 11.3 3.6 9 3.6 6.5a4.4 4.4 0 0 1 8.8 0c0 2.5-1.4 4.8-4.4 7.8ZM8 6.4v.1',
  // Landing on the ground.
  start: 'M8 1.8v7.4M4.6 6 8 9.4 11.4 6M2.5 13.6h11',
  me: 'M8 1.5 12.7 13.5 8 11 3.3 13.5Z',
  car: 'M6.2 4.2V2.2h3.6v2M2 11.5V8.2l1.8-4h8.4l1.8 4v3.3ZM2 8.2h12M3.8 11.5v2M12.2 11.5v2',
  price: 'M5.6 14V2.5h3.9a3.3 3.3 0 0 1 0 6.6H3.4M3.4 11.7h6',
  lever:
    'M3 13.5h10M5 13.5v-2.2h6v2.2M8 11.3 11.2 4.6M12.6 3a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0',
  star: 'M8 2l1.8 3.9 4.2.5-3.1 2.9.8 4.2L8 11.4l-3.7 2.1.8-4.2L2 6.4l4.2-.5Z',
  coins:
    'M12.5 4.6c0 1.2-2 2.1-4.5 2.1S3.5 5.8 3.5 4.6 5.5 2.5 8 2.5s4.5.9 4.5 2.1M3.5 4.6v6.8c0 1.2 2 2.1 4.5 2.1s4.5-.9 4.5-2.1V4.6M3.5 8c0 1.2 2 2.1 4.5 2.1s4.5-.9 4.5-2.1',
  // A backpack.
  bag: 'M5.9 4V3.2a2.1 2.1 0 0 1 4.2 0V4M3.3 14V7.8a4.7 4.7 0 0 1 9.4 0V14ZM5.9 14v-3.8h4.2V14',
  // Half buried, with the plate that sets it off.
  mine: 'M1.5 13h13M3.2 13c0-3.4 2-5 4.8-5s4.8 1.6 4.8 5M8 8V5M5.2 4.6h5.6',
  claymore:
    'M2 4.2C5.2 2.6 10.8 2.6 14 4.2v5.6C10.8 8.2 5.2 8.2 2 9.8ZM5 9v5M11 9v5',
  // Ahead lies the edge of the map.
  edge: 'M12.8 1.8v12.4M1.8 8h7.4M6.2 4.8 9.4 8l-3.2 3.2',
  aim: 'M8 3.7a4.3 4.3 0 1 0 0 8.6 4.3 4.3 0 0 0 0-8.6M8 1.5v4M8 10.5v4M1.5 8h4M10.5 8h4',
  mortar:
    'M8 14.5c-1.7 0-2.8-1.7-2.8-4.2C5.2 6.8 6.5 3.3 8 1.5c1.5 1.8 2.8 5.3 2.8 8.8 0 2.5-1.1 4.2-2.8 4.2ZM5.3 9h5.4M5.5 12.5 3.5 14.5M10.5 12.5l2 2',
  trap: 'M2 12.5h12M3.5 12.5 5 7.5l1.5 5M6.7 12.5 8 5l1.3 7.5M9.5 12.5 11 7.5l1.5 5',
  // A flare that is fired into the sky, and one that burns on the ground.
  flare:
    'M8 14.5V9M8 1.5v2.4M8 6.4h.01M3.7 2.8l1.7 1.7M12.3 2.8l-1.7 1.7M2.2 6.8h2.4M13.8 6.8h-2.4',
  lit: 'M8.3 1.6c.4 2.7 4.3 4.5 4.3 8.2a4.6 4.6 0 0 1-9.2 0c0-1.9.9-3.1 2-4.1.2 1.2.8 1.9 1.5 2.1-.3-2.2.1-4.5 1.4-6.2Z',
  // Arrows that meet in one place.
  gather:
    'M8 1.5v4M6 3.8l2 2 2-2M8 14.5v-4M6 12.2l2-2 2 2M1.5 8h4M3.8 6l2 2-2 2M14.5 8h-4M12.2 6l-2 2 2 2',
  people:
    'M5.6 7.2a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6M1.4 13.5c0-2.7 1.6-4.1 4.2-4.1s4.2 1.4 4.2 4.1M10.6 7a2.2 2.2 0 1 0-.5-4.2M12 9.6c1.7.4 2.6 1.7 2.6 3.9',
} as const;
export type Glyph = keyof typeof shapes;
export const isGlyph = (name: string): name is Glyph =>
  Object.hasOwn(shapes, name);

export function glyph(name: Glyph) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg'),
    path = document.createElementNS(ns, 'path');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', shapes[name]);
  svg.append(path);
  return svg;
}
/**
 * Colours have one meaning on the whole map, in the lists and in the legend:
 * white belongs to a task, green leads out, yellow is operated by hand, orange is worth money, violet
 * is a rare item, pink needs other people, and red is dangerous. Dashes mean
 * that the thing is not there in every raid.
 */
export const hues = {
  exit: '#35e08b',
  exitFrame: '#0c9b57',
  act: '#ffd93b',
  money: '#ff9f45',
  item: '#c79fff',
  people: '#ff9ec4',
  danger: '#ff6464',
  plain: '#eef1f0',
  quiet: '#9aa8ab',
  box: '#d8bd8c',
  way: '#8fcdf0',
} as const;
/** Symbol and colour of each layer, the same on the map and in its list. */
export const looks = {
  exit: ['run', hues.exit],
  scav: ['run', hues.quiet],
  transit: ['transit', hues.way],
  lever: ['lever', hues.act],
  loot: ['bag', hues.money],
  stash: ['supply', hues.box],
  sure: ['boss', hues.danger],
  boss: ['boss', hues.danger],
  hazard: ['hazard', hues.danger],
  closed: ['closed', hues.danger],
  pin: ['flag', '#efc374'],
  friend: ['me', '#8db8ff'],
  me: ['me', '#82d2b4'],
} as const satisfies Record<string, readonly [Glyph, string]>;

/** One square of a mark: a dark symbol on a colour, or the other way round. */
export interface Tile {
  glyph: Glyph;
  color: string;
  dark?: boolean;
}
const tile = (glyph: Glyph, color: string, dark?: boolean): Tile => ({
  glyph,
  color,
  dark,
});
/** Kinds of exits. Each has its own symbol, so colour is not the only hint. */
export const wayTiles: Record<Way, Tile> = {
  car: tile('car', hues.money),
  paid: tile('price', hues.money),
  item: tile('supply', hues.item),
  // Green flares shine in the dark.
  flare: tile('flare', '#8dff7a', true),
  power: tile('lever', hues.act),
  coop: tile('people', hues.people),
  lit: tile('lit', '#8dff7a', true),
  other: tile('alert', hues.plain),
};
export const exitTiles = (ways: Way[] = [], scav = false) =>
  ways.length
    ? ways.map((w) => wayTiles[w])
    : [tile('run', scav ? hues.quiet : hues.exit)];
/** The key itself shows whether a task needs it, the second square its worth. */
export const keyTiles = (task: boolean, worth: Worth): Tile[] => {
  const color = { rare: hues.item, good: hues.money, low: hues.quiet }[worth];
  return [
    tile('lock', task ? hues.plain : color, !task && worth === 'low'),
    ...(worth === 'low'
      ? []
      : [tile(worth === 'rare' ? 'star' : 'coins', color)]),
  ];
};
export const dangerTiles: Record<Danger, Tile> = {
  mine: tile('mine', hues.danger),
  claymore: tile('claymore', hues.danger),
  border: tile('edge', hues.danger),
  mortar: tile('mortar', hues.danger, true),
  trap: tile('trap', hues.danger),
  sniper: tile('aim', hues.danger, true),
};
/** A dark disc in a thick ring, so that it is not taken for a fixed place. */
export const signalLooks = {
  enemy: ['aim', hues.danger],
  gather: ['gather', '#8db8ff'],
  danger: ['alert', hues.danger],
} as const satisfies Record<Signal['kind'], readonly [Glyph, string]>;
export const shapeOf = (name: Glyph) => shapes[name];
