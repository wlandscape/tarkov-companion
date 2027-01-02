import type { Book } from '../../types/raid';
import type { Catalog, Task } from '../types';
import { progressOf, taskIndex } from './progress';
import { access, compare, tierOf, type Player } from './unlock';

/** What the player said about tasks from before this site. */
export interface Said {
  /** Counts everything as finished that the player can have reached. */
  all: boolean;
  /** Tasks that are not finished, while everything else counts. */
  left: ReadonlySet<string>;
  /** Tasks that are finished for certain. */
  extra: ReadonlySet<string>;
}

/** What has to be finished before the task, as far as the data says. */
const needed = (task: Task) =>
  task.before.filter(
    (b) =>
      b.status.includes('active') ||
      (b.status.includes('complete') && !b.status.includes('failed')),
  );

/** The task and everything that has to be finished before it. */
export function chainOf(index: Map<string, Task>, id: string): Set<string> {
  const found = new Set<string>();
  const visit = (id: string) => {
    const task = index.get(id);
    if (!task || found.has(id)) return;
    found.add(id);
    for (const b of needed(task)) visit(b.task);
  };
  visit(id);
  return found;
}

/** Tasks of which only one can be finished, by task. */
export function rivalsOf(catalog: Catalog): Map<string, Set<string>> {
  const rivals = new Map<string, Set<string>>();
  const add = (a: string, b: string) =>
    rivals.set(a, (rivals.get(a) ?? new Set()).add(b));
  for (const t of catalog.tasks)
    for (const id of t.failsWith) {
      add(t.id, id);
      add(id, t.id);
    }
  return rivals;
}

/**
 * Works out which tasks the player must have finished. Whatever hangs on a
 * task that is still open cannot be finished, so it stays open as well. Tasks
 * that the data cannot judge, such as one of two that exclude each other,
 * only count if the player says so.
 */
export function finishedBy(
  catalog: Catalog,
  book: Book,
  player: Player,
  { all, left, extra }: Said,
) {
  const index = taskIndex(catalog),
    rivals = rivalsOf(catalog);
  const old = new Set(
    catalog.tasks
      .filter((t) => progressOf(book, t.id).status === 'done')
      .map((t) => t.id),
  );
  const done = new Set(old),
    /** Finished tasks by trader and loyalty level, as the game counts them. */
    counts = new Map<string, number>();
  const count = (t: Task) => {
    const key = t.trader + '/' + tierOf(t);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  };
  const add = (t: Task) => {
    done.add(t.id);
    count(t);
  };
  for (const id of old) count(index.get(id)!);
  for (const id of extra)
    for (const step of chainOf(index, id))
      if (!done.has(step)) add(index.get(step)!);

  const unclear = (t: Task) =>
    t.prestige ||
    rivals.has(t.id) ||
    (t.trader in access && !access[t.trader]!.tasks) ||
    t.rules.some((r) => r.type === 'reputation') ||
    t.before.some(
      (b) => b.status.includes('failed') && !b.status.includes('complete'),
    );
  const ll = (trader: string) => player.ll[trader] ?? 1;
  const fits = (t: Task) => {
    const gate = access[t.trader]?.tasks,
      { tier } = t;
    return (
      t.level <= player.level &&
      (t.faction === 'Any' || t.faction === player.faction) &&
      (!gate || gate.includes(t.id) || gate.some((id) => done.has(id))) &&
      t.rules.every(
        (r) => r.type !== 'level' || compare(ll(r.trader), r.op, r.value),
      ) &&
      t.before.every(
        ({ task, status }) =>
          !index.has(task) ||
          done.has(task) ||
          (status.includes('failed') &&
            [...(rivals.get(task) ?? [])].some((id) => done.has(id))),
      ) &&
      (!tier ||
        ll(t.trader) > tier.level ||
        (ll(t.trader) === tier.level &&
          (tier.pool
            ? tier.pool.filter((id) => done.has(id)).length
            : (counts.get(t.trader + '/' + tier.level) ?? 0)) >= tier.count))
    );
  };
  // Each finished task can open others, until nothing is added any more.
  let open = all
    ? catalog.tasks.filter((t) => !done.has(t.id) && !left.has(t.id))
    : [];
  for (let n = -1; n !== open.length;) {
    n = open.length;
    open = open.filter((t) => {
      if (done.has(t.id)) return false;
      if (unclear(t) || !fits(t)) return true;
      add(t);
      return false;
    });
  }
  return {
    /** Tasks that would be finished in addition. */
    done: new Set([...done].filter((id) => !old.has(id))),
    /** Unfinished tasks that the player can work on next. */
    left: new Set(
      catalog.tasks
        .filter(
          (t) =>
            left.has(t.id) &&
            !done.has(t.id) &&
            (progressOf(book, t.id).status === 'active' || fits(t)),
        )
        .map((t) => t.id),
    ),
    /** Tasks that the player has to decide, as the data cannot. */
    asks: new Set(
      catalog.tasks
        .filter(
          (t) => !old.has(t.id) && unclear(t) && (extra.has(t.id) || fits(t)),
        )
        .map((t) => t.id),
    ),
  };
}

/** Says that a task is not finished. What hangs on it is not either. */
export function leave(catalog: Catalog, said: Said, id: string): Said {
  const index = taskIndex(catalog);
  return {
    ...said,
    left: new Set([...said.left, id]),
    extra: new Set([...said.extra].filter((x) => !chainOf(index, x).has(id))),
  };
}

/** Says that a task is finished, and with it what had to be done before. */
export function finish(catalog: Catalog, said: Said, id: string): Said {
  const chain = chainOf(taskIndex(catalog), id),
    rivals = rivalsOf(catalog);
  const against = new Set(
    [...chain].flatMap((x) => [...(rivals.get(x) ?? [])]),
  );
  const index = taskIndex(catalog);
  return {
    ...said,
    left: new Set([...said.left].filter((x) => !chain.has(x))),
    extra: new Set([
      ...[...said.extra].filter((x) =>
        [...chainOf(index, x)].every((step) => !against.has(step)),
      ),
      id,
    ]),
  };
}
