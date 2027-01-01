import { Search } from 'lucide-react';
import { useDeferredValue, useMemo, useState } from 'react';
import { useApp } from '../context';
import { judging } from '../data/usePrefs';
import {
  chainOf,
  finish,
  finishedBy,
  leave,
  type Said,
} from '../logic/finished';
import { progressOf, revertProgress, setProgress } from '../logic/progress';
import type { Task } from '../types';
import { Profile } from '../ui/Profile';
import {
  Code,
  Dialog,
  Segmented,
  TaskMarks,
  TraderTag,
  WikiLink,
} from '../ui/parts';
import { useSearch } from '../ui/useSearch';

/** Registers the tasks that were finished before this site was used. */
export function Finished() {
  const app = useApp();
  const { catalog, traders, codes, index, book, player, prefs, setPrefs } = app;
  const { mode, change } = app;
  const { finish: kept, enrolled } = prefs,
    { all } = kept;
  const [query, type] = useState(''),
    [asking, ask] = useState(false),
    // Stays as it is while the level is being entered.
    [entered] = useState(() => judging(prefs));
  const words = useDeferredValue(query).trim();
  const said = useMemo<Said>(
    () => ({
      all,
      left: new Set(
        kept.left ??
          catalog.tasks
            .filter((t) => progressOf(book, t.id).status === 'active')
            .map((t) => t.id),
      ),
      extra: new Set(kept.extra),
    }),
    [all, kept, catalog, book],
  );
  const found = useMemo(
    () => finishedBy(catalog, book, player, said),
    [catalog, book, player, said],
  );
  const say = ({ left, extra }: Said) =>
    setPrefs((now) => ({
      finish: {
        ...now.finish,
        left: all ? [...left] : now.finish.left,
        extra: [...extra],
      },
    }));

  const search = useSearch(catalog, traders, codes);
  const open = (t: Task) => progressOf(book, t.id).status !== 'done';
  /** Every task that can be pressed here, in the order of the names. */
  const tasks = useMemo(
    () =>
      catalog.tasks
        .filter((t) =>
          all
            ? found.done.has(t.id) ||
              found.left.has(t.id) ||
              found.asks.has(t.id)
            : progressOf(book, t.id).status !== 'done',
        )
        .sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })),
    [catalog, all, found, book],
  );
  const people = catalog.traders.filter((t) =>
    tasks.some((x) => x.trader === t.id),
  );
  const trader = people.find((t) => t.id === kept.trader) ?? people[0];
  const fits = search(words);
  const shown = words
    ? tasks.filter(fits)
    : tasks.filter((t) => t.trader === trader?.id);
  const sure = shown.filter((t) => !all || !found.asks.has(t.id)),
    unsure = all ? shown.filter((t) => found.asks.has(t.id)) : [];
  const ready = !all || judging(prefs);
  const old = enrolled.filter((id) => {
    const t = index.get(id);
    return t && !open(t);
  });

  /** Takes a task back out, together with what was only possible after it. */
  const without = (from: Said, id: string): Said => ({
    ...from,
    extra: new Set([...from.extra].filter((x) => !chainOf(index, x).has(id))),
  });
  const press = (from: Said, t: Task, on: boolean): Said => {
    if (!all || found.asks.has(t.id))
      return on ? finish(catalog, from, t.id) : without(from, t.id);
    return on
      ? leave(catalog, from, t.id)
      : { ...from, left: new Set([...from.left].filter((x) => x !== t.id)) };
  };
  const checked = (t: Task) =>
    all && !found.asks.has(t.id) ? found.left.has(t.id) : found.done.has(t.id);
  const pressAll = (list: Task[], on: boolean) =>
    say(list.reduce((now, t) => press(now, t, on), said));

  function enter() {
    const ids = [...found.done];
    const values = Object.fromEntries(
      ids.map((id) => [
        id,
        book.start === null
          ? ({ status: 'done', chosen: false } as const)
          : ({ status: 'done' } as const),
      ]),
    );
    ask(false);
    const ok = change(
      setProgress(values),
      ids.length + '件のタスクを完了にしました。',
      revertProgress(book, ids),
      { finish: kept, enrolled },
    );
    // From now on, what is new is more likely open than finished.
    if (ok)
      setPrefs((now) => ({
        finish: {
          ...now.finish,
          all: false,
          left: [...said.left],
          extra: [],
        },
        enrolled: ids,
      }));
  }
  function takeBack() {
    change(
      setProgress(
        Object.fromEntries(old.map((id) => [id, { status: 'open' }])),
      ),
      old.length + '件のタスクを未受注に戻しました。',
      revertProgress(book, old),
      { enrolled },
    );
    setPrefs({ enrolled: [] });
  }

  const rows = (list: Task[]) => (
    <ul className="finish-list">
      {list.map((t) => {
        const on = checked(t),
          done = found.done.has(t.id);
        return (
          <li key={t.id} className={done ? 'done' : undefined}>
            <label>
              <input
                type="checkbox"
                checked={on}
                onChange={(e) => say(press(said, t, e.target.checked))}
              />
              <Code task={t} />
              <span className="grow">
                {t.name}
                <TaskMarks task={t} />
                {words && <TraderTag id={t.trader} />}
              </span>
              <small>{done ? '完了にする' : on ? '残す' : ''}</small>
            </label>
            <WikiLink task={t} />
          </li>
        );
      })}
    </ul>
  );
  return (
    <div className="finish">
      <p>
        このサイトを使う前に終えたタスクを、まとめて完了にします。登録先は
        {mode === 'pve' ? 'PvE' : 'PvP'}の記録です。
      </p>
      {old.length > 0 && (
        <p className="row">
          <span className="grow">
            前回まとめて登録したタスク：{old.length}件
          </span>
          <button type="button" onClick={takeBack}>
            未受注に戻す
          </button>
        </p>
      )}
      <section>
        <h2>1. 選び方</h2>
        <Segmented
          label="選び方"
          value={all ? 'left' : 'done'}
          options={[
            ['left', '残っているタスクを選ぶ'],
            ['done', '終わったタスクを選ぶ'],
          ]}
          change={(way) =>
            setPrefs((now) => ({
              finish: { ...now.finish, all: way === 'left' },
            }))
          }
        />
        <p className="note">
          {all
            ? 'ゲーム内のトレーダー画面に残っているタスクだけを選ぶと、それ以外の、今のレベルとLLで終えられるタスクが完了になります。進んでいる人向けです。'
            : '終わったタスクを選びます。前提タスクも自動で完了になるため、続きもののタスクは最後に終えたものだけで十分です。始めたばかりの人向けです。'}
        </p>
      </section>
      {all && (
        <details open={!entered}>
          <summary>
            2. レベルとLL
            <small>
              {judging(prefs)
                ? 'レベル' +
                  player.level +
                  '、' +
                  (player.faction || '所属は未設定')
                : '未入力'}
            </small>
          </summary>
          <Profile short />
          {!player.faction && (
            <p className="note">
              所属を選ぶまで、BEAR限定とUSEC限定のタスクは登録されません。
            </p>
          )}
        </details>
      )}
      <section>
        <h2>{all ? '3. 残っているタスクを選ぶ' : '2. 終わったタスクを選ぶ'}</h2>
        <label className="search">
          <Search />
          <span className="hidden-text">タスクを検索</span>
          <input
            type="search"
            placeholder="タスク名・番号（S12）・アイテム"
            value={query}
            onChange={(e) => type(e.target.value)}
          />
        </label>
        <div className="finish-body">
          <div className="finish-traders" role="group" aria-label="トレーダー">
            {people.map((t) => {
              const own = tasks.filter((x) => x.trader === t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={!words && t === trader}
                  onClick={() => {
                    type('');
                    setPrefs((now) => ({
                      finish: { ...now.finish, trader: t.id },
                    }));
                  }}
                >
                  <span className="grow">
                    <TraderTag id={t.id} />
                  </span>
                  <small>
                    {all && own.some((x) => found.left.has(x.id)) && (
                      <b>
                        残り{own.filter((x) => found.left.has(x.id)).length}
                      </b>
                    )}
                    完了{own.filter((x) => found.done.has(x.id)).length}
                  </small>
                </button>
              );
            })}
          </div>
          <div>
            {sure.length > 0 && (
              <>
                <p className="row">
                  <span className="grow">
                    {all
                      ? 'まだ終わっていないタスクにチェックを入れてください。'
                      : '終わったタスクにチェックを入れてください。'}
                  </span>
                  {sure.some((t) => !checked(t)) && (
                    <button type="button" onClick={() => pressAll(sure, true)}>
                      すべて選ぶ
                    </button>
                  )}
                  {sure.some(checked) && (
                    <button type="button" onClick={() => pressAll(sure, false)}>
                      選択を解除する
                    </button>
                  )}
                </p>
                {rows(sure)}
              </>
            )}
            {unsure.length > 0 && (
              <>
                <h3>自動で判断できないタスク</h3>
                <p className="note">
                  どちらか一方しか完了できないタスクや、解放の条件がデータにないタスクです。
                  <b>終わっているものだけ</b>にチェックを入れてください。
                </p>
                {rows(unsure)}
              </>
            )}
            {!shown.length && (
              <p className="empty">
                {words
                  ? '条件に合うタスクはありません。'
                  : '登録できるタスクはありません。'}
              </p>
            )}
          </div>
        </div>
      </section>
      <div className="finish-foot">
        <span className="grow">
          完了にするタスク <b>{ready ? found.done.size : 0}件</b>
          {all && (
            <>
              、残すタスク <b>{found.left.size}件</b>
            </>
          )}
        </span>
        {!ready && <span>先にレベルとLLを入力してください。</span>}
        <button
          type="button"
          className="primary"
          disabled={!ready || !found.done.size}
          onClick={() => ask(true)}
        >
          まとめて登録する
        </button>
      </div>
      {asking && (
        <Dialog
          title={
            (mode === 'pve' ? 'PvE' : 'PvP') +
            'の' +
            found.done.size +
            '件を完了にしますか？'
          }
          close={() => ask(false)}
        >
          <dl className="facts">
            {catalog.traders.flatMap((t) => {
              const n = [...found.done].filter(
                (id) => index.get(id)!.trader === t.id,
              ).length;
              return n
                ? [
                    <div key={t.id}>
                      <dt>{t.name}</dt>
                      <dd>{n}件</dd>
                    </div>,
                  ]
                : [];
            })}
          </dl>
          <p className="note">
            登録したあとも、この画面の「未受注に戻す」でまとめて取り消せます。
          </p>
          <div className="dialog-foot">
            <button type="button" onClick={() => ask(false)}>
              やめる
            </button>
            <button type="button" className="primary" onClick={enter}>
              登録する
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
