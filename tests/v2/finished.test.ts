import { expect, it } from 'vitest';
import { blank, emptyProgress, type Book } from '../../src/types/raid';
import {
  chainOf,
  finish,
  finishedBy,
  leave,
  type Said,
} from '../../src/v2/logic/finished';
import { taskIndex } from '../../src/v2/logic/progress';
import { newPlayer } from '../../src/v2/logic/unlock';
import type { Catalog, Task } from '../../src/v2/types';
import { catalog, ids } from './fixture';

const data = catalog();
const all: Said = { all: true, left: new Set(), extra: new Set() };
const none: Said = { ...all, all: false };
const at = (level: number, faction: '' | 'BEAR' | 'USEC' = '') => ({
  ...newPlayer,
  level,
  faction,
});
const withDone = (...done: string[]): Book => ({
  ...blank(),
  progress: Object.fromEntries(
    done.map((id) => [id, { ...emptyProgress, status: 'done' as const }]),
  ),
});
/** The same tasks with a few changes. */
const changed = (more: Record<string, Partial<Task>>): Catalog => ({
  ...data,
  tasks: data.tasks.map((t) => ({ ...t, ...more[t.id] })),
});
const done = (from: ReturnType<typeof finishedBy>) => [...from.done].sort();

it('counts what the level allows, and nothing behind a task that is left', () => {
  // The second task needs level 3, and the third one comes after it.
  expect(done(finishedBy(data, blank(), at(2), all))).not.toContain('second');
  expect(done(finishedBy(data, blank(), at(2), all))).not.toContain('third');
  const high = finishedBy(data, blank(), at(10), all);
  expect(done(high)).toEqual(
    expect.arrayContaining(['first', 'second', 'third']),
  );
  expect(high.done.has('high')).toBe(false);
  // Tasks of one side only count once the side is known.
  expect(high.done.has('bear')).toBe(false);
  expect(finishedBy(data, blank(), at(10, 'BEAR'), all).done.has('bear')).toBe(
    true,
  );
  const left = finishedBy(data, blank(), at(10), leave(data, all, 'second'));
  expect(left.done.has('first')).toBe(true);
  expect([left.done.has('second'), left.done.has('third')]).toEqual([
    false,
    false,
  ]);
  expect([...left.left]).toEqual(['second']);
});

it('adds to what is recorded and never takes anything away', () => {
  const book = withDone('first');
  const found = finishedBy(data, book, at(10), all);
  expect(found.done.has('first')).toBe(false);
  expect(found.done.has('second')).toBe(true);
  expect(finishedBy(data, book, at(1), none).done.size).toBe(0);
});

it('takes the tasks before a finished one along', () => {
  expect([...chainOf(taskIndex(data), 'third')].sort()).toEqual([
    'first',
    'second',
    'third',
  ]);
  const said = finish(data, none, 'third');
  // Whoever says so has done it, whatever level was entered.
  expect(done(finishedBy(data, blank(), at(1), said))).toEqual([
    'first',
    'second',
    'third',
  ]);
  expect([...leave(data, said, 'first').extra]).toEqual([]);
});

it('leaves it to the player which of two tasks was finished', () => {
  const pair = changed({ second: { failsWith: ['hunt'] } });
  const found = finishedBy(pair, blank(), at(10), all);
  expect([found.done.has('second'), found.done.has('hunt')]).toEqual([
    false,
    false,
  ]);
  expect([...found.asks]).toEqual(expect.arrayContaining(['second', 'hunt']));
  const second = finish(pair, all, 'second');
  expect(finishedBy(pair, blank(), at(10), second).done.has('third')).toBe(
    true,
  );
  // Only one of them can be finished.
  const hunt = finish(pair, second, 'hunt');
  expect([...hunt.extra]).toEqual(['hunt']);
});

it('asks about tasks that the data cannot judge', () => {
  const found = finishedBy(
    changed({ first: { prestige: true } }),
    blank(),
    at(10),
    all,
  );
  expect(found.asks.has('first')).toBe(true);
  expect(found.done.has('second')).toBe(false);
  // The reputation for the last task is not known either.
  expect(finishedBy(data, blank(), at(60), all).done.has(ids.collector)).toBe(
    false,
  );
});
