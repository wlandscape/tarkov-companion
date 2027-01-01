import { expect, it } from 'vitest';
import { blank } from '../../src/types/raid';
import { cleanName } from '../../src/v2/data/useSite';
import { codesOf } from '../../src/v2/logic/codes';
import { setProgress } from '../../src/v2/logic/progress';
import {
  initialsOf,
  joined,
  needsOn,
  planPath,
  readPlan,
  withGuests,
  without,
  type Mate,
} from '../../src/v2/logic/team';
import { catalog, customs } from './fixture';

const data = catalog(),
  map = data.maps.find((m) => m.id === customs)!,
  codes = codesOf(data),
  task = (id: string) => data.tasks.find((t) => t.id === id)!;
const person = (name: string, at: number, ...ids: string[]) => ({
  name,
  at,
  tasks: ids.map(task),
});
/** What the browser hands to the page after the link went through a chat. */
const open = (path: string) =>
  readPlan(path.split('/').map(decodeURIComponent).slice(1), data);

it('reads back the plans of four people together with the exit', () => {
  const people = [
    { name: 'momo', at: 1700000000, codes: [codes.get('first')!] },
    { name: 'もも/2.号', at: 1700000060, codes: [codes.get('second')!] },
    { name: 'a_(b)*', at: 1700000120, codes: [] },
    { name: "D'", at: 1700000180, codes: [codes.get('first')!, 'P999'] },
  ];
  const path = planPath('pve', map, 'Crossroads', people);
  // Nothing that a chat could take for the end of the link or for markup.
  expect(path).toMatch(/^[\w/.%-]+$/);
  expect(path).toMatch(/[\w%]$/);
  const plan = open(path)!;
  expect([plan.mode, plan.map.id, plan.exit?.title, plan.unknown]).toEqual([
    'pve',
    customs,
    'Crossroads',
    1,
  ]);
  expect(
    plan.people.map((p) => [p.name, p.at, p.tasks.map((t) => t.id)]),
  ).toEqual([
    ['momo', 1700000000, ['first']],
    ['もも/2.号', 1700000060, ['second']],
    ['a_(b)*', 1700000120, []],
    ["D'", 1700000180, ['first']],
  ]);
});
it('ignores what is not a plan and never trusts a date in the future', () => {
  const part = codes.get('first')! + '-<b>-__proto__.zzzzzzzz.momo';
  const plan = readPlan(['pve', 'customs', 'Nowhere', 'x', part], data)!;
  expect(plan.exit).toBeUndefined();
  expect(plan.people).toHaveLength(1);
  expect(plan.people[0]!.tasks.map((t) => t.id)).toEqual(['first']);
  expect(plan.people[0]!.at).toBeLessThanOrEqual(Date.now() / 1000);
  expect(readPlan(['hardcore', 'customs', '-', part], data)).toBeNull();
  expect(readPlan(['pve', 'nowhere', '-', part], data)).toBeNull();
  expect(readPlan(['pve', 'customs'], data)).toBeNull();
  expect(cleanName('  a\n\u202Eb   c_long_name_here ')).toBe('a b c_long_n');
});
it('ends in the same team whatever order the links are opened in', () => {
  const links = [
    [person('B', 10, 'first')],
    [person('B', 20, 'second'), person('C', 15, 'first')],
    [person('C', 5, 'second'), person('D', 12)],
  ];
  const play = (order: number[]) =>
    needsOn(
      order.reduce<Mate[]>((t, i) => joined(t, customs, links[i]!, 'A'), []),
      customs,
    );
  const result = play([0, 1, 2]);
  expect(result.names).toEqual(['B', 'C', 'D']);
  expect([...result.needs]).toEqual([
    ['second', ['B']],
    ['first', ['C']],
  ]);
  for (const order of [
    [2, 1, 0],
    [1, 0, 2],
    [2, 0, 1],
  ])
    expect(play(order)).toEqual(result);
});
it('skips the own plan, adds up tasks without a name and lets people leave', () => {
  let team = joined([], customs, [person('A', 9, 'first')], 'A');
  expect(team).toEqual([]);
  team = joined(team, customs, [person('', 0, 'first'), person('B', 1)], 'A');
  team = joined(team, customs, [person('', 0, 'second')], 'A', ['B']);
  expect(needsOn(team, customs).names).toEqual([]);
  expect([...needsOn(team, customs).needs.keys()]).toEqual(['first', 'second']);
  // A plan for another map stays as it is.
  team = joined(team, 'other', [person('', 0, 'first')], 'A');
  team = without(team, customs, ['first']);
  expect([...needsOn(team, customs).needs.keys()]).toEqual(['second']);
  expect([...needsOn(team, 'other').needs.keys()]).toEqual(['first']);
});
it('gives everybody an initial of their own', () => {
  const of = (...names: string[]) => Object.fromEntries(initialsOf(names));
  expect(of('momo', 'Bob', 'さくら')).toEqual({
    momo: 'M',
    Bob: 'B',
    さくら: 'さ',
  });
  expect(of('momo', 'Mika')).toEqual({ Mika: 'M1', momo: 'M2' });
  expect(of('Mika', 'momo')).toEqual(of('momo', 'Mika'));
});
it('lays the tasks of teammates over the records without changing them', () => {
  const book = setProgress({ first: { status: 'done' } })(blank()),
    before = structuredClone(book);
  const plan = withGuests(book, new Map([['first', ['hide']]]), data.tasks);
  expect(plan.progress.first).toMatchObject({
    status: 'active',
    chosen: true,
    counts: { hide: 3 },
  });
  expect(book).toEqual(before);
});
