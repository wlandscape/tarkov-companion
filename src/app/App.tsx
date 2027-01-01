import { useBrowserMaps } from '../features/map/useBrowserMaps';
import { calibrate, findSheet } from '../features/map/atlas';
import { AccessGate, Members, type Account } from '../features/auth/Access';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Compass,
  ShieldCheck,
  Settings2,
  Users,
  MapPinned,
  ClipboardList,
  Route as Trail,
  Backpack,
  Timer,
  Maximize,
  PanelLeft,
  PanelRight,
  MousePointer2,
  LocateFixed,
  MapPin,
  RefreshCw,
  X,
} from 'lucide-react';
import { NewVersion } from './NewVersion';
import type { Runtime } from './runtime';
import { useWorkspace } from './useWorkspace';
import { useCatalog } from './useCatalog';
import { usePrefs } from '../features/map/preferences';
import { MapView, type Node } from '../features/map/MapView';
import { Controls } from '../features/map/Controls';
import { Rooms } from '../features/rooms/Rooms';
import { TaskPanel, locations } from '../features/tasks/TaskPanel';
import {
  EditPin,
  MarkerPanel,
  replacePin,
  pinSymbols,
} from '../features/markers/MarkerPanel';
import {
  RoutePanel,
  Plan,
  Friends,
  waypoint,
  timeLeft,
} from '../features/raid/Plan';
import { Settings } from './Settings';
import { markerColors, type Point } from '../types/domain';
import {
  floors,
  fresh,
  uid,
  visibleOn,
  type Mode,
  type Spot,
  type Pin,
  type Member,
  type Book,
} from '../types/raid';
import type { Remote } from '../repositories/room';

const tabs = {
  tasks: ['タスク', ClipboardList],
  pins: ['ピン', MapPinned],
  friends: ['仲間', Users],
  routes: ['ルート', Trail],
  plan: ['準備', Backpack],
} as const;
type Tab = keyof typeof tabs;
type Tool = 'pan' | 'pin' | 'fix' | 'route' | 'manual';
function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const el = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = el.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog ref={el} onCancel={close}>
      <div className="row heading">
        <h2>{title}</h2>
        <button title="閉じる" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function useClock(interval: number) {
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), interval);
    return () => clearInterval(id);
  }, [interval]);
  return now;
}
function useExpiry(times: number[]) {
  // Update the map only when a manual fix expires. An idle clock must not interrupt dragging.
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const time = Date.now();
    const expiries = times.map((t) => t + 90000);
    if (
      times.some((t) => t > now && t <= time) ||
      expiries.some((t) => t > now && t <= time)
    ) {
      const timer = setTimeout(() => tick(Date.now()), 0);
      return () => clearTimeout(timer);
    }
    const expiry = Math.min(...expiries.filter((t) => t > time));
    if (!Number.isFinite(expiry)) return;
    const timer = setTimeout(() => tick(Date.now()), expiry - time + 1);
    return () => clearTimeout(timer);
  }, [times, now]);
  return now;
}
function Clock({ book }: { book: Book }) {
  return (
    <>
      <Timer />
      {timeLeft(book, useClock(1000))}
    </>
  );
}

export function App({ runtime }: { runtime: Runtime }) {
  if ('error' in runtime || (runtime.mode === 'local' && import.meta.env.PROD))
    return (
      <main className="waiting" role="alert">
        {'error' in runtime
          ? runtime.error
          : '公開版には Supabase の接続設定が必要です。'}
      </main>
    );
  if (runtime.mode === 'local') return <Session runtime={runtime} />;
  return (
    <AccessGate client={runtime.connection.client}>
      {(account) => (
        <Session key={account.userId} runtime={runtime} account={account} />
      )}
    </AccessGate>
  );
}
function Session({
  runtime,
  account,
}: {
  runtime: Runtime;
  account?: Account;
}) {
  const [mode, setMode] = useState<Mode>('regular'),
    [remote, join] = useState<Remote | null>(null);
  return (
    <Dashboard
      account={account}
      key={mode + (remote ? remote.userId + remote.room.id : 'local')}
      {...{ runtime, remote, join, mode, setMode }}
    />
  );
}
interface Props {
  account?: Account;
  runtime: Runtime;
  remote: Remote | null;
  join: (r: Remote | null) => void;
  mode: Mode;
  setMode: (m: Mode) => void;
}
function Dashboard({ account, runtime, remote, join, mode, setMode }: Props) {
  const session = useWorkspace(mode, remote, account?.userId, account?.admin);
  const { state, book, update, fix, sharing, position, warn } = session;
  const api = useCatalog(mode),
    { catalog } = api;
  const { pref, change } = usePrefs(
    'companion.prefs.' + (account?.userId ?? 'local') + '.' + mode,
  );
  const map = catalog.maps.find((m) => m.id === pref.mapId) ?? catalog.maps[0]!;
  const mapId = map.id,
    floor = pref.floor;
  const now = useExpiry(
    [fix, ...(state?.friends.map((m) => m.fix) ?? [])].flatMap((f) =>
      f ? [f.at] : [],
    ),
  );
  const [tool, chooseTool] = useState<Tool>('pan'),
    [tab, choose] = useState<Tab>('tasks');
  const [left, toggleL] = useState(() => innerWidth >= 1100),
    [right, toggleR] = useState(() => innerWidth >= 700);
  const [selected, select] = useState(''),
    [routeId, setRoute] = useState(''),
    [target, focus] = useState<Point | null>(null);
  const [dialog, open] = useState<'room' | 'settings' | 'members' | null>(null),
    [editor, edit] = useState<Pin | null>(null);
  const [pinVersion, rememberPin] = useState<Pin | null>(null);
  const [imageVersion, refresh] = useState(0),
    [supplement, setTask] = useState('');
  const room = !!remote;
  const routes = book.routes.filter((r) => r.mapId === mapId),
    route = routes.find((r) => r.id === routeId) ?? routes[0];
  const members: Member[] = [
    {
      userId: remote?.userId ?? 'local',
      name: state?.name ?? '自分',
      color: state?.color ?? 'mint',
      online: true,
      fix,
      book,
    },
    ...(state?.friends ?? []),
  ];
  const exits = catalog.spots.filter(
    (s) => s.layer === 'exit' && s.mapId === mapId,
  );
  const [reference, setReference] = useState<{
    spot: Spot;
    floor: string;
  } | null>(null);
  const browserMaps = useBrowserMaps(account?.userId ?? 'local');
  const sheet = pref.customMaps.includes(mapId)
    ? undefined
    : findSheet(map, browserMaps.images);
  const anchor =
    sheet && reference?.floor === floor && exits.includes(reference.spot)
      ? reference.spot
      : null;
  const planProps = { book, update, catalog, mapId, room, members };
  function panel(k: Tab) {
    choose(k);
    toggleR(true);
    if (innerWidth < 700) toggleL(false);
  }
  function setTool(next: Tool) {
    setReference(null);
    chooseTool(next);
  }
  function align(spot: Spot | null) {
    if (spot) {
      chooseTool('pan');
      focus({ x: spot.x, y: spot.y });
      if (innerWidth < 700) toggleL(false);
    }
    setReference(spot ? { spot, floor } : null);
  }
  function aim(p: Point & { mapId?: string; floor?: string; layer?: string }) {
    align(null);
    if (p.mapId && !catalog.maps.some((m) => m.id === p.mapId)) {
      warn('先にマップ・タスクを更新してください。');
      return;
    }
    const layer =
      'layer' in p
        ? p.layer
        : 'at' in p
          ? p === fix
            ? 'me'
            : 'friend'
          : 'icon' in p
            ? 'pin'
            : 'route';
    change({
      mapId: p.mapId ?? mapId,
      floor: p.floor ?? floor,
      hidden: pref.hidden.filter((l) => l !== layer),
    });
    focus({ x: p.x, y: p.y });
  }
  function pick(p: Pin, own: boolean) {
    aim(p);
    panel('pins');
    if (own) {
      rememberPin(p);
      edit(p);
    }
  }
  function append(s: Spot) {
    const r = route ?? {
      id: uid(),
      name: '周回ルート',
      mapId,
      points: [],
      shared: false,
    };
    update({
      ...book,
      routes: [
        ...book.routes.filter((a) => a !== r),
        { ...r, points: [...r.points, waypoint(s, floor)] },
      ],
    });
    setRoute(r.id);
    panel('routes');
  }
  function click(p: Point) {
    if (anchor) return;
    const place = { ...p, mapId, floor };
    if (tool === 'pin') {
      rememberPin(null);
      edit({
        ...place,
        id: uid(),
        name: 'ピン ' + (book.pins.length + 1),
        color: 'amber',
        icon: 'pin',
        note: '',
        shared: false,
        temporary: false,
      });
      setTool('pan');
    }
    if (tool === 'fix') {
      if (session.sending) {
        warn('位置を送信中です。完了後に再度指定してください。');
        return;
      }
      change({ hidden: pref.hidden.filter((k) => k !== 'me') });
      void position({ ...place, at: Date.now() }, sharing);
      setTool('pan');
    }
    if (tool === 'route')
      append({
        ...place,
        title: '経由地 ' + ((route?.points.length ?? 0) + 1),
        layer: 'route',
      });
    if (tool === 'manual') {
      const source = prompt('補完地点の出典（例 自分の記録）')?.trim();
      if (source)
        update({
          ...book,
          manual: [
            ...book.manual,
            {
              ...place,
              taskId: supplement,
              source,
              certainty: confirm('確認済みなら OK、候補ならキャンセル')
                ? '確認済'
                : '候補',
              at: Date.now(),
            },
          ],
        });
      setTool('pan');
    }
  }
  const nodes: Node[] = catalog.spots.filter((s) => visibleOn(s, mapId, floor));
  const lines: { points: Point[]; color: string }[] = [];
  const onMap = catalog.missions.filter(
    (t) =>
      t.maps.includes(mapId) ||
      book.manual.some((p) => p.taskId === t.id && p.mapId === mapId),
  );
  const active = onMap.filter(
    (t) =>
      book.progress[t.id]?.status === 'active' ||
      book.progress[t.id]?.chosen ||
      t.id === selected,
  );
  for (const t of active.length ? active : onMap) {
    for (const s of locations(t, book))
      if (visibleOn(s, mapId, floor))
        nodes.push({
          ...s,
          selected: selected === t.id,
          pick: () => {
            select(t.id);
            document.querySelector('.content')?.scrollTo?.(0, 0);
            panel('tasks');
          },
        });
  }
  for (const [i, m] of members.entries()) {
    const color = markerColors[m.color].hex;
    for (const p of m.book.pins)
      if (visibleOn(p, mapId, floor))
        nodes.push({
          ...p,
          layer: 'pin',
          title: m.name + ' · ' + p.name,
          symbol: pinSymbols[p.icon],
          color: markerColors[p.color].hex,
          pick: () => pick(p, i === 0),
          move: i ? undefined : (x) => replacePin(book, update, { ...p, ...x }),
        });
    if (m.fix && visibleOn(m.fix, mapId, floor) && (!i || fresh(m.fix, now)))
      nodes.push({
        ...m.fix,
        layer: i ? 'friend' : 'me',
        color,
        stale: !fresh(m.fix, now),
        title:
          m.name +
          ' · ' +
          new Date(m.fix.at).toLocaleTimeString() +
          (m.fix.heading !== undefined ? ' · ' + m.fix.heading + '°' : ''),
      });
    for (const r of m.book.routes.filter(
      (a) => a.mapId === mapId && (i || a === route),
    )) {
      r.points.forEach((p, j) => {
        if (p.floor !== floor) return;
        const prev = r.points[j - 1];
        if (prev?.floor === floor) lines.push({ points: [prev, p], color });
        nodes.push({
          ...p,
          title: m.name + ' · ' + p.name,
          layer: 'route',
          symbol: p.reached ? '✓' : String(j + 1),
          color,
          pick: () => panel('routes'),
        });
      });
    }
  }
  let calibrationNode: Node | undefined;
  if (anchor && sheet) {
    const key = mapId + '/' + floor;
    const projection = calibrate(sheet, floor, pref.adjustments[key]);
    calibrationNode = {
      ...anchor,
      layer: 'exit',
      title: '位置合わせ · ' + anchor.title,
      selected: true,
      symbol: '⊕',
      move: (placed) => {
        const next = projection.align(anchor, placed);
        if (!next) {
          warn('補正幅が大きすぎます。地図・階と基準点を確認してください。');
          return;
        }
        change({ adjustments: { ...pref.adjustments, [key]: next } });
        focus(null);
        align(null);
        warn('');
      },
    };
  }
  const goHome = () => {
    if (fix) aim(fix);
    else setTool('fix');
  };
  const finish = () => {
    if (session.sending || session.busy || session.offline) {
      warn('保存・位置送信の完了または再接続を待ってください。');
      return;
    }
    if (confirm('レイド終了時に一時ピンを削除し、位置共有を停止しますか？')) {
      void position(null, false);
      update({
        ...book,
        start: null,
        pins: book.pins.filter((p) => !p.temporary),
      });
    }
  };
  const openRoom = async () => {
    if (sharing && !confirm('位置共有を止めてルーム管理を開きますか？')) return;
    if (
      (sharing || session.unconfirmed) &&
      !(await position(fix, false)) &&
      !confirm(
        '位置共有の停止を確認できません。最後の送信から最大90秒間、仲間に位置が表示される可能性があります。ルーム管理を開きますか？',
      )
    )
      return;
    open('room');
  };
  return (
    <main>
      <header>
        <div className="brand">
          <Compass />
          <span>
            TARKOV <em>COMPANION</em>
          </span>
        </div>
        <select
          aria-label="マップ"
          value={mapId}
          onChange={(e) => {
            change({ mapId: e.target.value, floor: '1F' });
            focus(null);
            select('');
            setTool('pan');
          }}
        >
          {catalog.maps.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
        <select
          aria-label="階層"
          value={floor}
          onChange={(e) => {
            align(null);
            focus(null);
            change({ floor: e.target.value });
          }}
        >
          {floors.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
        <select
          aria-label="モード"
          value={mode}
          disabled={session.busy || session.sending}
          onChange={async (e) => {
            const mode = e.target.value as Mode;
            if (await position(null, false)) setMode(mode);
          }}
        >
          <option value="regular">PvP</option>
          <option value="pve">PvE</option>
        </select>
        <div className="spacer" />
        <NewVersion />
        {sharing && (
          <button
            className="shareFlag"
            disabled={session.sending}
            onClick={() => void position(fix, false)}
          >
            位置共有 ON ×
          </button>
        )}
        <button
          className="room"
          disabled={session.busy || session.sending}
          onClick={openRoom}
        >
          <Users />
          <span>{remote?.room.name || 'ルーム'}</span>
          <small className={session.offline ? 'bad' : 'online'}>
            ● {session.status}
          </small>
        </button>
        <button
          className={'timer ' + (book.start ? 'running' : '')}
          onClick={() => panel('plan')}
        >
          <Clock book={book} />
        </button>
        <button
          title="データ管理・設定"
          disabled={!state}
          onClick={() => open('settings')}
        >
          <Settings2 />
        </button>
        {account?.admin && (
          <button title="利用者管理" onClick={() => open('members')}>
            <ShieldCheck /> <span>利用者管理</span>
          </button>
        )}
        <button
          title="全画面"
          onClick={() =>
            void (
              document.fullscreenElement
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen()
            ).catch(() => warn('全画面を利用できません。'))
          }
        >
          <Maximize />
        </button>
      </header>
      {session.unconfirmed && (
        <div role="alert" className="notice">
          位置の送信・停止を確認できません。位置の自動再送は行いません。最後の送信から90秒で非表示になります。
          <button
            disabled={session.sending}
            onClick={() => void position(fix, false)}
          >
            共有停止を再試行
          </button>
        </div>
      )}
      {session.error && (
        <div role="alert" className="notice">
          {session.error}
          <button onClick={() => warn('')}>閉じる</button>
        </div>
      )}
      {!state ? (
        <section className="waiting">
          {!remote
            ? '端末データを読み込めません。既存データは上書きしません。'
            : session.offline
              ? 'ルームを読み込めません。接続とログインを確認してください。'
              : 'ルームを読み込み中…'}
          <button onClick={session.retry}>再試行</button>
        </section>
      ) : (
        <div className="workspace">
          {left && (
            <aside className="left">
              <Controls
                {...{
                  map,
                  pref,
                  images: browserMaps.images,
                  change,
                  fix,
                  now,
                  room,
                  position,
                  sharing,
                  exits,
                  align,
                  anchor,
                }}
                mark={(p) => aim({ ...p, layer: 'me' })}
                sending={session.sending}
                focus={aim}
                imageChanged={() => refresh((v) => v + 1)}
              />
            </aside>
          )}
          <section className="stage">
            <MapView
              {...{
                map,
                floor,
                imageVersion,
                images: browserMaps.images,
                adjustment: pref.adjustments[mapId + '/' + floor],
                useFolder: !pref.customMaps.includes(mapId),
                lines: anchor || pref.hidden.includes('route') ? [] : lines,
                nodes: calibrationNode
                  ? [calibrationNode]
                  : nodes.filter((n) => !pref.hidden.includes(n.layer)),
                showGrid: () => {
                  align(null);
                  change({ customMaps: [...pref.customMaps, mapId] });
                },
                click,
                focus: target,
                home: goHome,
                brightness: pref.brightness,
                contrast: pref.contrast,
                scale: pref.scale,
                labels: pref.labels,
              }}
            />
            <button
              className="fold l"
              aria-pressed={left}
              title="左パネル"
              onClick={() => {
                toggleL(!left);
                if (!left && innerWidth < 700) toggleR(false);
              }}
            >
              <PanelLeft />
            </button>
            <button
              className="fold r"
              aria-pressed={right}
              title="右パネル"
              onClick={() => {
                toggleR(!right);
                if (!right && innerWidth < 700) toggleL(false);
              }}
            >
              <PanelRight />
            </button>
            <div className="toolbar">
              {(
                [
                  ['pan', '移動', MousePointer2],
                  ['pin', 'ピン', MapPin],
                  ['fix', '現在地', LocateFixed],
                  ['route', '経由地', Trail],
                ] as const
              ).map(([k, name, Icon]) => (
                <button
                  key={k}
                  title={name}
                  aria-pressed={tool === k}
                  onClick={() => setTool(k)}
                >
                  <Icon />
                  <span>{name}</span>
                </button>
              ))}
            </div>
            {anchor && (
              <button className="instruction" onClick={() => align(null)}>
                ⊕ をドラッグして位置合わせ · 中止 <X />
              </button>
            )}
            {!anchor && tool !== 'pan' && (
              <button className="instruction" onClick={() => setTool('pan')}>
                地図をクリック ·{' '}
                {
                  {
                    pin: 'ピン追加',
                    fix: '手動で位置を指定',
                    manual: 'タスク地点の補完',
                    route: '経由地を連続追加',
                  }[tool]
                }{' '}
                <X />
              </button>
            )}
          </section>
          {right && (
            <aside className="right">
              <nav>
                {(Object.keys(tabs) as Tab[]).map((k) => {
                  const [name, Icon] = tabs[k];
                  return (
                    <button
                      key={k}
                      aria-pressed={k === tab}
                      onClick={() => panel(k)}
                    >
                      <Icon />
                      {name}
                    </button>
                  );
                })}
              </nav>
              <div className="content" key={tab + mapId}>
                {tab === 'tasks' && (
                  <TaskPanel
                    {...{
                      catalog,
                      mapId,
                      book,
                      update,
                      selected,
                      select,
                      append,
                    }}
                    focus={aim}
                    manual={(id) => {
                      setTask(id);
                      setTool('manual');
                    }}
                  />
                )}
                {tab === 'pins' && (
                  <MarkerPanel
                    {...{ members, mapId, pick }}
                    add={() => setTool('pin')}
                  />
                )}
                {tab === 'routes' && (
                  <RoutePanel
                    {...planProps}
                    route={route}
                    choose={setRoute}
                    floor={floor}
                    add={() => setTool('route')}
                    focus={aim}
                  />
                )}
                {tab === 'plan' && (
                  <Plan {...planProps} finish={finish} exits={exits} />
                )}
                {tab === 'friends' && (
                  <Friends
                    {...{ members, catalog, now }}
                    open={openRoom}
                    focus={aim}
                  />
                )}
              </div>
              <footer>
                {api.message ||
                  (!catalog.updated
                    ? 'タスク未取得'
                    : 'Tarkov.dev · ' +
                      new Date(catalog.updated).toLocaleDateString())}
                <button disabled={api.pending} onClick={api.refresh}>
                  <RefreshCw />
                  {api.pending ? '取得中' : 'データ更新'}
                </button>
              </footer>
            </aside>
          )}
        </div>
      )}
      {dialog === 'members' && account?.admin && 'connection' in runtime && (
        <Dialog title="利用者管理" close={() => open(null)}>
          <Members connection={runtime.connection} />
        </Dialog>
      )}
      {dialog === 'room' && (
        <Dialog title="共有ルーム" close={() => open(null)}>
          <Rooms
            user={account?.userId}
            {...{ runtime, remote }}
            switchTo={(r) => {
              open(null);
              join(r);
            }}
          />
        </Dialog>
      )}
      {state && dialog === 'settings' && (
        <Dialog title="データ管理" close={() => open(null)}>
          <Settings
            {...{ api, mode, book, update, browserMaps }}
            reset={() => {
              void position(null, false);
              select('');
            }}
          />
        </Dialog>
      )}
      {editor && (
        <Dialog title="ピンの設定" close={() => edit(null)}>
          <EditPin
            initial={editor}
            room={room}
            save={(p) => {
              if (
                pinVersion &&
                JSON.stringify(book.pins.find((item) => item.id === p.id)) !==
                  JSON.stringify(pinVersion)
              ) {
                edit(null);
                warn(
                  '他の画面でピンが更新されました。再度開いて確認してください。',
                );
                return;
              }
              replacePin(book, update, p);
              edit(null);
              panel('pins');
            }}
            remove={
              book.pins.some((p) => p.id === editor.id)
                ? () => {
                    update({
                      ...book,
                      pins: book.pins.filter((p) => p.id !== editor.id),
                    });
                    edit(null);
                  }
                : undefined
            }
          />
        </Dialog>
      )}
    </main>
  );
}
