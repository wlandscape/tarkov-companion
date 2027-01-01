import { X } from 'lucide-react';
import { useRef, useState } from 'react';
import { cleanName, nameLength } from '../data/useSite';
import { progressOf } from '../logic/progress';
import { mateLimit, named, planPath } from '../logic/team';
import { bundleFor, exitSubject, pack, placeSubject } from '../pictures/list';
import { termsOf, type Task } from '../types';
import { copy } from '../ui/copy';
import { Dialog } from '../ui/parts';
import { useApp } from '../context';
import { useExit } from './choice';
import { choiceText, useChoices } from './things';

/** The plans of the whole group as one text and link, to paste into a chat. */
export function Share({ close }: { close: () => void }) {
  const { map, mode, catalog, planned, codes, book, name, setName } = useApp();
  const { mates, team: group, setPrefs, room, shots } = useApp();
  const exit = useExit(),
    choices = useChoices();
  const text = useRef<HTMLTextAreaElement>(null),
    [note, say] = useState(''),
    [at] = useState(() => Math.floor(Date.now() / 1000));
  if (!map) return null;
  const team = named(group);
  const tasks = (fits: (t: Task) => unknown) =>
    catalog.tasks.filter((t) => planned.has(t.id) && fits(t));
  const needs = (t: Task, who: string) => mates.needs.get(t.id)?.includes(who);
  const people = [
    { name, at, tasks: tasks((t) => progressOf(book, t.id).chosen) },
    ...mates.names.flatMap((n) => {
      // Somebody who only goes to a place has no tasks to pass on.
      const plan = team.find((m) => m.name === n)?.plans[map.id];
      return plan
        ? [{ name: n, at: plan.at, tasks: tasks((t) => needs(t, n)) }]
        : [];
    }),
  ];
  const loose = tasks((t) => needs(t, ''));
  if (loose.length) people.push({ name: '', at: 0, tasks: loose });
  const { bundle, left } = bundleFor(shots, [
    ...tasks(() => true).map((t) => codes.get(t.id)!),
    ...choices.map((c) => placeSubject(c.id)),
    ...(exit ? [exitSubject(map.key, exit.title)] : []),
  ]);
  const link =
    location.origin +
    location.pathname +
    '#/' +
    planPath(
      mode,
      map,
      exit?.title ?? '',
      people.map((p) => ({
        ...p,
        codes: p.tasks.map((t) => codes.get(t.id)!),
      })),
      choices.map((c) => c.id),
      bundle.sheet || bundle.pictures.length ? pack(bundle) : '',
    );
  const lines = [
    map.name + '（' + (mode === 'pve' ? 'PvE' : 'PvP') + '）',
    ...(exit
      ? [
          '脱出地点：' +
            exit.title +
            (termsOf(exit) && '（' + termsOf(exit) + '）'),
        ]
      : []),
    ...(choices.length ? ['回る地点：' + choiceText(choices)] : []),
    ...people.flatMap((p) => [
      '【' + (p.name || '担当なし') + '】' + (p.tasks.length ? '' : 'なし'),
      ...p.tasks.map((t) => codes.get(t.id) + ' ' + t.name),
    ]),
    link,
  ];
  return (
    <Dialog title="仲間に共有する" close={close}>
      {room.possible && (
        <p className="row">
          <span className="grow">
            ルームを使うと、変更した内容も自動で仲間に表示されます。
          </span>
          <a className="button" href="#/friends">
            ルームを使う
          </a>
        </p>
      )}
      <label className="name-field">
        自分の名前
        <input
          maxLength={nameLength}
          placeholder="例：momo"
          autoComplete="off"
          defaultValue={name}
          onChange={(e) => setName(cleanName(e.target.value))}
        />
        <small>仲間の画面に表示される名前です（{nameLength}文字まで）。</small>
      </label>
      {team.some((m) => m.name === name) && (
        <p role="alert">
          同じ名前の仲間がいます。見分けられるように、別の名前にしてください。
        </p>
      )}
      {name ? (
        <>
          <p>
            次の文章をチャットなどに貼り付けてください。仲間がリンクを開くと、同じタスク、地点、脱出地点を地図に表示できます。
          </p>
          <textarea
            ref={text}
            className="plan-text"
            aria-label="共有する文章"
            readOnly
            rows={Math.min(12, lines.length + 1)}
            value={lines.join('\n')}
            onFocus={(e) => e.currentTarget.select()}
          />
          {left > 0 && (
            <p className="note">
              リンクが長くなるため、画像{left}
              枚は含まれません。「設定」の「場所の画像」から、画像だけのリンクを送れます。
            </p>
          )}
        </>
      ) : (
        <p className="note">名前を入力すると、共有する文章を作成します。</p>
      )}
      <section className="mates">
        <h3>
          仲間
          <span>
            {team.length}/{mateLimit}人
          </span>
        </h3>
        {team.length > 0 && (
          <ul>
            {team.map((m) => (
              <li key={m.name}>
                <b className="grow">{m.name}</b>
                <span className="note">
                  {m.plans[map.id]
                    ? 'このマップのタスク：' +
                      m.plans[map.id]!.tasks.length +
                      '件'
                    : 'このマップの計画はありません'}
                </span>
                <button
                  type="button"
                  className="quiet square"
                  aria-label={m.name + 'を仲間から外す'}
                  title="仲間から外す"
                  onClick={() =>
                    setPrefs((now) => ({
                      team: now.team.filter((x) => x.name !== m.name),
                    }))
                  }
                >
                  <X />
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="note">
          仲間から届いたリンクを開くと、その人がここに追加されます。届いた計画を追加したあとにもう一度共有すると、全員分を1つのリンクにまとめられます。
        </p>
      </section>
      <p className="note">
        リンクに含まれるのは、ゲームモード、マップ、脱出地点、追加した地点と鍵、画像のリンク、名前、タスク、作成時刻です。進捗や現在地は含まれません。内容を変更したときは、もう一度共有してください。
      </p>
      <div className="dialog-foot">
        <span className="grow" role="status">
          {note}
        </span>
        <button type="button" onClick={close}>
          閉じる
        </button>
        <button
          type="button"
          className="primary"
          disabled={!name}
          onClick={() => {
            const box = text.current!;
            void copy(box.value).then((done) => {
              if (!done) box.select();
              say(
                done
                  ? 'コピーしました。'
                  : 'コピーできませんでした。選択した文章をコピーしてください。',
              );
            });
          }}
        >
          コピーする
        </button>
      </div>
    </Dialog>
  );
}
