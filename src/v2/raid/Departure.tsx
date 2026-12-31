import { ExternalLink, MapPin, Timer } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context';
import { placesOf } from '../logic/codes';
import { goalsAt, goalsOn, outside, packTitle } from '../logic/plan';
import {
  allGoalsDone,
  goalDone,
  revertProgress,
  setProgress,
} from '../logic/progress';
import { assess } from '../logic/unlock';
import { roles, type Goal, type Task } from '../types';
import {
  Code,
  Counter,
  Dialog,
  GuestTag,
  TraderTag,
  WikiLink,
} from '../ui/parts';
import { clock, useNow } from '../ui/useNow';
import { GoalLine } from './GoalLine';
import { usePack } from './PackTab';
import { useExit } from './RouteTab';

/** The exit can still change in the raid, once the starting point is known. */
function ExitChoice() {
  const { map, book, change } = useApp();
  const exit = useExit();
  if (!map) return null;
  const minutes = book.raidMap === map.id ? book.minutes : map.minutes;
  const titles = (scav: boolean) =>
    map.exits
      .filter((e) => (e.faction === 'scav') === scav)
      .map((e) => e.title);
  const choices = [...new Set(titles(false))],
    scav = [...new Set(titles(true))].filter((t) => !choices.includes(t));
  return (
    <label className="grow">
      脱出地点
      <select
        value={exit?.title ?? ''}
        onChange={(e) => {
          const title = e.target.value;
          change((b) => ({ ...b, exit: title, raidMap: map.id, minutes }));
        }}
      >
        <option value="">未定</option>
        {choices.map((title) => (
          <option key={title}>{title}</option>
        ))}
        {scav.length > 0 && (
          <optgroup label="Scav">
            {scav.map((title) => (
              <option key={title}>{title}</option>
            ))}
          </optgroup>
        )}
      </select>
    </label>
  );
}
function ExitNeeds() {
  const exit = useExit();
  if (!exit?.needs?.length) return null;
  return <p className="exit-needs">{exit.needs.join('。') + '。'}</p>;
}

/** Exit, time and the start button stay visible below the plan. */
export function Departure() {
  const { map, book, change, planned, survey } = useApp();
  const { rows, packed } = usePack();
  if (!map) return null;
  const minutes = book.raidMap === map.id ? book.minutes : map.minutes;
  const missing = rows.filter(
    (r) =>
      (r.role === 'key' || r.role === 'tool') &&
      !r.optional &&
      !packed.has(r.label),
  ).length;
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
                  exit: b.raidMap === map.id ? b.exit : '',
                }));
            }}
          />
        </label>
      </div>
      <ExitNeeds />
      <button
        type="button"
        className="primary start"
        onClick={() => {
          const start = Date.now();
          survey();
          change((b) => ({
            ...b,
            start,
            minutes,
            raidMap: map.id,
            exit: b.raidMap === map.id ? b.exit : '',
          }));
        }}
      >
        レイド開始
        {planned.size > 0 && (
          <span>
            {planned.size}件{missing > 0 && '・未準備' + missing + '点'}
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

/** Always in the header: the time left, or the time the next raid will have. */
export function RaidTime() {
  const { map, book, turn } = useApp();
  if (!map) return null;
  const minutes = book.raidMap === map.id ? book.minutes : map.minutes;
  return (
    <a
      className={'timer' + (book.start ? ' on' : '')}
      href="#/raid"
      onClick={() => turn('plan')}
    >
      <Timer />
      <span className="hidden-text">
        {book.start ? 'レイドの残り時間' : 'レイドの時間'}
      </span>
      {book.start ? (
        <Remaining />
      ) : (
        <span className="remaining">{clock(minutes * 60000)}</span>
      )}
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
          <ExitChoice />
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
    s.floor && s.floor !== '1F' && <small>{s.floor}</small>;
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
            {places[0]![0]}–{places.at(-1)![0]}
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
        </span>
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

/** Tasks of the running raid. Finished ones shrink and move to the end. */
export function Running() {
  const { map, plan, catalog, planned } = useApp();
  const { rows } = usePack();
  const tasks = catalog.tasks.filter((t) => planned.has(t.id)),
    goals = (t: Task) => goalsAt(t, map?.id ?? '');
  const over = (t: Task) =>
    goals(t).every((g) => g.optional || goalDone(plan, t, g));
  // What a goal asks to find stands beside it. These are only handed over.
  const finds = rows.filter(
    (r) => r.role === 'find' && r.from.every((f) => outside(f.goal)),
  );
  return (
    <>
      {!tasks.length && (
        <p className="note lead">
          このマップで進めるタスクは追加されていません。「タスク」タブから追加できます。
        </p>
      )}
      {[...tasks]
        .sort((a, b) => Number(over(a)) - Number(over(b)))
        .map((t) => (
          <section
            className={'live-task' + (over(t) ? ' over' : '')}
            key={t.id}
          >
            <h3>
              <Code task={t} />
              <span className="grow">
                {t.name}
                <GuestTag task={t} />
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

export function RaidEnd() {
  const [ending, end] = useState(false);
  return (
    <div className="departure">
      <button type="button" className="start" onClick={() => end(true)}>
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

/** Records the raid: progress is kept, finished tasks open new ones. */
function Finish({ close }: { close: () => void }) {
  const app = useApp();
  const { book, catalog, planned, change, state, store, prefs, verdicts } = app;
  const { judged } = app;
  // Teammates record their own tasks themselves.
  const tasks = catalog.tasks.filter(
    (t) => planned.has(t.id) && !prefs.guests[t.id],
  );
  const [turned, turn] = useState<Record<string, boolean>>({});
  const done = useMemo(
    () =>
      tasks
        .filter((t) => turned[t.id] ?? allGoalsDone(book, t))
        .map((t) => t.id),
    [tasks, turned, book],
  );
  const { own } = usePack();
  const temporary = book.pins.filter((p) => p.temporary).length;
  function record() {
    const before = book;
    const patch = (b: typeof book) =>
      setProgress(
        Object.fromEntries(
          done.map((id) => [id, { status: 'done', chosen: false } as const]),
        ),
      )({
        ...b,
        start: null,
        checklist: own.map((c) => ({ ...c, done: false })),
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
      'レイドを記録しました。' +
        (opened.length
          ? '新たに受注可能になったタスク：' +
            names +
            (opened.length > 3 ? 'ほか' + (opened.length - 3) + '件' : '')
          : ''),
      (b) => ({
        ...revertProgress(before, done)(b),
        start: before.start,
        checklist: before.checklist,
        pins: [
          ...b.pins,
          ...before.pins.filter(
            (p) => p.temporary && !b.pins.some((x) => x.id === p.id),
          ),
        ],
      }),
    );
    if (state.sharing) void store.position(null, false);
    if (ok) close();
  }
  return (
    <Dialog title="レイドの記録" close={close}>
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
