import { useApp } from '../context';
import { goalDone } from '../logic/progress';
import { packLabel } from '../logic/plan';
import { Counter } from '../ui/parts';
import { kinds, roles, type Goal, type Task } from '../types';

/** One goal: what to do, how far it is, and what it needs. */
export function GoalLine({
  task,
  goal,
  needs = false,
  locate = true,
}: {
  task: Task;
  goal: Goal;
  needs?: boolean;
  /** Offers to show the place on the map. */
  locate?: boolean;
}) {
  const { book, map, show, warm } = useApp();
  const spot = goal.spots.find((s) => s.mapId === map?.id);
  return (
    <li className={'goal' + (goalDone(book, task, goal) ? ' met' : '')}>
      <span className="kind">{kinds[goal.kind]}</span>
      <div className="goal-text">
        <span>
          {goal.optional && <em>任意 </em>}
          {goal.text}
        </span>
        {goal.notes.length > 0 && (
          <span className="goal-notes">{goal.notes.join('、')}</span>
        )}
        {needs &&
          goal.needs.map((n, i) => (
            <span className="goal-need" key={i}>
              <b>{roles[n.role]}</b>
              {n.names.length > 6 ? (
                <details>
                  <summary>{packLabel(n, n.count)}</summary>
                  {n.names.join('、')}
                  {n.more > 0 && ' ほか ' + n.more + ' 種'}
                </details>
              ) : (
                n.names.join(n.role === 'avoid' ? '、' : ' または ') +
                (n.count > 1 ? ' ×' + n.count.toLocaleString('ja-JP') : '')
              )}
            </span>
          ))}
        {locate && spot && (
          <button
            type="button"
            className="link"
            onClick={() => {
              warm(task.id);
              show(spot);
            }}
          >
            {spot.candidate ? '候補地点を地図で見る' : '地図で見る'}
          </button>
        )}
      </div>
      <Counter task={task} goal={goal} />
    </li>
  );
}
