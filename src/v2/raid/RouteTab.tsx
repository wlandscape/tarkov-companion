import { ArrowDown, ArrowUp, Flag, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { nearestOrder } from '../../features/map/world';
import { markerColors } from '../../types/domain';
import { uid, type Pin, type Route } from '../../types/raid';
import { useApp } from '../context';
import { looks } from '../map/glyphs';
import { belongsTo } from '../logic/plan';
import { progressOf, type Patch } from '../logic/progress';
import { suggestStops } from '../logic/route';
import { sideOf } from '../types';
import { Icon } from '../ui/parts';

export const putRoute =
  (route: Route): Patch =>
  (book) => ({
    ...book,
    routes: book.routes.some((r) => r.id === route.id)
      ? book.routes.map((r) => (r.id === route.id ? route : r))
      : [...book.routes, route],
  });
export const putPin =
  (pin: Pin): Patch =>
  (book) => ({
    ...book,
    pins: [...book.pins.filter((p) => p.id !== pin.id), pin],
  });

/** The exit chosen for this map, matched by name as the data has no id. */
export function useExit() {
  const { map, book } = useApp();
  if (!map || book.raidMap !== map.id || !book.exit) return;
  const same = map.exits.filter((e) => e.title === book.exit);
  return same.find((e) => e.faction !== 'scav') ?? same[0];
}

export function RouteTab({ editPin }: { editPin: (pin: Pin) => void }) {
  const app = useApp();
  const { map, book, plan, state, change, catalog, planned, codes } = app;
  const { setTool, turn, show } = app;
  const { routeId, openRoute, remote } = app;
  const [editing, edit] = useState(false),
    [withFriends, include] = useState(false);
  const exit = useExit();
  if (!map) return null;
  const routes = book.routes.filter((r) => r.mapId === map.id),
    route = routes.find((r) => r.id === routeId) ?? routes[0];
  const pins = book.pins.filter((p) => p.mapId === map.id);
  const save = (part: Partial<Route>) =>
    route && change(putRoute({ ...route, ...part }));
  const mine = catalog.tasks.filter((t) => planned.has(t.id));
  const others = state.friends.flatMap((m) =>
    catalog.tasks
      .filter(
        (t) => progressOf(m.book, t.id).chosen && belongsTo(t, map.id, m.book),
      )
      .map((task) => ({
        task,
        book: m.book,
        owner: m.name,
        code: codes.get(task.id),
      })),
  );
  const from = state.fix?.mapId === map.id ? state.fix : null;
  function suggest() {
    const points = suggestStops(
      [
        ...mine.map((task) => ({
          task,
          book: plan,
          code: codes.get(task.id),
        })),
        ...(withFriends ? others : []),
      ],
      map!.id,
      from,
      exit,
    );
    if (points.length < (exit ? 2 : 1)) {
      app.notify(
        '追加したタスクには、このマップで座標が分かる地点がありません。',
      );
      return;
    }
    const next: Route = {
      id: uid(),
      name: map!.name + ' ' + (routes.length + 1),
      mapId: map!.id,
      points,
      shared: false,
    };
    if (
      change(
        putRoute(next),
        points.length + '地点のルートを作成しました。',
        (b) => ({ ...b, routes: b.routes.filter((r) => r.id !== next.id) }),
      )
    )
      openRoute(next.id);
  }
  const drop = (r: Route) =>
    change(
      (b) => ({ ...b, routes: b.routes.filter((x) => x.id !== r.id) }),
      '「' + r.name + '」を削除しました。',
      putRoute(r),
    );
  const move = (i: number, by: number) => {
    const points = [...route!.points];
    points.splice(i + by, 0, ...points.splice(i, 1));
    save({ points });
  };
  return (
    <>
      <section className="group">
        <h3>ルート</h3>
        <div className="row">
          <button
            type="button"
            disabled={!mine.length && !(withFriends && others.length)}
            onClick={suggest}
          >
            追加したタスクから作成する
          </button>
          <button
            type="button"
            onClick={() => {
              setTool({ kind: 'route' });
              turn('map');
            }}
          >
            <Plus />
            地図で追加する
          </button>
          {route && (
            <button
              type="button"
              onClick={() => {
                const fresh: Route = {
                  id: uid(),
                  name: map.name + ' ' + (routes.length + 1),
                  mapId: map.id,
                  points: [],
                  shared: false,
                };
                if (!change(putRoute(fresh))) return;
                openRoute(fresh.id);
                setTool({ kind: 'route' });
                turn('map');
              }}
            >
              新しいルートを作成する
            </button>
          )}
        </div>
        {others.length > 0 && (
          <label className="inline">
            <input
              type="checkbox"
              checked={withFriends}
              onChange={(e) => include(e.target.checked)}
            />
            仲間が追加したタスクの地点も含める
          </label>
        )}
        {!mine.length && (
          <p className="note">
            「タスク」タブで、レイドで進めるタスクを追加してください。
          </p>
        )}
        {routes.length > 1 && (
          <label>
            表示するルート
            <select
              value={route?.id}
              onChange={(e) => openRoute(e.target.value)}
            >
              {routes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}（{r.points.length}地点）
                </option>
              ))}
            </select>
          </label>
        )}
        {route && (
          <div className="route">
            <div className="row">
              {editing ? (
                <input
                  key={route.id}
                  aria-label="ルート名"
                  maxLength={100}
                  defaultValue={route.name}
                  onBlur={(e) => {
                    const name = e.target.value.trim();
                    if (name && name !== route.name) save({ name });
                  }}
                />
              ) : (
                <strong className="grow">{route.name}</strong>
              )}
              <button
                type="button"
                className="quiet"
                aria-pressed={editing}
                onClick={() => edit(!editing)}
              >
                <Pencil />
                {editing ? '編集を終了する' : '編集'}
              </button>
            </div>
            {editing && (
              <div className="row">
                <button
                  type="button"
                  disabled={route.points.length < 2}
                  onClick={() =>
                    save({
                      points: nearestOrder(
                        from ?? route.points[0]!,
                        route.points,
                      ),
                    })
                  }
                >
                  近い順に並べる
                </button>
                <button
                  type="button"
                  disabled={route.points.length < 2}
                  onClick={() => save({ points: [...route.points].reverse() })}
                >
                  逆順にする
                </button>
                <button
                  type="button"
                  className="danger"
                  onClick={() => drop(route)}
                >
                  ルートを削除する
                </button>
              </div>
            )}
            {remote && (
              <label className="inline">
                <input
                  type="checkbox"
                  checked={route.shared}
                  onChange={(e) => save({ shared: e.target.checked })}
                />
                このルートを仲間と共有する
              </label>
            )}
            <ol className="stops">
              {route.points.map((p, i) => {
                const put = (part: Partial<typeof p>) =>
                  save({
                    points: route.points.map((v, j) =>
                      j === i ? { ...v, ...part } : v,
                    ),
                  });
                return (
                  <li key={i} className={p.reached ? 'met' : ''}>
                    <input
                      type="checkbox"
                      className="tick"
                      aria-label={p.name + 'に到着済み'}
                      checked={p.reached}
                      onChange={(e) => put({ reached: e.target.checked })}
                    />
                    <span className="number">{i + 1}</span>
                    {editing ? (
                      <>
                        <input
                          key={route.id + i + p.name}
                          aria-label={i + 1 + '番目の地点名'}
                          maxLength={100}
                          defaultValue={p.name}
                          onBlur={(e) => {
                            const name = e.target.value.trim();
                            if (name && name !== p.name) put({ name });
                          }}
                        />
                        <button
                          type="button"
                          className="quiet square"
                          aria-label={p.name + 'を前に移動する'}
                          disabled={!i}
                          onClick={() => move(i, -1)}
                        >
                          <ArrowUp />
                        </button>
                        <button
                          type="button"
                          className="quiet square"
                          aria-label={p.name + 'を後ろに移動する'}
                          disabled={i === route.points.length - 1}
                          onClick={() => move(i, 1)}
                        >
                          <ArrowDown />
                        </button>
                        <button
                          type="button"
                          className="quiet square"
                          aria-label={p.name + 'をルートから外す'}
                          onClick={() =>
                            save({
                              points: route.points.filter((_, j) => j !== i),
                            })
                          }
                        >
                          <Trash2 />
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="plain grow"
                        onClick={() => show(p, 'route')}
                      >
                        {p.name}
                        {p.floor !== '1F' && <small>{p.floor}</small>}
                      </button>
                    )}
                  </li>
                );
              })}
            </ol>
            <p className="note">
              順番は直線距離をもとにした目安です。壁や高低差、危険な場所は考慮していません。
            </p>
          </div>
        )}
      </section>
      {state.friends.map((m) =>
        m.book.routes
          .filter((r) => r.mapId === map.id)
          .map((r) => (
            <section className="group" key={m.userId + r.id}>
              <h3>
                {m.name}のルート「{r.name}」
              </h3>
              <ol className="stops">
                {r.points.map((p, i) => (
                  <li key={i} className={p.reached ? 'met' : ''}>
                    <span className="number">{i + 1}</span>
                    <button
                      type="button"
                      className="plain grow"
                      onClick={() => show(p, 'friend')}
                    >
                      {p.name}
                    </button>
                  </li>
                ))}
              </ol>
              <button
                type="button"
                onClick={() => {
                  const id = uid();
                  if (
                    change(
                      putRoute({ ...r, id, shared: false }),
                      '「' + r.name + '」を自分用にコピーしました。',
                    )
                  )
                    openRoute(id);
                }}
              >
                自分用にコピーする
              </button>
            </section>
          )),
      )}
      <section className="group">
        <h3>ピン</h3>
        <button
          type="button"
          onClick={() => {
            setTool({ kind: 'pin' });
            turn('map');
          }}
        >
          <Flag />
          地図にピンを置く
        </button>
        <ul>
          {pins.map((p) => (
            <li className="item" key={p.id}>
              <span
                className="pin-dot"
                style={{ color: markerColors[p.color].hex }}
              >
                <Icon name={p.icon} />
              </span>
              <button
                type="button"
                className="plain grow"
                onClick={() => show(p, 'pin')}
              >
                {p.name}
                {p.floor !== '1F' && <small>{p.floor}</small>}
                {p.note && <small>{p.note}</small>}
                {(p.shared || p.temporary) && (
                  <small>
                    {[
                      p.shared && '仲間と共有中',
                      p.temporary && 'レイド終了時に削除',
                    ]
                      .filter(Boolean)
                      .join('、')}
                  </small>
                )}
              </button>
              <button
                type="button"
                className="quiet"
                onClick={() => editPin(p)}
              >
                編集
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section className="group">
        <h3>脱出地点</h3>
        <p className="note">選択すると、地図上の場所を表示します。</p>
        <ul>
          {(['pmc', 'shared', 'scav'] as const).flatMap((side) =>
            map.exits
              .filter((e) => e.faction === side)
              .map((e, i) => (
                <li className="item" key={side + i}>
                  <span
                    className="pin-dot"
                    style={{
                      color: looks[side === 'scav' ? 'scav' : 'exit'][1],
                    }}
                  >
                    <Icon name="exit" />
                  </span>
                  <button
                    type="button"
                    className="plain grow"
                    onClick={() => show(e, side === 'scav' ? 'scav' : 'exit')}
                  >
                    {e.title}
                    <small>
                      {[
                        sideOf(e),
                        e.floor,
                        e.english && '英語版では' + e.english,
                      ]
                        .filter(Boolean)
                        .join('、')}
                    </small>
                    {!!e.needs?.length && <small>{e.needs.join('。')}。</small>}
                  </button>
                </li>
              )),
          )}
        </ul>
        {!map.exits.length && (
          <p className="note">このマップの脱出地点はデータにありません。</p>
        )}
      </section>
    </>
  );
}
