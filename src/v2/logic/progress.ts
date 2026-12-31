import { emptyProgress, type Book, type Progress } from '../../types/raid';
import type { Catalog, Goal, Task } from '../types';

/**
 * A change to the raid book. Patches must give the same result when applied
 * twice, because an unconfirmed save is replayed on the newest server copy.
 */
export type Patch = (book: Book) => Book;

export const progressOf = (book: Book, id: string): Progress =>
  book.progress[id] ?? emptyProgress;

export const setProgress =
  (values: Record<string, Partial<Progress>>): Patch =>
  (book) => ({
    ...book,
    progress: {
      ...book.progress,
      ...Object.fromEntries(
        Object.entries(values).map(([id, value]) => [
          id,
          { ...progressOf(book, id), ...value },
        ]),
      ),
    },
  });

/** Puts the given tasks back to how they were in `before`. */
export const revertProgress =
  (before: Book, ids: string[]): Patch =>
  (book) => {
    const progress = { ...book.progress };
    for (const id of ids) {
      const old = before.progress[id];
      if (old) progress[id] = old;
      else delete progress[id];
    }
    return { ...book, progress };
  };

/**
 * Replaces every record, but only while they are still what the user agreed
 * to replace. It is never repeated over something saved afterwards.
 */
export const replaceAll = (seen: Book, book: Book): Patch =>
  Object.assign(() => book, { seen });
export const seenBy = (patch: Patch) =>
  'seen' in patch ? (patch.seen as Book) : null;

export const setCount =
  (task: Task, goal: Goal, value: number): Patch =>
  (book) =>
    setProgress({
      [task.id]: {
        counts: {
          ...progressOf(book, task.id).counts,
          [goal.id]: Math.min(goal.count, Math.max(0, Math.floor(value))),
        },
      },
    })(book);

export const countOf = (book: Book, task: Task, goal: Goal) =>
  progressOf(book, task.id).status === 'done'
    ? goal.count
    : Math.min(goal.count, progressOf(book, task.id).counts[goal.id] ?? 0);

export const goalDone = (book: Book, task: Task, goal: Goal) =>
  countOf(book, task, goal) >= goal.count;

export const allGoalsDone = (book: Book, task: Task) =>
  task.goals.length > 0 &&
  task.goals.every((g) => g.optional || goalDone(book, task, g));

export const taskIndex = (catalog: Catalog) =>
  new Map(catalog.tasks.map((t) => [t.id, t]));

/** Earlier tasks that must be complete before this one can be held. */
export function openPrerequisites(
  index: Map<string, Task>,
  book: Book,
  id: string,
): string[] {
  const found = new Set<string>();
  const visit = (current: string) => {
    for (const { task, status } of index.get(current)?.before ?? []) {
      if (
        !index.has(task) ||
        found.has(task) ||
        !status.includes('complete') ||
        status.includes('failed') ||
        progressOf(book, task).status === 'done'
      )
        continue;
      found.add(task);
      visit(task);
    }
  };
  visit(id);
  found.delete(id);
  return [...found];
}
