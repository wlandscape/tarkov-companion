import {
  Hand,
  Layers,
  LocateFixed,
  Megaphone,
  ArrowDownToLine,
  EyeOff,
  Flag,
  PanelLeftClose,
  PanelLeftOpen,
  Route as RouteIcon,
  Trash2,
  X,
} from 'lucide-react';
import {
  Fragment,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { neutral } from '../../features/map/preferences';
import { project } from '../../features/map/world';
import type { Point } from '../../types/domain';
import {
  fixSchema,
  fresh,
  positionLifetime,
  uid,
  type Pin,
  type Fix,
} from '../../types/raid';
import { useApp, type Tool } from '../context';
import { layerGroups, layerNames, type Kind } from '../data/usePrefs';
import { dangerTiles, signalLooks } from '../map/glyphs';
import { signalNames, signalSchema } from '../room/person';
import type { Seats, Side } from '../map/beside';
import { MapCanvas, type Place } from '../map/MapCanvas';
import { progressOf } from '../logic/progress';
import { freeName, putRoute, stop } from '../logic/route';
import { Shots } from '../pictures/Shots';
import { PhotoSet, PlacePhoto } from '../pictures/WikiShots';
import {
  Code,
  Dialog,
  Icon as Sketch,
  Names,
  PictureLink,
  WikiLink,
} from '../ui/parts';
import { go } from '../ui/route';
import { clock, useNow } from '../ui/useNow';
import { dangerNames, type Danger } from '../types';
import { Compass } from '../map/Compass';
import { Tiles } from '../map/Tiles';
import { ExitLegend, HowTo } from './Exits';
import { Steps, useSteps } from './Steps';
import { NeededBy } from './Guide';
import { NearBy } from './NearBy';
import { KeyLink, OwnKey } from './KeyTab';
import { Quick } from './Quick';
import { Sign } from './Sign';
import { usePresent } from './things';
import { kinds, useShown } from './useShown';
import { exitOf, useExit, useShut, useStart } from './choice';
import { startRule } from '../data/starts';
import { StashLook } from './StashLook';
import { useRemove } from './useRemove';
import { useStage, type Info } from './useStage';

/** In the choice of the floor: all of them, but not side by side. */
const stacked = 'stacked';
/** While the names of places are switched off. */
const unnamed: [] = [];
const tools = [
  ['pan', '移動', Hand, '地図を動かす、アイコンを選ぶ'],
  [
    'start',
    '湧いた地点',
    ArrowDownToLine,
    'レイドで湧いた場所。使える脱出地点といちばん近いタスクが分かる',
  ],
  ['pin', 'ピン', Flag, '名前とメモを付けて残す目印'],
  ['me', '現在地', LocateFixed, 'いまいる場所。ルームでは仲間にも見える'],
  ['signal', '合図', Megaphone, '仲間の地図に30秒だけ出る目印'],
  ['route', '経由地', RouteIcon, 'ルートで通る場所'],
] as const;

function PositionShare({ fix }: { fix: Fix }) {
  const { live, locate, setPrefs } = useApp();
  const now = useNow(1000);
  if (!fresh(fix, now)) return null;
  const left = clock(fix.at + positionLifetime - now);
  return (
    <div className="toolset position-share">
      <button
        type="button"
        className={live.sharing ? 'sharing' : undefined}
        disabled={!live.live && !live.sharing}
        aria-label={live.sharing ? '現在地の共有を停止' : '現在地を仲間と共有'}
        onClick={() => {
          // It also holds for the next position.
          setPrefs({ beacon: !live.sharing });
          void locate(fix, !live.sharing);
        }}
      >
        <LocateFixed />
        {live.sharing ? (
          <>現在地を共有中 {left} · 停止</>
        ) : live.live ? (
          <>現在地を仲間と共有（残り {left}）</>
        ) : (
          '未接続 · 現在地は非共有'
        )}
      </button>
    </div>
  );
}

export function Stage({ editPin }: { editPin: (pin: Pin) => void }) {
  const app = useApp();
  const { book, prefs, setPrefs, state, locate, change, setTool } = app;
  const start = useStart();
  // Without a start there is no route to add to.
  const tool: Tool =
    app.tool.kind === 'route' && !start ? { kind: 'pan' } : app.tool;
  // A phone has no room for the list, so it opens there only when asked for.
  const [wide] = useState(
    () => !!window.matchMedia?.('(min-width: 1200px)').matches,
  );
  const [card, open] = useState(''),
    [listed, toggle] = useState(wide && prefs.layers),
    [listedInRaid, toggleInRaid] = useState(false),
    [spot, supplement] = useState<(Point & { floor: string }) | null>(null),
    [shown, note] = useState(0);
  const [pile, stack] = useReducer(
    (now: string[], next: string[]) =>
      now.join() === next.join() ? now : next,
    [],
  );
  const dock = useRef<HTMLDivElement>(null),
    [side, sit] = useState<Side | ''>('');
  const seats = (): Seats | null => {
    const all = dock.current?.getBoundingClientRect();
    // Beside the buttons at the top left, and as wide as the styles say.
    const left = (all?.left ?? 0) + 52,
      right = all?.right ?? 0,
      wide = 400;
    return right - left - wide < 80
      ? null
      : {
          left: [left, left + wide],
          right: [right - wide, right],
          start: left + 12,
          end: right - 20,
        };
  };
  const [opened, unfold] = useState('');
  const { focus, ask } = app;
  const press = useCallback(
    (id: string, task = '') => {
      const on = id !== card;
      open(on ? id : '');
      ask(on ? task : '');
    },
    [card, ask],
  );
  const enter = useCallback((id: string) => {
    unfold(id);
    // The card would lie on the floors.
    if (id) open('');
  }, []);
  const [where, move] = useState('');
  const stage = useStage(card, press, opened, enter);
  const { map, floor, info, sheet } = stage;
  const steps = useSteps().length > 0;
  // In a raid the map needs the room, so the list stays closed until asked for.
  const layers = book.start ? listedInRaid : listed;
  // A place can be on a floor that is not shown, so the floor follows it.
  const visible = !focus?.points.every((p) => !stage.onFloor(p.floor));
  const follow = useEffectEvent(() => {
    if (!visible) setPrefs({ floor: focus?.points[0]?.floor ?? '' });
  });
  useEffect(() => {
    if (focus) follow();
  }, [focus]);
  // Escape closes the card first, and then puts the tool away. Delete takes
  // away what the player has put there.
  const take = useTake();
  const leave = useEffectEvent((e: KeyboardEvent) => {
    if (
      (e.key !== 'Escape' && e.key !== 'Delete') ||
      // Another screen is in front of the map, or a question.
      document.querySelector('dialog[open], .raid[hidden]') ||
      (e.target as Element).closest?.('input, select, textarea')
    )
      return;
    if (e.key === 'Delete') {
      if (info && take(info)) open('');
    } else if (info) open('');
    else if (tool.kind !== 'pan') setTool({ kind: 'pan' });
    else if (opened) enter('');
  });
  useEffect(() => {
    const on = (e: KeyboardEvent) => leave(e);
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);
  // A mark that was taken off the map does not bring its card back later, and
  // the card of another map does not stand in the way of the one asked for.
  let next = card && !info ? '' : card;
  if (map && map.id !== where) {
    // Exits are numbered, so the next map has marks with the same ids.
    move(map.id);
    next = '';
  }
  if (focus?.card && visible && focus.at !== shown) {
    note(focus.at);
    const { x, y, floor: level } = focus.points[0]!,
      kind = {
        scav: 'exit',
        route: 'none',
        me: 'none',
        keyOwn: 'key',
        keyTask: 'key',
        keyRare: 'key',
        keyGood: 'key',
        keyLow: 'key',
        keyRest: 'key',
        sure: 'foe',
        boss: 'foe',
      }[focus.card as string];
    // Goals at the same place share a mark, which stands at the first of them.
    const away = (m: Point) => Math.hypot(m.x - x, m.y - y);
    const mark = stage.marks
      .filter(
        (m) => away(m) <= 3 && m.id.startsWith((kind ?? focus.card) + '/'),
      )
      .sort(
        (a, b) =>
          away(a) - away(b) ||
          Number(b.floor === level) - Number(a.floor === level),
      )[0];
    if (mark) next = mark.id;
  } else if ((focus?.points.length ?? 0) > 1 && focus!.at !== shown) {
    // Several places at once: the card of an earlier one is about none of them.
    note(focus!.at);
    next = '';
  }
  if (next !== card) open(next);
  // Another map has other buildings.
  if (opened && !stage.places.some((b) => b.id === opened)) enter('');
  if (!map) return null;
  const aligning = tool.kind === 'align' && sheet;
  const showLayers = (on: boolean) => {
    if (book.start) return toggleInRaid(on);
    toggle(on);
    if (wide) setPrefs({ layers: on });
  };
  const lost =
    !!focus?.points.length &&
    focus.points.every((p) => !stage.projection.covers(p));
  const mine = state.fix?.mapId === map.id ? state.fix : null;

  const routes = book.routes.filter((r) => r.mapId === map.id),
    route = routes.find((r) => r.id === app.routeId) ?? routes[0];
  const pinsHere = book.pins.filter((p) => p.mapId === map.id);
  function addStop(point: Parameters<typeof stop>[0], name: string) {
    const now = route ?? {
      id: uid(),
      name: freeName(map!.name, routes),
      mapId: map!.id,
      points: [],
      shared: false,
    };
    if (
      change(
        putRoute({
          ...now,
          points: [...now.points, stop(point, map!.id, name)],
        }),
      )
    )
      app.openRoute(now.id);
    app.reveal('route');
    return now.points.length + 1;
  }
  function click({ title, ...p }: Point & { floor?: string; title?: string }) {
    // A floor that is drawn beside the map knows better which one it is.
    const place = { ...p, mapId: map!.id, floor: p.floor ?? (floor || '1F') };
    if (tool.kind === 'pan') open('');
    if (tool.kind === 'start') {
      const at = Date.now();
      setTool({ kind: 'pan' });
      setPrefs({
        start: { mapId: map!.id, x: p.x, y: p.y, floor: place.floor, at },
      });
      // This is the moment to decide where to go first.
      app.advise(at);
    }
    if (tool.kind === 'pin') {
      setTool({ kind: 'pan' });
      editPin({
        ...place,
        id: uid(),
        name: freeName('ピン', pinsHere),
        color: 'amber',
        icon: 'pin',
        note: '',
        // Whoever is in a room places a pin for the others to see.
        shared: !!app.live.code,
        temporary: false,
      });
    }
    if (tool.kind === 'me') {
      setTool({ kind: 'pan' });
      const at = Date.now();
      app.reveal('me');
      void locate(
        { ...place, at },
        app.live.code ? prefs.beacon : state.sharing,
      );
    }
    if (tool.kind === 'signal') {
      setTool({ kind: 'pan' });
      app.room.signal({
        ...place,
        id: uid(),
        kind: tool.signal ?? 'enemy',
        at: Date.now(),
      });
    }
    if (tool.kind === 'route') {
      addStop(place, title ?? '経由地 ' + ((route?.points.length ?? 0) + 1));
    }
    if (tool.kind === 'spot') supplement(place);
  }

  return (
    <div className={'stage' + (stage.image ? ' pictured' : '')}>
      <MapCanvas
        key={map.id}
        map={map}
        projection={stage.projection}
        image={stage.image}
        frame={stage.frame}
        terrain={stage.terrain}
        gaps={stage.gaps}
        places={
          !prefs.hidden.includes('place') && (!stage.image || !!stage.frame)
            ? map.places
            : unnamed
        }
        layout={stage.layout}
        sheets={stage.sheets}
        titles={stage.titles}
        buildings={stage.places}
        seat={stage.seat}
        picture={stage.picture}
        start={stage.start}
        marks={stage.marks}
        put={stage.put}
        clear={app.near}
        steps={steps ? app.steps!.at : 0}
        lines={stage.lines}
        areas={stage.areas}
        hot={app.hot || (info?.task?.id ?? '')}
        card={card}
        pile={stack}
        seats={seats}
        sit={sit}
        focus={focus}
        size={prefs.size * (book.start ? 1.2 : 1)}
        aiming={tool.kind !== 'pan'}
        placing={
          tool.kind === 'pan' || tool.kind === 'align'
            ? ''
            : tool.kind === 'route'
              ? 'stop'
              : 'point'
        }
        brightness={prefs.brightness}
        contrast={prefs.contrast}
        click={click}
        side={layers ? 280 : 0}
        locate={mine ? () => app.show(mine, 'me') : undefined}
      />
      {sheet && focus && !aligning && lost && (
        <div className="outside" role="status">
          選択した地点は、この地図画像の範囲外です。
          <button
            type="button"
            onClick={() =>
              setPrefs((now) => ({ customMaps: [...now.customMaps, map.id] }))
            }
          >
            標準の地図で表示する
          </button>
        </div>
      )}
      <div className="tools">
        <button
          type="button"
          className="fold"
          aria-expanded={!prefs.folded}
          aria-label={prefs.folded ? '計画を表示する' : '計画を隠す'}
          title={prefs.folded ? undefined : '計画を隠して地図を広げる'}
          onClick={() => setPrefs({ folded: !prefs.folded })}
        >
          {prefs.folded ? <PanelLeftOpen /> : <PanelLeftClose />}
          {prefs.folded && '計画を表示する'}
        </button>
        {wide && !layers && !aligning && <Quick />}
        <div className="toolset">
          <select
            aria-label="階"
            value={floor || (stage.folds && !stage.folds.now ? stacked : '')}
            onChange={({ target: { value } }) =>
              setPrefs({
                floor: value === stacked ? '' : value,
                // A single floor does not change how all of them are shown.
                ...(stage.folds &&
                  (!value || value === stacked) && { sheets: !value }),
              })
            }
          >
            {!(sheet && Object.keys(sheet.sheet.sections ?? {}).length > 1) && (
              <option value="">{stage.folds?.short[0] ?? 'すべての階'}</option>
            )}
            {stage.folds && (
              <option value={stacked}>{stage.folds.short[1]}</option>
            )}
            {stage.floors.map((f) => {
              const n = stage.perFloor.get(f);
              return (
                <option key={f} value={f}>
                  {f}
                  {n ? '（タスク' + n + '件）' : ''}
                  {stage.unseen(f) ? '（画像なし）' : ''}
                </option>
              );
            })}
            {stage.spare.length > 0 && (
              <optgroup label="ほかの階">
                {stage.spare.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </optgroup>
            )}
          </select>
          <button
            type="button"
            aria-expanded={layers}
            onClick={() => showLayers(!layers)}
          >
            <Layers />
            表示
          </button>
        </div>
        <Compass
          north={stage.north}
          turn={
            aligning
              ? undefined
              : () =>
                  setPrefs((now) => ({
                    turns: {
                      ...now.turns,
                      [map.id]: (stage.quarters + 1) % 4,
                    },
                  }))
          }
        />
      </div>
      {layers && !aligning && (
        <Display
          close={() => showLayers(false)}
          picture={!!stage.image}
          sheet={!!sheet}
          rest={stage.rest}
          folds={stage.folds}
        />
      )}
      {aligning && <Align floor={floor || '1F'} />}
      {!aligning && (
        <div className="dock" ref={dock}>
          {info && (
            <Card
              id={card}
              side={side}
              info={info}
              pile={
                <Pile ids={pile} of={stage.infos} card={card} press={press} />
              }
              building={stage.buildingAt(info.spot)}
              close={() => open('')}
              editPin={editPin}
              addStop={
                start && route
                  ? () => {
                      const n = addStop(info.spot, info.spot.title);
                      app.notify('ルートの' + n + '番目に追加しました。');
                    }
                  : undefined
              }
            />
          )}
          {!info && tool.kind === 'pan' && <Steps />}
          {tool.kind !== 'pan' && (
            <Hint
              tool={tool}
              floor={floor}
              last={
                tool.kind === 'route' && route?.points.length
                  ? () =>
                      change(
                        putRoute({
                          ...route,
                          points: route.points.slice(0, -1),
                        }),
                      )
                  : undefined
              }
            />
          )}
          {app.live.code &&
            mine &&
            (app.live.sharing || (!info && tool.kind === 'pan')) && (
              <PositionShare key={mine.at} fix={mine} />
            )}
          <div className="toolset" role="group" aria-label="地図の操作">
            {tools
              .filter(([kind]) =>
                kind === 'signal'
                  ? app.live.code
                  : // Few plan a route, so its tool comes with the first one.
                    kind !== 'route' ||
                    (start && (route || tool.kind === 'route')),
              )
              .map(([kind, name, Icon, what]) => (
                <button
                  key={kind}
                  type="button"
                  title={what}
                  data-tool={kind}
                  aria-pressed={tool.kind === kind}
                  disabled={kind === 'signal' && !app.live.live}
                  onClick={() => {
                    open('');
                    setTool({ kind });
                  }}
                >
                  <Icon />
                  {name}
                </button>
              ))}
          </div>
        </div>
      )}
      {spot && tool.task && (
        <SpotForm
          point={spot}
          task={tool.task}
          close={() => {
            supplement(null);
            setTool({ kind: 'pan' });
          }}
        />
      )}
    </div>
  );
}
/** What the player has put on the map, and how to say that it goes. */
function takes({ pin, mark, stop, manual, signal }: Info) {
  if (pin) return 'ピンを削除する';
  if (mark)
    return mark === 'start' ? '湧いた地点を削除する' : '現在地を削除する';
  if (stop) return 'ルートから外す';
  if (signal) return '合図を削除する';
  return manual !== undefined ? 'この地点を削除する' : '';
}
/** Takes it off the map. False when it is not the player's to take. */
function useTake() {
  const remove = useRemove();
  return (info: Info) => {
    if (info.pin) remove.pin(info.pin);
    else if (info.mark === 'start') remove.start();
    else if (info.mark) remove.fix();
    else if (info.stop) remove.stop(info.stop.route, info.stop.at);
    else if (info.signal) remove.signal(info.signal);
    else if (info.manual !== undefined) remove.manual(info.manual);
    else return false;
    return true;
  };
}

/** The marks that lie on each other, to get to the ones below. */
function Pile({
  ids,
  of,
  card,
  press,
}: {
  ids: string[];
  of: Map<string, Info>;
  card: string;
  press: (id: string, task?: string) => void;
}) {
  const rows = ids.flatMap((id) => {
    const info = of.get(id);
    return info ? [{ id, info }] : [];
  });
  const list = useRef<HTMLUListElement>(null);
  // The row of the open mark is in view, also if it is the last one.
  useLayoutEffect(() => {
    const row = list.current?.querySelector<HTMLElement>('[aria-pressed=true]');
    if (!row) return;
    const box = list.current!,
      top = row.offsetTop - box.offsetTop;
    if (top < box.scrollTop) box.scrollTop = top;
    else if (top + row.offsetHeight > box.scrollTop + box.clientHeight)
      box.scrollTop = top + row.offsetHeight - box.clientHeight;
  }, [card, rows.length]);
  if (rows.length < 2 || !ids.includes(card)) return null;
  return (
    <section className="pile">
      <h4>重なっているアイコン（{rows.length}）</h4>
      <ul ref={list}>
        {rows.map(({ id, info: { spot, task, layer } }) => (
          <li key={id}>
            <button
              type="button"
              aria-pressed={id === card}
              onClick={() => id !== card && press(id, task?.id)}
            >
              {task ? <Code task={task} /> : layer && <Sign layer={layer} />}
              <span>{spot.title}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Card({
  id,
  side,
  info,
  pile,
  building,
  close,
  editPin,
  addStop,
}: {
  id: string;
  /** Where it does not hide the place that it is about. */
  side: Side | '';
  info: Info;
  pile: ReactNode;
  /** The building around it whose floors can be shown. */
  building?: Place;
  close: () => void;
  editPin: (pin: Pin) => void;
  addStop?: () => void;
}) {
  const { plan, map, setExit, put, holds, ownSpots, crewSpots, putSpots } =
    useApp();
  const { crew, mates, guests, planned } = useApp();
  const shut = useShut(),
    take = useTake(),
    taking = takes(info),
    shown = useShown(),
    { setTool } = useApp();
  const current = useExit();
  // Another mark is read from its beginning.
  const box = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    box.current!.scrollTop = 0;
  }, [id]);
  const { spot, task, exit, pin, mark, stash, choice } = info;
  const chosen = task && progressOf(plan, task.id).chosen,
    key = choice?.startsWith('key/') ? choice.slice(4) : '';
  const going = crew
    .filter(
      ({ person: { exit: e } }) =>
        exit && e.mapId === map!.id && exitOf(map!, e.title) === exit,
    )
    .map((c) => c.name);
  return (
    <section
      className={('card ' + side).trim()}
      aria-label="選択した地点"
      ref={box}
    >
      <div className="card-head">
        <h3>{spot.title}</h3>
        <button
          type="button"
          className="quiet square"
          aria-label="閉じる"
          onClick={close}
        >
          <X />
        </button>
      </div>
      {pile}
      <Fragment key={id}>
        {info.lines.filter(Boolean).map((l) => (
          <p key={l}>{l}</p>
        ))}
        {mark === 'start' && (
          <section>
            <h4>いちばん近いタスク</h4>
            <NearBy />
          </section>
        )}
        {task && !!mates.needs.get(task.id)?.length && (
          <p>
            対象：
            <Names
              of={mates.needs.get(task.id)}
              own={planned.has(task.id) && !guests.has(task.id)}
            />
          </p>
        )}
        {spot.place && <p>場所：{spot.place}</p>}
        {choice && crewSpots.has(choice) && (
          <p>
            行きたい人：
            <Names of={crewSpots.get(choice)} own={ownSpots.has(choice)} />
          </p>
        )}
        {exit && !!going.length && (
          <p>
            ここから脱出する人：
            <Names of={going} own={exit === current} />
          </p>
        )}
        {exit && shut(exit) && (
          <p className="warning">この湧き地点からは使えません。</p>
        )}
        {exit && <HowTo exit={exit} />}
        {!!info.needed?.length && <NeededBy tasks={info.needed} />}
        {stash && <StashLook map={map!.key} stash={stash} />}
        {spot.photo && <PlacePhoto file={spot.photo} name={spot.title} />}
        {info.photos && <PhotoSet of={info.photos} name={spot.title} />}
        {!stash &&
          (spot.floor || (spot.altitude !== undefined && !spot.photo)) && (
            <p className="note">
              {[
                (spot.storey ?? spot.floor) &&
                  '階：' + (spot.storey ?? spot.floor),
                spot.altitude !== undefined &&
                  !spot.photo &&
                  '高さ：' + spot.altitude.toFixed(1) + ' m',
              ]
                .filter(Boolean)
                .join('　')}
            </p>
          )}
        {task && <PictureLink task={task} />}
        {info.subject && <Shots on={info.subject} name={spot.title} />}
        <div className="row">
          {exit && (
            <button
              type="button"
              className={exit === current ? undefined : 'primary'}
              onClick={() => {
                setExit(exit === current ? '' : exit.title, map!);
                close();
              }}
            >
              {exit === current
                ? 'この脱出地点の選択を解除する'
                : 'この脱出地点を使う'}
            </button>
          )}
          {task && (
            <button
              type="button"
              className={chosen ? undefined : 'primary'}
              onClick={() => put([task], !holds(task.id))}
            >
              {holds(task.id) ? 'レイドから外す' : 'レイドに追加する'}
            </button>
          )}
          {key && <OwnKey id={key} name={spot.title} />}
          {choice && (
            <button
              type="button"
              className={ownSpots.has(choice) || key ? undefined : 'primary'}
              onClick={() => putSpots([choice], !ownSpots.has(choice))}
            >
              {key
                ? ownSpots.has(choice)
                  ? '持ち物から外す'
                  : '持ち物に入れる'
                : ownSpots.has(choice)
                  ? 'レイドから外す'
                  : 'レイドに追加する'}
            </button>
          )}
          {key && <KeyLink id={key} name={spot.title} />}
          {pin && (
            <button type="button" onClick={() => editPin(pin)}>
              ピンを編集する
            </button>
          )}
          {mark === 'start' && (
            <button
              type="button"
              onClick={() => {
                setTool({ kind: 'start' });
                close();
              }}
            >
              湧いた地点を変更する
            </button>
          )}
          {taking && (
            <button
              type="button"
              className="danger"
              onClick={() => {
                take(info);
                close();
              }}
            >
              <Trash2 />
              {taking}
            </button>
          )}
          {building && !building.open && (
            <button type="button" onClick={building.press}>
              {building.name}の詳細図を表示
            </button>
          )}
          {addStop && !info.stop && (
            <button type="button" onClick={addStop}>
              ルートに追加する
            </button>
          )}
          {task && (
            <button type="button" onClick={() => go('tasks/' + task.id)}>
              タスクの詳細を見る
            </button>
          )}
          {task && <WikiLink task={task} />}
          {info.layer && (
            <button
              type="button"
              title="同じ種類のアイコンを、地図にまとめて表示しないようにします"
              onClick={() => {
                shown.hide(info.layer!);
                close();
              }}
            >
              <EyeOff />
              この種類を隠す
            </button>
          )}
        </div>
      </Fragment>
    </section>
  );
}

function Hint({
  tool,
  floor,
  last,
}: {
  tool: Tool;
  floor: string;
  /** Takes the last stop back. */
  last?: () => void;
}) {
  const app = useApp();
  const { state, locate, together, map, setTool, show, index, prefs } = app;
  const [typing, type] = useState(false),
    [wrong, fail] = useState(false);
  const { fix, sharing, sending } = state;
  const text = {
    pan: '',
    align: '',
    start: '湧いた地点を選択してください。',
    pin: 'ピンを置く場所を選択してください。',
    me: '現在地を選択してください。',
    signal: '合図を置く場所を選択してください。30秒で消えます。',
    route: '経由する場所かアイコンを、順番に選択してください。',
    spot:
      '「' +
      (index.get(tool.task ?? '')?.name ?? '') +
      '」の地点を選択してください。',
  }[tool.kind];
  /** What it is good for, for whoever uses it for the first time. */
  const use = {
    start:
      startRule(map!.key) === 'areas'
        ? '使える脱出地点の候補と、いちばん近いタスクが分かります。'
        : 'いちばん近いタスクが分かります。',
    pin: '名前とメモを付けて残せる目印です。',
    me: app.live.code && prefs.beacon && '仲間の地図にも90秒間表示します。',
  }[tool.kind as string];
  return (
    <div className="hint">
      <div className="row">
        <span className="grow">{text}</span>
        {last && (
          <button type="button" onClick={last}>
            1つ戻す
          </button>
        )}
        <button type="button" onClick={() => setTool({ kind: 'pan' })}>
          {tool.kind === 'route' ? '終了する' : 'やめる'}
        </button>
      </div>
      {use && <p className="note">{use}</p>}
      {tool.kind === 'signal' && (
        <div className="segmented" role="group" aria-label="合図の種類">
          {signalSchema.shape.kind.options.map((kind) => (
            <button
              key={kind}
              type="button"
              aria-pressed={(tool.signal ?? 'enemy') === kind}
              onClick={() => setTool({ ...tool, signal: kind })}
            >
              <Sketch name={signalLooks[kind][0]} />
              {signalNames[kind]}
            </button>
          ))}
        </div>
      )}
      {tool.kind === 'me' && (
        <>
          <div className="row">
            <button
              type="button"
              aria-expanded={typing}
              onClick={() => type(!typing)}
            >
              座標を入力する
            </button>
            {fix && (
              <button
                type="button"
                disabled={sending}
                onClick={() => void locate(null, false)}
              >
                現在地を削除する
              </button>
            )}
          </div>
          {app.live.code ? (
            <label className="inline">
              <input
                type="checkbox"
                checked={app.prefs.beacon}
                onChange={(e) => {
                  app.setPrefs({ beacon: e.target.checked });
                  if (sharing && !e.target.checked) void locate(fix, false);
                }}
              />
              置いた現在地を仲間と90秒間共有する
            </label>
          ) : app.room.possible ? (
            <a href="#/friends">仲間と現在地を共有するにはルームに参加</a>
          ) : (
            together && (
              <label className="inline">
                <input
                  type="checkbox"
                  disabled={sending}
                  checked={sharing}
                  onChange={(e) =>
                    void locate(
                      e.target.checked && fix && !fresh(fix, Date.now())
                        ? null
                        : fix,
                      e.target.checked,
                    )
                  }
                />
                現在地を仲間と90秒間共有する
              </label>
            )
          )}
          {state.unconfirmed && (
            <p role="alert">
              共有の停止を確認できません。最大90秒間、仲間に位置が表示される可能性があります。
            </p>
          )}
          {typing && (
            <form
              className="fields"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const optional = (name: string) =>
                  f.get(name) ? Number(f.get(name)) : undefined;
                try {
                  const next = fixSchema.parse({
                    ...project({
                      x: Number(f.get('x')),
                      z: Number(f.get('z')),
                      y: 0,
                    }),
                    altitude: optional('height'),
                    heading: optional('heading'),
                    mapId: map!.id,
                    floor: floor || '1F',
                    at: Date.now(),
                  });
                  fail(false);
                  void locate(next, app.live.code ? app.prefs.beacon : sharing);
                  show(next, 'me');
                  setTool({ kind: 'pan' });
                } catch {
                  fail(true);
                }
              }}
            >
              <label>
                X
                <input name="x" type="number" step="any" required />
              </label>
              <label>
                Z
                <input name="z" type="number" step="any" required />
              </label>
              <label>
                高さ
                <input name="height" type="number" step="any" />
              </label>
              <label>
                方角（0〜360）
                <input name="heading" type="number" min={0} max={360} />
              </label>
              <button className="primary" disabled={sending}>
                置く
              </button>
              {wrong && (
                <p role="alert">地図の範囲内の座標を入力してください。</p>
              )}
            </form>
          )}
        </>
      )}
    </div>
  );
}

function Display({
  close,
  picture,
  sheet,
  rest,
  folds,
}: {
  close: () => void;
  picture: boolean;
  sheet: boolean;
  /** What can be shown side by side, if anything. */
  folds?: { side: string; now: boolean };
  /** Whether the other tasks are shown right now. */
  rest: boolean;
}) {
  const { prefs, setPrefs, map, setTool } = useApp();
  const shown = useShown(),
    present = usePresent();
  const custom = prefs.customMaps.includes(map!.id);
  return (
    <section className="popover layers" aria-label="地図の表示">
      <div className="card-head">
        <h3>地図の表示項目</h3>
        <button
          type="button"
          className="quiet square"
          aria-label="閉じる"
          onClick={close}
        >
          <X />
        </button>
      </div>
      {layerGroups.map(([title, names]) => (
        <section key={title} aria-label={title}>
          <h4>{title}</h4>
          <ul>
            {(Object.keys(kinds) as Kind[])
              .filter((k) => names.includes(kinds[k].sign) && shown.count(k))
              .map((k) => (
                <li key={k}>
                  <label className="layer">
                    <Sign layer={kinds[k].sign} />
                    <span className="grow">{kinds[k].mine}</span>
                    {k !== 'exit' && <small>{shown.count(k)}</small>}
                    <input
                      type="checkbox"
                      role="switch"
                      aria-label={kinds[k].mine}
                      checked={!shown.muted(k)}
                      onChange={(e) => shown.mute(k, !e.target.checked)}
                    />
                  </label>
                </li>
              ))}
            {names.map((l) =>
              present(l) ? (
                <li key={l}>
                  <label className="layer">
                    <Sign layer={l} />
                    <span className="grow">{layerNames[l]}</span>
                    {l === 'keyOwn' && <small>{shown.owns}</small>}
                    {l === 'keyTask' && <small>未所持{shown.lacks}</small>}
                    <input
                      type="checkbox"
                      role="switch"
                      aria-label={layerNames[l]}
                      checked={l === 'rest' ? rest : shown.layer(l)}
                      onChange={(e) => {
                        const on = e.target.checked;
                        if (l === 'rest') return setPrefs({ rest: on });
                        shown.switchLayer(l, on);
                      }}
                    />
                  </label>
                </li>
              ) : (
                <li key={l} className="layer absent">
                  <Sign layer={l} />
                  <span className="grow">{layerNames[l]}</span>
                  {/* A switch that changes nothing would only confuse. */}
                  <small>
                    {!present(l, true)
                      ? 'なし'
                      : l === 'keyTask'
                        ? '所持済み'
                        : '未所持'}
                  </small>
                </li>
              ),
            )}
          </ul>
        </section>
      ))}
      <ul>
        <li>
          <label className="layer apart">
            <span className="grow">アイコン名を常に表示</span>
            <input
              type="checkbox"
              role="switch"
              checked={prefs.labels}
              onChange={(e) => setPrefs({ labels: e.target.checked })}
            />
          </label>
        </li>
        {folds && (
          <li>
            <label className="layer apart">
              <span className="grow">{folds.side}</span>
              <input
                type="checkbox"
                role="switch"
                // The same as the choice of the floor, in other words.
                checked={folds.now}
                onChange={(e) =>
                  setPrefs({ sheets: e.target.checked, floor: '' })
                }
              />
            </label>
          </li>
        )}
      </ul>
      <details>
        <summary>アイコンの意味</summary>
        <ul className="symbols">
          <ExitLegend />
          {(Object.keys(dangerNames) as Danger[]).map((kind) => (
            <li key={kind}>
              <Tiles
                look="hazard"
                tiles={[dangerTiles[kind]]}
                color={dangerTiles[kind].color}
              />
              {dangerNames[kind]}
            </li>
          ))}
        </ul>
        <p className="note">
          点線の枠は、レイドによって使えない、または出現しないことを表します。
        </p>
        <p className="note">
          白い札は、レイドに追加したタスクです。外枠の色はタスクごとに違い、一覧や持ち物でも同じ色です。
        </p>
      </details>
      <details>
        <summary>アイコンと地図画像の調整</summary>
        <label>
          アイコンの大きさ {prefs.size}%
          <input
            type="range"
            min={70}
            max={170}
            step={5}
            value={prefs.size}
            onChange={(e) => setPrefs({ size: Number(e.target.value) })}
          />
        </label>
        {(sheet || custom) && (
          <label className="inline">
            <input
              type="checkbox"
              checked={!custom}
              onChange={(e) => {
                const on = e.target.checked;
                setPrefs((now) => ({
                  customMaps: [
                    ...now.customMaps.filter((id) => id !== map!.id),
                    ...(on ? [] : [map!.id]),
                  ],
                }));
              }}
            />
            読み込んだ地図画像を使う
          </label>
        )}
        {picture ? (
          <>
            {(['brightness', 'contrast'] as const).map((k) => (
              <label key={k}>
                {k === 'brightness' ? '明るさ' : 'コントラスト'} {prefs[k]}%
                <input
                  type="range"
                  min={40}
                  max={180}
                  value={prefs[k]}
                  onChange={(e) => setPrefs({ [k]: Number(e.target.value) })}
                />
              </label>
            ))}
            {sheet && (
              <button type="button" onClick={() => setTool({ kind: 'align' })}>
                画像の位置を調整する
              </button>
            )}
          </>
        ) : (
          <p className="note">
            このマップには使用できる地図画像がないため、公開データにあるコンテナ、扉、出現地点を点で表示しています。
          </p>
        )}
        <button
          type="button"
          className="link"
          onClick={() => go('settings/maps')}
        >
          地図画像を設定する
        </button>
      </details>
    </section>
  );
}

function Align({ floor }: { floor: string }) {
  const { map, prefs, setPrefs, setTool } = useApp();
  const key = map!.id + '/' + floor,
    now = prefs.adjustments[key] ?? neutral;
  const set = (part: Partial<typeof neutral>) =>
    setPrefs((p) => ({
      adjustments: {
        ...p.adjustments,
        [key]: { ...(p.adjustments[key] ?? neutral), ...part },
      },
    }));
  return (
    <section className="popover" aria-label="画像の位置合わせ">
      <h3>画像の位置合わせ（{floor}）</h3>
      <p className="note">
        脱出地点のアイコンを、画像上の同じ場所までドラッグしてください。細かいずれはスライダーで調整できます。保存済みの座標は変わりません。
      </p>
      {(
        [
          ['x', '左右', -120, 120, 1, ''],
          ['y', '上下', -120, 120, 1, ''],
          ['percent', '倍率', 75, 125, 0.5, '%'],
          ['degrees', '回転', -15, 15, 0.1, '°'],
        ] as const
      ).map(([field, name, min, max, step, unit]) => (
        <label key={field}>
          {name} {now[field]}
          {unit}
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={now[field]}
            onChange={(e) => set({ [field]: Number(e.target.value) })}
          />
        </label>
      ))}
      <div className="row">
        <button type="button" onClick={() => set(neutral)}>
          初期値に戻す
        </button>
        <button
          type="button"
          className="primary"
          onClick={() => setTool({ kind: 'pan' })}
        >
          調整を終了する
        </button>
      </div>
    </section>
  );
}

/** Spots the data does not know are added by hand, always with a source. */
function SpotForm({
  point,
  task,
  close,
}: {
  point: Point & { floor: string };
  task: string;
  close: () => void;
}) {
  const { change, act, map, index } = useApp();
  return (
    <Dialog title="タスクの地点を追加" close={close}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget),
            at = Date.now();
          if (
            act('「' + index.get(task)?.name + '」の地点を追加しました。', () =>
              change((b) => ({
                ...b,
                manual: [
                  ...b.manual.filter((m) => m.at !== at),
                  {
                    ...point,
                    mapId: map!.id,
                    taskId: task,
                    source: String(f.get('source')).trim(),
                    certainty:
                      f.get('certainty') === '候補' ? '候補' : '確認済',
                    at,
                  },
                ],
              })),
            )
          )
            close();
        }}
      >
        <label>
          出典
          <input
            name="source"
            autoFocus
            required
            maxLength={100}
            pattern=".*\S.*"
            placeholder="例：自分で確認、wikiwiki"
          />
        </label>
        <fieldset>
          <legend>確認状況</legend>
          <label className="inline">
            <input
              type="radio"
              name="certainty"
              value="確認済"
              defaultChecked
            />
            確認済み
          </label>
          <label className="inline">
            <input type="radio" name="certainty" value="候補" />
            候補（未確認）
          </label>
        </fieldset>
        <div className="dialog-foot">
          <button className="primary">追加する</button>
        </div>
      </form>
    </Dialog>
  );
}
