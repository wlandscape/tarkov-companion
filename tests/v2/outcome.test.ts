import { expect, it } from 'vitest';
import { isOnce } from '../../src/v2/data/fixes';
import {
  countsOf,
  putBack,
  setbackId,
  setbacks,
  sinceStart,
} from '../../src/v2/logic/outcome';
import { countOf } from '../../src/v2/logic/progress';
import type { Goal, Kind, Task } from '../../src/v2/types';
import { blank } from '../../src/types/raid';

const goal = (id: string, kind: Kind, count = 1, once = false) =>
  ({
    id,
    kind,
    count,
    text: id,
    optional: false,
    maps: kind === 'give' ? [] : ['customs'],
    notes: [],
    needs: [],
    spots: [],
    ...(once && { once }),
  }) as Goal;
const task = (id: string, ...goals: Goal[]) => ({ id, goals }) as Task;
const book = (counts: Record<string, Record<string, number>>) => ({
  ...blank(),
  raidMap: 'customs',
  progress: Object.fromEntries(
    Object.entries(counts).map(([id, c]) => [
      id,
      { status: 'active' as const, chosen: true, counts: c },
    ]),
  ),
});
const lostIds = (...args: Parameters<typeof setbacks>) =>
  setbacks(...args).map((s) => setbackId(s) + '=' + s.to);

it('takes back found items and exits, and keeps what was done', () => {
  const t = task(
    't',
    goal('find', 'get', 3),
    goal('out', 'leave'),
    goal('kill', 'kill', 5),
    goal('plant', 'place'),
    goal('hand', 'give', 3),
  );
  const now = book({ t: { find: 3, out: 1, kill: 4, plant: 1, hand: 2 } });
  // One of the items was found in an earlier raid.
  const before = { t: { find: 1, kill: 2 } };
  expect(lostIds(now, before, [t])).toEqual(['t/find=1', 't/out=0']);
  const after = putBack(setbacks(now, before, [t]))(now);
  expect(after.progress.t!.counts).toEqual({
    find: 1,
    out: 0,
    kill: 4,
    plant: 1,
    hand: 2,
  });
  // An unconfirmed save is applied twice.
  expect(putBack(setbacks(now, before, [t]))(after)).toEqual(after);
});
it('starts goals over that have to be done in one raid', () => {
  const alone = task('alone', goal('kills', 'kill', 5, true));
  expect(lostIds(book({ alone: { kills: 4 } }), {}, [alone])).toEqual([
    'alone/kills=0',
  ]);
  expect(lostIds(book({ alone: { kills: 5 } }), {}, [alone])).toEqual([]);
  // With an exit in the same task, all of it belongs to one raid.
  const tour = task(
    'tour',
    goal('see', 'scout', 1, true),
    goal('out', 'leave'),
  );
  expect(lostIds(book({ tour: { see: 1 } }), {}, [tour])).toEqual([
    'tour/see=0',
  ]);
  expect(
    lostIds(book({ tour: { see: 1, out: 1 } }), { tour: { see: 1, out: 1 } }, [
      tour,
    ]),
  ).toEqual([]);
});
it('goes back to the counts of the start when a raid is cancelled', () => {
  const t = task('t', goal('kill', 'kill', 5), goal('hand', 'give', 3));
  const start = book({ t: { kill: 2 } }),
    now = book({ t: { kill: 4, hand: 1 } });
  const list = sinceStart(now, countsOf(start), [t]);
  expect(list.map((s) => [s.goal.id, s.to])).toEqual([['kill', 2]]);
  expect(countOf(putBack(list)(now), t, t.goals[0]!)).toBe(2);
  // Finished tasks are left alone.
  now.progress.t!.status = 'done' as never;
  expect(sinceStart(now, {}, [t])).toEqual([]);
  expect(setbacks(now, {}, [t])).toEqual([]);
});
it('knows goals for one raid by their text', () => {
  for (const text of [
    '1 回のレイド中に Interchange で敵をキルする',
    '一度 のレイドで 医薬品 を使用せず Scav をキルする',
    'Eliminate any target (Without dying)',
    'Locate and neutralize Knight (in one raid)',
  ])
    expect(isOnce('x', text)).toBe(true);
  expect(isOnce('x', 'Factory で死亡した労働者を見つける')).toBe(false);
  expect(isOnce('6397ae22e301557ae24cbfe7', 'Glukhar を殺す')).toBe(true);
});
