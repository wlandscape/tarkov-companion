import { expect, it } from 'vitest';
import { correct } from '../../src/v2/data/fixes';
import { normalize } from '../../src/v2/data/normalize';
import pictures from '../../src/v2/data/stash-pictures.json';
import { photoOf } from '../../src/v2/raid/StashLook';
import { sideOf, termsOf } from '../../src/v2/types';
import { catalog, customs, factory, raw } from './fixture';

const trailer = '5913611c86f77479e0084092',
  dorm303 = '593aa4be86f77457f56379f8',
  lighter = '5979ef7986f77431307dc514';

/** The test data with one goal, as the server sends it. */
const withGoal = (goal: object, more: object = {}) => {
  const data = raw();
  const task = Object.values(data.tasks.tasks)[0]!;
  Object.assign(task, { objectives: [{ optional: false, ...goal }], ...more });
  data.items_ja = {
    ...data.items_ja,
    [trailer + ' Name']: '詰所の鍵',
    [dorm303 + ' Name']: '303号室の鍵',
  } as typeof data.items_ja;
  return normalize(data).tasks.find((t) => t.id === task.id)!.goals[0]!;
};
const keys = (goal: ReturnType<typeof withGoal>) =>
  goal.needs.filter((n) => n.role === 'key').flatMap((n) => n.names);

it('replaces a wrong key everywhere until the data itself is right', () => {
  const goal = {
    id: lighter,
    type: 'plantItem',
    description: 'x',
    maps: [customs],
  };
  const wrong = withGoal(
    { ...goal, requiredKeys: [[trailer]] },
    { neededKeys: [{ map: customs, keys: [dorm303, trailer] }] },
  );
  expect(keys(wrong)).toEqual(['303号室の鍵']);
  expect(wrong.fixed).toBe(true);
  // The data was changed: nothing is corrected any more.
  const right = withGoal({ ...goal, requiredKeys: [['key-1']] });
  expect(keys(right)).toEqual(['寮の鍵 A']);
  expect(right.fixed).toBeUndefined();
});
it('drops places on maps that do not belong to the goal', () => {
  const shoreline = '5704e554d2720bac5b8b456e',
    night = '59fc81d786f774390775787e';
  const place = (map: string) => ({ map, positions: [] });
  const { goal, wrong } = correct({
    id: '5b478f6886f774464201225a',
    requiredKeys: [['5a0dc95c86f77452440fc675']],
    maps: [factory, night, shoreline],
    zones: null,
    possibleLocations: [place(factory), place(shoreline)],
  });
  expect(goal.maps).toEqual([factory, night]);
  expect(goal.possibleLocations).toEqual([place(factory)]);
  expect(goal.requiredKeys).toEqual([]);
  expect(wrong).toEqual(['5a0dc95c86f77452440fc675']);
});
it('leads to the way between maps when the goal lies behind it', () => {
  const shoreline = '5704e554d2720bac5b8b456e',
    labyrinth = '6733700029c367a3d40b02af';
  const data = raw(),
    maps = data.maps.maps as Record<string, object>;
  const place = { x: 0, y: 0, z: 0 };
  maps[shoreline] = {
    id: shoreline,
    name: 'shoreline Name',
    normalizedName: 'shoreline',
    transits: [
      { map: labyrinth, description: 'gone', position: { ...place, x: 9 } },
      { map: customs, description: 'gone', position: place },
    ],
  };
  maps[labyrinth] = {
    id: labyrinth,
    name: 'The Labyrinth',
    normalizedName: 'the-labyrinth',
  };
  Object.assign(Object.values(data.tasks.tasks)[0]!, {
    objectives: [
      {
        id: '67dbe0f532ff08bfa13237a8',
        type: 'visit',
        description: 'x',
        optional: false,
        maps: [labyrinth],
        zones: [{ map: labyrinth, position: place }],
      },
    ],
  });
  const next = normalize(data),
    goal = next.tasks[0]!.goals[0]!;
  expect(goal.maps).toEqual([shoreline]);
  expect(goal.spots.map((s) => [s.mapId, s.x])).toEqual([[shoreline, 2057]]);
  // The text of a way is missing in every language, so its map names it.
  expect(
    next.maps.find((m) => m.id === shoreline)!.transits.map((t) => t.title),
  ).toEqual(['Transit to the-labyrinth', 'Transit to Customs']);
});
it('tells what an exit takes, who may use it and its English name', () => {
  const exit = (name: string, more: object = {}) => {
    const data = raw();
    const map = data.maps.maps[customs]! as { extracts: object[] };
    map.extracts = [
      { name, faction: 'pmc', position: { x: 0, y: 0, z: 0 }, ...more },
    ];
    return normalize(data).maps.find((m) => m.id === customs)!.exits[0]!;
  };
  expect(exit('Alpinist').needs?.[0]).toMatch('Red Rebel');
  const boiler = exit('ex_customs_coop_boiler', { faction: 'shared' });
  expect([sideOf(boiler), boiler.needs]).toEqual([
    'PMCとScav（協力）',
    [
      'PMCとScavが一緒に脱出する必要があります',
      '煙突が2本あるボイラー棟の地下にあります',
    ],
  ]);
  // Both sides may use it, each on their own.
  expect(sideOf(exit('EXFIL_vent', { faction: 'shared' }))).toBe('PMCとScav');
  expect(sideOf(exit('ex_customs_secret_voron_boat'))).toBe('PMCとScav');
  expect(exit('unknown', { switches: [{}] }).needs).toEqual([
    'スイッチの操作が必要です',
  ]);
  expect(
    catalog()
      .maps.find((m) => m.id === customs)!
      .exits.map((e) => e.english),
  ).toEqual(['UN Checkpoint', undefined]);
});
it('sorts exits into kinds and names the price of each player', () => {
  const exit = (name: string, more: object = {}) => {
    const data = raw();
    data.items_ja = {
      ...data.items_ja,
      '5449016a4bdc2d6f028b456f Name': 'ルーブル',
      'note Name': '秘密のメモ',
    } as typeof data.items_ja;
    const map = data.maps.maps[customs]! as { extracts: object[] };
    map.extracts = [
      { name, faction: 'pmc', position: { x: 0, y: 0, z: 0 }, ...more },
    ];
    return normalize(data).maps.find((m) => m.id === customs)!.exits[0]!;
  };
  const fee = (count: number) => ({
    transferItem: { item: '5449016a4bdc2d6f028b456f', count },
  });
  const car = exit('ex_customs_pmc_auto', fee(5000));
  expect([car.ways, car.price, termsOf(car)]).toEqual([
    ['car'],
    '5,000₽',
    '車 5,000₽',
  ]);
  expect(car.needs?.slice(0, 2)).toEqual([
    '1人につき5,000₽（ルーブル）が必要です',
    '車がないレイドもあります',
  ]);
  expect([car.brief, car.unsure]).toEqual(['5,000₽/人', true]);
  // Shoreline and Ground Zero have their car in every raid.
  expect(exit('Shorl_V-Ex', fee(5000)).unsure).toBeUndefined();
  expect(termsOf(exit('new one', fee(100)))).toBe('有料 100₽');
  expect(
    termsOf(exit('new one', { transferItem: { item: 'note', count: 1 } })),
  ).toBe('アイテム');
  expect(exit('ex_customs_pmc_zb1013', { switches: [{}] }).ways).toEqual([
    'power',
    'item',
  ]);
  expect(exit('new one', { switches: [{}] }).ways).toEqual(['power']);
  expect(exit('ex_customs_coop_boiler').ways).toEqual(['coop']);
  const lit = exit('ZB-014');
  expect([lit.ways, lit.brief, lit.unsure]).toEqual([
    ['lit', 'item'],
    '緑フレア点灯時のみ＋鍵',
    true,
  ]);
  const fired = exit('wood_sniper_exit');
  expect([fired.ways, fired.brief, fired.unsure]).toEqual([
    ['flare'],
    '緑フレアを撃つ',
    undefined,
  ]);
  expect(exit('Crossroads').ways).toEqual([]);
});
it('accepts any of several keys where a goal has more than one place', () => {
  const { goal } = correct({
    id: '6a8826a6bf5264603897739a',
    requiredKeys: null,
  } as Parameters<typeof correct>[0]);
  expect(goal.requiredKeys).toEqual([
    ['63a3a93f8a56922e82001f5d', '64ccc25f95763a1ae376e447'],
  ]);
  const bridge = correct({ id: '63ab727b1287ef0b827d0c95' } as Parameters<
    typeof correct
  >[0]);
  expect(bridge.note).toContain('無線送信機');
});
it('links each stash to its own photo', () => {
  for (const [map, rows] of Object.entries(pictures)) {
    expect(new Set(rows.map((r) => r[2])).size).toBe(rows.length);
    // Positions in the data have decimals, the table has none.
    for (const [x, y, file] of rows)
      expect(photoOf(map, { x: Number(x) + 0.4, y: Number(y) - 0.4 })).toBe(
        file,
      );
  }
  expect(photoOf('customs', { x: 0, y: 0 })).toBeUndefined();
  expect(photoOf('interchange', { x: 2000, y: 2000 })).toBeUndefined();
});
