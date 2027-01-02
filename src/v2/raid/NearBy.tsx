import { X } from 'lucide-react';
import { useEffect, useEffectEvent, useState } from 'react';
import { useApp } from '../context';
import { Code, Pick } from '../ui/parts';
import { useStart } from './choice';
import { useNear } from './useNear';

/** What to do first from where the raid began. */
export function NearBy() {
  const { put, holds, show, pick } = useApp();
  const now = useNear();
  // A row stays where it is when its box is pressed.
  const [near] = useState(now);
  if (!near.length)
    return <p className="note">300m以内に、進められるタスクはありません。</p>;
  return (
    <ul className="near">
      {near.map(({ task, spot, metres, state, way }) => (
        <li key={task.id} data-warm={task.id}>
          <Pick
            name={task.name}
            on={holds(task.id)}
            change={(on) => put([task], on)}
          />
          <Code task={task} />
          <button
            type="button"
            className="plain grow"
            title={task.name + '：地図で場所を見る'}
            onClick={() => {
              pick(task.id);
              show(spot, 'task');
            }}
          >
            <span>{task.name}</span>
            <small>
              {[
                state === 'active' && '受注中',
                // The box says it for the own ones.
                state === 'planned' && !holds(task.id) && '仲間',
                way + ' ' + Math.max(10, Math.round(metres / 10) * 10) + 'm',
                spot.floor !== '1F' && spot.floor,
              ]
                .filter(Boolean)
                .join('・')}
            </small>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** In seconds. Enough to choose where to go first. */
const briefly = 15;
/** The same as a message, right after the start was marked. It goes by itself,
 *  but not while somebody is reading or pressing something. */
export function NearNotice({
  hidden,
  close,
}: {
  hidden: boolean;
  close: () => void;
}) {
  const start = useStart();
  const some = useNear().length > 0,
    [left, set] = useState(some ? briefly : 5),
    [over, hover] = useState(false),
    [focused, focus] = useState(false);
  const held = over || focused;
  useEffect(() => {
    if (held) return;
    const timer = window.setInterval(() => set((n) => n - 1), 1000);
    return () => window.clearInterval(timer);
  }, [held]);
  const end = useEffectEvent(close),
    gone = left <= 0 || !start;
  useEffect(() => {
    if (gone) end();
  }, [gone]);
  if (!start) return null;
  return (
    <div
      className="advice"
      hidden={hidden}
      role="group"
      aria-labelledby="advice"
      onPointerEnter={() => hover(true)}
      onPointerLeave={() => hover(false)}
      // A box that was pressed keeps the focus, but nobody is reading there.
      onFocus={(e) => focus(e.target.matches(':focus-visible'))}
      onBlur={() => focus(false)}
    >
      <div className="advice-head">
        <h3 id="advice">近くのおすすめタスク</h3>
        <small aria-hidden="true">
          {held ? '表示中' : 'あと' + Math.max(0, left) + '秒'}
        </small>
        <button
          type="button"
          className="quiet square"
          aria-label="通知を閉じる"
          onClick={close}
        >
          <X />
        </button>
      </div>
      <NearBy />
    </div>
  );
}
