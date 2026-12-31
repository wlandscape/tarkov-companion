import { ArrowLeft, ExternalLink } from 'lucide-react';
import { useApp } from '../context';
import { progressOf } from '../logic/progress';
import { GoalLine } from '../raid/GoalLine';
import type { Task } from '../types';
import { Segmented, StateTag, TraderTag, useTrader } from '../ui/parts';
import { go } from '../ui/route';

export function TaskDetail({ task }: { task: Task }) {
  const app = useApp();
  const { book, verdicts, catalog, index, state, kappa, traders } = app;
  const trader = useTrader(task.trader);
  const verdict = verdicts.get(task.id)!,
    { status, chosen } = progressOf(book, task.id);
  const next = catalog.tasks.filter((t) =>
      t.before.some((b) => b.task === task.id),
    ),
    before = task.before.flatMap(({ task: id }) => index.get(id) ?? []),
    rivals = task.failsWith.flatMap((id) => index.get(id) ?? []);
  const maps = catalog.maps.filter((m) =>
    task.goals.some((g) => g.maps.includes(m.id)),
  );
  const manual = book.manual.filter((m) => m.taskId === task.id);
  const holders = state.friends.flatMap((m) => {
    const p = progressOf(m.book, task.id);
    return p.status === 'open' && !p.chosen
      ? []
      : [{ name: m.name, text: p.status === 'done' ? '完了' : '受注中' }];
  });
  function start(mapId: string) {
    app.openMap(mapId);
    if (!chosen && status !== 'done') app.choose([task], true);
    app.turn('plan');
    go('raid');
  }
  const links = (list: Task[]) => (
    <ul className="links">
      {list.map((t) => (
        <li key={t.id}>
          <a href={'#/tasks/' + t.id}>
            <TraderTag id={t.trader} />
            <span className="grow">{t.name}</span>
            <StateTag state={verdicts.get(t.id)!.state} />
          </a>
        </li>
      ))}
    </ul>
  );
  return (
    <article className="task-page">
      <a className="back" href="#/tasks">
        <ArrowLeft />
        一覧
      </a>
      <header>
        <TraderTag id={task.trader} />
        <div className="grow">
          <h1>{task.name}</h1>
          <p className="note">
            {trader.name}
            {task.level > 0 && '、レベル ' + task.level + ' から'}
            {task.faction !== 'Any' && '、' + task.faction + ' だけ'}
            {kappa.has(task.id) && '、Kappa に必要'}
          </p>
        </div>
      </header>
      <Segmented
        label="状態"
        value={status}
        options={[
          ['open', '未着手'],
          ['active', '受注中'],
          ['done', '完了'],
        ]}
        change={(s) => app.setStatus(task, s)}
      />
      {verdict.state === 'locked' && (
        <section className="why-locked">
          <h2>受けるまでに必要なこと</h2>
          <ul>
            {verdict.reasons.map((r, i) => (
              <li key={i}>
                {r.task ? <a href={'#/tasks/' + r.task}>{r.text}</a> : r.text}
              </li>
            ))}
          </ul>
          {verdict.estimate && (
            <p className="note">
              LL1 の件数は推定です。ゲーム内の表示を優先してください。
            </p>
          )}
        </section>
      )}
      {maps.length > 0 && status !== 'done' && (
        <section>
          <h2>レイドに入れる</h2>
          <div className="row">
            {maps.map((m) => (
              <button type="button" key={m.id} onClick={() => start(m.id)}>
                {m.name}
              </button>
            ))}
          </div>
        </section>
      )}
      <section>
        <h2>目標と必要な物</h2>
        <ul className="goals">
          {task.goals.map((g) => (
            <GoalLine key={g.id} task={task} goal={g} needs />
          ))}
        </ul>
        {manual.length > 0 && (
          <>
            <h3>手動で足した地点</h3>
            <ul className="links">
              {manual.map((m) => (
                <li key={m.at} className="item">
                  <button
                    type="button"
                    className="plain grow"
                    onClick={() => {
                      app.openMap(m.mapId);
                      app.show(m);
                      go('raid');
                    }}
                  >
                    {catalog.maps.find((x) => x.id === m.mapId)?.name}、
                    {m.certainty}、出典: {m.source}
                  </button>
                  <button
                    type="button"
                    className="quiet"
                    onClick={() =>
                      app.change(
                        (b) => ({
                          ...b,
                          manual: b.manual.filter((x) => x.at !== m.at),
                        }),
                        '地点を消しました。',
                        (b) =>
                          b.manual.some((x) => x.at === m.at)
                            ? b
                            : { ...b, manual: [...b.manual, m] },
                      )
                    }
                  >
                    消す
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <button
          type="button"
          className="link"
          onClick={() => {
            if (maps[0] && !maps.some((m) => m === app.map))
              app.openMap(maps[0].id);
            app.setTool({ kind: 'spot', task: task.id });
            app.turn('map');
            go('raid');
          }}
        >
          データにない地点を地図で足す
        </button>
      </section>
      {holders.length > 0 && (
        <section>
          <h2>仲間の状況</h2>
          <ul>
            {holders.map((h) => (
              <li key={h.name}>
                {h.name}: {h.text}
              </li>
            ))}
          </ul>
        </section>
      )}
      {rivals.length > 0 && (
        <section className="caution">
          <h2>どれか 1 つだけ終えられるタスク</h2>
          <p>次のタスクを完了すると、このタスクは失敗します。</p>
          {links(rivals)}
        </section>
      )}
      {before.length > 0 && (
        <section>
          <h2>前のタスク</h2>
          {links(before)}
        </section>
      )}
      {next.length > 0 && (
        <section>
          <h2>終えると進むタスク</h2>
          {links(next)}
        </section>
      )}
      <section>
        <h2>報酬の目安</h2>
        <p>
          経験値 {task.xp.toLocaleString('ja-JP')}
          {task.standing.map(
            (s) =>
              '、' +
              (traders.get(s.trader)?.name ?? '') +
              ' の評判 ' +
              (s.value > 0 ? '+' : '') +
              s.value,
          )}
        </p>
      </section>
      <p className="sources">
        {task.wiki && (
          <a href={task.wiki} target="_blank" rel="noreferrer">
            wikiwiki.jp で確認
            <ExternalLink />
          </a>
        )}
        {task.wikiEn && (
          <a href={task.wikiEn} target="_blank" rel="noreferrer">
            英語 Wiki
            <ExternalLink />
          </a>
        )}
      </p>
    </article>
  );
}
