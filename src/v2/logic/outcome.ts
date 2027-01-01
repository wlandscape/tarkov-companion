import type { Book } from '../../types/raid';
import type { Goal, Task } from '../types';
import { goalsAt } from './plan';
import { countOf, progressOf, setProgress, type Patch } from './progress';

/** Counts by goal, by task, as they were when the raid began. */
export type Counts = Record<string, Record<string, number>>;

/** A goal, and the count that it goes back to. */
export interface Setback {
  task: Task;
  goal: Goal;
  to: number;
}
export const setbackId = (s: Setback) => s.task.id + '/' + s.goal.id;

export const countsOf = (book: Book): Counts =>
  Object.fromEntries(
    Object.entries(book.progress)
      .filter(([, p]) => p.status !== 'done' && Object.keys(p.counts).length)
      .map(([id, p]) => [id, p.counts]),
  );

const inRaid = (book: Book, tasks: Task[]) =>
  tasks.filter((t) => progressOf(book, t.id).status !== 'done');

/** Everything that was counted since the raid began. */
export const sinceStart = (
  book: Book,
  before: Counts,
  tasks: Task[],
): Setback[] =>
  inRaid(book, tasks).flatMap((task) =>
    goalsAt(task, book.raidMap).flatMap((goal) => {
      const to = before[task.id]?.[goal.id] ?? 0;
      return countOf(book, task, goal) === to ? [] : [{ task, goal, to }];
    }),
  );

/**
 * What a raid without a way out takes back. Found items are lost or no longer
 * count as found in raid, and a goal to get out was not reached. What has to
 * happen in one raid starts over, unless it was complete by itself.
 */
export const setbacks = (
  book: Book,
  before: Counts,
  tasks: Task[],
): Setback[] =>
  inRaid(book, tasks).flatMap((task) => {
    const goals = goalsAt(task, book.raidMap),
      was = (g: Goal) => before[task.id]?.[g.id] ?? 0;
    const together = goals.some(
      (g) => g.kind === 'leave' && !g.optional && was(g) < g.count,
    );
    return goals.flatMap((goal) => {
      const now = countOf(book, task, goal);
      let to = now;
      if (goal.kind === 'get' || goal.kind === 'leave')
        to = Math.min(now, was(goal));
      else if (goal.once && (together || now < goal.count)) to = 0;
      return to < now ? [{ task, goal, to }] : [];
    });
  });

/** Sets the counts of these goals. */
export const putBack =
  (list: Setback[]): Patch =>
  (book) =>
    list.reduce(
      (b, { task, goal, to }) =>
        setProgress({
          [task.id]: {
            counts: { ...progressOf(b, task.id).counts, [goal.id]: to },
          },
        })(b),
      book,
    );
