import { useMemo } from 'react';
import { useApp } from '../context';
import { kappaView } from '../logic/kappa';
import { countOf, progressOf, setCount } from '../logic/progress';
import { StateTag, TraderTag, WikiLink } from '../ui/parts';
import { go } from '../ui/route';

/** A side view of the long goal. Planning a raid does not depend on it. */
export function Kappa() {
  const { catalog, book, player, verdicts, change, map } = useApp();
  const { view: kept, setView } = useApp();
  const { missing } = kept.tasks;
  const view = useMemo(
    () => kappaView(catalog, book, player),
    [catalog, book, player],
  );
  if (!view)
    return (
      <p className="empty">
        取得したデータにCollectorのタスクがありません。設定からゲームデータを更新してください。
      </p>
    );
  const have = view.items.filter((i) => i.have).length,
    items = missing ? view.items.filter((i) => !i.have) : view.items;
  const finished = progressOf(book, view.collector.id).status === 'done';
  return (
    <div className="kappa">
      <header>
        <h1>Kappaコンテナの入手条件</h1>
        <p>
          {finished
            ? 'Collectorは完了しています。'
            : 'FenceのタスクCollectorを完了すると受け取れます。残りの条件は' +
              view.left +
              '件です。'}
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
                <p className="note">次のうち1つを完了する</p>
              )}
              {options.map((t) => (
                <div className="with-wiki" key={t.id}>
                  <a href={'#/tasks/' + t.id}>
                    <TraderTag id={t.trader} />
                    <span className="grow">{t.name}</span>
                    <StateTag state={verdicts.get(t.id)!.state} />
                  </a>
                  <WikiLink task={t} />
                </div>
              ))}
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2>トレーダーのLLと信頼度</h2>
        <table>
          <thead>
            <tr>
              <th scope="col">トレーダー</th>
              <th scope="col">現在</th>
              <th scope="col">必要</th>
              <th scope="col">LL4の条件</th>
            </tr>
          </thead>
          <tbody>
            {view.traders.map((t) => (
              <tr key={t.id} className={t.ll >= t.need ? 'met' : ''}>
                <th scope="row">{t.name}</th>
                <td>LL{t.ll}</td>
                <td>LL{t.need}</td>
                <td>
                  Lv{t.player}・信頼度{t.rep}
                </td>
              </tr>
            ))}
            <tr className={view.karma.now >= view.karma.need ? 'met' : ''}>
              <th scope="row">Fence</th>
              <td>{view.karma.now.toFixed(2)}</td>
              <td>+{view.karma.need.toFixed(2)}</td>
              <td>Scavカルマ</td>
            </tr>
          </tbody>
        </table>
        <button type="button" onClick={() => go('settings/profile')}>
          プレイヤー情報を編集する
        </button>
      </section>
      <section>
        <h2>
          納品するアイテム{' '}
          <small>
            {have} / {view.items.length}
          </small>
        </h2>
        <p className="note">
          レイド内で入手したアイテムだけが対象です。すべて保管するには95マス必要です。
        </p>
        <label className="inline">
          <input
            type="checkbox"
            checked={missing}
            onChange={(e) =>
              setView({
                tasks: { ...kept.tasks, missing: e.target.checked },
              })
            }
          />
          未入手のアイテムだけを表示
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
        条件はwikiwiki.jpの記載に合わせています。取得したデータでは、選択制のタスクが「Chemical
        - Part 3」と表記されています。
        {map && view.collector.wiki && (
          <>
            {' '}
            <a href={view.collector.wiki} target="_blank" rel="noreferrer">
              wikiwiki.jpのCollector
            </a>
          </>
        )}
      </p>
    </div>
  );
}
