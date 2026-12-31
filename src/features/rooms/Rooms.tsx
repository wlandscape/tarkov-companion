import { useState, useEffect } from 'react';
import type { Runtime } from '../../app/runtime';
import { ConnectionBadge } from '../../app/ConnectionBadge';
import { roomList, rpc, type Remote, type Room } from '../../repositories/room';
import { markerColorOptions, markerColors } from '../../types/domain';

export function Rooms({
  runtime,
  user,
  remote,
  switchTo,
}: {
  runtime: Runtime;
  user?: string;
  remote: Remote | null;
  switchTo: (r: Remote | null) => void;
}) {
  const client = 'connection' in runtime ? runtime.connection.client : null;
  const [rooms, list] = useState<Room[]>([]);
  const [copyStatus, inform] = useState('');
  const [err, fail] = useState(''),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!client || !user) return;
    let active = true;
    void client
      .from('rooms')
      .select('id,name,invite')
      .then(({ data, error }) => {
        if (!active) return;
        if (error)
          fail('ルームを取得できません。DB の適用と接続を確認してください。');
        else list(roomList.parse(data));
      });
    return () => {
      active = false;
    };
  }, [client, user]);
  if (!client || !user)
    return (
      <p>
        {'error' in runtime
          ? runtime.error
          : '共有には .env.local に Supabase の設定が必要です。'}
      </p>
    );
  const act = async (fn: () => Promise<void>) => {
    setBusy(true);
    fail('');
    try {
      await fn();
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.includes('approval required')
      ) {
        fail('このアカウントの利用には管理者の承認が必要です。');
        return;
      }
      fail(
        '操作できません。認証、招待コード、接続、DB 設定を確認してください。',
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="stack">
      <ConnectionBadge runtime={runtime} />
      {err && <p role="alert">{err}</p>}
      <p>
        端末と各ルームのデータは独立しています。進捗は同室の仲間に表示されます。
      </p>
      {rooms.map((room) => (
        <button
          key={room.id}
          disabled={busy}
          onClick={() => switchTo({ client, userId: user, room })}
        >
          {room.name} を開く
        </button>
      ))}
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const code = String(f.get('code')).trim(),
            name = String(f.get('room')).trim();
          if (!name && !code) {
            fail('部屋名か招待コードが必要です。');
            return;
          }
          void act(async () => {
            const id = await rpc(client, 'enter_room', {
              p_name: f.get('name'),
              p_color: f.get('color'),
              p_title: name,
              p_invite: code || null,
            });
            const { data } = await client
              .from('rooms')
              .select('id,name,invite')
              .eq('id', id);
            const room = roomList.parse(data)[0];
            if (!room) throw Error();
            switchTo({ client, userId: user, room });
          });
        }}
      >
        <h3>作成・参加・プロフィール変更</h3>
        <div className="row">
          <input placeholder="表示名" name="name" maxLength={32} required />
          <select aria-label="色" name="color">
            {markerColorOptions.map((k) => (
              <option key={k} value={k}>
                {markerColors[k].name}
              </option>
            ))}
          </select>
        </div>
        <input name="room" placeholder="新規ルーム名" maxLength={50} />
        <input
          name="code"
          placeholder="参加・名前変更は招待コードを入力（優先）"
        />
        <button disabled={busy} className="primary">
          作成 / コードで参加
        </button>
      </form>
      {remote && (
        <>
          <label>
            招待コード
            <input
              readOnly
              onFocus={(e) => e.target.select()}
              value={remote.room.invite}
            />
          </label>
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(remote.room.invite);
                inform(
                  '招待コードをコピーしました。参加する友人にだけ伝えてください。',
                );
              } catch {
                inform(
                  'コピーできません。上の招待コードを選択して手動でコピーしてください。',
                );
              }
            }}
          >
            招待コードをコピー
          </button>
          {copyStatus && <small role="status">{copyStatus}</small>}
          <button disabled={busy} onClick={() => switchTo(null)}>
            端末のデータに戻る
          </button>
          <button
            className="danger"
            disabled={busy}
            onClick={() => {
              if (
                confirm(
                  '退出するとこの部屋の自分の全モードのデータが削除されます。退出しますか？',
                )
              )
                void act(async () => {
                  await rpc(client, 'leave_room', {
                    p_room: remote.room.id,
                  });
                  switchTo(null);
                });
            }}
          >
            退出して自分のデータを削除
          </button>
        </>
      )}
      <button
        disabled={busy}
        onClick={() =>
          void act(async () => {
            const { error } = await client.auth.signOut({ scope: 'local' });
            if (error) throw error;
            switchTo(null);
          })
        }
      >
        ログアウト
      </button>
    </section>
  );
}
