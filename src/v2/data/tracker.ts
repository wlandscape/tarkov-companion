import { z } from 'zod';
import type { Book, Progress } from '../../types/raid';
import { progressOf } from '../logic/progress';
import type { Catalog } from '../types';
import { trackerHost } from './trackerHost';

/**
 * Progress that a player keeps at tarkovtracker.io. It only gets read. The
 * other site of that name, tarkovtracker.org, lets no page but its own read.
 */
export const isToken = (text: string) => /^[\w.-]{8,200}$/.test(text);
/** That other site writes the game mode in front of its tokens. */
export const isOther = (text: string) => /^(PVP|PVE|SZN)_/.test(text);

const row = z.object({
  id: z.string().max(100),
  complete: z.boolean().nullish(),
  /** A failed task is complete as well. */
  failed: z.boolean().nullish(),
  /** Of the other faction, or closed by another choice. */
  invalid: z.boolean().nullish(),
  count: z.number().nullish(),
});
const answer = z.object({
  data: z.object({
    tasksProgress: z.array(row).max(5000),
    taskObjectivesProgress: z.array(row).max(20000).nullish(),
    playerLevel: z.number().nullish(),
  }),
});
export type Tracked = z.infer<typeof answer>['data'];

export const refusals = {
  token:
    'トークンを確認できませんでした。有効なトークンか、「進捗の読み取り」を許可しているかを確認してください。',
  busy: 'TarkovTrackerの利用回数の上限に達しました。しばらく待ってから、もう一度読み込んでください。',
  other:
    'TarkovTrackerから読み込めませんでした。時間をおいて、もう一度お試しください。',
};

/** Asks once. The token goes nowhere else, and is not kept. */
export async function askTracker(token: string): Promise<Tracked> {
  const res = await fetch(trackerHost + '/api/v2/progress', {
    headers: { Authorization: 'Bearer ' + token },
    signal: AbortSignal.timeout(20000),
    credentials: 'omit',
    redirect: 'error',
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
  }).catch(() => {
    throw Error(refusals.other);
  });
  if ([401, 403].includes(res.status)) throw Error(refusals.token);
  if (res.status === 429) throw Error(refusals.busy);
  const body = res.ok ? await res.json().catch(() => null) : null;
  const read = answer.safeParse(body);
  if (!read.success) throw Error(refusals.other);
  return read.data.data;
}

/**
 * What would be new here. Nothing is taken back: a finished task stays
 * finished, and a count never gets smaller.
 */
export function news(tracked: Tracked, catalog: Catalog, book: Book) {
  const rows = (list: Tracked['tasksProgress'] = []) =>
    new Map(list.flatMap((r) => (r.failed || r.invalid ? [] : [[r.id, r]])));
  const tasks = rows(tracked.tasksProgress),
    goals = rows(tracked.taskObjectivesProgress ?? []);
  const values: Record<string, Partial<Progress>> = {};
  let done = 0,
    partly = 0;
  for (const task of catalog.tasks) {
    const own = progressOf(book, task.id);
    if (own.status === 'done') continue;
    if (tasks.get(task.id)?.complete) {
      values[task.id] = book.start
        ? { status: 'done' }
        : { status: 'done', chosen: false };
      done++;
      continue;
    }
    const counts = { ...own.counts };
    let more = false;
    for (const goal of task.goals) {
      const theirs = goals.get(goal.id);
      const count = Math.min(
        goal.count,
        theirs?.complete ? goal.count : Math.floor(theirs?.count ?? 0),
      );
      if (count <= (counts[goal.id] ?? 0)) continue;
      counts[goal.id] = count;
      more = true;
    }
    if (!more) continue;
    values[task.id] = { counts };
    partly++;
  }
  const known = new Set(catalog.tasks.map((t) => t.id));
  return {
    values,
    done,
    partly,
    /** Finished tasks that the game data here does not have. */
    unknown: [...tasks.values()].filter((r) => r.complete && !known.has(r.id))
      .length,
    level: Math.min(79, Math.max(0, Math.floor(tracked.playerLevel ?? 0))),
  };
}
