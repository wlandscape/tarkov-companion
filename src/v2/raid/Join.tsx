import { useState } from 'react';
import { progressOf } from '../logic/progress';
import { joined, mateLimit, named, readPlan, shortId } from '../logic/team';
import { termsOf, type Task } from '../types';
import { Code, Dialog, TraderTag } from '../ui/parts';
import { useApp } from '../context';
import { unpack } from '../pictures/list';
import { go } from '../ui/route';
import { choicesOf, choiceText, choosable, stashId, thingsOn } from './things';

/** Opens a plan that a teammate sent as a link. Nothing changes until agreed. */
export function Join({ parts }: { parts: string[] }) {
  const { catalog, mode, setMode, book, data, choose, change, name } = useApp();
  const { openMap, survey, prefs, setPrefs, shots } = useApp();
  const [leaving, leave] = useState<string[]>([]);
  const close = () => go('raid', true);
  if (!catalog.tasks.length) return null;
  const plan = readPlan(parts, catalog);
  if (!plan)
    return (
      <Dialog title="仲間の計画" close={close}>
        <p>リンクを読み取れません。もう一度送ってもらってください。</p>
      </Dialog>
    );
  if (plan.mode !== mode) {
    const other = plan.mode === 'pve' ? 'PvE' : 'PvP';
    return (
      <Dialog title="仲間の計画" close={close}>
        <p>
          この計画は{other}用です。表示するには、ゲームモードを切り替えます。
        </p>
        <div className="dialog-foot">
          <button type="button" onClick={close}>
            閉じる
          </button>
          <button
            type="button"
            className="primary"
            onClick={() => setMode(plan.mode)}
          >
            {other}に切り替える
          </button>
        </div>
      </Dialog>
    );
  }
  const { map, exit, people, unknown } = plan;
  const bundle = unpack(plan.pictures);
  const wanted = new Set(plan.spots),
    things = thingsOn(map, new Map(), new Set());
  const places = choicesOf(
    map,
    things,
    new Set(
      [
        ...things.filter(choosable).map((t) => t.id),
        ...(map.stashes ?? []).map(stashId),
      ].filter((id) => wanted.has(shortId(id))),
    ),
  );
  const theirs = people.filter((p) => !p.name || p.name !== name),
    others = named(prefs.team).filter(
      (m) => !people.some((p) => p.name === m.name),
    ),
    count =
      theirs.filter((p) => p.name).length + others.length - leaving.length;
  const held = (t: Task) => {
    const p = progressOf(book, t.id);
    return p.status === 'active' || (p.status === 'open' && p.chosen);
  };
  const older = (p: (typeof people)[number]) =>
    !!p.name &&
    (prefs.team.find((m) => m.name === p.name)?.plans[map.id]?.at ?? 0) > p.at;
  return (
    <Dialog title={'仲間の計画：' + map.name} close={close}>
      {exit && (
        <p>
          脱出地点：<b>{exit.title}</b>
          {termsOf(exit) && '（' + termsOf(exit) + '）'}
        </p>
      )}
      {places.length > 0 && (
        <p>
          回る地点：<b>{choiceText(places)}</b>
        </p>
      )}
      {bundle && (
        <p>
          画像：
          <b>
            {[
              bundle.pictures.length && bundle.pictures.length + '枚',
              bundle.sheet && '共有の一覧',
            ]
              .filter(Boolean)
              .join('、')}
          </b>
        </p>
      )}
      {people.map((p) => (
        <section className="group person" key={p.name}>
          <h3>
            {p.name || '担当なし'}
            {!theirs.includes(p) && <small>自分</small>}
            {older(p) && <small>より新しい計画を追加済みです</small>}
          </h3>
          {!theirs.includes(p) && (
            <p className="note">
              自分と同じ名前のため、追加しません。別の人の計画の場合は、どちらかの名前を変更してください。
            </p>
          )}
          {!p.tasks.length && <p className="note">タスクはありません。</p>}
          <ul className="links">
            {p.tasks.map((t) => (
              <li key={t.id}>
                <span className="plan-task">
                  <Code task={t} />
                  <span className="grow">{t.name}</span>
                  {theirs.includes(p) && held(t) && (
                    <span className="guest">自分も対象</span>
                  )}
                  <TraderTag id={t.trader} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {unknown > 0 && (
        <p role="alert">
          {unknown}
          件のタスクが、このブラウザのデータにありません。
          <button
            type="button"
            className="link"
            disabled={data.phase === 'load'}
            onClick={() => void data.refresh()}
          >
            データを更新する
          </button>
        </p>
      )}
      {(count > mateLimit || leaving.length > 0) && (
        <fieldset className="leaving">
          <legend>仲間は{mateLimit}人までです。外す人を選んでください。</legend>
          {others.map((m) => (
            <label className="inline" key={m.name}>
              <input
                type="checkbox"
                checked={leaving.includes(m.name)}
                onChange={(e) =>
                  leave(
                    e.target.checked
                      ? [...leaving, m.name]
                      : leaving.filter((n) => n !== m.name),
                  )
                }
              />
              {m.name}
            </label>
          ))}
        </fieldset>
      )}
      <p className="note">
        受注中または追加済みのタスクは自分のタスクとして、それ以外は仲間のタスクとしてレイドに追加します。仲間のタスクに付けたチェックは、自分の記録には反映されません。
      </p>
      <div className="dialog-foot">
        <button type="button" onClick={close}>
          追加しない
        </button>
        <button
          type="button"
          className="primary"
          disabled={
            (!theirs.length && !places.length && !bundle) || count > mateLimit
          }
          onClick={() => {
            const own = theirs.flatMap((p) => p.tasks).filter(held);
            if (own.length) choose(own, true);
            setPrefs((now) => ({
              team: joined(now.team, map.id, people, name, leaving),
              spots: {
                ...now.spots,
                [map.id]: [
                  ...new Set([
                    ...(now.spots[map.id] ?? []),
                    ...places.map((c) => c.id),
                  ]),
                ],
              },
            }));
            // The exit belongs to the group, but not to a raid somewhere else.
            if (exit && (!book.start || book.raidMap === map.id))
              change((b) => ({
                ...b,
                exit: exit.title,
                raidMap: map.id,
                minutes: b.raidMap === map.id ? b.minutes : map.minutes,
              }));
            if (bundle) shots.take(bundle);
            openMap(map.id);
            survey();
            close();
          }}
        >
          レイドに追加する
        </button>
      </div>
    </Dialog>
  );
}
