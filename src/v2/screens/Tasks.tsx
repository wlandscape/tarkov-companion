import { Search } from 'lucide-react';
import { Fragment, useDeferredValue, useMemo, useState } from 'react';
import { useApp } from '../context';
import { apart } from '../logic/plan';
import { progressOf } from '../logic/progress';
import { stateText, type State } from '../logic/unlock';
import { kinds, type Task } from '../types';
import {
  Code,
  Kinds,
  StateTag,
  TaskHours,
  TaskMarks,
  TraderTag,
  WikiLink,
} from '../ui/parts';
import { go } from '../ui/route';
import { AskHeld } from '../room/Notes';
import { useSearch } from '../ui/useSearch';
import { Finished } from './Finished';
import { Kappa } from './Kappa';
import { TaskDetail } from './TaskDetail';

type View = 'now' | 'soon' | 'locked' | 'done' | 'all';
const views: [View, string][] = [
  ['now', '受注中・受注可能'],
  ['soon', 'もうすぐ解放'],
  ['locked', '未解放'],
  ['done', '完了'],
  ['all', 'すべて'],
];

export function Tasks({ part }: { part: string }) {
  const { index, data } = useApp();
  const task = index.get(part);
  return (
    <section className={'tasks-screen' + (task ? ' with-detail' : '')}>
      {!task && part !== 'kappa' && <h1 className="hidden-text">タスク</h1>}
      <nav className="subnav" aria-label="タスクの表示">
        <a
          href="#/tasks"
          aria-current={
            part !== 'kappa' && part !== 'finished' ? 'page' : undefined
          }
        >
          一覧
        </a>
        <a
          href="#/tasks/kappa"
          aria-current={part === 'kappa' ? 'page' : undefined}
        >
          Kappaの進捗
        </a>
        <a
          href="#/tasks/finished"
          aria-current={part === 'finished' ? 'page' : undefined}
        >
          終了済みタスク一括登録
        </a>
      </nav>
      {!index.size ? (
        <p className="empty" role="status">
          {data.error || 'データを取得しています。'}
        </p>
      ) : part === 'kappa' ? (
        <Kappa />
      ) : part === 'finished' ? (
        <Finished />
      ) : (
        <div className="split">
          <List current={task} />
          <div className="detail">
            {task ? <TaskDetail key={task.id} task={task} /> : <Empty />}
          </div>
        </div>
      )}
    </section>
  );
}

/** Before a task is opened, and what to begin with as long as no task is known
 *  to be held or done. One that was only added to a raid says nothing of it. */
function Empty() {
  const { book } = useApp();
  return (
    <div className="empty">
      <p>タスクを選択すると、受注条件と必要なアイテムが表示されます。</p>
      {Object.values(book.progress).every((p) => p.status === 'open') && (
        <>
          <h2>はじめに登録すること</h2>
          <ul>
            <li>
              ゲーム内で受けているタスクを「受注中」にします。前提タスクもまとめて完了になります。
            </li>
            <li>
              このサイトを使う前に終えたタスクは、
              <a href="#/tasks/finished">終了済みタスク一括登録</a>
              でまとめて登録できます。
            </li>
            <li>
              次のレイドで進めるタスクは、タスクを選択し、「レイドに追加する」でマップを選びます。レイドの画面の一覧でも追加できます。
            </li>
          </ul>
        </>
      )}
    </div>
  );
}

function List({ current }: { current?: Task }) {
  const { catalog, traders, verdicts, kappa, judged, codes } = useApp();
  const { view: kept, setView } = useApp();
  // Without judging, tasks are held, done, or neither.
  const tabs = judged
    ? views
    : views
        .filter(([v]) => v !== 'soon' && v !== 'locked')
        .map(([v, name]) => [v, v === 'now' ? '未完了' : name] as const);
  const [query, type] = useState(''),
    [limit, more] = useState(60);
  const { trader, map: mapId, kind, kappa: kappaOnly } = kept.tasks,
    view = tabs.find(([v]) => v === kept.tasks.view)?.[0] ?? 'now';
  const narrow = (part: Partial<typeof kept.tasks>) => {
    setView({ tasks: { ...kept.tasks, ...part } });
    more(60);
  };
  const words = useDeferredValue(query);

  const search = useSearch(catalog, traders, codes);
  const pool = useMemo(() => {
    const matches = search(words);
    return catalog.tasks.filter(
      (t) =>
        (!trader || t.trader === trader) &&
        (!mapId || t.goals.some((g) => g.maps.includes(mapId))) &&
        (!kind || t.goals.some((g) => g.kind === kind)) &&
        (!kappaOnly || kappa.has(t.id)) &&
        matches(t),
    );
  }, [catalog, words, trader, mapId, kind, kappaOnly, kappa, search]);

  const state = (t: Task): State => verdicts.get(t.id)?.state ?? 'locked';
  const soon = (t: Task) => state(t) === 'locked' && !!verdicts.get(t.id)!.soon;
  const fits: Record<View, (t: Task) => boolean> = {
    now: (t) => ['active', 'ready', 'open'].includes(state(t)),
    soon,
    locked: (t) => state(t) === 'locked' && !soon(t),
    done: (t) => state(t) === 'done',
    all: () => true,
  };
  // A search looks through every state, so it never hides an existing task.
  const active = words.trim() ? 'all' : view;
  const order: Record<State, number> = {
    active: 0,
    ready: 1,
    open: 1,
    locked: 2,
    done: 3,
  };
  const list = pool
    .filter(fits[active])
    .sort((a, b) => order[state(a)] - order[state(b)]);
  const mixed = active === 'now' || active === 'all';
  return (
    <div className="browser">
      <div className="filters">
        <label className="search">
          <Search />
          <span className="hidden-text">タスクを検索</span>
          <input
            type="search"
            placeholder="タスク名・番号（S12）・アイテム"
            value={query}
            onChange={(e) => {
              type(e.target.value);
              more(60);
            }}
          />
        </label>
        <div className="fields">
          <select
            aria-label="トレーダーで絞り込む"
            value={trader}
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
            aria-label="マップで絞り込む"
            value={mapId}
            onChange={(e) => narrow({ map: e.target.value })}
          >
            <option value="">マップ</option>
            {apart(catalog.maps)
              .filter((m) =>
                catalog.tasks.some((t) =>
                  t.goals.some((g) => g.maps.includes(m.id)),
                ),
              )
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
          </select>
          <select
            aria-label="目標の種類で絞り込む"
            value={kind}
            onChange={(e) => narrow({ kind: e.target.value })}
          >
            <option value="">目標の種類</option>
            {Object.entries(kinds).map(([k, name]) => (
              <option key={k} value={k}>
                {name}
              </option>
            ))}
          </select>
          <label className="inline">
            <input
              type="checkbox"
              checked={kappaOnly}
              onChange={(e) => narrow({ kappa: e.target.checked })}
            />
            Kappa
          </label>
        </div>
        <div className="views" role="group" aria-label="状態で絞り込む">
          {tabs.map(([v, name]) => (
            <button
              key={v}
              type="button"
              aria-pressed={active === v}
              disabled={!!words.trim() && v !== 'all'}
              onClick={() => narrow({ view: v })}
            >
              {name}
              <span>{pool.filter(fits[v]).length}</span>
            </button>
          ))}
        </div>
      </div>
      <AskHeld />
      <ul className="results">
        {list.slice(0, limit).map((t, i) => (
          <Fragment key={t.id}>
            {mixed && (!i || state(list[i - 1]!) !== state(t)) && (
              <li className="divider">
                {stateText[state(t)]}
                <span>{list.filter((x) => state(x) === state(t)).length}</span>
              </li>
            )}
            <Row task={t} current={t === current} state={state(t)} />
          </Fragment>
        ))}
        {list.length > limit && (
          <li>
            <button
              type="button"
              className="more"
              onClick={() => more(limit + 100)}
            >
              残り{list.length - limit}件を表示する
            </button>
          </li>
        )}
      </ul>
      {!list.length && (
        <div className="empty">
          <p>条件に合うタスクはありません。</p>
          {(query || trader || mapId || kind || kappaOnly) && (
            <button
              type="button"
              onClick={() => {
                type('');
                narrow({ trader: '', map: '', kind: '', kappa: false });
              }}
            >
              絞り込みを解除する
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function Row({
  task,
  current,
  state,
}: {
  task: Task;
  current: boolean;
  state: State;
}) {
  const { verdicts, setStatus, catalog, book } = useApp();
  const { reasons } = verdicts.get(task.id)!;
  const ids = new Set(task.goals.flatMap((g) => g.maps)),
    maps = apart(catalog.maps.filter((m) => ids.has(m.id)));
  const names = maps
    .slice(0, 2)
    .map((m) => m.name)
    .join('、');
  return (
    <li className={'result' + (current ? ' current' : '')}>
      <button
        type="button"
        className="plain grow"
        aria-current={current || undefined}
        onClick={() => go('tasks/' + task.id)}
      >
        <span className="grow">
          <span className="result-name">
            <Code task={task} />
            {task.name}
            <TaskMarks task={task} />
          </span>
          {state === 'locked' ? (
            <span className="reason">
              <TraderTag id={task.trader} /> {reasons[0]?.text}
              {reasons.length > 1 && 'ほか' + (reasons.length - 1) + '件'}
            </span>
          ) : (
            <span className="result-info">
              <TraderTag id={task.trader} />
              <TaskHours goals={task.goals} />
              <Kinds goals={task.goals} />
              {names && (
                <span>
                  {names}
                  {maps.length > 2 && 'ほか' + (maps.length - 2)}
                </span>
              )}
            </span>
          )}
        </span>
      </button>
      <WikiLink task={task} />
      {state === 'ready' || state === 'open' ? (
        <button type="button" onClick={() => setStatus(task, 'active')}>
          受注中にする
        </button>
      ) : state === 'active' ? (
        <>
          {progressOf(book, task.id).chosen && (
            <span className="note">追加済み</span>
          )}
          <button type="button" onClick={() => setStatus(task, 'done')}>
            完了にする
          </button>
        </>
      ) : (
        <StateTag state={state} />
      )}
    </li>
  );
}
