import type { Book } from '../../types/raid';
import type { Point } from '../../types/domain';
import type { Task } from '../types';
import { spotsOn, type TaskSpot } from './plan';
import { progressOf } from './progress';
import type { State, Verdict } from './unlock';

export interface Near {
  task: Task;
  /** The closest of its places. */
  spot: TaskSpot;
  metres: number;
  /** In the raid already, or how far the task is. */
  state: State | 'planned';
}
/** About a minute on foot. */
const reach = 300,
  most = 4;
const turn = ['planned', 'active', 'ready', 'open'];

/**
 * What to do first from where the raid began: what is in the raid, then what
 * was accepted, then what could be. Within each of these, the closest first.
 */
export function nearTasks(
  tasks: Task[],
  mapId: string,
  book: Book,
  from: Point,
  planned: ReadonlySet<string>,
  verdicts: ReadonlyMap<string, Verdict>,
): Near[] {
  const far = (p: Point) => Math.hypot(p.x - from.x, p.y - from.y);
  return (
    tasks
      .flatMap((task): Near[] => {
        const state = planned.has(task.id)
          ? 'planned'
          : progressOf(book, task.id).status === 'active'
            ? 'active'
            : (verdicts.get(task.id)?.state ?? 'open');
        if (!turn.includes(state)) return [];
        const [spot] = spotsOn(task, mapId, book).sort(
          (a, b) => far(a) - far(b),
        );
        return spot && far(spot) <= reach
          ? [{ task, spot, metres: far(spot), state }]
          : [];
      })
      .sort(
        (a, b) =>
          turn.indexOf(a.state) - turn.indexOf(b.state) || a.metres - b.metres,
      )
      // Some tasks exist once for each faction, under the same name.
      .filter(
        ({ task }, i, all) =>
          all.findIndex((n) => n.task.name === task.name) === i,
      )
      .slice(0, most)
  );
}

const ways = ['北', '北東', '東', '南東', '南', '南西', '西', '北西'];
/** The direction on the compass of the game, from degrees to the right of
 *  north. */
export const wayOf = (degrees: number) =>
  ways[((Math.round(degrees / 45) % 8) + 8) % 8]!;
