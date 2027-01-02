import type { Worth } from '../data/keys';
import type { Sight } from '../data/landmarks';
import type { Signal } from '../room/person';
import type { Chessman } from '../data/gates';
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
  // What can be recognised from a distance.
  heli: 'M1.5 3h11M7 3v2.8M2.5 9.3A3.5 3.5 0 0 1 6 5.8h1.5c2 0 3.2 1.4 3.2 3.5H2.5ZM10.4 7.4h4.1M14.5 5.6v3.6M3.5 12.5h7M5.2 9.3v3.2M8.8 9.3v3.2',
  plane:
    'M8 1.5v12.7M8 5.2 1.5 9.4M8 5.2l6.5 4.2M8 11.6l-2.8 2.2M8 11.6l2.8 2.2',
  armor:
    'M1.5 10h12.5l-1.6 3.4H3.1ZM4 10V6.4h5V10M9 7.8h5.8M4.8 11.7h.1M7.8 11.7h.1M10.8 11.7h.1',
  truck: 'M1.5 11.5V4h7.8v7.5ZM9.3 6.6h2.9l2.3 2.5v2.4H9.3M4 11.5v2M12 11.5v2',
  boat: 'M1.8 10.3h12.4L12 13.8H4ZM7.5 10.3V2.2l4.8 5.6H7.5',
  train:
    'M3.8 2.5h8.4v8.3H3.8ZM3.8 6.6h8.4M5.4 10.8 3.6 13.8M10.6 10.8l1.8 3M6 8.7h.1M10 8.7h.1',
  mast: 'M8 5.2 4.4 14.2M8 5.2l3.6 9M5.8 10.8h4.4M8 3.9h.01M5 1.5a3.6 3.6 0 0 0 0 4.8M11 1.5a3.6 3.6 0 0 1 0 4.8',
  chimney: 'M4.8 13.9 6 2.4h4l1.2 11.5M5.7 5.6h4.6M5.2 9.6h5.6M2.8 13.9h10.4',
  crane: 'M5 14.2V2.2L13.8 5H2M12.4 5v4.6M10.9 9.6h3M2.8 14.2h4.4',
  silo: 'M3.8 13.8V6.2a4.2 3.4 0 0 1 8.4 0v7.6ZM3.8 6.8h8.4M3.8 10.3h8.4',
  house: 'M1.8 7.8 8 2.4l6.2 5.4M3.8 6.4v7.4h8.4V6.4M6.7 13.8v-3.6h2.6v3.6',
  // Steps that lead up.
  stairs: 'M1.5 14h3.4v-3.2h3.4V7.6h3.4V4.4h3M3.6 7.6V2M1.4 4.2 3.6 2l2.2 2.2',
  // The pieces on the buildings of Reserve, filled unlike all others.
  king: 'M7.3 1.2h1.4v1.3H10v1.4H8.7v1.2c1-.9 4.6-1.2 4.6 1.9 0 1.5-1.2 2.6-2 3.6v3.2H4.7v-3.2c-.8-1-2-2.1-2-3.6 0-3.1 3.6-2.8 4.6-1.9V3.9H6V2.5h1.3Z',
  queen:
    'M1.6 4.6 4.6 7.6 5 3l2 4 1-5 1 5 2-4 .4 4.6 3-3-1.8 6.6v2.6H3.4v-2.6Z',
  rook: 'M3.6 2.2h2v1.6h1.4V2.2h2v1.6h1.4V2.2h2v4.2l-1.4 1v3.6h1.4v2.8H3.6V11H5V7.4l-1.4-1Z',
  bishop:
    'M8 1.4a1 1 0 0 1 .7 1.7c1.9 1.5 2.7 2.9 2.7 4.3 0 1.3-.7 2.2-1.6 2.8l.5 1.2h2v2.5H3.7v-2.5h2l.5-1.2c-.9-.6-1.6-1.5-1.6-2.8 0-1.4.8-2.8 2.7-4.3A1 1 0 0 1 8 1.4ZM9.3 4.7 7.4 7.2l.9.6L10 5.4Z',
  knight:
    'M5 2l1 1.4C9.6 3.2 12.4 5.6 12.4 10v3.8H4.4c0-3 2.6-3.8 2.8-6L4.8 9.4 3 8.2C3.2 6.4 4 5.2 4.6 4.2Z',
  pawn: 'M8 2.2a2.4 2.4 0 0 1 1.5 4.3l1.1 4.7h1.6v2.6H3.8v-2.6h1.6l1.1-4.7A2.4 2.4 0 0 1 8 2.2Z',
  sign: 'M6.5 14.2V1.8M6.5 3h5.7L14 5l-1.8 2H6.5M6.5 8.4H3.6L2 10.2 3.6 12h2.9',
} as const;
export type Glyph = keyof typeof shapes;
export const isGlyph = (name: string): name is Glyph =>
  Object.hasOwn(shapes, name);

const solid = ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn'];
/** Filled instead of drawn as lines. */
export const isSolid = (name: Glyph) => solid.includes(name);

export function glyph(name: Glyph) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg'),
    path = document.createElementNS(ns, 'path');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', shapes[name]);
  if (isSolid(name)) svg.classList.add('solid');
  svg.append(path);
  return svg;
}
/**
 * Colours have one meaning on the whole map, in the lists and in the legend:
 * white belongs to a task, green leads out, yellow is operated by hand, orange is worth money, violet
 * is a rare item, pink needs other people, and red is dangerous. Olive only
 * shows where one is. Dashes mean that the thing is not there in every raid.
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
  sight: '#c3cfa6',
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
  /** Written instead of the symbol. */
  text?: string;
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
/** The number of a step to an exit that has to be opened first. */
export const stepTile = (n: number | string): Tile => ({
  ...tile('lever', hues.act, true),
  text: String(n),
});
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
/** They only help to find the way, so they stand back behind all others. */
export const sightTile = (sight: Sight) => tile(sight, hues.sight, true);
/** A black piece is dark on white, and a white one the other way round. */
export const pieceTile = ({ glyph, white }: Chessman) =>
  tile(glyph, hues.plain, white);
/** Where one can go up and down. The number finds the other end. */
export const gateTiles = (number: number): Tile[] => [
  tile('stairs', hues.way),
  { ...tile('stairs', hues.way, true), text: String(number) },
];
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
