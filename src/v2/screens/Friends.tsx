import { Copy } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { roomList, rpc, type Room } from '../../repositories/room';
import { markerColorOptions, markerColors } from '../../types/domain';
import { fresh, type Member } from '../../types/raid';
import { useApp } from '../context';
import { stillShared } from '../data/store';
import { rankMaps } from '../logic/plan';
import { progressOf } from '../logic/progress';
import { Dialog, TraderTag } from '../ui/parts';
import { go } from '../ui/route';
import { useNow } from '../ui/useNow';

export function Friends() {
  const { remote, runtime, account } = useApp();
  const connected = 'connection' in runtime && account;
  return (
    <section className="page">
      <h1 className="hidden-text">仲間</h1>
      {remote ? (
        <InRoom />
      ) : (
        <p>
          ルームに参加すると、追加したタスクと進捗、共有したピンとルートを仲間と確認できます。
        </p>
      )}
      {connected ? (
        <RoomAccess />
      ) : (
        <p className="note">
          この環境には共有サーバーの設定がないため、記録はこのブラウザだけに保存されます。
        </p>
      )}
    </section>
  );
}

function InRoom() {
  const app = useApp();
  const { remote, state, book, change, catalog, verdicts, openMap, notify } =
    app;
  const shared = useMemo(
    () =>
      rankMaps(catalog, verdicts, book, state.friends)
        .filter((m) => m.friends && m.active + m.ready)
        .sort((a, b) => b.friends - a.friends || b.active - a.active)
        .slice(0, 5),
    [catalog, verdicts, book, state.friends],
  );
  return (
    <>
      <section>
        <h2>{remote!.room.name}</h2>
        <div className="row">
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(remote!.room.invite);
                notify(
                  '招待コードをコピーしました。参加する人だけに伝えてください。',
                );
              } catch {
                notify(
                  'コピーできませんでした。下の招待コードを選択してコピーしてください。',
                );
              }
            }}
          >
            <Copy />
            招待コードをコピーする
          </button>
          <input
            readOnly
            aria-label="招待コード"
            value={remote!.room.invite}
            onFocus={(e) => e.target.select()}
          />
        </div>
        <label className="inline">
          <input
            type="checkbox"
            checked={book.planShared}
            onChange={(e) => {
              const planShared = e.target.checked;
              change((b) => ({ ...b, planShared }));
            }}
          />
          自分の計画（マップ、脱出地点、持ち物、追加した地点）を仲間と共有する
        </label>
        <p className="note">
          タスクの進捗は、同じルームの仲間に常に表示されます。ピンとルートは、共有を選んだものだけが表示されます。
        </p>
      </section>
      <section>
        <h2>一緒に進めやすいマップ</h2>
        {shared.length ? (
          <ul className="links">
            {shared.map((m) => (
              <li key={m.map.id}>
                <button
                  type="button"
                  onClick={() => {
                    openMap(m.map.id);
                    go('raid');
                  }}
                >
                  <strong className="grow">{m.map.name}</strong>
                  <span>
                    自分{m.active + m.ready}件・仲間{m.friends}人
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="note">
            仲間がタスクを受注中にするか、レイドに追加すると、共通するマップが表示されます。
          </p>
        )}
      </section>
      <section>
        <h2>メンバー</h2>
        {!state.friends.length && (
          <p className="note">
            ほかのメンバーはいません。招待コードを伝えて招待してください。
          </p>
        )}
        {state.friends.map((m) => (
          <Friend key={m.userId} member={m} />
        ))}
      </section>
    </>
  );
}

function Friend({ member }: { member: Member }) {
  const { catalog, openMap, show } = useApp();
  const now = useNow(5000);
  const { book, fix } = member;
  const name = (id: string) =>
    catalog.maps.find((m) => m.id === id)?.name ?? '不明なマップ';
  const of = (test: (p: ReturnType<typeof progressOf>) => boolean) =>
    catalog.tasks.filter((t) => test(progressOf(book, t.id)));
  const chosen = of((p) => p.chosen && p.status !== 'done'),
    active = of((p) => p.status === 'active' && !p.chosen);
  const list = (tasks: typeof chosen) => (
    <ul className="links">
      {tasks.map((t) => (
        <li key={t.id}>
          <a href={'#/tasks/' + t.id}>
            <TraderTag id={t.trader} />
            <span className="grow">{t.name}</span>
          </a>
        </li>
      ))}
    </ul>
  );
  return (
    <article className="friend">
      <h3>
        <span
          className="swatch"
          style={{ background: markerColors[member.color].hex }}
        />
        {member.name}
        <small>{member.online ? '接続中' : '離席中'}</small>
      </h3>
      {fix && fresh(fix, now) && (
        <button
          type="button"
          onClick={() => {
            openMap(fix.mapId);
            show(fix);
            go('raid');
          }}
        >
          {name(fix.mapId)}での位置を見る
        </button>
      )}
      {book.planShared && book.raidMap && (
        <p>
          {name(book.raidMap)}
          {book.start && 'でレイド中'}・脱出：{book.exit || '未定'}
        </p>
      )}
      {chosen.length > 0 && (
        <>
          <h4>次のレイドで進めるタスク</h4>
          {list(chosen)}
        </>
      )}
      {active.length > 0 && (
        <details>
          <summary>受注中のタスク{active.length}件</summary>
          {list(active)}
        </details>
      )}
      {book.planShared && book.checklist.length > 0 && (
        <details>
          <summary>
            持ち物 {book.checklist.filter((c) => c.done).length} /{' '}
            {book.checklist.length}
          </summary>
          <ul>
            {book.checklist.map((c) => (
              <li key={c.name}>
                {c.name}
                {c.done && '（準備済み）'}
              </li>
            ))}
          </ul>
        </details>
      )}
    </article>
  );
}

/** Rooms are always opened by a press; the app never switches by itself. */
function RoomAccess() {
  const app = useApp();
  const { runtime, account, remote, openRoom, state, store, setPrefs } = app;
  const client = 'connection' in runtime ? runtime.connection.client : null;
  const [rooms, list] = useState<Room[]>([]),
    [error, fail] = useState(''),
    [busy, wait] = useState(false),
    [leaving, leave] = useState(false);
  useEffect(() => {
    if (!client) return;
    let active = true;
    void client
      .from('rooms')
      .select('id,name,invite')
      .then(({ data, error }) => {
        if (!active) return;
        const found = roomList.safeParse(data);
        if (error || !found.success)
          fail('ルームの一覧を取得できません。通信状況を確認してください。');
        else list(found.data);
      });
    return () => {
      active = false;
    };
  }, [client]);
  if (!client || !account) return null;

  async function enter(room: Room | null) {
    if (state.pending) {
      fail(
        '保存していない変更があります。保存が完了してから切り替えてください。',
      );
      return;
    }
    if (!(await store.leave())) {
      fail(stillShared);
      return;
    }
    if (room) setPrefs({ room: { id: room.id, name: room.name } });
    openRoom(room && { client: client!, userId: account!.userId, room });
  }
  async function act(fn: () => Promise<void>) {
    wait(true);
    fail('');
    try {
      await fn();
    } catch (e) {
      fail(
        e instanceof Error && e.message.includes('approval required')
          ? 'このアカウントの利用には管理者の承認が必要です。'
          : '操作を完了できませんでした。招待コードと通信状況を確認してください。',
      );
    } finally {
      wait(false);
    }
  }
  const submit =
    (kind: 'create' | 'join' | 'profile') =>
    (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      const text = (name: string) => String(f.get(name) ?? '').trim();
      void act(async () => {
        const id = await rpc(client, 'enter_room', {
          p_name: text('name'),
          p_color: text('color'),
          p_title: kind === 'create' ? text('room') : '',
          p_invite:
            kind === 'join'
              ? text('code')
              : kind === 'profile'
                ? remote!.room.invite
                : null,
        });
        if (kind === 'profile') {
          await store.refresh();
          app.notify('表示名と色を変更しました。');
          return;
        }
        const { data } = await client
          .from('rooms')
          .select('id,name,invite')
          .eq('id', id);
        const room = roomList.parse(data)[0];
        if (!room) throw Error('room');
        await enter(room);
      });
    };
  const who = (
    <div className="fields">
      <label>
        表示名
        <input
          name="name"
          required
          maxLength={32}
          pattern=".*\S.*"
          key={state.name}
          defaultValue={remote ? state.name : ''}
        />
      </label>
      <label>
        色
        <select name="color" key={state.color} defaultValue={state.color}>
          {markerColorOptions.map((c) => (
            <option key={c} value={c}>
              {markerColors[c].name}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {rooms.length > 0 && (
        <section>
          <h2>参加しているルーム</h2>
          <ul className="links">
            {rooms.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  disabled={busy || r.id === remote?.room.id}
                  onClick={() => void enter(r)}
                >
                  <span className="grow">{r.name}</span>
                  <span>{r.id === remote?.room.id ? '表示中' : '開く'}</span>
                </button>
              </li>
            ))}
          </ul>
          {remote && (
            <button type="button" onClick={() => void enter(null)}>
              ブラウザの記録に戻る
            </button>
          )}
          <p className="note">
            ブラウザの記録とルームの記録は別々に保存されます。
          </p>
        </section>
      )}
      <div className="forms">
        <form onSubmit={submit('join')}>
          <h2>招待コードで参加</h2>
          {who}
          <label>
            招待コード
            <input name="code" required autoComplete="off" />
          </label>
          <button className="primary" disabled={busy}>
            参加する
          </button>
        </form>
        <form onSubmit={submit('create')}>
          <h2>ルームを作成</h2>
          {who}
          <label>
            ルーム名
            <input name="room" required maxLength={50} pattern=".*\S.*" />
          </label>
          <button disabled={busy}>作成する</button>
        </form>
        {remote && (
          <form onSubmit={submit('profile')}>
            <h2>このルームでの表示</h2>
            {who}
            <button disabled={busy}>変更する</button>
          </form>
        )}
      </div>
      {remote && (
        <section>
          <h2>ルームからの退出</h2>
          <p className="note">
            このルームに保存した自分の記録は、PvPとPvEの両方とも削除されます。
          </p>
          <button
            type="button"
            className="danger"
            disabled={busy}
            onClick={() => leave(true)}
          >
            退出して記録を削除する
          </button>
          {leaving && (
            <Dialog title="ルームから退出しますか？" close={() => leave(false)}>
              <p>
                「{remote.room.name}
                」にある自分の進捗、ピン、ルートを削除します。削除した記録は元に戻せません。
              </p>
              <div className="dialog-foot">
                <button type="button" onClick={() => leave(false)}>
                  やめる
                </button>
                <button
                  type="button"
                  className="danger"
                  disabled={busy}
                  onClick={() =>
                    void act(async () => {
                      await rpc(client, 'leave_room', {
                        p_room: remote.room.id,
                      });
                      setPrefs({ room: null });
                      openRoom(null);
                    })
                  }
                >
                  退出して削除する
                </button>
              </div>
            </Dialog>
          )}
        </section>
      )}
    </>
  );
}
