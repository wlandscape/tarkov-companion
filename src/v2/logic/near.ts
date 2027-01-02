import type { Book } from '../../types/raid';
import type { Point } from '../../types/domain';
import type { Task } from '../types';
import { spotsOn, type TaskSpot } from './plan';

export interface Near {
  task: Task;
  /** The closest of its places. */
  spot: TaskSpot;
  metres: number;
}

/** The place where one of these tasks goes on that is the closest to a point.
 *  What is done already does not count. */
export function nearestTask(
  tasks: Task[],
  mapId: string,
  book: Book,
  from: Point,
): Near | undefined {
  let best: Near | undefined;
  for (const task of tasks)
    for (const spot of spotsOn(task, mapId, book)) {
      const metres = Math.hypot(spot.x - from.x, spot.y - from.y);
      if (!best || metres < best.metres) best = { task, spot, metres };
    }
  return best;
}

const ways = ['北', '北東', '東', '南東', '南', '南西', '西', '北西'];
/** The direction on the compass of the game, from degrees to the right of
 *  north. */
export const wayOf = (degrees: number) =>
  ways[((Math.round(degrees / 45) % 8) + 8) % 8]!;
