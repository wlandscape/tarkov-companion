import { expect, it } from 'vitest';
import { project } from '../../src/features/map/world';
import { blank, emptyProgress } from '../../src/types/raid';
import { closedOn } from '../../src/v2/data/closed';
import {
  foesOf,
  hazardsOf,
  heart,
  leversOf,
  lootOf,
} from '../../src/v2/data/extras';
import { exitTerms } from '../../src/v2/data/fixes';
import hideout from '../../src/v2/data/hideout.json';
import { doorOf, keys } from '../../src/v2/data/keys';
import { hauls } from '../../src/v2/data/loot';
import { normalize } from '../../src/v2/data/normalize';
import { goalRooms, storeyOf } from '../../src/v2/data/rooms';
import { areaAt, opensFrom, startRule } from '../../src/v2/data/starts';
import { shortId } from '../../src/v2/logic/team';
import { northAt, spun, turned } from '../../src/v2/map/projection';
import { exitOf } from '../../src/v2/raid/choice';
import {
  choiceText,
  choicesOf,
  choosable,
  keyNeeds,
  stashId,
  thingsOn,
} from '../../src/v2/raid/things';
import { sideOf, type Spot } from '../../src/v2/types';
import { catalog, customs, raw } from './fixture';

const at = (x: number, z: number, y = 0) => ({ x, y, z });
const spot = (p: ReturnType<typeof at>, title: string): Spot[] => [
  { ...project(p), mapId: customs, title },
];
const marked = '5780cf7f2459777de4559322';

it('explains a switch and names the exit that needs it', () => {
  const names = { ex_customs_pmc_zb1013: 'ZB-1013' } as Record<string, string>;
  const levers = leversOf(
    'customs',
    [
      { name: 'Shopping_DesignStuff_00034', position: at(1, 1) },
      { name: 'new_switch', position: at(2, 2) },
    ],
    (exit) => names[exit]!,
    spot,
  );
  expect(levers[0]).toMatchObject({
    title: 'ZB-1013の電源',
    does: '電源を入れると、脱出地点「ZB-1013」を使えるようになります',
    opens: 'ZB-1013',
  });
  // What an unknown switch does is not known either, so it is left out.
  expect(levers).toHaveLength(1);
});
it('takes the switches of The Lab also in the dark, in the order of use', () => {
  const rows = ['00412_floor_button', '00410_call_button', '00409_power'].map(
      (name, i) => ({ name: 'switch_' + name, position: at(i, i) }),
    ),
    titles = (map: string, list = rows) =>
      leversOf(map, list, (exit) => exit, spot).map((l) => l.title);
  const order = ['電源', '呼び出しボタン', '脱出ボタン'];
  expect(titles('the-lab')).toEqual(
    order.map((t) => '医療区画エレベーターの' + t),
  );
  expect(titles('the-lab-dark')).toEqual(titles('the-lab'));
});
it('keeps the switches of the lighthouse while the data lacks them', () => {
  const doors = (rows: { name: string; position: typeof inner }[]) =>
    leversOf('lighthouse', rows, (exit) => exit, spot);
  const inner = at(1, 2);
  expect(doors([]).map((l) => l.title)).toEqual([
    'Lightkeeperの扉のスイッチ（外側）',
    'Lightkeeperの扉のスイッチ（内側）',
  ]);
  // Once the data has one, its own place counts.
  const [outside, inside] = doors([{ name: 'InnerSwitcher', position: inner }]);
  expect(outside).toMatchObject(project({ x: 445.3, y: 33.4, z: 457.6 }));
  expect(inside).toMatchObject(project(inner));
});
it('sums up hazards that lie close together and tells the kinds apart', () => {
  const area = (x: number, side: number) => ({
    hazardType: 'minefield',
    position: at(x, 0),
    outline: [at(x, 0), at(x + side, side)],
  });
  const marks = hazardsOf(
    [area(0, 40), area(100, 40), area(200, 40), area(900, 40), area(0, 5)],
    [{ position: at(1, 1) }],
    [
      { position: at(5, 5), zoneName: 'ZoneSnipe', categories: ['sniper'] },
      { position: at(6, 6), zoneName: 'SniperSeason', categories: ['sniper'] },
      { position: at(7, 7), zoneName: 'ZoneDorms', categories: ['bot'] },
    ],
    spot,
  );
  expect(marks.map((m) => [m.kind, m.n])).toEqual([
    ['mine', undefined],
    ['mine', 3],
    ['mine', undefined],
    ['mine', 1],
    ['claymore', 1],
    ['mortar', 1],
    ['sniper', 1],
  ]);
});
it('calls an enemy certain only if it comes in every raid by itself', () => {
  const boss = (mob: string, spawnChance: number, more: object = {}) => ({
    mob,
    spawnChance,
    spawnLocations: [{ name: 'ZoneDormitory', positions: [at(0, 0)] }],
    ...more,
  });
  const foes = foesOf(
    'customs',
    [
      boss('a', 1),
      boss('b', 0.3, {
        escorts: [{ mob: 'guard', amount: [{ count: 2, chance: 1 }] }],
      }),
      boss('b', 0.1),
      boss('c', 1, { spawnTrigger: 'switch' }),
      boss('d', 0.5, {
        spawnLocations: [
          { name: 'x', positions: [at(0, 0)] },
          { name: 'y', positions: [at(9, 9)] },
        ],
      }),
      boss('gifter', 1),
      boss('e', 0),
    ],
    (mob) => (mob === 'guard' ? '護衛' : mob.toUpperCase()),
    spot,
  );
  expect(foes.map((f) => [f.name, f.sure, f.chance, f.spots.length])).toEqual([
    ['A', true, 1, 1],
    ['B', false, 0.3, 1],
    ['C', false, 0, 1],
    ['D', false, 0.5, 2],
  ]);
  // Two rows that differ only by their chance are one entry with two lines.
  expect(foes[1]!.lines.slice(0, 2)).toEqual([
    '確率30%：護衛2人',
    '確率10%：1人',
  ]);
  expect(foes[2]!.lines.join()).toContain('スイッチや警報の操作で出現');
  expect(foes[3]!.spots.every((s) => s.candidate)).toBe(true);
  expect(foes[3]!.lines.join()).toContain('2か所のうち1か所');
  // The mark stands at a real position, not at an average of them.
  expect(heart([at(0, 0), at(10, 0), at(500, 0)])).toEqual(at(10, 0));
});
it('counts what lies around a place that is worth searching', () => {
  const [name, x, z, radius] = hauls.customs![0]!;
  const loot = lootOf(
    'customs',
    [
      { position: at(x, z), kind: 'safe' },
      { position: at(x + radius - 1, z), kind: 'pc-block' },
      { position: at(x + radius + 1, z), kind: 'pc-block' },
      { position: at(x, z), kind: 'dead-scav' },
    ],
    [
      { position: at(x, z), items: [hideout[0]!] },
      // Nearly anything can lie here, so it says nothing.
      { position: at(x, z), items: [hideout[0]!, 'a', 'b', 'c', 'd'] },
    ],
    spot,
  );
  expect(loot[0]).toMatchObject({
    title: name,
    has: { safe: 1, pc: 1, hideout: 1 },
  });
  expect(lootOf('nowhere', [], [], spot)).toEqual([]);
});

/** Customs with a rare key, a key of no use, and the key of a task. */
function full() {
  const data = raw();
  const map = (data.maps.maps as Record<string, Record<string, unknown>>)[
    customs
  ]!;
  map.locks = [
    { position: at(5, 5), key: 'key-1' },
    { position: at(50, 50), key: marked },
    { position: at(60, 50), key: marked },
    { position: at(70, 70), key: 'key-3' },
  ];
  Object.assign(data.items_ja, {
    [marked + ' Name']: 'マークドルームの鍵',
    'key-3 Name': '物置の鍵',
  });
  return normalize(data);
}
const book = (...done: string[]) => ({
  ...blank(),
  progress: Object.fromEntries(
    done.map((id) => [id, { ...emptyProgress, status: 'done' as const }]),
  ),
});

it('sorts keys by what they are good for, tasks first', () => {
  const data = full(),
    map = data.maps.find((m) => m.id === customs)!;
  const things = (planned: string[], ...done: string[]) =>
    new Map(
      thingsOn(map, keyNeeds(data, book(...done), ''), new Set(planned))
        .filter((t) => t.look === 'key')
        .map((t) => [t.title, t]),
    );
  const all = things(['first']);
  expect(all.get('寮の鍵 A')).toMatchObject({
    layers: ['keyTask', 'keyLow'],
    urgent: true,
  });
  expect(all.get('寮の鍵 A')!.tasks!.map((t) => t.id)).toEqual(['first']);
  // Both doors of a key belong to one entry.
  expect(all.get('マークドルームの鍵')).toMatchObject({
    layers: ['keyRare'],
    urgent: false,
  });
  expect(all.get('マークドルームの鍵')!.spots).toHaveLength(2);
  expect(all.get('物置の鍵')!.layers).toEqual(['keyLow']);
  // A task that is not in the raid needs no key yet, but the list names it.
  const idle = things([]).get('寮の鍵 A')!;
  expect(idle).toMatchObject({ layers: ['keyLow'], urgent: false });
  expect(idle.tasks!.map((t) => t.id)).toEqual(['first']);
  expect(idle.lines[0]).toBe('タスクに使う鍵');
  // A finished task needs no key.
  expect(things([], 'first').get('寮の鍵 A')!.layers).toEqual(['keyLow']);
});
it('lets places, keys, enemies and stashes be chosen like tasks', () => {
  const data = full(),
    map = data.maps.find((m) => m.id === customs)!,
    stash = map.stashes![0]!;
  const list = (chosen: string[]) =>
    thingsOn(map, new Map(), new Set(), undefined, new Set(chosen));
  const ids = list([]).map((t) => t.id);
  expect(new Set(ids).size).toBe(ids.length);
  // Hazards are there to be avoided.
  expect(
    list([])
      .filter(choosable)
      .every((t) => ['loot', 'key', 'foe'].includes(t.look)),
  ).toBe(true);
  const chosen = ['key/' + marked, stashId(stash), 'gone'];
  const choices = choicesOf(map, list(chosen), new Set(chosen));
  expect(choices.map((c) => c.id)).toEqual(chosen.slice(0, 2));
  expect(choiceText(choices)).toBe('マークドルームの鍵、隠しスタッシュ1');
  // Everybody's browser shortens an id in the same way.
  expect(shortId('key/' + marked)).toBe(shortId('key/' + marked));
  expect(new Set(ids.map(shortId)).size).toBe(ids.length);
});
it('prefers the exit for PMCs where Scavs have one of the same name', () => {
  const map = catalog().maps.find((m) => m.id === customs)!,
    [own] = map.exits;
  const scav = { ...own!, faction: 'scav' as const };
  const twice = { ...map, exits: [scav, ...map.exits] };
  expect(exitOf(twice, own!.title)!.faction).toBe('pmc');
  expect(exitOf(map, 'nowhere')).toBeUndefined();
});

it('makes one mark of an exit that stands twice in the data', () => {
  const data = raw();
  const map = (data.maps.maps as Record<string, Record<string, unknown>>)[
    customs
  ]!;
  const row = (name: string, faction: string, x: number) => ({
    name,
    faction,
    position: at(x, 0),
  });
  map.extracts = [
    row('Both', 'scav', 0),
    row('Both', 'pmc', 2),
    // The same name somewhere else is another exit.
    row('Both', 'scav', 300),
    row('Twice', 'pmc', 50),
    row('Twice_vent', 'shared', 50),
    // The wiki does not know that Scavs can leave here.
    row('Warehouse 4', 'scav', 90),
    row('Warehouse', 'pmc', 90),
  ];
  Object.assign(data.maps_ja, {
    Twice_vent: 'Twice',
    'Warehouse 4': 'Warehouse',
  });
  const { exits } = normalize(data).maps.find((m) => m.id === customs)!;
  expect(exits.map((e) => [e.title, e.faction, e.scav])).toEqual([
    ['Both', 'pmc', true],
    ['Both', 'scav', undefined],
    ['Twice', 'pmc', undefined],
    ['Warehouse', 'pmc', undefined],
  ]);
  expect(sideOf(exits[0]!)).toBe('PMCとScav');
});
it('knows from where an exit cannot be used, and admits what it does not', () => {
  const from = (map: string, x: number, z: number) =>
    areaAt(map, project(at(x, z)));
  expect(from('customs', 600, 0)).toBe('zb-1011');
  expect(from('customs', -200, 0)).toBe('crossroads');
  expect(opensFrom('customs', 'ex_customs_pmc_crossroads')).toEqual([
    'zb-1011',
  ]);
  expect(opensFrom('customs', 'ex_customs_pmc_zb1013')).toBeUndefined();
  expect(from('shoreline', 0, 0)).toBeUndefined();
  expect(startRule('customs')).toBe('areas');
  expect(startRule('factory')).toBe('same');
  expect(startRule('lighthouse')).toBe('unknown');
});
it('lists closed ways with a place only where the wiki names one', () => {
  const all = closedOn('interchange', spot);
  expect(all.length).toBeGreaterThan(0);
  expect(all.every((c) => !c.spots.length && !/[。.]$/.test(c.text))).toBe(
    true,
  );
  expect(closedOn('customs', spot)[0]!.spots).toHaveLength(1);
});
it('names the room behind every door and the floor as the wiki counts it', () => {
  expect(doorOf(marked)).toBe('社員寮（3階建て）3階 314号室');
  expect(doorOf('unknown')).toBe('');
  expect(storeyOf('社員寮（3階建て）2階 204号室')).toBe('2F');
  expect(storeyOf('下側のシャレー 地下')).toBe('B1');
  expect(storeyOf('1階と2階')).toBeUndefined();
  for (const [id, [worth, inside]] of Object.entries(keys)) {
    expect(id).toMatch(/^[0-9a-f]{24}$/);
    expect(['rare', 'good', 'low']).toContain(worth);
    expect(inside).not.toMatch(/。$/);
  }
  for (const id of Object.keys(goalRooms)) expect(id).toMatch(/^[0-9a-f]{24}$/);
});
it('gives every kind of exit its steps and things to bring', () => {
  const name = (item: string) => item + '名';
  const train = exitTerms({ name: 'EXFIL_Train' }, 'reserve', name);
  expect(train.steps).toHaveLength(3);
  expect(train.brief).toContain('16〜12分');
  const paid = exitTerms(
    {
      name: 'x',
      transferItem: { item: '5449016a4bdc2d6f028b456f', count: 20000 },
    },
    'customs',
    name,
  );
  expect(paid).toMatchObject({
    price: '20,000₽',
    bring: ['20,000₽（1人分）'],
  });
  // The wiki does not list this one, so it is not recommended.
  expect(exitTerms({ name: 'Warehouse 4' }, 'customs', name)).toMatchObject({
    unsure: true,
    brief: 'Wikiに記載なし',
  });
  expect(exitTerms({ name: 'Crossroads' }, 'customs', name).unsure).toBeFalsy();
});

it('keeps north right however the map is turned', () => {
  for (const degrees of [0, 90, 180, 270]) {
    const plain = turned(degrees),
      near = { x: 2000, y: 2100 };
    const base = northAt(plain, { turn: degrees }, near);
    expect(base).toBe(0);
    for (const quarters of [1, 2, 3]) {
      const side = spun(plain, quarters);
      expect(northAt(side, { turn: degrees }, near)).toBe(quarters * 90);
      const there = side.forward(near),
        back = side.inverse(there)!;
      expect(back.x).toBeCloseTo(near.x, 6);
      expect(back.y).toBeCloseTo(near.y, 6);
      // The map is rebuilt only if this is another object.
      expect(spun(plain, quarters)).toBe(side);
    }
    expect(spun(plain, 0)).toBe(plain);
  }
});
