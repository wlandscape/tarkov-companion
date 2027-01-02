import { expect, it } from 'vitest';
import { blank, emptyProgress } from '../../src/types/raid';
import { normalize } from '../../src/v2/data/normalize';
import { finishedBy } from '../../src/v2/logic/finished';
import { nowhere } from '../../src/v2/logic/plan';
import { project } from '../../src/features/map/world';
import { assess, newPlayer } from '../../src/v2/logic/unlock';
import { customs, factory, raw, reserve } from './fixture';

const at = (x: number, z: number, y = 0) => ({ x, y, z });
type Raw = ReturnType<typeof raw>;
/** The first task with one goal of this kind, and the maps with a few changes. */
function goalOf(
  goal: object,
  maps: Record<string, object> = {},
  more: object = {},
  change: (data: Raw) => void = () => {},
) {
  const data = raw(),
    [task] = Object.values(data.tasks.tasks);
  Object.assign(task!, {
    objectives: [{ id: 'g', description: 'x', optional: false, ...goal }],
    ...more,
  });
  for (const [id, parts] of Object.entries(maps))
    Object.assign(data.maps.maps[id]!, parts);
  change(data);
  return normalize(data).tasks.find((t) => t.id === task!.id)!.goals[0]!;
}
const places = (goal: ReturnType<typeof goalOf>) =>
  goal.spots.map((s) => [s.mapId, s.x, s.y]);
const on = (map: string, x: number, z: number) => {
  const p = project(at(x, z));
  return [map, p.x, p.y];
};

it('marks the way between two maps that the text of a task names', () => {
  const ways = {
    [customs]: {
      transits: [
        { map: factory, description: '-', position: at(1, 1) },
        { map: reserve, description: '-', position: at(2, 2) },
      ],
    },
    [factory]: {
      transits: [{ map: customs, description: '-', position: at(3, 3) }],
    },
  };
  const way = (description: string, variant = '') =>
    places(
      goalOf(
        { type: 'extract', description, maps: [customs, factory] },
        ways,
        {},
        (data) => {
          Object.assign(data.maps_ja, { 'factory Name': 'Factory' + variant });
        },
      ),
    );
  expect(way('Use the transit from Customs to Factory')).toEqual([
    on(customs, 1, 1),
  ]);
  expect(way('Use the transit from Factory to Customs')).toEqual([
    on(factory, 3, 3),
  ]);
  // The way may lead to another variant of the map than the text says.
  expect(way('Use the transit from Customs to Factory', '(dark)')).toEqual([
    on(customs, 1, 1),
  ]);
  // Names alone are not enough.
  expect(way('Survive on Customs and on Factory')).toEqual([]);
});
it('looks for guards where their boss is, and for snipers at their posts', () => {
  const people = {
    [customs]: {
      bosses: [
        {
          mob: 'bossBully',
          spawnChance: 0.3,
          spawnLocations: [{ positions: [at(50, 50)] }],
          escorts: [{ mob: 'followerBully' }],
        },
      ],
      spawns: [
        { position: at(7, 7), zoneName: 'ZoneSnipe', categories: ['sniper'] },
      ],
    },
  };
  const kill = (...targetNames: string[]) =>
    places(goalOf({ type: 'shoot', targetNames, maps: [customs] }, people));
  expect(kill('followerBully')).toEqual([on(customs, 50, 50)]);
  expect(kill('marksman')).toEqual([on(customs, 7, 7)]);
  expect(kill('savage')).toEqual([]);
});
it('takes a place from the wiki only while the data has none', () => {
  // Background Check: the jacket in a dorm room.
  const goal = { id: '5975de1f86f7744ca53b7c82', type: 'findQuestItem' };
  expect(places(goalOf(goal))).toEqual([on(customs, 179.38, 151.08)]);
  const known = {
    ...goal,
    possibleLocations: [{ map: customs, positions: [at(1, 2)] }],
  };
  expect(places(goalOf(known))).toEqual([on(customs, 1, 2)]);
});
it('leads to the enemy who carries the thing', () => {
  const goal = goalOf(
    { id: '5d2f464e498f71c8886f7656', type: 'findQuestItem', maps: [customs] },
    {
      [customs]: {
        bosses: [
          {
            mob: 'bossKojaniy',
            spawnChance: 1,
            spawnLocations: [{ positions: [at(9, 9)] }],
          },
        ],
      },
    },
  );
  expect(places(goal)).toEqual([on(customs, 9, 9)]);
});
it('keeps two rooms apart that lie right above each other', () => {
  const zone = (y: number) => ({ map: customs, position: at(4, 4, y) });
  const marks = (...heights: number[]) =>
    goalOf({ type: 'visit', maps: [customs], zones: heights.map(zone) }).spots
      .length;
  expect(marks(0, 6)).toBe(2);
  expect(marks(0, 1)).toBe(1);
});
it('says why a goal has no mark on the map', () => {
  const said = (goal: object) =>
    nowhere(
      goalOf({ maps: [customs], ...goal }, { [customs]: { bosses: [] } }),
    );
  expect(said({ type: 'shoot', targetNames: ['savage'] })).toBe(
    '場所の指定はありません',
  );
  expect(said({ type: 'extract' })).toBe('どの脱出地点でも可');
  expect(said({ type: 'visit' })).toMatch('ゲームデータに場所がない');
  // Nothing to say where a mark is, or where the goal is not about a map.
  expect(
    said({ type: 'visit', zones: [{ map: customs, position: at(1, 1) }] }),
  ).toBe('');
  expect(said({ type: 'giveItem', items: ['bolts'], maps: [] })).toBe('');
});
it('opens a group of tasks by the tasks that the data lists for it', () => {
  const data = raw();
  const need = (quests?: string[]) =>
    Object.assign(data.tasks.tasks.high!, {
      minPlayerLevel: 1,
      otherRequirements: [
        {
          type: quests ? 'questPool' : 'globalVariable',
          variableId: 'v1',
          value: 2,
          quests,
        },
      ],
    });
  const state = (...done: string[]) => {
    const book = {
      ...blank(),
      progress: Object.fromEntries(
        done.map((id) => [id, { ...emptyProgress, status: 'done' as const }]),
      ),
    };
    return assess(normalize(data), book, newPlayer).verdicts.get('high')!;
  };
  need(['first', 'odd', 'bear']);
  expect(state('first').state).toBe('locked');
  // Another task of the same trader does not count.
  expect(state('first', 'third').state).toBe('locked');
  expect(state('first', 'odd').state).toBe('ready');
  expect(normalize(data).tasks.find((t) => t.id === 'high')!.tier).toEqual({
    level: 1,
    count: 2,
    pool: ['first', 'odd', 'bear'],
  });
  const all = { all: true, left: new Set<string>(), extra: new Set<string>() };
  const player = { ...newPlayer, level: 10 };
  expect(finishedBy(normalize(data), blank(), player, all).done).toContain(
    'high',
  );
  // Too few of them can be done.
  need(['first', 'bear']);
  expect(finishedBy(normalize(data), blank(), player, all).done).not.toContain(
    'high',
  );
  expect(state('first').estimate).toBeUndefined();
  // Older data does not list them, so the number there is an estimate.
  need();
  expect(state('first')).toMatchObject({ state: 'locked', estimate: true });
  expect(state('first', 'odd').state).toBe('ready');
});
