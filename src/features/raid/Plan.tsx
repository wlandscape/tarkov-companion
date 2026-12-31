import { useState } from 'react';
import {
  type Member,
  type Book,
  type Update,
  type Spot,
  type Route,
  type Place,
  type Catalog,
  uid,
  fresh,
} from '../../types/raid';
import { markerColors } from '../../types/domain';
import { nearestOrder } from '../map/world';
import { locations, statusText } from '../tasks/TaskPanel';

interface Props {
  book: Book;
  update: Update;
  members: Member[];
  mapId: string;
  catalog: Catalog;
  room: boolean;
}
export function waypoint(s: Spot, floor: string) {
  return {
    x: s.x,
    y: s.y,
    name: s.title.slice(0, 100),
    floor: s.floor || floor,
    mapId: s.mapId,
    reached: false,
    altitude: s.altitude,
  };
}
export function RoutePanel({
  book,
  update,
  mapId,
  members,
  catalog,
  route,
  choose,
  add,
  focus,
  floor,
  room,
}: Props & {
  route?: Route;
  choose: (id: string) => void;
  add: () => void;
  focus: (p: Place) => void;
  floor: string;
}) {
  const points = route?.points ?? [];
  const patch = (p: Partial<Route>) =>
    update({
      ...book,
      routes: book.routes.map((r) => (r === route ? { ...r, ...p } : r)),
    });
  function move(i: number, d: number) {
    const next = [...points];
    next.splice(i + d, 0, ...next.splice(i, 1));
    patch({ points: next });
  }
  function collect() {
    const combined = members.flatMap((m) =>
      catalog.missions
        .filter((t) => m.book.progress[t.id]?.chosen)
        .flatMap((t) =>
          locations(t, m.book)
            .filter((s) => s.mapId === mapId)
            .map((s) =>
              waypoint({ ...s, title: m.name + ' · ' + s.title }, floor),
            ),
        ),
    );
    const all = [...points, ...combined];
    const unique = [
      ...new Map(all.map((p) => [[p.x, p.y, p.floor].join('/'), p])).values(),
    ];
    if (!combined.length)
      alert('共有計画または自分の選択タスクに、この地図の地点がありません。');
    else if (
      confirm(
        '出現候補を含め合計 ' +
          unique.length +
          ' 地点にしますか？ 上限 300 地点',
      )
    )
      patch({ points: unique });
  }
  return (
    <div className="stack">
      <button
        className="primary"
        onClick={() => {
          const name = prompt(
            'ルート名',
            'ルート ' + (book.routes.length + 1),
          )?.trim();
          if (!name) return;
          const id = uid();
          update({
            ...book,
            routes: [
              ...book.routes,
              { name, id, mapId, points: [], shared: false },
            ],
          });
          choose(id);
        }}
      >
        ＋ 新しいルート
      </button>
      {book.routes
        .filter((r) => r.mapId === mapId)
        .map((r) => (
          <button
            key={r.id}
            aria-pressed={r === route}
            onClick={() => choose(r.id)}
          >
            {r.name} · {r.points.length}
          </button>
        ))}
      {route && (
        <>
          <div className="row">
            <button
              onClick={() => {
                const name = prompt('ルート名', route.name)?.trim();
                if (name) patch({ name });
              }}
            >
              名前変更
            </button>
            <button
              className="danger"
              onClick={() => {
                if (confirm('ルートを削除しますか？'))
                  update({
                    ...book,
                    routes: book.routes.filter((r) => r !== route),
                  });
              }}
            >
              削除
            </button>
            {room && (
              <label>
                <input
                  type="checkbox"
                  checked={route.shared}
                  onChange={(e) => patch({ shared: e.target.checked })}
                />
                共有
              </label>
            )}
          </div>
          <button onClick={add}>地図で経由地を追加</button>
          <button onClick={collect}>全員の選択タスク地点を追加</button>
          <div className="row">
            <button onClick={() => patch({ points: [...points].reverse() })}>
              逆順
            </button>
            <button
              disabled={points.length < 2}
              onClick={() =>
                patch({
                  points: nearestOrder(
                    members[0]?.fix?.mapId === mapId
                      ? members[0].fix
                      : points[0]!,
                    points,
                  ),
                })
              }
            >
              近い順を提案
            </button>
          </div>
          <small>
            直線距離の目安です。障害物・高低差・通行可否・安全性は考慮しません。
          </small>
          {points.map((p, i) => (
            <article key={i}>
              <div className="row">
                <input
                  type="checkbox"
                  aria-label="到達済み"
                  checked={p.reached}
                  onChange={(e) =>
                    patch({
                      points: points.map((v) =>
                        v === p ? { ...p, reached: e.target.checked } : v,
                      ),
                    })
                  }
                />
                <button className="text" onClick={() => focus(p)}>
                  {i + 1}. {p.name} · {p.floor}
                </button>
              </div>
              <div className="row">
                <button disabled={!i} onClick={() => move(i, -1)}>
                  ↑
                </button>
                <button
                  disabled={i === points.length - 1}
                  onClick={() => move(i, 1)}
                >
                  ↓
                </button>
                <button
                  onClick={() => {
                    const name = prompt('経由地名', p.name)?.trim();
                    if (name)
                      patch({
                        points: points.map((v) =>
                          v === p ? { ...v, name } : v,
                        ),
                      });
                  }}
                >
                  名前
                </button>
                <button
                  onClick={() => {
                    if (confirm('経由地を削除しますか？'))
                      patch({ points: points.filter((v) => v !== p) });
                  }}
                >
                  削除
                </button>
              </div>
            </article>
          ))}
        </>
      )}
      {members.slice(1).map((m) =>
        m.book.routes
          .filter((r) => r.mapId === mapId)
          .map((r) => (
            <article key={m.userId + r.id}>
              <h4>
                {m.name} · {r.name}
              </h4>
              {r.points.map((p, i) => (
                <button className="text" key={i} onClick={() => focus(p)}>
                  {i + 1}. {p.name} {p.reached ? '✓' : ''}
                </button>
              ))}
              <button
                onClick={() => {
                  const id = uid();
                  update({
                    ...book,
                    routes: [...book.routes, { ...r, shared: false, id }],
                  });
                  choose(id);
                }}
              >
                個人用に複製
              </button>
            </article>
          )),
      )}
    </div>
  );
}
export function timeLeft(b: Book, now: number) {
  const s = b.start
    ? Math.max(0, Math.ceil((b.start + b.minutes * 60000 - now) / 1000))
    : b.minutes * 60;
  return [Math.floor(s / 60), s % 60]
    .map((x) => String(x).padStart(2, '0'))
    .join(':');
}
export function Plan({
  book,
  update,
  catalog,
  room,
  mapId,
  exits,
  finish,
}: Props & { exits: Spot[]; finish: () => void }) {
  const selected = catalog.missions.filter((t) => book.progress[t.id]?.chosen);
  const keys = [...new Set(selected.flatMap((t) => t.keys))];
  const items = [
    ...new Set(
      selected.flatMap((t) =>
        t.goals.flatMap((o) => o.items.map((i) => i + ' ×' + o.count)),
      ),
    ),
  ];
  const [custom, set] = useState('');
  const patch = (p: Partial<Book>) => update({ ...book, ...p });
  const add = (name: string) => {
    if (name.trim())
      patch({
        checklist: [...book.checklist, { name: name.trim(), done: false }],
      });
  };
  return (
    <div className="stack">
      <h3>レイド計画</h3>
      {room && (
        <label>
          <input
            type="checkbox"
            checked={book.planShared}
            onChange={(e) => patch({ planShared: e.target.checked })}
          />
          計画・持ち物・補完地点を共有
        </label>
      )}
      <small>
        対象 ·{' '}
        {catalog.maps.find((m) => m.id === book.raidMap)?.name || '未指定'}
      </small>
      <select
        disabled={!!book.start}
        aria-label="脱出地点"
        value={book.raidMap === mapId ? book.exit : ''}
        onChange={(e) => patch({ raidMap: mapId, exit: e.target.value })}
      >
        <option value="">脱出地点を選択</option>
        {exits.map((s, i) => (
          <option key={i} value={s.title}>
            {s.floor && s.floor + ' · '}
            {s.title}
          </option>
        ))}
      </select>
      {book.start ? (
        <button className="danger" onClick={finish}>
          レイド終了
        </button>
      ) : (
        <div className="row">
          <input
            key={book.minutes}
            aria-label="制限時間"
            type="number"
            min={1}
            max={180}
            defaultValue={book.minutes}
            onBlur={(e) => {
              if (
                e.target.validity.valid &&
                e.target.value &&
                Number(e.target.value) !== book.minutes
              )
                patch({ minutes: Number(e.target.value) });
            }}
          />{' '}
          分
          <button
            className="primary grow"
            onClick={() =>
              patch({
                start: Date.now(),
                raidMap: mapId,
                exit: book.raidMap === mapId ? book.exit : '',
              })
            }
          >
            レイド開始
          </button>
        </div>
      )}
      <h4>選択タスク · {selected.length}</h4>
      {!selected.length && (
        <small>タスク詳細の「レイドに追加」で選択します。</small>
      )}
      {selected.map((t) => (
        <div className="row" key={t.id}>
          {t.name}
          <small>{statusText[book.progress[t.id]!.status]}</small>
        </div>
      ))}
      <h4>必要な鍵・関連アイテム</h4>
      <small>
        「/」は候補です。入手対象も含みます。持ち込むものだけ追加してください。
      </small>
      {[...keys, ...items].map((s, i) => (
        <button
          key={i}
          className="text"
          onClick={() => {
            if (s.length > 100)
              add(
                prompt('持ち物名を短く指定してください', s.slice(0, 100)) ?? '',
              );
            else add(s);
          }}
        >
          ＋ {s}
        </button>
      ))}
      <h4>持ち込みチェック</h4>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          add(custom);
          set('');
        }}
      >
        <input
          placeholder="持ち物を入力"
          maxLength={100}
          value={custom}
          onChange={(e) => set(e.target.value)}
        />
        <button>追加</button>
      </form>
      {book.checklist.map((v, i) => (
        <div key={i} className="row">
          <label>
            <input
              type="checkbox"
              checked={v.done}
              onChange={(e) =>
                patch({
                  checklist: book.checklist.map((a) =>
                    a === v ? { ...a, done: e.target.checked } : a,
                  ),
                })
              }
            />
            {v.name}
          </label>
          <button
            onClick={() => {
              if (confirm('持ち物を削除しますか？'))
                patch({ checklist: book.checklist.filter((a) => a !== v) });
            }}
          >
            削除
          </button>
        </div>
      ))}
    </div>
  );
}
export function Friends({
  members,
  catalog,
  open,
  now,
  focus,
}: {
  members: Member[];
  catalog: Catalog;
  open: () => void;
  now: number;
  focus: (p: Place) => void;
}) {
  return (
    <div className="stack">
      <button className="primary" onClick={open}>
        ルーム管理・招待
      </button>
      {members.length === 1 && <p>同室の仲間がここに表示されます。</p>}
      {members.slice(1).map((m) => (
        <article className="stack" key={m.userId}>
          <h3 style={{ color: markerColors[m.color].hex }}>
            {m.online ? '●' : '○'} {m.name} · {m.online ? '接続中' : '離席中'}
          </h3>
          {m.fix && fresh(m.fix, now) ? (
            <button onClick={() => focus(m.fix!)}>
              {catalog.maps.find((a) => a.id === m.fix?.mapId)?.name ??
                'マップ未取得'}{' '}
              {m.fix.floor} · {new Date(m.fix.at).toLocaleTimeString()}{' '}
              {m.fix.heading !== undefined ? m.fix.heading + '°' : ''}
            </button>
          ) : (
            <small>有効な位置なし</small>
          )}
          {m.book.planShared && (
            <p>
              {catalog.maps.find((a) => a.id === m.book.raidMap)?.name} 脱出 ·{' '}
              {m.book.exit || '未定'}{' '}
              {m.book.start &&
                '開始 ' + new Date(m.book.start).toLocaleTimeString()}
              <br />
              {m.book.checklist
                .map((v) => (v.done ? '✓ ' : '○ ') + v.name)
                .join('、')}
            </p>
          )}
          {Object.entries(m.book.progress).map(([id, p]) => (
            <details key={id}>
              <summary>
                {p.chosen ? '★ ' : ''}
                {catalog.missions.find((t) => t.id === id)?.name ?? id} ·{' '}
                {statusText[p.status]}
              </summary>
              {catalog.missions
                .find((t) => t.id === id)
                ?.goals.map((g) => (
                  <p key={g.id}>
                    {g.name} · {p.counts[g.id] ?? 0}/{g.count}
                  </p>
                ))}
            </details>
          ))}
        </article>
      ))}
    </div>
  );
}
