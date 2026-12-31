import { ChevronDown, Search } from 'lucide-react';
import { useDeferredValue, useMemo, useState } from 'react';
import { useApp } from '../context';
import { anywhere, belongsTo, goalsOn, spotsOn, touches } from '../logic/plan';
import { progressOf, revertProgress, setProgress } from '../logic/progress';
import { stateText, type State } from '../logic/unlock';
import type { Task } from '../types';
import {
  Dialog,
  Kinds,
  StateTag,
  TaskMarks,
  TraderTag,
  useTrader,
} from '../ui/parts';
import { useSearch } from '../ui/useSearch';
import { Profile } from '../ui/Profile';
import { go } from '../ui/route';
import { GoalLine } from './GoalLine';

export function TaskRow({ task, state }: { task: Task; state?: State }) {
  const app = useApp();
  const { book, map, letters, choose, warm, hot, picked, pick, look } = app;
  const [open, toggle] = useState(false);
  const { color } = useTrader(task.trader);
  if (!map) return null;
  const chosen = progressOf(book, task.id).chosen,
    letter = letters.get(task.id),
    goals = goalsOn(task, map.id, book),
    spots = spotsOn(task, map.id, book);
  const with_ = app.state.friends.filter((m) => {
    const p = progressOf(m.book, task.id);
    return p.status !== 'done' && (p.chosen || p.status === 'active');
  });
  return (
    <li
      className={
        'task' + (chosen ? ' chosen' : '') + (hot === task.id ? ' hot' : '')
      }
      onPointerEnter={() => warm(task.id)}
      onPointerLeave={() => warm('')}
    >
      <div className="task-head">
        <button
          type="button"
          role="checkbox"
          className="pick"
          aria-checked={chosen}
          aria-label={task.name + ' をこのレイドに入れる'}
          style={chosen ? { background: color, borderColor: color } : undefined}
          onClick={() => choose([task], !chosen)}
        >
          {chosen ? (letter ?? '') : ''}
        </button>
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
              {task.name}
              <TaskMarks task={task} />
            </span>
            <span className="result-info">
              <TraderTag id={task.trader} />
              {state && <StateTag state={state} />}
              {!open && <Kinds goals={goals} />}
            </span>
            {with_.length > 0 && (
              <span className="with">
                {with_.map((m) => m.name).join('、')} も対象
              </span>
            )}
          </span>
          <ChevronDown className="turn" />
        </button>
      </div>
      {open && (
        <div className="task-body">
          <ul className="goals">
            {goals.map((g) => (
              <GoalLine key={g.id} task={task} goal={g} needs />
            ))}
          </ul>
          <div className="row">
            <button type="button" onClick={() => go('tasks/' + task.id)}>
              タスクの詳細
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
              残り {tasks.length - shown.length} 件を表示
            </button>
          )}
        </>
      )}
    </section>
  );
}

interface Filter {
  words: string;
  trader: string;
  state: State | '';
  kappa: boolean;
}
/** Finds any task of this map, also one that is locked or already done. */
function Found({ words, trader, state: only, kappa: needed }: Filter) {
  const { map, catalog, book, verdicts, kappa } = useApp();
  const search = useSearch();
  const [all, more] = useState(false),
    [wide, widen] = useState(false);
  const order: State[] = ['active', 'ready', 'open', 'locked', 'done'];
  const state = (t: Task) => verdicts.get(t.id)?.state ?? 'locked';
  const matches = search(words);
  const found = catalog.tasks.filter(
    (t) =>
      (!trader || t.trader === trader) &&
      (!only || state(t) === only) &&
      (!needed || kappa.has(t.id)) &&
      matches(t),
  );
  const here = found
    .filter(
      (t) =>
        t.goals.some((g) => g.maps.includes(map!.id)) ||
        belongsTo(t, map!.id, book),
    )
    .sort((a, b) => order.indexOf(state(a)) - order.indexOf(state(b)));
  const others = found.filter((t) => !here.includes(t));
  return (
    <section className="group">
      <h3 role="status">このマップで {here.length} 件</h3>
      <ul>
        {(all ? here : here.slice(0, 30)).map((t) => (
          <TaskRow key={t.id} task={t} state={state(t)} />
        ))}
      </ul>
      {!all && here.length > 30 && (
        <button type="button" className="more" onClick={() => more(true)}>
          残り {here.length - 30} 件を表示
        </button>
      )}
      {others.length > 0 && (
        <button
          type="button"
          className="link"
          aria-expanded={wide}
          onClick={() => widen(!wide)}
        >
          {wide
            ? 'このマップだけにする'
            : 'ほかのマップなどの ' + others.length + ' 件も見る'}
        </button>
      )}
      {wide && (
        <ul className="links">
          {others.map((t) => (
            <li key={t.id}>
              <a href={'#/tasks/' + t.id}>
                <TraderTag id={t.trader} />
                <span className="grow">{t.name}</span>
                <StateTag state={state(t)} />
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function TaskTab() {
  const app = useApp();
  const { map, catalog, book, verdicts, state, prefs, judged } = app;
  const { setPrefs, choose, change } = app;
  const [profile, edit] = useState(false),
    [query, type] = useState(''),
    [trader, byTrader] = useState(''),
    [only, byState] = useState<State | ''>(''),
    [kappaOnly, byKappa] = useState(false);
  const words = useDeferredValue(query);
  const lists = useMemo(() => {
    const mapId = map?.id ?? '';
    const pointed = (t: Task) =>
      goalsOn(t, mapId, book).filter((g) =>
        g.spots.some((s) => s.mapId === mapId),
      ).length;
    const byUse = (a: Task, b: Task) => pointed(b) - pointed(a);
    const here = catalog.tasks.filter((t) => belongsTo(t, mapId, book));
    const chosen = here.filter((t) => progressOf(book, t.id).chosen);
    const free = here.filter((t) => !progressOf(book, t.id).chosen);
    const has = (t: Task, s: string) => verdicts.get(t.id)?.state === s;
    const wanted = (t: Task) =>
      state.friends.some((m) => {
        const p = progressOf(m.book, t.id);
        return p.chosen && p.status !== 'done';
      });
    return {
      chosen,
      active: free.filter((t) => has(t, 'active')).sort(byUse),
      ready: free.filter((t) => has(t, 'ready') || has(t, 'open')).sort(byUse),
      friends: free.filter((t) => wanted(t) && has(t, 'locked')),
      locked: free.filter((t) => has(t, 'locked') && !wanted(t)).sort(byUse),
      done: catalog.tasks.filter(
        (t) => has(t, 'done') && touches(t, mapId, book) && !chosen.includes(t),
      ),
      anywhere: catalog.tasks.filter(
        (t) =>
          has(t, 'active') && !belongsTo(t, mapId, book) && anywhere(t, book),
      ),
    };
  }, [map, catalog, book, verdicts, state.friends]);
  // Goals only count in the game once the trader has handed out the task.
  const waiting = lists.chosen.filter(
    (t) => progressOf(book, t.id).status === 'open',
  );
  const { chosen, active, ready, friends } = lists;
  const nothing = ![chosen, active, ready, friends].some((l) => l.length);
  const states: State[] = judged
    ? ['active', 'ready', 'locked', 'done']
    : ['active', 'open', 'done'];
  const finder = (
    <div className="finder">
      <label className="search">
        <Search />
        <span className="hidden-text">このマップのタスクを検索</span>
        <input
          type="search"
          placeholder="タスク名、目標、鍵、必要な物"
          value={query}
          onChange={(e) => type(e.target.value)}
        />
      </label>
      <div className="fields">
        <select
          aria-label="トレーダーで絞り込む"
          value={trader}
          onChange={(e) => byTrader(e.target.value)}
        >
          <option value="">全トレーダー</option>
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
          value={only}
          onChange={(e) => byState(e.target.value as State | '')}
        >
          <option value="">全部の状態</option>
          {states.map((s) => (
            <option key={s} value={s}>
              {stateText[s]}
            </option>
          ))}
        </select>
        <label className="inline">
          <input
            type="checkbox"
            checked={kappaOnly}
            onChange={(e) => byKappa(e.target.checked)}
          />
          Kappa
        </label>
      </div>
    </div>
  );
  if (words.trim() || trader || only || kappaOnly)
    return (
      <>
        {finder}
        <Found words={words} trader={trader} state={only} kappa={kappaOnly} />
      </>
    );
  return (
    <>
      {finder}
      {!prefs.known && (
        <section className="setup">
          <p>
            レベルとトレーダーの LL
            を入れると、受けられるタスクを見分けます。入れなくても全部のタスクを使えます。
          </p>
          <div className="row">
            <button
              type="button"
              className="primary"
              onClick={() => edit(true)}
            >
              レベルと LL を入力
            </button>
            <button
              type="button"
              className="quiet"
              onClick={() => setPrefs({ known: true })}
            >
              あとで
            </button>
          </div>
        </section>
      )}
      {profile && (
        <Dialog title="レベルと LL" close={() => edit(false)}>
          <Profile />
          <div className="dialog-foot">
            <button
              type="button"
              className="primary"
              onClick={() => edit(false)}
            >
              閉じて反映
            </button>
          </div>
        </Dialog>
      )}
      <Group title="このレイドで進める" tasks={lists.chosen} limit={99} />
      {waiting.length > 0 && (
        <p className="note waiting">
          <span>
            未受注のタスクが {waiting.length}{' '}
            件あります。出発前にトレーダーから受けてください。
          </span>
          <button
            type="button"
            onClick={() =>
              change(
                setProgress(
                  Object.fromEntries(
                    waiting.map((t) => [t.id, { status: 'active' as const }]),
                  ),
                ),
                waiting.length + ' 件を受注中にしました。',
                revertProgress(
                  book,
                  waiting.map((t) => t.id),
                ),
              )
            }
          >
            受注した
          </button>
        </p>
      )}
      {!lists.chosen.length && !nothing && (
        <p className="note lead">
          左の枠を押すと、このレイドに入れます。同じ文字が地図にも出ます。
          {lists.active.length > 1 && (
            <button
              type="button"
              className="link"
              onClick={() => choose(lists.active, true)}
            >
              受注中の {lists.active.length} 件をまとめて入れる
            </button>
          )}
        </p>
      )}
      <Group title="受注中" tasks={lists.active} />
      <Group title="仲間が進めるタスク" tasks={lists.friends} />
      <Group
        title={stateText[judged ? 'ready' : 'open']}
        tasks={lists.ready}
        limit={judged ? 12 : 40}
      />
      <Group
        title="どのマップでも進む"
        tasks={lists.anywhere}
        hint="場所の指定がない受注中のタスクです。"
        closed
      />
      <Group
        title="未解放"
        tasks={lists.locked}
        hint="入力したレベルや LL では、まだ受けられないタスクです。計画には入れられます。"
        closed
      />
      <Group title="完了" tasks={lists.done} closed />
      {nothing && (
        <div className="empty">
          <p>このマップで進められるタスクはありません。</p>
          <button type="button" onClick={() => go('tasks')}>
            すべてのタスクを探す
          </button>
        </div>
      )}
    </>
  );
}
