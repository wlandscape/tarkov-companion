import { ArrowLeft, ExternalLink } from 'lucide-react';
import { useApp } from '../context';
import { progressOf } from '../logic/progress';
import { Shots } from '../pictures/Shots';
import { WikiShots } from '../pictures/WikiShots';
import { Sketches, sketchesOf } from '../pictures/Sketches';
import { GoalLine } from '../raid/GoalLine';
import { useRemove } from '../raid/useRemove';
import type { Task } from '../types';
import {
  Code,
  PictureLink,
  Segmented,
  StateTag,
  TraderTag,
  Who,
} from '../ui/parts';
import { standOf, standText } from '../room/crew';
import { go } from '../ui/route';

export function TaskDetail({ task }: { task: Task }) {
  const app = useApp(),
    remove = useRemove();
  const { book, verdicts, catalog, index, state, kappa, traders } = app;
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
  /** In a room without accounts, everybody is listed with what they show. */
  const { crew } = app;
  const holders = (crew.length ? [] : state.friends).flatMap((m) => {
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
        <p className="about">
          <TraderTag id={task.trader} />
          {task.level > 0 && <span>レベル{task.level}以上</span>}
          {task.faction !== 'Any' && <span>{task.faction}限定</span>}
          {kappa.has(task.id) && <span>Kappaに必要</span>}
        </p>
        <h1>
          <Code task={task} />
          {task.name}
        </h1>
        <p className="sources">
          {task.wiki && (
            <a href={task.wiki} target="_blank" rel="noreferrer">
              wikiwiki.jpで開く
              <ExternalLink />
            </a>
          )}
          {task.wikiEn && (
            <a href={task.wikiEn} target="_blank" rel="noreferrer">
              英語版Wikiで開く
              <ExternalLink />
            </a>
          )}
        </p>
      </header>
      <Segmented
        label="状態"
        value={status}
        options={[
          ['open', '未受注'],
          ['active', '受注中'],
          ['done', '完了'],
        ]}
        change={(s) => app.setStatus(task, s)}
      />
      {verdict.state === 'locked' && (
        <section className="why-locked">
          <h2>受注条件</h2>
          <ul>
            {verdict.reasons.map((r, i) => (
              <li key={i}>
                {r.task ? <a href={'#/tasks/' + r.task}>{r.text}</a> : r.text}
              </li>
            ))}
          </ul>
          {verdict.estimate && (
            <p className="note">
              LL1の件数は推定です。ゲーム内の表示を優先してください。
            </p>
          )}
        </section>
      )}
      {maps.length > 0 && status !== 'done' && (
        <section>
          <h2>レイドに追加する</h2>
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
        <h2>目標と必要なアイテム</h2>
        <ul className="goals">
          {task.goals.map((g) => (
            <GoalLine key={g.id} task={task} goal={g} needs everywhere />
          ))}
        </ul>
        <Sketches
          maps
          places={sketchesOf(task, app.codes.get(task.id)!, maps)}
        />
        <WikiShots task={task} />
        <PictureLink task={task} />
        <Shots on={app.codes.get(task.id)!} name={task.name} />
        {task.goals.some((g) => g.fixed) && (
          <p className="note">
            元のデータに誤りがあるため、鍵やマップを英語版Wikiに合わせて修正しています。
          </p>
        )}
        {manual.length > 0 && (
          <>
            <h3>手動で追加した地点</h3>
            <ul className="links">
              {manual.map((m) => (
                <li key={m.at} className="item">
                  <button
                    type="button"
                    className="plain grow"
                    onClick={() => {
                      app.openMap(m.mapId);
                      app.pick(task.id);
                      app.show(m, 'task');
                    }}
                  >
                    {catalog.maps.find((x) => x.id === m.mapId)?.name}、
                    {m.certainty}、出典：{m.source}
                  </button>
                  <button
                    type="button"
                    className="quiet"
                    onClick={() => remove.manual(m.at)}
                  >
                    削除する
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
          データにない地点を地図で追加する
        </button>
      </section>
      {crew.length > 0 && (
        <section>
          <h2>仲間の状況</h2>
          <ul>
            {crew.map((c) => {
              const stand = standOf(c, task.id);
              return (
                <li key={c.id} className={'stand-' + stand}>
                  <Who name={c.name} /> {standText[stand]}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {holders.length > 0 && (
        <section>
          <h2>仲間の状況</h2>
          <ul>
            {holders.map((h) => (
              <li key={h.name}>
                {h.name}：{h.text}
              </li>
            ))}
          </ul>
        </section>
      )}
      {rivals.length > 0 && (
        <section className="caution">
          <h2>同時に完了できないタスク</h2>
          <p>次のタスクを完了すると、このタスクは失敗します。</p>
          {links(rivals)}
        </section>
      )}
      {before.length > 0 && (
        <section>
          <h2>前提タスク</h2>
          {links(before)}
        </section>
      )}
      {next.length > 0 && (
        <section>
          <h2>完了すると解放されるタスク</h2>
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
              'の信頼度' +
              (s.value > 0 ? '+' : '') +
              s.value,
          )}
        </p>
      </section>
    </article>
  );
}
