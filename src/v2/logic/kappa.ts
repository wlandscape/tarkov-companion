import type { Book } from '../../types/raid';
import type { Catalog, Task } from '../types';
import { countOf, progressOf, taskIndex } from './progress';
import type { Player } from './unlock';

export const collectorId = '5c51aac186f77432ea65c552';
const chemical3 = '597a0e5786f77426d66c0636';
// The wiki asks for one of these three; the API lists "Chemical - Part 3".
const oneOf = [
  '597a0f5686f774273b74f676',
  '597a171586f77405ba6887d3',
  '597a160786f77477531d39d2',
];

export interface KappaView {
  collector: Task;
  items: {
    task: Task;
    goal: Task['goals'][number];
    name: string;
    have: boolean;
  }[];
  tasks: { options: Task[]; done: boolean }[];
  traders: {
    id: string;
    name: string;
    ll: number;
    need: number;
    player: number;
    rep: number;
  }[];
  karma: { now: number; need: number; fence: string };
  level: number;
  left: number;
}
export function kappaView(
  catalog: Catalog,
  book: Book,
  player: Player,
): KappaView | undefined {
  const index = taskIndex(catalog),
    collector = index.get(collectorId);
  if (!collector) return;
  const done = (t: Task) => progressOf(book, t.id).status === 'done';
  const pick = (ids: string[]) =>
    ids.flatMap((id) => {
      const t = index.get(id);
      return t ? [t] : [];
    });
  const tasks = collector.before.flatMap(({ task }) => {
    const options = pick(task === chemical3 ? oneOf : [task]);
    return options.length ? [{ options, done: options.some(done) }] : [];
  });
  const traders = collector.rules.flatMap((r) => {
    const t = catalog.traders.find((x) => x.id === r.trader);
    if (r.type !== 'level' || !t) return [];
    const target = t.levels.find((l) => l.level === r.value);
    return [
      {
        id: t.id,
        name: t.name,
        ll: player.ll[t.id] ?? 1,
        need: r.value,
        player: target?.player ?? 0,
        rep: target?.rep ?? 0,
      },
    ];
  });
  const rule = collector.rules.find((r) => r.type === 'reputation');
  const items = collector.goals
    .filter((g) => g.needs.length)
    .map((goal) => ({
      task: collector,
      goal,
      name: goal.needs[0]!.names[0]!,
      have: countOf(book, collector, goal) >= goal.count,
    }));
  const karma = {
    now: rule ? (player.rep[rule.trader] ?? 0) : 0,
    need: rule?.value ?? 3,
    fence: rule?.trader ?? '',
  };
  return {
    collector,
    items,
    tasks,
    traders,
    karma,
    level: Math.max(0, ...traders.map((t) => t.player)),
    left:
      items.filter((i) => !i.have).length +
      tasks.filter((t) => !t.done).length +
      traders.filter((t) => t.ll < t.need).length +
      (karma.now < karma.need ? 1 : 0),
  };
}

/** Tasks on the way to the container, including earlier parts of each chain. */
export function kappaTasks(catalog: Catalog): Set<string> {
  const index = taskIndex(catalog),
    found = new Set<string>();
  const visit = (id: string) => {
    if (found.has(id) || !index.has(id)) return;
    found.add(id);
    for (const b of index.get(id)!.before)
      if (b.status.includes('complete')) visit(b.task);
  };
  visit(collectorId);
  if (found.size) oneOf.forEach(visit);
  return found;
}
