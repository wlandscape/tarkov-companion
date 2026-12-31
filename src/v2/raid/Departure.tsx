import { Timer } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '../context';
import { allGoalsDone, revertProgress, setProgress } from '../logic/progress';
import { goalsOn, outside } from '../logic/plan';
import { assess } from '../logic/unlock';
import { Dialog, Letter, PictureLink, TraderTag, WikiLink } from '../ui/parts';
import { clock, useNow } from '../ui/useNow';
import { GoalLine } from './GoalLine';
import { usePack } from './PackTab';
import { useExit } from './RouteTab';

/** Exit, time and the start button stay visible below the plan. */
export function Departure() {
  const { map, book, change, letters } = useApp();
  const { rows, packed } = usePack();
  const exit = useExit();
  if (!map) return null;
  const minutes = book.raidMap === map.id ? book.minutes : map.minutes;
  const missing = rows.filter(
    (r) =>
      (r.role === 'key' || r.role === 'tool') &&
      !r.optional &&
      !packed.has(r.label),
  ).length;
  const titles = (scav: boolean) =>
    map.exits
      .filter((e) => (e.faction === 'scav') === scav)
      .map((e) => e.title);
  const choices = [...new Set(titles(false))],
    scav = [...new Set(titles(true))].filter((t) => !choices.includes(t));
  return (
    <div className="departure">
      <div className="fields">
        <label className="grow">
          脱出地点
          <select
            value={exit?.title ?? ''}
            onChange={(e) => {
              const title = e.target.value;
              change((b) => ({
                ...b,
                exit: title,
                raidMap: map.id,
                minutes,
              }));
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
      {(exit?.cost || exit?.power) && (
        <p className="note">
          {exit.cost && '必要：' + exit.cost + '。'}
          {exit.power && 'スイッチの操作が必要です。'}
        </p>
      )}
      <button
        type="button"
        className="primary start"
        onClick={() => {
          const start = Date.now();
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
        {letters.size > 0 && (
          <span>
            {letters.size}件{missing > 0 && '・未準備' + missing + '点'}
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

export function Running() {
  const { map, book, catalog, letters, openMap } = useApp();
  const [ending, end] = useState(false);
  const exit = useExit();
  const { rows } = usePack();
  const raidMap = catalog.maps.find((m) => m.id === book.raidMap);
  const tasks = catalog.tasks.filter((t) => letters.has(t.id));
  const finds = rows.filter((r) => r.role === 'find');
  return (
    <>
      <div className="running">
        <div className="clock">
          <Remaining />
          <span>
            残り時間
            <small>{raidMap?.name}</small>
          </span>
        </div>
        {raidMap && raidMap !== map && (
          <button type="button" onClick={() => openMap(raidMap.id)}>
            {raidMap.name}に戻る
          </button>
        )}
        <dl className="facts">
          <div>
            <dt>脱出</dt>
            <dd>
              {exit?.title ?? '未定'}
              {exit?.cost && <small>必要：{exit.cost}</small>}
              {exit?.power && <small>スイッチの操作が必要</small>}
            </dd>
          </div>
        </dl>
      </div>
      <div className="scroll">
        {!tasks.length && (
          <p className="note lead">
            このマップで進めるタスクは追加されていません。
          </p>
        )}
        {tasks.map((t) => {
          const goals = t.goals.filter(
            (g) =>
              !outside(g) && (!g.maps.length || g.maps.includes(map?.id ?? '')),
          );
          return (
            <section className="group" key={t.id}>
              <h3 className="running-task">
                <Letter task={t} />
                <span className="grow">{t.name}</span>
                <TraderTag id={t.trader} />
                <WikiLink task={t} />
              </h3>
              <ul className="goals">
                {goals.map((g) => (
                  <GoalLine key={g.id} task={t} goal={g} needs />
                ))}
              </ul>
              <PictureLink task={t} />
            </section>
          );
        })}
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
      </div>
      <div className="departure">
        <button
          type="button"
          className="primary start"
          onClick={() => end(true)}
        >
          レイドを終了して記録する
        </button>
      </div>
      {ending && <Finish close={() => end(false)} />}
    </>
  );
}

/** Records the raid: progress is kept, finished tasks open new ones. */
function Finish({ close }: { close: () => void }) {
  const app = useApp();
  const { book, catalog, letters, change, state, store, prefs, verdicts } = app;
  const { judged } = app;
  const tasks = catalog.tasks.filter((t) => letters.has(t.id));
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
                  <Letter task={t} />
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
        <p>追加したタスクはありません。タイマーを止めて準備画面に戻ります。</p>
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
