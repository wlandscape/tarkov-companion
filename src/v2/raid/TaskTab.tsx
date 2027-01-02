import { ChevronDown, Search, Share2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { me, noFilter, useApp } from '../context';
import {
  anywhere,
  apart,
  belongsTo,
  goalsAt,
  goalsOn,
  spotsOn,
  touches,
} from '../logic/plan';
import { progressOf, setProgress } from '../logic/progress';
import { statesOf, stateText, type State } from '../logic/unlock';
import { Alone, AskHeld, Elsewhere, OtherMode, Reach } from '../room/Notes';
import { Shots } from '../pictures/Shots';
import { WikiShots } from '../pictures/WikiShots';
import { Sketches, sketchesOf } from '../pictures/Sketches';
import type { Book } from '../../types/raid';
import type { Task } from '../types';
import {
  Code,
  Dialog,
  People,
  Pick,
  Kinds,
  Segmented,
  StateTag,
  TaskHours,
  TaskMarks,
  TraderTag,
  WikiLink,
  PictureLink,
} from '../ui/parts';
import { Profile } from '../ui/Profile';
import { go } from '../ui/route';
import { GoalLine } from './GoalLine';
import { Share } from './Share';
import { ClearButton } from './Clear';
import { ChosenSpots } from './Spots';

/** A teammate works on this task. In a room, what is in the raid comes with the
 *  plan of the group instead. */
const workedOn = (book: Book, id: string) => {
  const p = progressOf(book, id);
  return p.status !== 'done' && (p.chosen || p.status === 'active');
};

/** Runs once for each press on a mark whose task is in the given list. */
function useAsked(tasks: Task[], found: (index: number) => void) {
  const { asked } = useApp();
  const [seen, see] = useState(0);
  const index = asked ? tasks.findIndex((t) => t.id === asked.task) : -1;
  if (index < 0 || asked!.at === seen) return;
  see(asked!.at);
  found(index);
}

export function TaskRow({ task, state }: { task: Task; state?: State }) {
  const app = useApp();
  // Teammates' tasks have their own state here, apart from the own records.
  const { plan: book, map, put, hot, picked, pick, look } = app;
  const [open, toggle] = useState(false),
    row = useRef<HTMLLIElement>(null);
  useAsked([task], () => toggle(true));
  const at = app.asked?.task === task.id ? app.asked.at : 0;
  useEffect(() => {
    if (at) row.current?.scrollIntoView?.({ block: 'nearest' });
  }, [at]);
  if (!map) return null;
  const { chosen, status } = progressOf(book, task.id),
    goals = goalsAt(task, map.id),
    others = task.goals.filter((g) => !goals.includes(g)),
    spots = spotsOn(task, map.id, book, status === 'done');
  const with_ = app.state.friends.filter((m) => workedOn(m.book, task.id));
  return (
    <li
      ref={row}
      className={
        'task' + (chosen ? ' chosen' : '') + (hot === task.id ? ' hot' : '')
      }
      data-warm={task.id}
    >
      <div className="task-head">
        <Pick
          name={task.name}
          on={app.holds(task.id)}
          change={(on) => put([task], on)}
        />
        <button
          type="button"
          className="task-name"
          aria-expanded={open}
          onClick={() => {
            toggle(!open);
            // Opening a task also finds it on the map beside the list.
            if (!open) {
              pick(task.id);
              look(spots);
            } else if (picked === task.id) pick('');
          }}
        >
          <span className="grow">
            <span>
              <Code task={task} />
              {task.name}
              <People task={task} />
              <TaskMarks task={task} />
            </span>
            <span className="result-info">
              <TraderTag id={task.trader} />
              <TaskHours
                goals={status === 'done' ? goals : goalsOn(task, map.id, book)}
              />
              {state && <StateTag state={state} />}
              {!open && (
                <Kinds
                  goals={
                    status === 'done' ? goals : goalsOn(task, map.id, book)
                  }
                />
              )}
            </span>
            {with_.length > 0 && (
              <span className="with">
                {with_.map((m) => m.name).join('、')}
                {chosen || status === 'active' ? 'も対象' : 'が進行中'}
              </span>
            )}
          </span>
          <ChevronDown className="turn" />
        </button>
        <WikiLink task={task} />
      </div>
      {open && (
        <div className="task-body">
          <ul className="goals">
            {goals.map((g) => (
              <GoalLine key={g.id} task={task} goal={g} needs />
            ))}
          </ul>
          {others.length > 0 && (
            <>
              <p className="note">このマップ以外で進める目標</p>
              <ul className="goals">
                {others.map((g) => (
                  <GoalLine
                    key={g.id}
                    task={task}
                    goal={g}
                    needs
                    locate={false}
                  />
                ))}
              </ul>
            </>
          )}
          <Sketches places={sketchesOf(task, app.codes.get(task.id)!, [map])} />
          <WikiShots task={task} />
          <PictureLink task={task} />
          <Shots on={app.codes.get(task.id)!} name={task.name} />
          <div className="row">
            {app.guests.has(task.id) ? (
              <button
                type="button"
                onClick={() => {
                  if (app.mates.needs.get(task.id)!.includes(''))
                    app.guide([task], false);
                  app.choose([task], true);
                }}
              >
                自分のタスクにする
              </button>
            ) : (
              <Segmented
                label={task.name + 'の状態'}
                value={status}
                options={[
                  ['open', '未受注'],
                  ['active', '受注中'],
                  ['done', '完了'],
                ]}
                change={(s) => app.setStatus(task, s)}
              />
            )}
            <button type="button" onClick={() => go('tasks/' + task.id)}>
              詳細を見る
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

function Group({
  title,
  tasks,
  hint,
  limit = 12,
  closed = false,
}: {
  title: string;
  tasks: Task[];
  hint?: string;
  limit?: number;
  closed?: boolean;
}) {
  const [all, more] = useState(false),
    [open, toggle] = useState(!closed);
  useAsked(tasks, (i) => {
    toggle(true);
    if (i >= limit) more(true);
  });
  if (!tasks.length) return null;
  const shown = all ? tasks : tasks.slice(0, limit);
  return (
    <section className="group">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => toggle(!open)}
        >
          {title}
          <span>{tasks.length}</span>
          <ChevronDown className="turn" />
        </button>
      </h3>
      {open && (
        <>
          {hint && <p className="note">{hint}</p>}
          <ul>
            {shown.map((t) => (
              <TaskRow key={t.id} task={t} />
            ))}
          </ul>
          {shown.length < tasks.length && (
            <button type="button" className="more" onClick={() => more(true)}>
              残り{tasks.length - shown.length}件を表示する
            </button>
          )}
        </>
      )}
    </section>
  );
}

/** Finds any task of this map, also one that is locked or already done. */
function Found({ found, chosen }: { found: Task[]; chosen: Task[] }) {
  const { map, catalog, book, verdicts, narrow } = useApp();
  const [all, more] = useState(false),
    [wide, widen] = useState(false);
  const order: State[] = ['active', 'ready', 'open', 'locked', 'done'];
  const state = (t: Task) => verdicts.get(t.id)?.state ?? 'locked';
  const here = found
    .filter(
      (t) =>
        t.goals.some((g) => g.maps.includes(map!.id)) ||
        belongsTo(t, map!.id, book),
    )
    .sort((a, b) => order.indexOf(state(a)) - order.indexOf(state(b)));
  const others = found.filter((t) => !here.includes(t)),
    // With nothing here, what there is elsewhere needs no second search.
    rest = wide ? others : here.length ? [] : others.slice(0, 10),
    hidden = chosen.filter((t) => !found.includes(t)).length;
  useAsked(here, (i) => {
    if (i >= 30) more(true);
  });
  return (
    <section className="group">
      <div className="found">
        <h3 role="status">このマップに{here.length}件</h3>
        <button type="button" className="link" onClick={() => narrow(noFilter)}>
          絞り込みを解除する
        </button>
      </div>
      {/* The filter outlasts a visit, and would hide what friends add. */}
      {hidden > 0 && (
        <p className="note">
          レイドに追加したタスク{hidden}
          件は、絞り込みの条件に合わないため表示していません。
        </p>
      )}
      <ul>
        {(all ? here : here.slice(0, 30)).map((t) => (
          <TaskRow key={t.id} task={t} state={state(t)} />
        ))}
      </ul>
      {!all && here.length > 30 && (
        <button type="button" className="more" onClick={() => more(true)}>
          残り{here.length - 30}件を表示する
        </button>
      )}
      {!here.length && rest.length > 0 && <h3>ほかのマップなど</h3>}
      {rest.length > 0 && (
        <ul className="links">
          {rest.map((t) => (
            <li key={t.id}>
              <a href={'#/tasks/' + t.id}>
                <TraderTag id={t.trader} />
                <span className="grow">
                  {t.name}
                  <small>
                    {apart(
                      catalog.maps.filter((m) =>
                        t.goals.some((g) => g.maps.includes(m.id)),
                      ),
                    )
                      .map((m) => m.name)
                      .join('、')}
                  </small>
                </span>
                <StateTag state={state(t)} />
              </a>
            </li>
          ))}
        </ul>
      )}
      {others.length > (here.length ? 0 : 10) && (
        <button
          type="button"
          className="link"
          aria-expanded={wide}
          onClick={() => widen(!wide)}
        >
          {wide
            ? 'ほかのマップのタスクをたたむ'
            : 'ほかのマップなどの' + others.length + '件も表示する'}
        </button>
      )}
    </section>
  );
}

export function TaskTab() {
  const app = useApp();
  const { map, catalog, plan: book, verdicts, state, prefs, judged } = app;
  const { setPrefs, choose, change, act, guide, filter, narrow, found } = app;
  const [profile, edit] = useState(false),
    [sharing, share] = useState(false);
  const lists = useMemo(() => {
    const mapId = map?.id ?? '';
    const pointed = (t: Task) =>
      goalsOn(t, mapId, book).filter((g) =>
        g.spots.some((s) => s.mapId === mapId),
      ).length;
    const byUse = (a: Task, b: Task) => pointed(b) - pointed(a);
    const here = catalog.tasks.filter((t) => belongsTo(t, mapId, book));
    const chosen = here
      .filter((t) => progressOf(book, t.id).chosen)
      .sort(
        (a, b) => Number(app.guests.has(a.id)) - Number(app.guests.has(b.id)),
      );
    const free = here.filter((t) => !progressOf(book, t.id).chosen);
    const has = (t: Task, s: string) => verdicts.get(t.id)?.state === s;
    const wanted = (t: Task) =>
      state.friends.some(
        (m) => workedOn(m.book, t.id) && belongsTo(t, mapId, m.book),
      );
    return {
      chosen,
      active: free.filter((t) => has(t, 'active')).sort(byUse),
      // Otherwise they would be lost among all the others.
      friends: free.filter((t) => wanted(t) && !has(t, 'active')).sort(byUse),
      ready: free
        .filter((t) => (has(t, 'ready') || has(t, 'open')) && !wanted(t))
        .sort(byUse),
      locked: free.filter((t) => has(t, 'locked') && !wanted(t)).sort(byUse),
      done: catalog.tasks.filter(
        (t) =>
          has(t, 'done') && touches(t, mapId, app.book) && !chosen.includes(t),
      ),
      anywhere: catalog.tasks.filter(
        (t) =>
          !belongsTo(t, mapId, book) &&
          ((has(t, 'active') && anywhere(t, book)) ||
            state.friends.some(
              (m) => workedOn(m.book, t.id) && anywhere(t, m.book),
            )),
      ),
    };
  }, [map, catalog, book, app.book, app.guests, verdicts, state.friends]);
  // Goals only count in the game once the trader has handed out the task.
  const waiting = lists.chosen.filter(
    (t) => progressOf(book, t.id).status === 'open',
  );
  const { chosen, active, ready, friends } = lists;
  const nothing = ![chosen, active, ready, friends].some((l) => l.length);
  const finder = (
    <div className="finder">
      <label className="search">
        <Search />
        <span className="hidden-text">このマップのタスクを検索</span>
        <input
          type="search"
          placeholder="タスク名・番号（S12）・鍵・アイテム"
          value={filter.words}
          onChange={(e) => narrow({ words: e.target.value })}
        />
      </label>
      <div className="fields">
        <select
          aria-label="トレーダーで絞り込む"
          value={filter.trader}
          onChange={(e) => narrow({ trader: e.target.value })}
        >
          <option value="">トレーダー</option>
          {catalog.traders
            .filter((t) => catalog.tasks.some((x) => x.trader === t.id))
            .map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
        </select>
        <select
          aria-label="状態で絞り込む"
          value={filter.state}
          onChange={(e) => narrow({ state: e.target.value as State | '' })}
        >
          <option value="">状態</option>
          {statesOf(judged).map((s) => (
            <option key={s} value={s}>
              {stateText[s]}
            </option>
          ))}
        </select>
        <label className="inline">
          <input
            type="checkbox"
            checked={filter.kappa}
            onChange={(e) => narrow({ kappa: e.target.checked })}
          />
          Kappa
        </label>
      </div>
    </div>
  );
  const asks = (
    <>
      <Alone />
      <AskHeld />
      <OtherMode />
    </>
  );
  if (found)
    return (
      <>
        {finder}
        {!filter.words && asks}
        <Found found={found} chosen={lists.chosen} />
      </>
    );
  const apart = lists.chosen.filter((t) => !app.shownFor(t.id)).length;
  return (
    <>
      {finder}
      {!prefs.known && (
        <section className="setup">
          <p>
            プレイヤーレベルとトレーダーのLLを入力すると、受注可能なタスクを見分けられます。
          </p>
          <div className="row">
            <button type="button" onClick={() => edit(true)}>
              レベルとLLを入力する
            </button>
            <button
              type="button"
              className="quiet"
              onClick={() => setPrefs({ known: true })}
            >
              あとで入力する
            </button>
          </div>
        </section>
      )}
      {profile && (
        <Dialog title="プレイヤー情報" close={() => edit(false)}>
          <Profile />
          <div className="dialog-foot">
            <button
              type="button"
              className="primary"
              onClick={() => edit(false)}
            >
              閉じる
            </button>
          </div>
        </Dialog>
      )}
      {asks}
      <Group
        title="レイドに追加したタスク"
        tasks={lists.chosen.filter((t) => app.shownFor(t.id))}
        limit={99}
      />
      {apart > 0 && (
        <p className="note waiting">
          <span>
            {app.viewed === me ? '自分' : app.viewed}
            のタスクだけを表示しています。ほかに、レイドに追加したタスクが
            {apart}件あります。
          </span>
          <button type="button" onClick={() => app.showPerson('')}>
            全員のタスクを表示する
          </button>
        </p>
      )}
      <ChosenSpots />
      {(lists.chosen.length > 0 ||
        app.spots.size > 0 ||
        prefs.team.length > 0) && (
        <div className="row share">
          {app.live.code ? (
            <Reach />
          ) : (
            <button type="button" onClick={() => share(true)}>
              <Share2 />
              仲間に共有する
            </button>
          )}
          <ClearButton from="raid" />
        </div>
      )}
      <Elsewhere />
      {sharing && <Share close={() => share(false)} />}
      {waiting.length > 0 && (
        <p className="note waiting">
          <span>
            未受注のタスクが{waiting.length}
            件あります。レイド前にトレーダーから受注してください。
          </span>
          <button
            type="button"
            onClick={() =>
              act(waiting.length + '件を受注中にしました。', () =>
                change(
                  setProgress(
                    Object.fromEntries(
                      waiting.map((t) => [t.id, { status: 'active' as const }]),
                    ),
                  ),
                ),
              )
            }
          >
            受注中にする
          </button>
          <button
            type="button"
            onClick={() => {
              choose(waiting, false);
              guide(waiting, true);
            }}
          >
            仲間のタスクにする
          </button>
        </p>
      )}
      {!lists.chosen.length && !nothing && (
        <p className="note lead">
          {app.live.code
            ? 'ボックスを選択すると、タスクをレイドに追加し、仲間の画面にも表示します。'
            : 'ボックスを選択すると、タスクをレイドに追加できます。'}
          「S12」などの番号は地図のアイコンと同じで、仲間の画面でも共通です。
          {lists.active.length > 1 && (
            <button
              type="button"
              className="link"
              onClick={() => choose(lists.active, true)}
            >
              受注中の{lists.active.length}件をまとめて追加する
            </button>
          )}
        </p>
      )}
      <Group title="受注中" tasks={lists.active} />
      <Group title="仲間が進めているタスク" tasks={lists.friends} />
      <Group
        title={stateText[judged ? 'ready' : 'open']}
        tasks={lists.ready}
        limit={judged ? 12 : 40}
      />
      <Group
        title="マップの指定がないタスク"
        tasks={lists.anywhere}
        hint="自分か仲間が受注中のタスクのうち、どのマップでも進められるものです。"
        closed
      />
      <Group
        title="未解放"
        tasks={lists.locked}
        hint="入力したプレイヤー情報では、まだ受注条件を満たしていないタスクです。レイドには追加できます。"
        closed
      />
      <Group title="完了" tasks={lists.done} closed />
      {nothing && (
        <div className="empty">
          <p>このマップで進めるタスクはありません。</p>
          <button type="button" onClick={() => go('tasks')}>
            すべてのタスクを見る
          </button>
        </div>
      )}
    </>
  );
}
