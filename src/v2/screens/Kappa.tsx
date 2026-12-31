import { useMemo, useState } from 'react';
import { useApp } from '../context';
import { kappaView } from '../logic/kappa';
import { countOf, progressOf, setCount } from '../logic/progress';
import { StateTag, TraderTag } from '../ui/parts';
import { go } from '../ui/route';

/** A side view of the long goal. Planning a raid does not depend on it. */
export function Kappa() {
  const { catalog, book, player, verdicts, change, map } = useApp();
  const [rest, only] = useState(false);
  const view = useMemo(
    () => kappaView(catalog, book, player),
    [catalog, book, player],
  );
  if (!view)
    return (
      <p className="empty">
        取得したデータに Collector
        のタスクがありません。設定から更新してください。
      </p>
    );
  const have = view.items.filter((i) => i.have).length,
    items = rest ? view.items.filter((i) => !i.have) : view.items;
  const finished = progressOf(book, view.collector.id).status === 'done';
  return (
    <div className="kappa">
      <header>
        <h1>Kappa コンテナまで</h1>
        <p>
          {finished
            ? 'Collector は完了しています。'
            : 'Fence の Collector を終えると受け取れます。残りの条件は ' +
              view.left +
              ' 件です。'}
        </p>
      </header>
      <section>
        <h2>前提タスク</h2>
        <ul className="links">
          {view.tasks.map(({ options }) => (
            <li
              key={options[0]!.id}
              className={options.length > 1 ? 'one-of' : undefined}
            >
              {options.length > 1 && (
                <p className="note">次のうち 1 つを終える</p>
              )}
              {options.map((t) => (
                <a href={'#/tasks/' + t.id} key={t.id}>
                  <TraderTag id={t.trader} />
                  <span className="grow">{t.name}</span>
                  <StateTag state={verdicts.get(t.id)!.state} />
                </a>
              ))}
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2>トレーダーと評判</h2>
        <table>
          <thead>
            <tr>
              <th scope="col">トレーダー</th>
              <th scope="col">いま</th>
              <th scope="col">必要</th>
              <th scope="col">LL4 の条件</th>
            </tr>
          </thead>
          <tbody>
            {view.traders.map((t) => (
              <tr key={t.id} className={t.ll >= t.need ? 'met' : ''}>
                <th scope="row">{t.name}</th>
                <td>LL{t.ll}</td>
                <td>LL{t.need}</td>
                <td>
                  Lv {t.player}、評判 {t.rep}
                </td>
              </tr>
            ))}
            <tr className={view.karma.now >= view.karma.need ? 'met' : ''}>
              <th scope="row">Fence</th>
              <td>{view.karma.now.toFixed(2)}</td>
              <td>+{view.karma.need.toFixed(2)}</td>
              <td>Scav カルマ</td>
            </tr>
          </tbody>
        </table>
        <button type="button" onClick={() => go('settings/profile')}>
          自分の LL と評判を直す
        </button>
      </section>
      <section>
        <h2>
          渡すアイテム{' '}
          <small>
            {have} / {view.items.length}
          </small>
        </h2>
        <p className="note">
          レイドで見つけた物だけが対象です。すべて置くには 95 マス必要です。
        </p>
        <label className="inline">
          <input
            type="checkbox"
            checked={rest}
            onChange={(e) => only(e.target.checked)}
          />
          まだない物だけ
        </label>
        <ul className="collection">
          {items.map(({ task, goal, name }) => (
            <li key={goal.id}>
              <label className="inline">
                <input
                  type="checkbox"
                  className="tick"
                  checked={countOf(book, task, goal) >= goal.count}
                  onChange={(e) =>
                    change(
                      setCount(task, goal, e.target.checked ? goal.count : 0),
                    )
                  }
                />
                {name}
              </label>
            </li>
          ))}
        </ul>
      </section>
      <p className="note">
        条件は wikiwiki.jp
        の記載に合わせています。取得したデータでは、選択制のタスクが 「Chemical
        - Part 3」と表記されています。
        {map && view.collector.wiki && (
          <>
            {' '}
            <a href={view.collector.wiki} target="_blank" rel="noreferrer">
              wikiwiki.jp の Collector
            </a>
          </>
        )}
      </p>
    </div>
  );
}
