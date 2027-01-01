import { ExternalLink, MapPin, Timer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useApp } from '../context';
import { placesOf } from '../logic/codes';
import {
  goalsAt,
  goalsOn,
  outside,
  pack,
  packTitle,
  unpacked,
} from '../logic/plan';
import {
  allGoalsDone,
  goalDone,
  revertProgress,
  setProgress,
} from '../logic/progress';
import {
  countsOf,
  putBack,
  setbackId,
  setbacks,
  sinceStart,
} from '../logic/outcome';
import { brightSide } from '../logic/time';
import { assess } from '../logic/unlock';
import { roles, type Goal, type Task } from '../types';
import {
  Code,
  Counter,
  Dialog,
  People,
  Segmented,
  TraderTag,
  WikiLink,
  Hours,
} from '../ui/parts';
import { clock, useNow } from '../ui/useNow';
import { HourState, HoursWarning, TimeChoice } from './GameClock';
import { GoalLine } from './GoalLine';
import { usePack } from './PackTab';
import { CrewPlan } from './CrewPlan';
import { ExitChoice, ExitNeeds, StartPoint } from './Exits';
import { LiveSpots } from './Spots';

/** Exit, time and the start button stay visible below the plan. */
export function Departure() {
  const { map, book, change, planned, survey, spots, prefs, setPrefs, exitOn } =
    useApp();
  const { missing } = usePack();
  if (!map) return null;
  const minutes =
    book.raidMap === map.id
      ? book.minutes
      : (prefs.night && map.nightMinutes) || map.minutes;
  return (
    <div className="departure">
      <div className="fields">
        <ExitChoice />
        <label>
          時間（分）
          <input
            key={map.id + minutes}
            type="number"
            inputMode="numeric"
            min={1}
            max={180}
            defaultValue={minutes}
            onBlur={(e) => {
              const n = Math.round(Number(e.target.value));
              if (n < 1 || n > 180) e.target.value = String(minutes);
              else if (n !== minutes)
                change((b) => ({
                  ...b,
                  minutes: n,
                  raidMap: map.id,
                  exit: exitOn(b, map.id),
                }));
            }}
          />
        </label>
      </div>
      <TimeChoice />
      <HoursWarning />
      <CrewPlan />
      <ExitNeeds />
      <button
        type="button"
        className="primary start"
        onClick={() => {
          const start = Date.now();
          survey();
          setPrefs({
            seen: [],
            // The brighter time of now is the darker one in two hours.
            side: prefs.side ?? brightSide(start),
            before: {
              counts: countsOf(book),
              guests: prefs.guests,
              only: prefs.only,
            },
          });
          change((b) => ({
            ...b,
            start,
            minutes,
            raidMap: map.id,
            exit: exitOn(b, map.id),
          }));
        }}
      >
        レイド開始
        {planned.size + spots.size > 0 && (
          <span>
            {[
              planned.size && 'タスク' + planned.size + '件',
              spots.size && '地点' + spots.size + 'か所',
              missing && '未準備' + missing + '点',
            ]
              .filter(Boolean)
              .join('・')}
          </span>
        )}
      </button>
    </div>
  );
}

export function Remaining() {
  const { book } = useApp();
  const now = useNow(1000);
  if (!book.start) return null;
  const left = book.start + book.minutes * 60000 - now;
  return (
    <span className={'remaining' + (left < 300000 ? ' low' : '')}>
      {left > 0 ? clock(left) : '時間切れ'}
    </span>
  );
}

/** The clock of a running raid, where its own panel is not in view. */
export function RaidTime() {
  const { book, turn } = useApp();
  if (!book.start) return null;
  return (
    <a className="timer" href="#/raid" onClick={() => turn('plan')}>
      <Timer />
      <span className="hidden-text">レイドの残り時間</span>
      <Remaining />
    </a>
  );
}

/** Time and exit of the running raid, above its tabs. */
export function RaidHead() {
  const { map, book, catalog, change, openMap } = useApp();
  const raidMap = catalog.maps.find((m) => m.id === book.raidMap);
  const shift = (by: number) => {
    const start = book.start! + by * 60000;
    change((b) => ({ ...b, start }));
  };
  return (
    <div className="running">
      <div className="clock">
        <Remaining />
        <span className="grow">
          残り時間
          <small>{raidMap?.name}</small>
        </span>
        <span className="row" role="group" aria-label="残り時間を合わせる">
          <button
            type="button"
            title="ゲーム内の残り時間に合わせます"
            onClick={() => shift(-1)}
          >
            −1分
          </button>
          <button
            type="button"
            title="ゲーム内の残り時間に合わせます"
            onClick={() => shift(1)}
          >
            ＋1分
          </button>
        </span>
      </div>
      {raidMap && raidMap !== map ? (
        <button type="button" onClick={() => openMap(raidMap.id)}>
          {raidMap.name}に戻る
        </button>
      ) : (
        <>
          <StartPoint />
          <ExitChoice />
          <CrewPlan />
          <ExitNeeds />
        </>
      )}
    </div>
  );
}

/** One goal in a raid, short enough to be read at a glance from the game. */
function LiveGoal({ task, goal }: { task: Task; goal: Goal }) {
  const { map, plan, show, warm, pick } = useApp();
  const [turn, next] = useState(0);
  const letters = placesOf(task, map!.id);
  const spots = goal.spots.filter((s) => s.mapId === map!.id);
  const places = [
    ...new Map(spots.map((s) => [letters.get(s) || '', s])).entries(),
  ];
  // Only a few places get a button each; more of them take turns on one.
  const many = places.length > 4;
  const look = (spot: (typeof spots)[number]) => {
    warm(task.id);
    pick(task.id);
    show(spot, 'task');
  };
  const floor = (s: (typeof spots)[number]) =>
    !goal.place && s.floor && s.floor !== '1F' && <small>{s.floor}</small>;
  const needs = goal.needs.filter((n) => n.role !== 'hand');
  return (
    <li className={'live-goal' + (goalDone(plan, task, goal) ? ' met' : '')}>
      <span className="live-places">
        {many ? (
          <button
            type="button"
            title="押すたびに次の地点を表示します"
            onClick={() => {
              look(places[turn % places.length]![1]);
              next(turn + 1);
            }}
          >
            {places[0]![0]}〜{places.at(-1)![0]}
          </button>
        ) : (
          places.map(([letter, s]) => (
            <button
              key={letter}
              type="button"
              aria-label={
                (letter ? letter + 'の' : '') + '地点を地図で見る：' + goal.text
              }
              onClick={() => look(s)}
            >
              {letter || <MapPin />}
              {floor(s)}
            </button>
          ))
        )}
      </span>
      <div>
        <span className="live-text">
          {goal.optional && <em>任意 </em>}
          {goal.text}
          <Hours goal={goal} />
          {!goalDone(plan, task, goal) && <HourState times={[goal.time]} />}
        </span>
        {goal.place && <span className="goal-place">場所：{goal.place}</span>}
        {goal.notes.length > 0 && (
          <span className="goal-notes">{goal.notes.join('、')}</span>
        )}
        {needs.map((n, i) => (
          <span className="goal-need" key={i}>
            <b>{n.role === 'find' ? '入手' : roles[n.role]}</b>
            {packTitle(n, n.count)}
          </span>
        ))}
      </div>
      <Counter task={task} goal={goal} />
    </li>
  );
}

/** Tasks of the running raid, the own ones first. Finished ones shrink and
 *  move to the end. */
export function Running() {
  const { map, plan, catalog, planned, shownFor, guests, spots } = useApp();
  const { rows } = usePack();
  const tasks = catalog.tasks.filter(
      (t) => planned.has(t.id) && shownFor(t.id),
    ),
    goals = (t: Task) => goalsAt(t, map?.id ?? '');
  const over = (t: Task) =>
    goals(t).every((g) => g.optional || goalDone(plan, t, g));
  // What a goal asks to find stands beside it. These are only handed over.
  const finds = rows.filter(
    (r) => r.role === 'find' && r.from.every((f) => outside(f.goal)),
  );
  return (
    <>
      {!tasks.length && !spots.size && (
        <p className="note lead">
          このマップで進めるタスクは追加されていません。「タスク」タブから追加できます。
        </p>
      )}
      {[...tasks]
        .sort(
          (a, b) =>
            Number(over(a)) - Number(over(b)) ||
            Number(guests.has(a.id)) - Number(guests.has(b.id)),
        )
        .map((t) => (
          <section
            className={'live-task' + (over(t) ? ' over' : '')}
            key={t.id}
          >
            <h3>
              <Code task={t} />
              <span className="grow">
                {t.name}
                <People task={t} />
              </span>
              {t.pictures && (
                <a
                  className="wiki"
                  href={t.pictures}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={t.name + 'の場所の画像を見る（英語版Wiki）'}
                  title="場所の画像を見る（英語版Wiki）"
                >
                  画像
                  <ExternalLink />
                </a>
              )}
              <WikiLink task={t} />
            </h3>
            <ul>
              {goals(t).map((g) => (
                <LiveGoal key={g.id} task={t} goal={g} />
              ))}
            </ul>
          </section>
        ))}
      <LiveSpots />
      {finds.length > 0 && (
        <section className="group">
          <h3>レイド内で入手するアイテム</h3>
          <ul>
            {finds.map((r) => (
              <li className="item" key={r.key}>
                {r.title}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

const noCounts = {};
/** What belongs to the running raid alone, and comes back with "undo". */
const raidOnly = {
  start: null,
  seen: [],
  before: null,
  side: null,
};

export function RaidEnd() {
  const { book, map, openMap, catalog, change, prefs, setPrefs } = useApp();
  const { state, locate } = useApp();
  const [ending, end] = useState(false);
  /** As if the raid had never begun. The plan stays. */
  function cancel() {
    const { start, seen, before, guests, side, only } = prefs,
      { start: began } = book;
    const counted = before
      ? sinceStart(
          book,
          before.counts,
          catalog.tasks.filter((t) => book.progress[t.id]?.chosen),
        )
      : [];
    const ids = [...new Set(counted.map((c) => c.task.id))];
    const ok = change(
      (b) => putBack(counted)({ ...b, start: null }),
      'レイドを中止し、準備画面に戻りました。' +
        (counted.length
          ? '開始後に付けた達成のチェックも元に戻しました。'
          : ''),
      (b) => ({ ...revertProgress(book, ids)(b), start: began }),
      { start, seen, before, guests, side, only },
    );
    if (!ok) return;
    setPrefs({
      ...raidOnly,
      side,
      only: before?.only ?? {},
      ...(before && { guests: before.guests }),
    });
    if (state.sharing) void locate(null, false);
  }
  return (
    <div className="departure">
      {/* Not where the start button was, or a double click would cancel. */}
      <button
        type="button"
        title="記録せずに準備画面へ戻ります。計画は残ります"
        onClick={cancel}
      >
        レイドを中止する
      </button>
      <button
        type="button"
        className="start"
        onClick={() => {
          if (map?.id !== book.raidMap) openMap(book.raidMap);
          end(true);
        }}
      >
        レイドを終了して記録する
      </button>
      {ending && <Finish close={() => end(false)} />}
    </div>
  );
}

/** Keeps the screen on in a raid, for example on a laptop beside the game. */
export function useAwake(on: boolean) {
  useEffect(() => {
    if (!on || !navigator.wakeLock) return;
    let lock: WakeLockSentinel | undefined,
      stopped = false;
    const hold = () => {
      if (document.visibilityState === 'visible')
        navigator.wakeLock.request('screen').then(
          (l) => {
            if (stopped) void l.release();
            else lock = l;
          },
          () => {}, // Refused, for example to save the battery.
        );
    };
    hold();
    document.addEventListener('visibilitychange', hold);
    return () => {
      stopped = true;
      document.removeEventListener('visibilitychange', hold);
      void lock?.release();
    };
  }, [on]);
}

const outcomes = [
  ['back', '帰還した'],
  ['lost', '帰還できなかった'],
] as const;

/** Records the raid: progress is kept, finished tasks open new ones. Who did
 *  not get out loses what depended on it. */
function Finish({ close }: { close: () => void }) {
  const app = useApp();
  const { book, catalog, planned, change, state, prefs, verdicts } = app;
  const { judged, guests, plan, guide, ownKeys } = app;
  const [outcome, came] = useState<'back' | 'lost'>('back');
  const lost = outcome === 'lost';
  // Teammates record their own tasks themselves.
  const tasks = catalog.tasks.filter(
    (t) => planned.has(t.id) && !guests.has(t.id),
  );
  const helped = catalog.tasks.filter((t) => {
    const goals = goalsAt(t, book.raidMap);
    return (
      guests.has(t.id) &&
      goals.some((g) => goalDone(plan, t, g)) &&
      goals.every((g) => g.optional || goalDone(plan, t, g))
    );
  });
  const [turned, turn] = useState<Record<string, boolean>>({});
  /** Goals that count although the raid went wrong, and keys that are gone. */
  const [kept, keep] = useState<string[]>([]);
  const [gone, lose] = useState<string[]>([]);
  const atRisk = lost
    ? setbacks(book, prefs.before?.counts ?? noCounts, tasks)
    : [];
  const back = atRisk.filter((s) => !kept.includes(setbackId(s)));
  const after = putBack(back)(book);
  const done = tasks
    .filter((t) => turned[t.id] ?? allGoalsDone(after, t))
    .map((t) => t.id);
  const { own, bring, keys } = usePack();
  /** Keys of the player that were taken along. */
  const carried = (() => {
    const names = new Set([
      // Goals that were done needed their keys as well.
      ...pack(tasks, book.raidMap, { ...book, progress: {} })
        .filter((r) => r.role === 'key')
        .flatMap((r) => r.need.names),
      ...bring,
      ...keys.map((k) => k.title),
    ]);
    const locks = catalog.maps.find((m) => m.id === book.raidMap)?.locks ?? [];
    return [
      ...new Map(
        locks
          .filter((l) => ownKeys.has(l.key) && names.has(l.title))
          .map((l) => [l.key, l.title]),
      ),
    ];
  })();
  const losing = lost
    ? gone.filter((k) => carried.some(([id]) => id === k))
    : [];
  const temporary = book.pins.filter((p) => p.temporary).length;
  function record() {
    const before = book,
      touched = [...new Set([...done, ...back.map((s) => s.task.id)])];
    const patch = (b: typeof book) =>
      setProgress(
        Object.fromEntries(
          done.map((id) => [id, { status: 'done', chosen: false } as const]),
        ),
      )({
        ...putBack(back)(b),
        start: null,
        checklist: unpacked(b, catalog, new Set(own.map((c) => c.name)), lost),
        pins: b.pins.filter((p) => !p.temporary),
      });
    const next = assess(catalog, patch(book), prefs.player, judged).verdicts;
    const opened = [...next].filter(
      ([id, v]) => v.state === 'ready' && verdicts.get(id)?.state === 'locked',
    );
    const names = opened
      .slice(0, 3)
      .map(([id]) => app.index.get(id)?.name)
      .join('、');
    const ok = change(
      patch,
      (lost
        ? '帰還できなかったレイドとして記録しました。'
        : 'レイドを記録しました。') +
        (opened.length
          ? '新たに受注可能になったタスク：' +
            names +
            (opened.length > 3 ? 'ほか' + (opened.length - 3) + '件' : '')
          : ''),
      (b) => ({
        ...revertProgress(before, touched)(b),
        start: before.start,
        checklist: before.checklist,
        pins: [
          ...b.pins,
          ...before.pins.filter(
            (p) => p.temporary && !b.pins.some((x) => x.id === p.id),
          ),
        ],
      }),
      {
        start: prefs.start,
        seen: prefs.seen,
        before: prefs.before,
        side: prefs.side,
        only: prefs.only,
        ...(losing.length && { keys: prefs.keys }),
        ...(helped.length && { team: prefs.team, guests: prefs.guests }),
      },
    );
    if (ok && helped.length) guide(helped, false);
    if (state.sharing) void app.locate(null, false);
    if (ok) {
      // What was switched for the raid alone goes back as well.
      app.setPrefs({ ...raidOnly, only: prefs.before?.only ?? {} });
      if (losing.length) app.putKeys(losing, false);
      close();
    }
  }
  return (
    <Dialog title="レイドの記録" close={close}>
      <Segmented
        label="レイドの結果"
        value={outcome}
        options={outcomes}
        change={came}
      />
      {lost && (
        <p className="note">
          死亡、行方不明、途中で退出した場合はこちらで記録します。次のレイドに備えて、持ち物のチェックは鍵も含めて外します。
        </p>
      )}
      {tasks.length ? (
        <>
          <p className="note">達成した目標にチェックを入れてください。</p>
          {tasks.map((t) => {
            const goals = goalsOn(t, book.raidMap, book).concat(
              t.goals.filter(
                (g) =>
                  !outside(g) &&
                  g.maps.includes(book.raidMap) &&
                  !goalsOn(t, book.raidMap, book).includes(g),
              ),
            );
            const rest = t.goals.filter((g) => outside(g) && !g.optional);
            return (
              <section className="group" key={t.id}>
                <h3 className="running-task">
                  <Code task={t} />
                  <span className="grow">{t.name}</span>
                  <TraderTag id={t.trader} />
                </h3>
                <ul className="goals">
                  {t.goals
                    .filter((g) => goals.includes(g))
                    .map((g) => (
                      <GoalLine key={g.id} task={t} goal={g} locate={false} />
                    ))}
                </ul>
                {rest.length > 0 && (
                  <p className="note">
                    レイド後：{rest.map((g) => g.text).join('、')}
                  </p>
                )}
                <label className="inline">
                  <input
                    type="checkbox"
                    checked={done.includes(t.id)}
                    onChange={(e) =>
                      turn({ ...turned, [t.id]: e.target.checked })
                    }
                  />
                  トレーダーへの報告を済ませ、タスクを完了にする
                </label>
              </section>
            );
          })}
        </>
      ) : (
        <p>
          記録する自分のタスクはありません。タイマーを止めて準備画面に戻ります。
        </p>
      )}
      {atRisk.length > 0 && (
        <section className="group" aria-label="元に戻す目標">
          <h3>元に戻す目標</h3>
          <p className="note">
            脱出が必要な目標、入手したアイテムの目標、1回のレイドで終える目標は、達成を取り消します。達成のままにする目標は、チェックを外してください。
          </p>
          {atRisk.map((s) => (
            <label className="inline" key={setbackId(s)}>
              <input
                type="checkbox"
                checked={!kept.includes(setbackId(s))}
                onChange={(e) =>
                  keep(
                    e.target.checked
                      ? kept.filter((k) => k !== setbackId(s))
                      : [...kept, setbackId(s)],
                  )
                }
              />
              <Code task={s.task} />
              <span className="grow">{s.goal.text}</span>
            </label>
          ))}
        </section>
      )}
      {lost && carried.length > 0 && (
        <section className="group" aria-label="失った鍵">
          <h3>失った鍵</h3>
          <p className="note">
            チェックを入れた鍵は「持っている」から外します。セキュアコンテナに入れていた鍵は失いません。
          </p>
          {carried.map(([id, title]) => (
            <label className="inline" key={id}>
              <input
                type="checkbox"
                checked={gone.includes(id)}
                onChange={(e) =>
                  lose(
                    e.target.checked
                      ? [...gone, id]
                      : gone.filter((k) => k !== id),
                  )
                }
              />
              {title}
            </label>
          ))}
        </section>
      )}
      {helped.length > 0 && (
        <p className="note">
          達成済みにした仲間のタスク{helped.length}
          件は、レイドから外します。
        </p>
      )}
      {temporary > 0 && (
        <p className="note">一時的なピン{temporary}個も削除されます。</p>
      )}
      <div className="dialog-foot">
        <button type="button" onClick={close}>
          レイドを続ける
        </button>
        <button type="button" className="primary" onClick={record}>
          記録して終了する
        </button>
      </div>
    </Dialog>
  );
}
