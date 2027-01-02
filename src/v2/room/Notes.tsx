import { useState } from 'react';
import { useApp } from '../context';
import { apart } from '../logic/plan';
import { progressOf } from '../logic/progress';
import { Who } from '../ui/parts';
import { standIn } from './crew';

/** Accepted tasks are only sent if the player wants that. Whoever does not
 *  know this keeps waiting for the others to see them, so it is asked once,
 *  wherever tasks are accepted. */
export function AskHeld() {
  const { live, crew, book, catalog, room, notify } = useApp();
  if (!crew.length || live.held || live.asked) return null;
  const n = catalog.tasks.filter(
    (t) => standIn(progressOf(book, t.id)) === 'active',
  ).length;
  if (!n) return null;
  const { self } = live;
  return (
    <section className="setup ask" aria-label="受注中のタスクの共有">
      <p>受注中のタスク{n}件は、仲間に表示されていません。</p>
      <div className="row">
        <button
          type="button"
          onClick={() => {
            room.showHeld(true);
            notify('受注中のタスクを仲間にも表示しました。', () =>
              room.showHeld(false, self),
            );
          }}
        >
          仲間にも表示する
        </button>
        <button
          type="button"
          className="quiet"
          onClick={() => {
            room.showHeld(false);
            notify(
              '受注中のタスクは、仲間に表示しません。「仲間」の画面で変更できます。',
            );
          }}
        >
          表示しない
        </button>
      </div>
    </section>
  );
}

export const modeName = (mode: 'regular' | 'pve') =>
  mode === 'pve' ? 'PvE' : 'PvP';

/** The tasks of the two modes are different ones, so nothing is in common. */
export function OtherMode() {
  const { live, mode, setMode } = useApp();
  const names = live.people
    .filter((p) => p.online && p.person.mode !== mode)
    .map((p) => p.person.name);
  if (!names.length) return null;
  const other = mode === 'pve' ? 'regular' : 'pve';
  return (
    <section className="setup ask" aria-label="別のモードの仲間">
      <p>
        {names.join('、')}は{modeName(other)}
        を表示しています。同じモードにすると、互いのタスクが表示されます。
      </p>
      <div className="row">
        <button type="button" onClick={() => setMode(other)}>
          {modeName(other)}に切り替える
        </button>
      </div>
    </section>
  );
}

/** Says where the tasks of the others are, if they are not on this map. */
export function Elsewhere() {
  const { crew, map, catalog, openMap } = useApp();
  const [all, more] = useState(false);
  if (!map) return null;
  const on = (id: string) =>
    crew.map((c) => ({
      name: c.name,
      tasks: c.mate.plans[id]?.tasks ?? [],
    }));
  const here = new Set(on(map.id).flatMap((c) => c.tasks));
  const maps = apart(catalog.maps)
    .filter((m) => m !== map)
    .map((m) => {
      const added = on(m.id)
        .map((c) => ({ ...c, tasks: c.tasks.filter((id) => !here.has(id)) }))
        .filter((c) => c.tasks.length);
      return {
        map: m,
        names: added.map((c) => c.name),
        tasks: new Set(added.flatMap((c) => c.tasks)).size,
      };
    })
    .filter((m) => m.tasks)
    .sort((a, b) => b.tasks - a.tasks);
  if (!maps.length) return null;
  const few = all || maps.length < 6 ? maps : maps.slice(0, 4);
  return (
    <section className="setup ask" aria-label="ほかのマップの仲間のタスク">
      <p>仲間がほかのマップに追加したタスクがあります。</p>
      <div className="row">
        {few.map(({ map: m, names, tasks }) => (
          <button key={m.id} type="button" onClick={() => openMap(m.id)}>
            {names.map((n) => (
              <Who key={n} name={n} bare />
            ))}
            {m.name} {tasks}件
          </button>
        ))}
        {few.length < maps.length && (
          <button type="button" className="quiet" onClick={() => more(true)}>
            残り{maps.length - few.length}マップを表示する
          </button>
        )}
      </div>
    </section>
  );
}

/** Everybody may have made a room, and then each waits in an empty one. */
export function Alone() {
  const { live } = useApp();
  if (!live.live || live.people.length) return null;
  return (
    <section className="setup ask" aria-label="ルームの参加者">
      <p>
        ルームにいるのは自分だけです。仲間が同じ招待リンクから参加すると、互いのタスクが表示されます。
      </p>
      <div className="row">
        <a className="button" href="#/friends">
          招待リンクを表示する
        </a>
      </div>
    </section>
  );
}

/** Who gets to see what is in the raid. In a room nothing has to be sent. */
export function Reach() {
  const { live, crew } = useApp();
  const online = crew.filter((c) => c.online).map((c) => c.name);
  const others = live.people.some((p) => p.online);
  return (
    <p className="note grow">
      {!live.live
        ? 'ルームに接続していません。追加したタスクと地点は、つながると仲間に表示されます。'
        : online.length
          ? '追加したタスクと地点は、' +
            online.join('、') +
            'の画面にも表示されます。'
          : '追加したタスクと地点は、' +
            (others ? '同じモードの' : '') +
            '仲間が接続すると表示されます。'}
    </p>
  );
}
