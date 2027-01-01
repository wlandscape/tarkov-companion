import { expect, it } from 'vitest';
import { project } from '../../src/features/map/world';
import { areas, buildings, type Room } from '../../src/v2/data/buildings';
import { gates, pieces } from '../../src/v2/data/gates';
import { doorOf, keys } from '../../src/v2/data/keys';
import { isExact, landmarks } from '../../src/v2/data/landmarks';
import {
  drawings,
  frameIn,
  pictureIn,
  spreadOf,
  type Frame,
} from '../../src/v2/map/drawings';
import {
  boardOf,
  frameOfBox,
  isOn,
  unfold,
  unfoldBeside,
  unfoldBuilding,
} from '../../src/v2/map/panels';
import { spun, turned } from '../../src/v2/map/projection';
import type { MapInfo } from '../../src/v2/types';
import { catalog, factory } from './fixture';

const plane = (x: number, z: number) => project({ x, y: 0, z });
const apart = (a: Frame, b: Frame) =>
  a.right <= b.left ||
  b.right <= a.left ||
  a.bottom <= b.top ||
  b.bottom <= a.top;
const middle = (f: Frame) => ({
  x: (f.left + f.right) / 2,
  y: (f.top + f.bottom) / 2,
});
const info = (key: string): MapInfo => ({
  ...catalog().maps.find((m) => m.id === factory)!,
  key,
});

it('draws every floor of a small map beside the others', () => {
  for (const [key, turn, at] of [
    ['factory', 90, plane(20, 30)],
    ['the-lab', 270, plane(-170, -343)],
  ] as const)
    for (const quarters of [0, 1, 2, 3]) {
      const projection = spun(turned(turn), quarters),
        drawing = drawings[key]!,
        map = { ...info(key), exits: [], transits: [] },
        layout = unfold(map, drawing, projection)!,
        board = boardOf(projection, layout);
      expect(layout.panels.map((p) => p.floor)).toEqual(
        key === 'factory' ? ['3F', '2F', 'B1'] : ['B1', '2F'],
      );
      // The ground floor stays where the map has it.
      expect(board.forward(at)).toEqual(projection.forward(at));
      expect(board.inverse(board.forward(at))).toMatchObject({ floor: '1F' });
      for (const panel of layout.panels) {
        const there = board.forward({ ...at, panel: panel.id }),
          back = board.inverse(there)!;
        expect(back.floor).toBe(panel.floor);
        expect(back.x).toBeCloseTo(at.x);
        expect(back.y).toBeCloseTo(at.y);
        // Nothing of it may end up in what is saved.
        expect(Object.keys(back).sort()).toEqual(['floor', 'x', 'y']);
      }
      const all = [layout.home!, ...layout.panels.map((p) => p.to)];
      all.forEach((a, i) =>
        all.slice(i + 1).forEach((b) => expect(apart(a, b)).toBe(true)),
      );
      // Between the floors there is nothing to put a pin on.
      const { home } = layout;
      expect(
        board.inverse({ x: home!.right + 0.1, y: home!.bottom - 1 }),
      ).toBeNull();
    }
});
it('lays the floors of The Lab out as the map of the wiki does', () => {
  const layout = unfold(
      { ...info('the-lab'), exits: [], transits: [] },
      drawings['the-lab']!,
      turned(270),
    )!,
    [below, above] = ['B1', '2F'].map(
      (f) => layout.panels.find((p) => p.floor === f)!.to,
    ),
    home = layout.home!;
  expect(below!.right).toBeLessThan(home.left);
  expect(above!.left).toBeGreaterThan(home.right);
  for (const { top, bottom } of [below!, above!]) {
    expect(top).toBeLessThan(home.top);
    expect(bottom).toBeLessThan(home.bottom);
    expect(bottom).toBeGreaterThan(home.top);
  }
  // No exit or switch of the basement is in the part that was cut off.
  const { from } = layout.panels.find((p) => p.floor === 'B1')!;
  for (const [x, z] of [
    [-112.3, -344],
    [-145.1, -396.8],
    [-282.7, -334.7],
    [-122.9, -258.3],
    [-129.5, -244.8],
  ] as const) {
    const at = turned(270).forward(plane(x, z));
    expect(at.x > from.left && at.x < from.right).toBe(true);
    expect(at.y > from.top && at.y < from.bottom).toBe(true);
  }
});
it('has room for the exits outside of the drawing', () => {
  const projection = turned(90),
    map = info('factory'),
    far = { ...map.exits[0]!, ...plane(90, 0), floor: 'B1' },
    layout = unfold({ ...map, exits: [far] }, drawings.factory!, projection)!;
  const { home } = layout,
    at = projection.forward(far);
  expect(at.x > home!.left && at.x < home!.right).toBe(true);
  expect(at.y > home!.top && at.y < home!.bottom).toBe(true);
});
it('leaves maps alone that are not small', () => {
  for (const [key, drawing] of Object.entries(drawings))
    expect(!!unfold(info(key), drawing, turned(180))).toBe(
      /factory|lab/.test(key),
    );
});
it('draws the floors of a building outside of the map', () => {
  for (const [key, list] of Object.entries(buildings))
    for (const building of list)
      for (const quarters of [0, 1, 2, 3]) {
        const drawing = drawings[key]!,
          projection = spun(turned(180), quarters),
          layout = unfoldBuilding(building, drawing, projection),
          board = boardOf(projection, layout);
        expect(apart(layout.whole, frameIn(drawing, projection))).toBe(true);
        expect([...new Set(layout.panels.map((p) => p.floor))]).toEqual(
          building.floors,
        );
        const [x1, z1, x2, z2] = building.box,
          at = plane((x1 + x2) / 2, (z1 + z2) / 2);
        layout.panels.forEach((panel, i) => {
          const p = middle(panel.to),
            back = board.inverse(p)!,
            again = board.forward({ ...back, panel: panel.id });
          expect(back.floor).toBe(panel.floor);
          expect(again.x).toBeCloseTo(p.x);
          expect(again.y).toBeCloseTo(p.y);
          expect(panel.to.left).toBeGreaterThan(layout.whole.left);
          expect(panel.to.bottom).toBeLessThan(layout.whole.bottom);
          for (const other of layout.panels.slice(i + 1))
            expect(apart(panel.to, other.to)).toBe(true);
        });
        // On the map itself, the floor is still the one that is chosen.
        const own = projection.forward(at);
        expect(board.inverse(own)).not.toHaveProperty('floor');
      }
});
/** Both wings of the resort have rooms with the same numbers. */
const wing = (x: number) => (x < -252 ? ' 東棟' : x < -130 ? ' 西棟' : '');
it('puts each room once into its building, as large as the walls allow', () => {
  const projection = turned(180);
  for (const list of Object.values(buildings))
    for (const { box, rooms, floors, shut } of list) {
      const walls = frameOfBox(box, projection);
      for (const [floor, all] of Object.entries(rooms)) {
        expect(floors).toContain(floor);
        for (const [name, x, z] of all) {
          const p = projection.forward(plane(x, z));
          expect([name, p.x > walls.left && p.x < walls.right]).toEqual([
            name,
            true,
          ]);
          expect(p.y > walls.top && p.y < walls.bottom).toBe(true);
        }
        // Those that nobody can enter have their number as well.
        const numbers = [...all, ...(shut?.[floor] ?? [])]
          .filter(([name]) => /^\d/.test(name))
          .map(([name, x]) => name + wing(x));
        expect(new Set(numbers).size).toBe(numbers.length);
        // The first digit is the floor.
        expect(numbers.every((n) => n[0] === floor[0])).toBe(true);
      }
    }
});
it('has a number for every room in these buildings that has a key', () => {
  const list = Object.values(buildings).flat();
  let found = 0;
  for (const key of Object.keys(keys)) {
    const door = /^(.+?) ?( [東西]棟)? ?([1-3])階 (\d{3})号室/.exec(
      doorOf(key),
    );
    const building = door && list.find((b) => b.name === door[1]);
    if (!building) continue;
    found++;
    const floor = door[3] + 'F',
      number = door[4]! + (door[2] ?? ''),
      named = (list: readonly Room[] = []) =>
        list.map(([name, x]) => name + wing(x));
    expect([doorOf(key), named(building.rooms[floor])]).toEqual([
      doorOf(key),
      expect.arrayContaining([number]),
    ]);
    expect(named(building.shut?.[floor])).not.toContain(number);
  }
  expect(found).toBeGreaterThan(35);
});
it('names the areas of The Lab inside its drawing, each once', () => {
  const projection = turned(270),
    frame = frameIn(drawings['the-lab']!, projection),
    names = Object.entries(areas['the-lab']!).flatMap(([floor, list]) =>
      list.map(([name, x, z]) => {
        const p = projection.forward(plane(x, z));
        expect(p.x > frame.left && p.x < frame.right).toBe(true);
        expect(p.y > frame.top && p.y < frame.bottom).toBe(true);
        // Two digits tell the floor, and a single one the basement.
        expect(name).toMatch(
          { '1F': /^.1\d$/, '2F': /^.2\d$/ }[floor] ?? /^.\d$/,
        );
        return name;
      }),
    );
  expect(new Set(names).size).toBe(names.length);
});

const shown = (key: string) =>
  turned(drawings[key]!.turn ?? (key === 'reserve' ? 195.209 : 180));
it('draws what is below the ground to the right of the map', () => {
  const found = Object.entries(drawings).flatMap(([key, drawing]) => {
    const upright = shown(key);
    return [0, 1, 2, 3].flatMap((quarters) => {
      const projection = spun(upright, quarters),
        layout = unfoldBeside(drawing, projection);
      if (!layout) return [];
      const ground = spreadOf(drawing, projection),
        board = boardOf(projection, layout);
      expect(apart(ground, layout.whole)).toBe(true);
      if (!quarters) expect(layout.whole.left).toBeGreaterThan(ground.right);
      layout.panels.forEach((panel, i) => {
        const p = middle(panel.to),
          back = board.inverse(p)!;
        expect(back.floor).toBe(panel.floor);
        const again = board.forward({ ...back, panel: panel.id });
        expect(again.x).toBeCloseTo(p.x);
        expect(again.y).toBeCloseTo(p.y);
        for (const other of layout.panels.slice(i + 1))
          expect(apart(panel.to, other.to)).toBe(true);
        // Whatever is put on it is drawn on it, and not only on the map.
        const { left, right, top, bottom } = panel.to;
        for (let n = 0; n < 100; n++) {
          const put = board.inverse({
            x: left + ((right - left) * ((n % 10) + 0.5)) / 10,
            y: top + ((bottom - top) * (Math.floor(n / 10) + 0.5)) / 10,
          });
          expect(!put || isOn(panel, projection.forward(put))).toBe(true);
        }
      });
      // Between its parts there is nothing to put a pin on.
      const { left, top } = layout.whole;
      expect(board.inverse({ x: left + 0.1, y: top + 0.1 })).toBeNull();
      return quarters ? [] : key;
    });
  });
  expect(found.sort()).toEqual([
    'ground-zero',
    'ground-zero-21',
    'ground-zero-tutorial',
    'interchange',
    'lighthouse',
    'reserve',
    'streets-of-tarkov',
  ]);
});
it('puts every way up on the map and on what is below it', () => {
  for (const [key, list] of Object.entries(gates)) {
    const projection = shown(key),
      ground = spreadOf(drawings[key]!, projection),
      { panels } = unfoldBeside(drawings[key]!, projection)!;
    for (const { name, at } of list) {
      const p = projection.forward(plane(...at));
      expect([name, apart(ground, { ...ground, ...boxOf(p) })]).toEqual([
        name,
        false,
      ]);
      expect([
        name,
        panels.filter((panel) => panel.floor === 'B1' && isOn(panel, p)).length,
      ]).toEqual([name, 1]);
    }
  }
});
const boxOf = (p: { x: number; y: number }) => ({
  left: p.x - 1,
  right: p.x + 1,
  top: p.y - 1,
  bottom: p.y + 1,
});
it('has every chess piece of Reserve once, on its building', () => {
  const list = pieces['reserve']!;
  expect(list.map((p) => p.name).sort()).toEqual(
    [
      'キング',
      'ブラックナイト',
      'ブラックビショップ',
      'ブラックポーン',
      'ホワイトクイーン',
      'ホワイトナイト',
      'ホワイトビショップ',
      'ホワイトポーン',
      'ルーク',
    ].sort(),
  );
  for (const { name, piece } of gates['reserve']!)
    if (piece) expect([name, list.includes(piece)]).toEqual([piece.name, true]);
});
it('puts the landmarks on the map, each name once', () => {
  for (const [key, list] of Object.entries(landmarks)) {
    const names = list.map(([, name]) => name);
    expect([key, new Set(names).size]).toEqual([key, names.length]);
    const projection = shown(key),
      frame = spreadOf(drawings[key]!, projection);
    for (const [, name, ...all] of list)
      for (const p of all) {
        const at = projection.forward(plane(p[0], isExact(p) ? p[2] : p[1]));
        expect([key, name, apart(frame, boxOf(at))]).toEqual([
          key,
          name,
          false,
        ]);
      }
  }
});
it('turns a file that was drawn for another angle into its place', () => {
  for (const [key, angle] of [
    ['reserve', -15.209],
    ['terminal', 14.7],
  ] as const)
    for (const quarters of [0, 1, 2, 3]) {
      const drawing = drawings[key]!,
        projection = spun(shown(key), quarters),
        { x, y, width, height, ...file } = pictureIn(
          drawing,
          projection,
          quarters,
        );
      const turn = (((file.angle - angle - 90 * quarters) % 360) + 540) % 360;
      expect(turn).toBeCloseTo(180);
      // A corner of the file is where the map has the same place.
      const made = turned(drawing.made!),
        own = frameIn(drawing, made),
        corner = projection.forward(made.inverse({ x: own.left, y: own.top })!);
      const a = (file.angle * Math.PI) / 180,
        dx = -width / 2,
        dy = -height / 2;
      expect(x + dx * Math.cos(a) - dy * Math.sin(a)).toBeCloseTo(corner.x, 0);
      expect(y + dx * Math.sin(a) + dy * Math.cos(a)).toBeCloseTo(corner.y, 0);
    }
});
