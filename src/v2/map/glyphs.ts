const shapes = {
  exit: 'M9.5 2.5h4v11h-4M2 8h7.5M6.5 5l3 3-3 3',
  transit: 'M2 5h11M10 2l3 3-3 3M14 11H3M6 8l-3 3 3 3',
  lock: 'M7.5 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0H14v3M11 8v2.5',
  boss: 'M8 2a5 5 0 0 0-3 9v2.5h6V11a5 5 0 0 0-3-9ZM6 7.4v.1M10 7.4v.1',
  hazard: 'M8 2.5 14.5 13.5h-13ZM8 6.5v3.5M8 11.9v.1',
  flag: 'M4 14V2.5h8.5l-2.5 3 2.5 3H4',
  alert: 'M8 3v6.5M8 12.7v.1',
  supply: 'M2.5 5 8 2l5.5 3v6L8 14l-5.5-3ZM2.5 5 8 8l5.5-3M8 8v6',
  pin: 'M8 6.6v2.8M6.6 8h2.8',
  me: 'M8 1.5 12.7 13.5 8 11 3.3 13.5Z',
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
/** Symbol and colour of each layer, the same on the map and in its list. */
export const looks = {
  exit: ['exit', '#82d2b4'],
  scav: ['exit', '#93a2a6'],
  transit: ['transit', '#9cc8e0'],
  lock: ['lock', '#d2b98a'],
  boss: ['boss', '#e58ba0'],
  hazard: ['hazard', '#ef8d7a'],
  pin: ['flag', '#efc374'],
  friend: ['me', '#8db8ff'],
  stash: ['supply', '#d6e07c'],
  me: ['me', '#82d2b4'],
} as const satisfies Record<string, readonly [Glyph, string]>;
export const shapeOf = (name: Glyph) => shapes[name];
