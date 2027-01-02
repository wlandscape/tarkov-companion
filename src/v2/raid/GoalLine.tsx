import { useState } from 'react';
import { useApp } from '../context';
import { placesOf } from '../logic/codes';
import { goalDone } from '../logic/progress';
import { nowhere, packTitle } from '../logic/plan';
import { Counter, Hours } from '../ui/parts';
import { kinds, roles, type Goal, type Task } from '../types';

/** One goal: what to do, how far it is, and what it needs. */
export function GoalLine({
  task,
  goal,
  needs = false,
  locate = true,
  everywhere = false,
}: {
  task: Task;
  goal: Goal;
  needs?: boolean;
  /** Offers to show the place on the map. */
  locate?: boolean;
  /** Includes places on other maps. */
  everywhere?: boolean;
}) {
  const { book, plan, catalog, map, show, pick, openMap } = useApp();
  const spots = goal.spots.filter((s) => everywhere || s.mapId === map?.id);
  const letters = map && !everywhere && placesOf(task, map.id);
  // Each press moves on to the next place of the same goal.
  const [turn, next] = useState(0);
  const spot = spots[turn % spots.length];
  return (
    <li
      className={
        'goal' + (goalDone(everywhere ? book : plan, task, goal) ? ' met' : '')
      }
    >
      <span className="kind">{kinds[goal.kind]}</span>
      <div className="goal-text">
        <span>
          {goal.optional && <em>任意 </em>}
          {goal.text}
          <Hours goal={goal} />
        </span>
        {goal.place && !(locate && spot) && (
          <span className="goal-place">場所：{goal.place}</span>
        )}
        {goal.notes.length > 0 && (
          <span className="goal-notes">{goal.notes.join('、')}</span>
        )}
        {needs &&
          goal.needs.map((n, i) => (
            <span className="goal-need" key={i}>
              <b>{roles[n.role]}</b>
              {n.names.length > 6 ? (
                <details>
                  <summary>{packTitle(n, n.count)}</summary>
                  {n.names.join('、')}
                  {n.more > 0 && 'ほか' + n.more + '種'}
                </details>
              ) : (
                n.names.join(n.role === 'avoid' ? '、' : ' または ') +
                (n.count > 1 ? ' ×' + n.count.toLocaleString('ja-JP') : '')
              )}
            </span>
          ))}
        {nowhere(goal) && <span className="nowhere">{nowhere(goal)}</span>}
        {locate && spot && (
          <button
            type="button"
            className="link to-map"
            onClick={() => {
              if (spot.mapId !== map?.id) openMap(spot.mapId);
              pick(task.id);
              show(spot, 'task');
              next(turn + 1);
            }}
          >
            {/* The place itself can be pressed as well. */}
            {goal.place && <span>場所：{goal.place}</span>}
            {everywhere &&
              catalog.maps.find((m) => m.id === spot.mapId)?.name + 'の'}
            {spot.candidate
              ? '候補地点を地図で見る'
              : everywhere
                ? '地点を見る'
                : '地図で見る'}
            {letters && letters.get(spot) && ' ' + letters.get(spot)}
            {spots.length > 1 &&
              ' ' + ((turn % spots.length) + 1) + '/' + spots.length}
            {!goal.place &&
              spot.floor &&
              spot.floor !== '1F' &&
              '（' + spot.floor + '）'}
          </button>
        )}
      </div>
      <Counter task={task} goal={goal} own={everywhere} />
    </li>
  );
}
