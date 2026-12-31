import { ChevronDown } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '../context';
import { anywhere, belongsTo, goalsOn } from '../logic/plan';
import { progressOf, revertProgress, setProgress } from '../logic/progress';
import type { Task } from '../types';
import { Dialog, Kinds, TraderTag, useTrader } from '../ui/parts';
import { Profile } from '../ui/Profile';
import { go } from '../ui/route';
import { GoalLine } from './GoalLine';

export function TaskRow({ task }: { task: Task }) {
  const app = useApp();
  const { book, map, letters, kappa, choose, warm, hot, state, picked, pick } =
    app;
  const [open, toggle] = useState(false);
  const { color } = useTrader(task.trader);
  if (!map) return null;
  const chosen = progressOf(book, task.id).chosen,
    letter = letters.get(task.id),
    goals = goalsOn(task, map.id, book),
    spots = goals.some((g) => g.spots.some((s) => s.mapId === map.id));
  const with_ = state.friends.filter((m) => {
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
          onClick={() => toggle(!open)}
        >
          <TraderTag id={task.trader} />
          <span className="grow">
            <span>
              {task.name}
              {kappa.has(task.id) && <span className="kappa-mark">Kappa</span>}
            </span>
            {!open && <Kinds goals={goals} />}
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
            {!chosen && spots && (
              <button
                type="button"
                onClick={() => pick(picked === task.id ? '' : task.id)}
                aria-pressed={picked === task.id}
              >
                地点を試しに表示
              </button>
            )}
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

export function TaskTab() {
  const app = useApp();
  const { map, catalog, book, verdicts, state, prefs } = app;
  const { setPrefs, choose, change } = app;
  const [profile, edit] = useState(false);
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
      ready: free.filter((t) => has(t, 'ready')).sort(byUse),
      friends: free.filter(
        (t) => wanted(t) && !has(t, 'active') && !has(t, 'ready'),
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
  const nothing = !Object.values(lists).some((l) => l.length);
  return (
    <>
      {!prefs.known && (
        <section className="setup">
          <p>
            レベルとトレーダーの LL を入れると、着手できるタスクを絞り込めます。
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
      <Group title="着手できる" tasks={lists.ready} />
      <Group
        title="どのマップでも進む"
        tasks={lists.anywhere}
        hint="場所の指定がない受注中のタスクです。"
        closed
      />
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
