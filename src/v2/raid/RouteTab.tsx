import { ArrowDown, ArrowUp, Flag, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { nearestOrder } from '../../features/map/world';
import { markerColors } from '../../types/domain';
import { uid, type Pin, type Route } from '../../types/raid';
import { useApp } from '../context';
import { belongsTo } from '../logic/plan';
import { progressOf, type Patch } from '../logic/progress';
import { freeName, putRoute, suggestStops } from '../logic/route';
import { mostRoutes } from '../room/person';
import { Icon } from '../ui/parts';
import { useExit, useStart } from './choice';
import { StartPoint } from './Exits';
import { useChoices } from './things';
import { useRemove } from './useRemove';

export const putPin =
  (pin: Pin): Patch =>
  (book) => ({
    ...book,
    pins: [...book.pins.filter((p) => p.id !== pin.id), pin],
  });

export function RouteTab({ editPin }: { editPin: (pin: Pin) => void }) {
  const app = useApp();
  const { map, book, plan, state, change, act, catalog, planned, codes } = app;
  const { setTool, turn, show } = app;
  const { routeId, openRoute, together, seen, isShared, live, room, sent } =
    app;
  const [editing, edit] = useState(false),
    [withFriends, include] = useState(false);
  const exit = useExit(),
    start = useStart(),
    remove = useRemove(),
    choices = useChoices();
  if (!map) return null;
  const routes = book.routes.filter((r) => r.mapId === map.id),
    route = routes.find((r) => r.id === routeId) ?? routes[0];
  /** The room takes no more routes than it has. */
  const crowded =
    !!live.code &&
    !!route &&
    !isShared(route) &&
    sent.routes.length >= mostRoutes;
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
  const from = state.fix?.mapId === map.id ? state.fix : start;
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
      start!,
      exit,
      choices.filter((c) => !seen.has(c.id)),
    );
    if (points.length < (exit ? 2 : 1)) {
      app.notify(
        'レイドに追加したものには、このマップで座標が分かる地点がありません。',
      );
      return;
    }
    const next: Route = {
      id: uid(),
      name: freeName(map!.name, routes),
      mapId: map!.id,
      points,
      shared: false,
    };
    if (
      act(points.length + '地点のルートを作成しました。', () =>
        change(putRoute(next)),
      )
    )
      openRoute(next.id);
    app.reveal('route');
  }
  const drop = (r: Route) =>
    act('「' + r.name + '」を削除しました。', () =>
      change((b) => ({ ...b, routes: b.routes.filter((x) => x.id !== r.id) })),
    );
  const move = (i: number, by: number) => {
    const points = [...route!.points];
    points.splice(i + by, 0, ...points.splice(i, 1));
    save({ points });
  };
  return (
    <>
      <section className="group">
        <h3>湧いた地点</h3>
        <StartPoint />
        {!start && (
          <p className="note">
            登録すると、使える脱出地点と、追加したタスクのうちいちばん近いものが分かります。
          </p>
        )}
      </section>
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
        {pins.length > 1 && (
          <button type="button" onClick={() => remove.pins(pins)}>
            このマップのピンをすべて削除する
          </button>
        )}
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
                {(isShared(p) || p.temporary) && (
                  <small>
                    {[
                      isShared(p) && '仲間と共有中',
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
              <button
                type="button"
                className="quiet square"
                aria-label={'ピン「' + p.name + '」を削除する'}
                title="ピンを削除する"
                onClick={() => remove.pin(p)}
              >
                <Trash2 />
              </button>
            </li>
          ))}
        </ul>
      </section>
      {start && (
        <details className="group" open={!!route}>
          <summary>ルート</summary>
          <div className="row">
            <button
              type="button"
              disabled={
                !mine.length &&
                !choices.length &&
                !(withFriends && others.length)
              }
              onClick={suggest}
            >
              追加したタスクと地点から作成する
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
                    name: freeName(map.name, routes),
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
          {!mine.length && !choices.length && (
            <p className="note">
              「タスク」タブか「マップ情報」タブで、レイドで回るものを追加してください。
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
                    onClick={() =>
                      save({ points: [...route.points].reverse() })
                    }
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
              {together && (
                <label className="inline">
                  <input
                    type="checkbox"
                    checked={isShared(route)}
                    disabled={crowded}
                    onChange={(e) =>
                      live.code
                        ? room.show([route.id], e.target.checked)
                        : save({ shared: e.target.checked })
                    }
                  />
                  <span>
                    このルートを仲間と共有する
                    {crowded && (
                      <small>
                        共有中のルートが上限の{mostRoutes}
                        件に達しています。ほかのルートの共有を外すと、選べます。
                      </small>
                    )}
                  </span>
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
                            onClick={() => remove.stop(route, i)}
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
        </details>
      )}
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
                    act('「' + r.name + '」を自分用にコピーしました。', () =>
                      change(putRoute({ ...r, id, shared: false })),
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
    </>
  );
}
