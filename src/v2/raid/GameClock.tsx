import { Moon, Sun } from 'lucide-react';
import { useApp } from '../context';
import { isDark, isOpen, opensIn, timeText } from '../logic/time';
import { goalsAt, timesOf } from '../logic/plan';
import { goalDone } from '../logic/progress';
import { useHours } from './useHours';

const Sky = ({ at }: { at: number }) => (isDark(at) ? <Moon /> : <Sun />);

/** The time in the game, in the header of every screen. */
export function GameClock() {
  const { book } = useApp();
  const { fixed, now, both, side } = useHours(1000);
  const live = book.start !== null;
  const times = live ? [now] : both;
  if (fixed)
    return (
      <span className="game-time" title="工場の時間帯は変わりません">
        ゲーム内
        <b>
          <Sky at={now} />
          {isDark(now) ? '夜' : '昼'}
        </b>
      </span>
    );
  return (
    <span
      className="game-time"
      title="現実の時刻から計算した、ゲーム内の時刻です。レイドの前は、選べる2つの時刻を表示します"
    >
      ゲーム内
      {times.map((t, i) => (
        <b key={i} className={live || i === side ? undefined : 'other'}>
          <Sky at={t} />
          <span>{timeText(t)}</span>
        </b>
      ))}
    </span>
  );
}

/** Which of the two times the raid is played at. */
export function TimeChoice() {
  const { map, book, prefs, setPrefs, change, exitOn } = useApp();
  const { fixed, both, side } = useHours(1000);
  const options: [on: boolean, at: number, name: string, press: () => void][] =
    fixed
      ? [false, true].map((night) => [
          prefs.night === night,
          night ? 0 : 720,
          night ? '夜' : '昼',
          () => {
            setPrefs({ night });
            // The night version lasts longer. A length of the player's own stays.
            const [from, to] = night
              ? [map!.minutes, map!.nightMinutes]
              : [map!.nightMinutes, map!.minutes];
            const minutes =
              book.raidMap === map!.id ? book.minutes : map!.minutes;
            if (to && minutes === from)
              change((b) => ({
                ...b,
                minutes: to,
                raidMap: map!.id,
                exit: exitOn(b, map!.id),
              }));
          },
        ])
      : ([0, 1] as const).map((s) => [
          side === s,
          both[s],
          timeText(both[s]),
          () => setPrefs({ side: s }),
        ]);
  return (
    <div className="time-choice">
      <span className="field-name" id="time-choice">
        ゲーム内の時刻
      </span>
      <div className="segmented" role="group" aria-labelledby="time-choice">
        {options.map(([on, at, name, press], i) => (
          <button key={i} type="button" aria-pressed={on} onClick={press}>
            <Sky at={at} />
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

const about = (minutes: number) => 'あと約' + Math.ceil(minutes) + '分';

/** Whether a goal with hours can be done now, beside these hours. */
export function HourState({ times }: { times: (string | undefined)[] }) {
  const { now, left, fixed } = useHours();
  const bound = times.filter((t) => t !== undefined);
  if (!bound.length) return null;
  const wait = Math.min(...bound.map((t) => opensIn(now, t)));
  return (
    <span className={'hour-state' + (wait ? ' shut' : '')}>
      {!wait
        ? '時間内'
        : !fixed && wait < left
          ? about(wait)
          : 'このレイドでは時間外'}
    </span>
  );
}

/** Says before the raid that the chosen time does not suit a task. */
export function HoursWarning() {
  const { catalog, map, planned, plan } = useApp();
  const { now, left, fixed } = useHours();
  const late = catalog.tasks.flatMap((task) => {
    if (!planned.has(task.id)) return [];
    const times = timesOf(
      goalsAt(task, map!.id).filter(
        (g) => !g.optional && !goalDone(plan, task, g),
      ),
    );
    const shut = times.filter((t) =>
      fixed ? !isOpen(now, t) : opensIn(now, t) >= left,
    );
    return shut.length ? [{ task, shut }] : [];
  });
  if (!late.length) return null;
  return (
    <div className="warning hours-warning" role="status">
      選択中の{fixed ? '時間帯' : '時刻'}では進められない目標があります。
      {late.map(({ task, shut }) => (
        <span key={task.id}>
          {task.name}（{shut.join('・')}）
        </span>
      ))}
    </div>
  );
}
