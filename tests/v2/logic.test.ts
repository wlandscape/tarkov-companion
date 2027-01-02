import { floorAt, floorsOf, withFloors } from '../../src/v2/map/levels';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { project } from '../../src/features/map/world';
import { blank, emptyProgress, type Book } from '../../src/types/raid';
import table from '../../src/v2/data/codes.json';
import { normalize } from '../../src/v2/data/normalize';
import { codeIn, codesOf, placesOf } from '../../src/v2/logic/codes';
import { kappaTasks, kappaView } from '../../src/v2/logic/kappa';
import {
  pack,
  packNames,
  rankMaps,
  setPacked,
  splitChecklist,
  spotsOn,
} from '../../src/v2/logic/plan';
import {
  openPrerequisites,
  setCount,
  setProgress,
  taskIndex,
} from '../../src/v2/logic/progress';
import type { MapInfo } from '../../src/v2/types';
import { wikiPage } from '../../src/v2/data/places';
import { freeName, suggestStops, untangle } from '../../src/v2/logic/route';
import { revert } from '../../src/v2/logic/undo';
import { assess, newPlayer } from '../../src/v2/logic/unlock';
import {
  drawingAt,
  drawings,
  frameIn,
  withFloor,
} from '../../src/v2/map/drawings';
import { nearTasks, wayOf } from '../../src/v2/logic/near';
import { wayFor } from '../../src/v2/map/beside';
import {
  layLabels,
  layNames,
  nearest,
  piled,
  spread,
} from '../../src/v2/map/labels';
import { turned } from '../../src/v2/map/projection';
import {
  catalog,
  customs,
  factory,
  fence,
  ids,
  jaeger,
  prapor,
  raw,
} from './fixture';

const data = catalog();
const task = (id: string) => data.tasks.find((t) => t.id === id)!;
const withDone = (...done: string[]): Book => ({
  ...blank(),
  progress: Object.fromEntries(
    done.map((id) => [id, { ...emptyProgress, status: 'done' as const }]),
  ),
});
const state = (book: Book, id: string, player = newPlayer) =>
  assess(data, book, player).verdicts.get(id)!;

it('turns the public data into goals, places and needed items', () => {
  const [hide, bring] = task('first').goals;
  expect(hide).toMatchObject({
    kind: 'place',
    text: '寮に隠す',
    count: 3,
    maps: [customs],
  });
  expect(hide!.spots[0]).toMatchObject({
    ...project({ x: 180, y: 0, z: 170 }),
  });
  expect(hide!.needs).toEqual([
    { role: 'key', names: ['寮の鍵 A', '寮の鍵 B'], more: 0, count: 1 },
    { role: 'tool', names: ['金のネックレス'], more: 0, count: 3 },
  ]);
  // Handing over happens outside the raid, so it belongs to no map.
  expect(bring!.maps).toEqual([]);
  expect(task('first').trader).toBe(prapor);
  expect(data.maps[0]!.places.map((p) => p.name)).toEqual(['社員寮']);
});
it('keeps the other tasks when one number is unreadable', () => {
  expect(task('odd').goals[0]!.notes).toEqual([]);
  expect(data.tasks).toHaveLength(9);
});
it('rejects answers without maps or tasks', () => {
  expect(() => normalize({ ...raw(), maps: { maps: {} } })).toThrow();
  expect(() => normalize({ ...raw(), tasks: { tasks: null } })).toThrow();
});

it('explains why a task is locked and which ones are close', () => {
  expect(state(blank(), 'first').state).toBe('ready');
  const second = state(withDone('first'), 'second');
  expect(second).toMatchObject({ state: 'locked', soon: true });
  expect(second.reasons[0]!.text).toBe('プレイヤーレベル3に到達する');
  expect(
    state(withDone('first'), 'second', { ...newPlayer, level: 3 }).state,
  ).toBe('ready');
  expect(state(blank(), 'high').soon).toBeUndefined();
  expect(state(blank(), 'third').reasons[0]).toMatchObject({ task: 'second' });
});
it('judges nothing when it is told not to', () => {
  const book = setProgress({ third: { status: 'active' } })(withDone('first'));
  const { verdicts } = assess(data, book, newPlayer, false);
  expect(
    ['first', 'second', 'third', 'high'].map((id) => verdicts.get(id)),
  ).toEqual([
    { state: 'done', reasons: [] },
    { state: 'open', reasons: [] },
    { state: 'active', reasons: [] },
    { state: 'open', reasons: [] },
  ]);
});
it('tells the floor from the altitude, as the room numbers in the game do', () => {
  const at = (key: string, x: number, altitude: number, z: number) =>
    floorAt(key, project({ x, y: altitude, z }));
  // Health resort, east wing 206 and 306, and a hill far away from it.
  expect(at('shoreline', -285.8, 0.1, -92.9)).toBe('2F');
  expect(at('shoreline', -285.8, 3.0, -92.9)).toBe('3F');
  expect(at('shoreline', -333.8, -2.7, -80)).toBe('1F');
  expect(at('shoreline', -214.3, -1, -361.8)).toBeUndefined();
  expect(at('customs', 107, -4.7, -43.6)).toBe('B1');
  expect(at('night-factory', 17.8, 8.7, 39.9)).toBe('3F');
  expect(at('woods', 0, 30, 0)).toBeUndefined();
  // As the wiki counts them: a crane cab, the two halves of the plant, the
  // marked rooms of the abandoned factory and of a barrack.
  expect(at('factory', -5, 5.8, -32)).toBe('3F');
  expect(at('factory', 42, 5.5, 41)).toBe('2F');
  expect(at('customs', 257, 14.1, -75)).toBe('3F');
  expect(at('customs', 249, 12.7, -37)).toBe('4F');
  expect(at('streets-of-tarkov', -131, 9.8, 271)).toBe('3F');
  expect(at('reserve', -155, -7.9, 73)).toBe('1F');
  expect(at('reserve', -163, -8.2, 66)).toBe('B1');
  expect(at('the-lab', -111.8, 5.4, -408.6)).toBe('2F');
});
it('claims no floor for an area that reaches over several', () => {
  const [low, high] = [
    [-5.1, -0.1],
    [-5.1, 9],
  ].map((span) => {
    const copy = structuredClone(data),
      spot = copy.tasks.find((t) => t.id === 'first')!.goals[0]!.spots[0]!;
    copy.maps.find((m) => m.id === spot.mapId)!.key = 'factory';
    Object.assign(spot, { span, altitude: (span[0]! + span[1]!) / 2 });
    return withFloors(copy).tasks.find((t) => t.id === 'first')!.goals[0]!
      .spots[0]!.floor;
  });
  expect([low, high]).toEqual(['B1', undefined]);
});
it('gives floors to places but keeps ground exits on every floor', () => {
  const found = withFloors(data),
    map = found.maps[0]!;
  expect(
    found.tasks.find((t) => t.id === 'first')!.goals[0]!.spots[0]!.floor,
  ).toBe('1F');
  expect(map.exits.map((e) => e.floor)).toEqual([undefined, undefined]);
  expect(floorsOf('customs')).toEqual(['B1', '1F', '2F', '3F', '4F']);
  // The saved catalog itself stays as it was downloaded.
  expect(
    data.tasks.find((t) => t.id === 'first')!.goals[0]!.spots[0]!.floor,
  ).toBeUndefined();
});
it('raises the level from held tasks instead of asking again', () => {
  const held = setProgress({ high: { status: 'active' } })(withDone('first'));
  expect(assess(data, held, newPlayer).player.level).toBe(20);
  expect(state(held, 'second').state).toBe('ready');
});
it('hides tasks of the other faction only when the faction is known', () => {
  expect(state(blank(), 'bear').state).toBe('ready');
  expect(state(blank(), 'bear', { ...newPlayer, faction: 'USEC' }).state).toBe(
    'locked',
  );
});
it('opens Jaeger after Introduction or once one of his tasks is held', () => {
  expect(state(blank(), 'hunt').reasons[0]).toMatchObject({
    task: ids.introduction,
  });
  expect(state(withDone(ids.introduction), 'hunt').state).toBe('ready');
  expect(task('hunt').trader).toBe(jaeger);
});

it('ranks maps and collects what to carry for the chosen tasks', () => {
  const book = setProgress({ first: { status: 'active', chosen: true } })(
    blank(),
  );
  const ranked = rankMaps(
    data,
    assess(data, book, newPlayer).verdicts,
    book,
    [],
  );
  expect(ranked[0]).toMatchObject({ active: 1, map: { id: customs } });
  const rows = pack([task('first')], customs, book);
  expect(rows.map((r) => r.label)).toEqual([
    '寮の鍵 A(2 種のどれか)',
    '金のネックレス ×3',
    'ボルト ×5',
  ]);
  expect(rows[0]!.title).toBe('寮の鍵 A（2種のいずれか）');
  const half = setCount(task('first'), task('first').goals[0]!, 2)(book);
  expect(pack([task('first')], customs, half).map((r) => r.label)).toContain(
    '金のネックレス',
  );
  expect(pack([task('first')], factory, book).map((r) => r.role)).toEqual([
    'hand',
  ]);
});
it('keeps ticks and hand-written entries apart in the shared list', () => {
  const rows = pack([task('first')], customs, blank());
  let book = setPacked('金のネックレス ×3', true)(blank());
  book = {
    ...book,
    checklist: [...book.checklist, { name: '鎮痛剤', done: false }],
  };
  const split = splitChecklist(book, rows, packNames(data), []);
  expect([...split.packed]).toEqual(['金のネックレス ×3']);
  expect(JSON.stringify(split)).toContain('鎮痛剤');
  expect(setPacked('金のネックレス ×3', false)(book).checklist).toEqual([
    { name: '鎮痛剤', done: false },
  ]);
});
it('lists open spots only and marks alternatives as candidates', () => {
  expect(
    spotsOn(task('second'), customs, blank()).map((s) => s.candidate),
  ).toEqual([true, true]);
  const done = setCount(task('second'), task('second').goals[0]!, 1)(blank());
  expect(spotsOn(task('second'), customs, done)).toEqual([]);
});
it('leaves no crossing in the way from the start to the exit', () => {
  const at = (x: number, y = 0) => ({ x, y });
  // The nearest stop first would pass the start again on the way to 7.
  expect(untangle([at(11), at(12), at(7)], at(10), at(20))).toEqual([
    at(7),
    at(11),
    at(12),
  ]);
  // Without an exit that way is the shorter one.
  const stops = [at(11), at(12), at(7)];
  expect(untangle(stops, at(10))).toEqual(stops);
  expect(untangle([], at(0), at(1))).toEqual([]);
});
it('orders stops, takes one of several candidates and ends at the exit', () => {
  const exit = data.maps[0]!.exits.find((e) => e.title === 'Crossroads')!;
  const stops = suggestStops(
    ['first', 'second'].map((id) => ({ task: task(id), book: blank() })),
    customs,
    spotsOn(task('first'), customs, blank())[0]!,
    exit,
  );
  expect(stops.map((s) => s.name)).toEqual([
    'first name: 寮に隠す',
    'second name: either text',
    '脱出 Crossroads',
  ]);
  expect(stops[1]).toMatchObject({ x: project({ x: 100, y: 0, z: 0 }).x });
  expect(suggestStops([], customs, { x: 0, y: 0 }, exit)).toEqual([]);
});

it('finds earlier tasks and restores them after an undo', () => {
  const index = taskIndex(data);
  const earlier = openPrerequisites(index, blank(), 'third');
  expect(earlier.sort()).toEqual(['first', 'second']);
  const before = setProgress({ first: { counts: { hide: 1 } } })(blank());
  const after = setProgress({
    first: { status: 'done' },
    second: { status: 'done' },
  })(before);
  expect(revert(before, after)(after)).toEqual(before);
});
it('counts what is left for the Kappa container', () => {
  const view = kappaView(data, blank(), newPlayer)!;
  expect(view.items.map((i) => i.name)).toEqual(['おもちゃ', 'カップ']);
  expect(view.traders[0]).toMatchObject({
    name: 'Prapor',
    need: 4,
    player: 36,
  });
  expect(view).toMatchObject({ left: 5, karma: { need: 3, fence } });
  const book = setCount(
    view.collector,
    view.items[0]!.goal,
    1,
  )(withDone('third'));
  expect(
    kappaView(data, book, {
      ...newPlayer,
      ll: { [prapor]: 4 },
      rep: { [fence]: 3 },
    })!.left,
  ).toBe(1);
  expect([...kappaTasks(data)].sort()).toEqual(
    [ids.collector, 'first', 'second', 'third'].sort(),
  );
});

it('turns the grid back and forth without moving a point', () => {
  const view = turned(195.209),
    p = { x: 2100, y: 1900 };
  const back = view.inverse(view.forward(p))!;
  expect(back.x).toBeCloseTo(p.x);
  expect(back.y).toBeCloseTo(p.y);
});
it('places every bundled drawing with its own proportions', () => {
  for (const [key, drawing] of Object.entries(drawings)) {
    const svg = readFileSync(
      'src/v2/map/drawings/' + drawing.file + '.svg',
      'utf8',
    );
    const box = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg)!;
    const frame = frameIn(
      drawing,
      turned(
        drawing.made ?? drawing.turn ?? (key.includes('factory') ? 90 : 180),
      ),
    );
    const drawn = Number(box[1]) / Number(box[2]),
      placed = (frame.right - frame.left) / (frame.bottom - frame.top);
    expect(Math.abs(drawn / placed - 1), key).toBeLessThan(
      // This one is fitted to the doors, which its own shape does not match.
      drawing.stretched ? 0.1 : 0.04,
    );
    const groups = [
      drawing.ground,
      drawing.rooms,
      ...Object.values(drawing.floors ?? {}),
    ];
    for (const id of groups)
      if (id)
        expect(svg + (drawing.added ?? ''), key + ' ' + id).toContain(
          '<g id="' + id + '"',
        );
    expect(svg, key).not.toMatch(/<script|<foreignObject|\son\w+=/i);
  }
});
it('lets the publication pass with every bundled drawing', () => {
  // The check before the publication stops at a picture it does not know.
  const check = readFileSync('scripts/check-dist.ts', 'utf8');
  const known = /const maps = \[([^\]]*)\]/.exec(check)![1]!.match(/\w+/g);
  const files = Object.values(drawings).map((d) => d.file);
  expect(known).toEqual([...new Set(files)].sort());
});
it('draws The Lab around its doors, and leaves out what it does not know', () => {
  const lab = { key: 'the-lab' } as MapInfo,
    { file } = drawings['the-lab']!;
  const svg = readFileSync('src/v2/map/drawings/' + file + '.svg', 'utf8');
  const at = (x: number, z: number) => project({ x, y: 0, z });
  // The office of the manager, and the quarters that were added later.
  expect(drawingAt(lab, at(-165, -349))?.file).toBe('Labs');
  expect(drawingAt(lab, at(-117.3, -439.5))).toBeUndefined();
  const frame = frameIn(drawings['the-lab']!, turned(270)),
    door = turned(270).forward(at(-165.2, -338.1));
  // A red door of the office in the drawing, which is 720 by 586 units large.
  const x = ((door.x - frame.left) / (frame.right - frame.left)) * 720,
    y = ((door.y - frame.top) / (frame.bottom - frame.top)) * 586;
  expect(Math.hypot(x - 339, y - 377)).toBeLessThan(6);
  expect(withFloor(svg, drawings['the-lab']!, '2F')).toMatch(
    /^<svg preserveAspectRatio="none".*g#Second_Level\{display:inline/s,
  );
});
it('shows one floor and leaves the source untouched', () => {
  const drawing = drawings.customs!,
    svg = '<svg><g id="Ground_Level"/></svg>';
  expect(withFloor(svg, drawing, '')).toContain('g#First_Floor{');
  const upper = withFloor(svg, drawing, '3F');
  expect(upper).toContain('g#Third_Floor{display:inline!important;opacity:1');
  expect(upper).toContain(
    'g#Ground_Level{display:inline!important;opacity:0.3',
  );
  expect(upper).not.toContain('First_Floor');
  expect(upper.startsWith(svg.slice(0, -6))).toBe(true);
  expect(() => withFloor('<html>', drawing, '')).toThrow();
});
it('moves or hides names that would cover a mark', () => {
  expect(layLabels([{ x: 100, y: 100, width: 60 }], [])).toEqual([0]);
  const [shift] = layLabels(
    [{ x: 100, y: 100, width: 60 }],
    [{ x: 100, y: 100 }],
  );
  expect(shift).not.toBe(0);
});
const sidesOf = (...args: Parameters<typeof layNames>) =>
  layNames(...args).map((seat) => seat && seat.side);

it('puts names on the free side of a mark, the important ones first', () => {
  const mark = (x: number, y = 0) => ({ x, y, half: 12, width: 80 });
  const marks = [mark(0), mark(60), mark(30), mark(300)];
  // Between two marks there is room on one side only, or on none.
  expect(sidesOf([marks[1]!, marks[0]!, marks[2]!, marks[3]!], marks)).toEqual([
    'right',
    'left',
    null,
    'right',
  ]);
  const view = { left: 0, top: -50, right: 350, bottom: 50 };
  expect(sidesOf([marks[3]!], marks, view)).toEqual(['left']);
  // Controls on top of the map count like marks.
  const cover = { left: 105, top: -20, right: 400, bottom: 20 };
  expect(
    layNames([{ x: 100, y: 0, half: 5, width: 60 }], [], undefined, [cover]),
  ).toEqual([{ side: 'left', far: 0 }]);
  // The name of an exit is never left out. It may cover small marks only.
  const exit = { x: 100, y: 0, half: 13, width: 60, firm: true };
  const wall = [
    { x: 50, y: 0, half: 20 },
    { x: 150, y: 0, half: 20 },
  ];
  expect(sidesOf([exit], wall)).toEqual(['down']);
  expect(sidesOf([exit], [...wall, { x: 100, y: 25, half: 9 }])).toEqual([
    'up',
  ]);
  const dots = [25, -25].map((y) => ({ x: 100, y, half: 90, soft: true }));
  expect(sidesOf([exit], [...wall, ...dots])).toEqual(['down']);
  expect(sidesOf([exit], [{ x: 100, y: 0, half: 200 }])).toEqual(['right']);
  // In a crowd it moves away rather than cover a neighbour.
  const row = { x: 100, y: 0, half: 100 };
  const crowd = [-25, 25].map((y) => ({ ...row, y, tall: 12 }));
  const [seat] = layNames([exit], [{ ...row, tall: 12 }, ...crowd]);
  expect(seat!.far).toBeGreaterThan(0);
});

it('names the wiki page of a task the way the wiki does', () => {
  const page = 'https://wikiwiki.jp/eft/';
  expect(wikiPage('Skier', 'Hindsight 20/20')).toBe(
    page + 'Skier/Hindsight%2020/20',
  );
  expect(wikiPage('Skier', 'What’s on the Flash Drive?')).toBe(
    page + "Skier/What's%20on%20the%20Flash%20Drive%3F",
  );
  expect(wikiPage('Ref', 'Balancing - Part 1 [PVE ZONE]')).toBe(
    page + 'Ref/Balancing%20-%20Part%201',
  );
  expect(wikiPage('BTR 運転手', 'Discombobulate')).toBe(
    page + 'BTR%20Driver/Discombobulate',
  );
  expect(wikiPage('Someone else', 'Task')).toBeUndefined();
});

it('gives every known task a code that must never change', () => {
  const ids = Object.values(table).flat();
  expect(new Set(ids).size).toBe(ids.length);
  // These are in use between people. If one fails, the table was re-sorted.
  const at = (code: string) =>
    table[code[0] as keyof typeof table][Number(code.slice(1)) - 1];
  expect(at('S6')).toBe('5979f9ba86f7740f6c3fe9f2'); // Chemical - Part 1
  expect(at('S63')).toBe('596b43fb86f77457ca186186'); // The Extortionist
  expect(at('R11')).toBe('675c085d59b0575973005f52'); // Break the Deal
});
it('gives a task the same code whatever the order or the records are', () => {
  const codes = codesOf(data);
  const other = codesOf({ ...data, tasks: [...data.tasks].reverse() });
  expect([...other].sort()).toEqual([...codes].sort());
  expect(new Set(codes.values()).size).toBe(data.tasks.length);
  // Not in the table: the trader and three digits taken from the id.
  expect(codes.get('first')).toBe('P232');
  expect(codes.get('hunt')).toMatch(/^J\d{3}$/);
});
it('names the places of a task a, b and keeps them when a goal is done', () => {
  const letters = placesOf(task('second'), customs);
  expect(task('second').goals[0]!.spots.map((s) => letters.get(s))).toEqual([
    'a',
    'b',
  ]);
  expect([...placesOf(task('first'), customs).values()]).toEqual(['']);
});
it('understands a code however it is typed', () => {
  expect(['s12', 'S 12', 'S-12a', 'Ｓ１２'].map(codeIn)).toEqual(
    Array(4).fill('S12'),
  );
  expect(['S', '12', 'S1234', 'Setup 12'].map(codeIn)).toEqual(
    Array(4).fill(undefined),
  );
});
it('numbers hidden stashes from west to east as the map shows them', () => {
  const { stashes } = data.maps.find((m) => m.id === customs)!;
  expect(stashes!.map((s) => [s.n, s.kind])).toEqual([
    [1, 'crate'],
    [2, 'barrel'],
  ]);
  // Customs is turned by 180 degrees, so the west has the higher numbers.
  expect(stashes![0]!.x).toBeGreaterThan(stashes![1]!.x);
});
it('moves codes apart, away from exits, and shrinks those without room', () => {
  const mark = { x: 0, y: 0, width: 40, height: 24 };
  const [first, second, ...rest] = spread(Array(20).fill(mark));
  expect([first, second]).toEqual([
    { x: 0, y: 0 },
    { x: 0, y: -26 },
  ]);
  expect(rest.at(-1)).toBeNull();
  expect(spread([mark], [mark])[0]).toEqual({ x: 0, y: -26 });
  // The one in the middle moves, not the one that has room behind it.
  const row = [0, 30, 60].map((x) => ({ ...mark, x }));
  expect(spread(row).map((to) => to!.y)).toEqual([0, -26, 0]);
});
it('takes the nearest mark beside a point, and nothing that is far away', () => {
  const box = (left: number, size = 10) => ({
    ...{ left, right: left + size },
    ...{ top: 0, bottom: 10 },
  });
  const boxes: [string, ReturnType<typeof box>][] = [
    ['exit', box(0)],
    ['stash', box(16)],
    ['hidden', box(13, 0)],
  ];
  const at = (x: number, y = 5) => nearest(boxes, { x, y });
  expect([at(12), at(14), at(20)]).toEqual(['exit', 'stash', 'stash']);
  expect([at(34), at(35), at(5, 19)]).toEqual(['stash', undefined, undefined]);
});
it('lists what lies on each other, by the smaller of the two', () => {
  const boxes = {
    code: { left: 0, right: 40, top: 0, bottom: 24 },
    under: { left: 30, right: 40, top: 4, bottom: 14 },
    touching: { left: 38, right: 48, top: 0, bottom: 10 },
    away: { left: 60, right: 70, top: 0, bottom: 10 },
  };
  const list = (...names: (typeof boxes.code)[]) =>
    piled(
      Object.keys(boxes),
      'code',
      (id) => boxes[id as keyof typeof boxes],
      names.length ? names : undefined,
    );
  expect(list()).toEqual(['code', 'under']);
  // Its name lies on another one.
  const name = { left: 42, right: 90, top: 0, bottom: 20 };
  expect(list(boxes.code, name)).toEqual(['code', 'under', 'touching', 'away']);
});
it('puts a card where it does not hide its mark', () => {
  const room = {
    left: [60, 460] as [number, number],
    right: [500, 900] as [number, number],
    ...{ start: 80, end: 880 },
  };
  // It stays where it is as long as the mark is beside it.
  expect(wayFor(700, room, 'left')).toEqual({ side: 'left', by: 0 });
  expect(wayFor(200, room, 'left')).toEqual({ side: 'right', by: 0 });
  // In the middle the map makes way, no further than needed.
  const small = { ...room, right: [400, 840] as [number, number] };
  expect(wayFor(440, small, 'right')).toEqual({ side: 'left', by: 42 });
  expect(wayFor(390, small, 'left')).toEqual({ side: 'right', by: -12 });
  // There is no room beside the card, so the map stays.
  expect(wayFor(440, { ...small, start: 420, end: 470 }, 'left')).toEqual({
    ...{ side: 'left', by: 0 },
  });
});
it('recommends what is close to the start, the own tasks first', () => {
  const places = data.tasks.flatMap((t) =>
    spotsOn(t, customs, blank()).map((s) => ({ id: t.id, s })),
  );
  const from = places.find((p) => p.id === 'first')!.s;
  const near = (planned: string[], book = blank(), tasks = data.tasks) =>
    nearTasks(
      tasks,
      customs,
      book,
      from,
      new Set(planned),
      assess(data, book, newPlayer).verdicts,
    );
  const all = near([]);
  expect(all[0]).toMatchObject({ task: { id: 'first' }, metres: 0 });
  expect(all.length).toBeLessThanOrEqual(4);
  expect(all.every((n) => n.metres <= 300)).toBe(true);
  // Each task once, with the closest of its places.
  expect(new Set(all.map((n) => n.task.id)).size).toBe(all.length);
  // What is finished or cannot be taken yet is no advice.
  expect(near([], withDone('first')).map((n) => n.task.id)).not.toContain(
    'first',
  );
  const first = task('first');
  const copies = ['a', 'b', 'c'].map((id) => ({ ...first, id, name: id }));
  // In the raid, then accepted, then the rest, whatever is closer.
  const book = {
    ...blank(),
    progress: { b: { ...emptyProgress, status: 'active' as const } },
  };
  expect(near(['c'], book, copies).map((n) => [n.task.id, n.state])).toEqual([
    ['c', 'planned'],
    ['b', 'active'],
    ['a', 'open'],
  ]);
  // The same task of the other faction.
  expect(near([], blank(), [first, { ...first, id: 'other' }]).length).toBe(1);
});
it('names the direction as the compass does', () => {
  expect([0, 44, 90, 180, 270, -45, 359, 720].map(wayOf)).toEqual([
    ...['北', '北東', '東', '南', '西', '北西', '北', '北'],
  ]);
});
it('numbers pins and routes without using a name twice', () => {
  const named = (...names: string[]) => names.map((name) => ({ name }));
  expect(freeName('ピン', [])).toBe('ピン 1');
  // The first one was deleted, the third renamed.
  expect(freeName('ピン', named('ピン 2', '集合場所'))).toBe('ピン 1');
  expect(freeName('ピン', named('ピン 1', 'ピン 2'))).toBe('ピン 3');
});
