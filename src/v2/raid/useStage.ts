import { useMemo } from 'react';
import { markerColors } from '../../types/domain';
import {
  floors as levels,
  fresh,
  type Fix,
  type Pin,
  type Route,
} from '../../types/raid';
import { useApp } from '../context';
import { frameIn, gapsOf, useDrawing } from '../map/drawings';
import { northUp, sheetView, usePicture } from '../map/image';
import type { Area, Line, Mark } from '../map/MapCanvas';
import { exitTiles, hues, looks, signalLooks } from '../map/glyphs';
import { signalLifetime, signalNames } from '../room/person';
import { onLevel } from '../map/levels';
import { useFloor } from './useFloor';
import { northAt, spun } from '../map/projection';
import { size } from '../../features/map/world';
import { spotsOn, timesOf, type TaskSpot } from '../logic/plan';
import { goalDone, progressOf } from '../logic/progress';
import {
  sideOf,
  termsOf,
  type Exit,
  type Spot,
  type Stash,
  type Task,
} from '../types';
import { oneMap } from '../logic/codes';
import { exitSubject, placeSubject } from '../pictures/list';
import type { Kind, LayerName } from '../data/usePrefs';
import { useNow } from '../ui/useNow';
import { byName } from '../logic/team';
import { exitOf, useExit, useShut, useStart } from './choice';
import {
  choosable,
  comesAt,
  layerTiles,
  linesOn,
  stashId,
  useThings,
  type Thing,
} from './things';
import { kinds, useShown } from './useShown';

/** What the card below the map says about the pressed mark. */
export interface Info {
  spot: Omit<Spot, 'mapId'>;
  lines: string[];
  task?: Task;
  /** Tasks that need the key of this door. */
  needed?: Task[];
  stash?: Stash;
  exit?: Exit;
  pin?: Pin;
  /** What the player has marked by hand besides pins. */
  mark?: 'start' | 'me';
  /** Id of an own signal. */
  signal?: string;
  /** What switches it on and off. */
  layer?: LayerName;
  /** A stop of the own route. */
  stop?: { route: Route; at: number };
  /** When a place was added to a task by hand. */
  manual?: number;
  /** Id of a place or key that can be put into the raid. */
  choice?: string;
  /** What its pictures are filed under. */
  subject?: string;
}

/** Everything drawn on the map, derived from the plan and the settings. */
export function useStage(
  card: string,
  open: (id: string, task?: string) => void,
) {
  const app = useApp();
  // Read from the plan, so that tasks of teammates are on the map as well.
  const { map, plan: book, prefs, state, catalog, picked, pictures } = app;
  const { planned, codes, colors, shownFor, mates, guests, initials, name } =
    app;
  const { routeId, change, setPrefs, focus, crew, live } = app;
  const { verdicts, found } = app;
  const aligning = app.tool.kind === 'align';
  const now = useNow(5000);
  const exit = useExit(),
    begun = useStart();
  const shut = useShut();
  const things = useThings(true),
    view = useShown();
  const { shownSpots: taken, seen, tints, viewed, ownSpots, crewSpots } = app;

  const { custom, floor, floors, separate } = useFloor();
  const adjustment = map && prefs.adjustments[map.id + '/' + (floor || '1F')];
  const sheet = useMemo(
    () =>
      map && !custom
        ? sheetView(map, pictures.images, floor || '1F', adjustment)
        : null,
    [map, custom, pictures.images, floor, adjustment],
  );
  const picture = usePicture(map, floor || '1F', pictures.busy ? 0 : 1);
  const own = sheet?.image ?? picture;
  const drawn = useDrawing(own ? undefined : map, floor);
  const image = own ?? drawn?.image ?? null;
  const drawing = drawn?.drawing;
  // While a picture is being aligned, it stays as it is in the file.
  const quarters = (!aligning && map && prefs.turns[map.id]) || 0;
  const flat =
    sheet?.projection ??
    northUp(picture ? 0 : (drawing?.turn ?? map?.turn ?? 0));
  const projection = spun(flat, quarters);
  const north = map
    ? northAt(projection, map, map.exits[0] ?? { x: size / 2, y: size / 2 })
    : 0;
  const start = useMemo(() => {
    if (!sheet?.start) return null;
    const { width: w, height: h } = flat,
      { cx, cy, half } = sheet.start;
    const [x, y] = [
      [cx, cy],
      [h - cy, cx],
      [w - cx, h - cy],
      [cy, w - cx],
    ][quarters] as [number, number];
    return { cx: x, cy: y, half };
  }, [sheet, flat, quarters]);
  const frame = useMemo(
    () => (drawing ? frameIn(drawing, projection) : null),
    [drawing, projection],
  );

  const gaps = useMemo(
    () => (own ? undefined : gapsOf(drawing)),
    [own, drawing],
  );

  // Unless it is switched, the map shows other tasks while a filter asks for them.
  const rest = prefs.rest ?? !!found;
  // As text, so that the marks only change when one of them does.
  const kindList = Object.keys(kinds) as Kind[],
    narrowed = kindList.filter(view.narrow).join(),
    muted = kindList.filter(view.muted).join();

  const { marks, lines, areas, infos, perFloor } = useMemo(() => {
    const marks: Mark[] = [],
      lines: Line[] = [],
      areas: Area[] = [],
      infos = new Map<string, Info>(),
      perFloor = new Map<string, number>();
    if (!map) return { marks, lines, areas, infos, perFloor };
    const shown = (layer: string) => !prefs.hidden.includes(layer);
    const narrow = new Set(narrowed.split(',')),
      off = new Set(muted.split(','));
    const here = (s: {
      mapId: string;
      floor?: string;
      levels?: Record<string, unknown>;
    }) =>
      s.mapId === map.id &&
      (onLevel(s, floor) ||
        // A picture without this floor can only show it on the ones it has.
        !!(separate && s.floor && !separate.includes(s.floor)));
    /** The same badges for everybody, in the same order on every screen. */
    const badges = (others: string[], mine: boolean) =>
      mates.names.length
        ? [...others, ...(mine ? [name] : [])]
            .filter(Boolean)
            .sort(byName)
            .map((n) => ({ text: initials.get(n)!, color: tints.get(n)! }))
        : undefined;
    const whoWants = (id: string) =>
      badges(crewSpots.get(id) ?? [], ownSpots.has(id));
    const add = (mark: Mark, info: Info) => {
      const level = info.spot.storey ?? info.spot.floor,
        upper = level && level !== '1F';
      marks.push({
        ...mark,
        level: upper ? level : undefined,
        badge: !floor && mark.look !== 'rest',
        named:
          mark.named ||
          (prefs.labels &&
            mark.look !== 'rest' &&
            mark.look !== 'stash' &&
            // One name is enough for the places of one task.
            !(mark.group && marks.some((m) => m.group === mark.group))),
        selected: card === mark.id || mark.selected,
        pick: () => open(mark.id, info.task?.id),
      });
      infos.set(mark.id, {
        ...info,
        subject:
          info.subject ??
          (info.choice
            ? placeSubject(info.choice)
            : info.exit && exitSubject(map.key, info.exit.title)),
      });
      if (card === mark.id && info.spot.outline)
        areas.push({
          points: info.spot.outline,
          color: mark.ring ?? mark.color ?? '#efc374',
        });
    };

    for (const task of catalog.tasks) {
      const chosen = planned.has(task.id),
        code = codes.get(task.id)!,
        { status } = progressOf(book, task.id);
      const kind =
        chosen || picked === task.id
          ? 'task'
          : status === 'active' ||
              // Somebody looked for just this task, so it is worth a full mark.
              (found && found.length < 4 && found.includes(task))
            ? 'active'
            : (
                  found
                    ? found.includes(task)
                    : status === 'open' &&
                      verdicts.get(task.id)?.state !== 'locked'
                )
              ? 'rest'
              : null;
      if (!kind || (chosen && picked !== task.id && !shownFor(task.id)))
        continue;
      // Who needs it, in the same order on every screen.
      const mine = chosen && !guests.has(task.id),
        people = chosen ? (mates.needs.get(task.id) ?? []) : [];
      if (
        picked !== task.id &&
        !(kind === 'rest' ? rest : shown(kind)) &&
        !(rest && found?.includes(task))
      )
        continue;
      // Looking up a finished task shows where it was.
      const all = status === 'done' && !chosen;
      // Goals at the same place share one mark.
      const places = new Map<string, TaskSpot[]>();
      spotsOn(task, map.id, book, all).forEach((spot, i) => {
        const key = spot.goal ? spot.letter : 'own' + i;
        places.set(key, [...(places.get(key) ?? []), spot]);
      });
      for (const [key, spots] of places) {
        const spot = spots[0]!,
          text = code + spot.letter,
          candidate = spots.every((s) => s.candidate),
          hours = timesOf(spots.flatMap((s) => s.goal ?? []));
        if (kind !== 'rest' && spot.floor)
          perFloor.set(spot.floor, (perFloor.get(spot.floor) ?? 0) + 1);
        if (!here(spot)) continue;
        add(
          {
            id: 'task/' + task.id + '/' + key,
            group: task.id,
            look: kind,
            x: spot.x,
            y: spot.y,
            text: kind === 'rest' ? '' : text,
            title: text + ' ' + task.name,
            // The letter of the code names the trader.
            color: hues.plain,
            ring: colors.get(task.id),
            dashed: candidate,
            people: badges(people, mine),
          },
          {
            spot: { ...spot, title: text + ' ' + task.name },
            task,
            layer: kind,
            manual: spot.at,
            // The letters start anew on every map.
            subject: oneMap(task) ? text : code,
            lines: [
              ...new Set(
                spots.map(
                  (s) => s.goal?.text ?? '手動で追加した地点。出典：' + s.title,
                ),
              ),
              ...(hours.length ? ['進められる時間：' + hours.join('、')] : []),
              ...(candidate
                ? ['候補地点の1つです。ほかの候補地点の場合もあります。']
                : []),
            ],
          },
        );
      }
    }

    // What was just looked up in a list is shown in any case.
    const asked = (...at: Spot[]) =>
      !!focus?.points.some((p) => at.some((s) => p.x === s.x && p.y === s.y));
    map.exits.forEach((e, i) => {
      if (!here(e)) return;
      const scav = e.faction === 'scav',
        chosen = e === exit;
      const theirs = crew.filter(
        (c) =>
          c.person.exit.mapId === map.id &&
          (!viewed || viewed === c.name) &&
          e === exitOf(map, c.person.exit.title),
      );
      if (!((chosen || theirs.length) && !off.has('exit')) && !asked(e)) {
        if (chosen || narrow.has('exit')) return;
        if (!(shown(scav ? 'scav' : 'exit') || (e.scav && shown('scav'))))
          return;
      }
      add(
        {
          id: 'exit/' + i,
          look: 'exit',
          tiles: exitTiles(e.ways, scav),
          x: e.x,
          y: e.y,
          title: e.title + (termsOf(e) && '（' + termsOf(e) + '）'),
          name: e.title,
          note: shut(e)
            ? '使用不可'
            : [
                e.unsure && '不確定',
                e.brief,
                theirs.length &&
                  !chosen &&
                  theirs.map((c) => c.name).join('、') + 'が選択',
              ]
                .filter(Boolean)
                .join('・'),
          dashed: e.unsure,
          named: true,
          people:
            chosen || theirs.length
              ? badges(
                  theirs.map((c) => c.name),
                  chosen,
                )
              : undefined,
          selected: chosen,
          dim: scav,
          shut: shut(e),
          // While a picture is being aligned, dragging an exit moves the picture.
          move:
            aligning && sheet
              ? (to) => {
                  const next = sheet.view.align(e, to);
                  if (next)
                    setPrefs((now) => ({
                      adjustments: {
                        ...now.adjustments,
                        [map.id + '/' + (floor || '1F')]: next,
                      },
                    }));
                }
              : undefined,
          color: hues.exitFrame,
        },
        {
          spot: e,
          exit: e,
          layer: scav ? 'scav' : 'exit',
          lines: [
            sideOf(e) + 'の脱出地点' + (termsOf(e) && '。種類：' + termsOf(e)),
            ...(e.unsure
              ? ['不確定の脱出地点です。使えないレイドがあります。']
              : []),
            ...(e.english ? ['英語版の表示：' + e.english] : []),
            ...(theirs.length
              ? ['選んだ仲間：' + theirs.map((c) => c.name).join('、')]
              : []),
          ],
        },
      );
    });
    if (shown('transit'))
      map.transits.forEach((t, i) => {
        if (here(t))
          add(
            {
              id: 'transit/' + i,
              look: 'transit',
              tiles: layerTiles.transit!.tiles,
              x: t.x,
              y: t.y,
              title: t.title,
              named: true,
              color: looks.transit[1],
            },
            {
              spot: t,
              layer: 'transit',
              lines: ['別マップへの移動地点です。'],
            },
          );
      });
    for (const s of map.stashes ?? []) {
      const id = stashId(s),
        chosen = taken.has(id);
      if (
        here(s) &&
        (asked(s) ||
          (chosen ? !off.has('stash') : shown('stash') && !narrow.has('stash')))
      )
        add(
          {
            id: 'stash/' + s.n,
            group: id,
            chosen,
            people: chosen ? whoWants(id) : undefined,
            dim: seen.has(id),
            look: 'stash',
            shape: s.kind,
            tag: String(s.n),
            x: s.x,
            y: s.y,
            title: '隠しスタッシュ' + s.n + '（' + s.title + '）',
            color: looks.stash[1],
          },
          {
            spot: { ...s, title: '隠しスタッシュ' + s.n },
            stash: s,
            layer: 'stash',
            lines: [],
            choice: id,
          },
        );
    }
    if (shown('hazard'))
      for (const h of map.hazards)
        if (h.outline && here(h))
          areas.push({
            points: h.outline,
            color: looks.hazard[1],
            // The edge of the map and shelling cover much more than mines.
            dashed: h.kind === 'mortar',
            fill: { mortar: 0.04, border: 0.1 }[h.kind as string] ?? 0.22,
          });
    /** A class of keys stands for the ones that the player has. */
    const held = (t: Thing, layer: string) =>
      t.look !== 'key' || layer === 'keyTask' || t.own || shown('keyRest');
    for (const t of things) {
      // Keys for the tasks in the raid have a switch of their own.
      const wanted = t.urgent && (t.look !== 'key' || shown('keyTask'));
      if (
        !wanted &&
        !(t.chosen && !off.has(t.look)) &&
        !asked(...t.spots) &&
        (t.absent ||
          t.chosen ||
          narrow.has(t.look) ||
          !t.layers.some((l) => shown(l) && held(t, l)))
      )
        continue;
      t.spots.forEach((s, i) => {
        if (!here(s)) return;
        if (t.look === 'loot' && s.outline)
          areas.push({
            points: s.outline,
            color: looks.loot[1],
            fill: 0.13,
            bare: !t.chosen,
          });
        add(
          {
            id: t.id + '/' + i,
            group: t.id,
            look: t.look,
            tiles: t.tiles,
            x: s.x,
            y: s.y,
            title: t.title,
            note: t.absent
              ? 'この時刻には出現しません'
              : (t.levels?.[floor]?.note ?? t.note),
            // The door of an unknown key is not worth the room for its name.
            named: t.look !== 'key' || t.urgent || t.chosen || !!t.own,
            color: t.color,
            dashed: t.dashed,
            chosen: t.chosen,
            people: t.chosen ? whoWants(t.id) : undefined,
            dim: seen.has(t.id),
          },
          {
            spot: { ...s, title: t.title },
            lines: [
              ...(t.absent ? [comesAt(t.time!)] : []),
              ...linesOn(t, floor),
            ],
            layer: t.layers.find(shown) ?? t.layers[0],
            needed: t.tasks,
            choice: choosable(t) ? t.id : undefined,
          },
        );
      });
    }

    if (begun)
      add(
        {
          id: 'start',
          look: 'pin',
          glyph: 'start',
          x: begun.x,
          y: begun.y,
          title: '湧いた地点',
          named: true,
          color: hues.plain,
        },
        {
          spot: { ...begun, title: '湧いた地点' },
          lines: ['使える脱出地点とルートの判定に使います。'],
          mark: 'start',
        },
      );
    // Signals are short news, so no switch and no floor hides them.
    for (const { who, own, list } of [
      { who: '自分', own: true, list: live.signals },
      ...crew.map((c) => ({
        who: c.name,
        own: false,
        list: c.person.signals,
      })),
    ])
      for (const s of list) {
        if (s.mapId !== map.id) continue;
        const [glyph, color] = signalLooks[s.kind],
          title = signalNames[s.kind];
        add(
          {
            id: 'signal/' + s.id,
            look: 'signal',
            glyph,
            color,
            x: s.x,
            y: s.y,
            title: own ? title : who + '：' + title,
            named: true,
            level: s.floor === '1F' ? undefined : s.floor,
            badge: true,
          },
          {
            spot: { ...s, title },
            lines: [
              who +
                'の合図（' +
                new Date(s.at).toLocaleTimeString('ja-JP') +
                '）。置いてから' +
                signalLifetime / 1000 +
                '秒で消えます。',
            ],
            signal: own ? s.id : undefined,
          },
        );
      }
    const members = [
      { name: '自分', userId: '', color: state.color, book, fix: state.fix },
      ...state.friends,
    ];
    for (const m of members) {
      const own = !m.userId;
      if (shown('pin'))
        for (const p of m.book.pins)
          if (here(p) && (own || shown('friend')))
            add(
              {
                id: 'pin/' + m.userId + p.id,
                look: 'pin',
                glyph: p.icon,
                x: p.x,
                y: p.y,
                title: (own ? '' : m.name + ': ') + p.name,
                named: true,
                color: markerColors[p.color].hex,
                move: own
                  ? (to) => {
                      change(
                        (b) => ({
                          ...b,
                          pins: b.pins.map((x) =>
                            x.id === p.id ? { ...x, ...to } : x,
                          ),
                        }),
                        '「' + p.name + '」を移動しました。',
                        (b) => ({
                          ...b,
                          pins: b.pins.map((x) =>
                            x.id === p.id ? { ...x, x: p.x, y: p.y } : x,
                          ),
                        }),
                      );
                    }
                  : undefined,
              },
              {
                spot: { ...p, title: p.name },
                pin: own ? p : undefined,
                layer: own ? 'pin' : 'friend',
                lines: [
                  ...(p.note ? [p.note] : []),
                  ...(own ? [] : [m.name + 'のピン']),
                ],
              },
            );
      const visible = (fix: Fix) => own || fresh(fix, now);
      if (
        m.fix &&
        here(m.fix) &&
        visible(m.fix) &&
        shown(own ? 'me' : 'friend')
      )
        add(
          {
            id: 'fix/' + m.userId,
            look: own ? 'me' : 'friend',
            glyph: own || m.fix.heading !== undefined ? 'me' : undefined,
            text: m.name.slice(0, 1),
            x: m.fix.x,
            y: m.fix.y,
            title: own ? '現在地' : m.name,
            named: !own,
            color: markerColors[m.color].hex,
            dim: !fresh(m.fix, now),
            // Typed in as the compass of the game shows it.
            heading:
              m.fix.heading === undefined ? undefined : m.fix.heading + north,
          },
          {
            spot: { ...m.fix, title: own ? '現在地' : m.name + 'の位置' },
            lines: [
              new Date(m.fix.at).toLocaleTimeString('ja-JP') + 'に手動で指定',
            ],
            mark: own ? 'me' : undefined,
            layer: own ? 'me' : 'friend',
          },
        );
      const routes = m.book.routes.filter((r) => r.mapId === map.id);
      // Without a marked starting point, routes are not in use.
      const route =
        own && begun
          ? (routes.find((r) => r.id === routeId) ?? routes[0])
          : undefined;
      for (const r of own ? (route ? [route] : []) : routes) {
        if (!shown(own ? 'route' : 'friend')) continue;
        const color = own ? '#eef1f0' : markerColors[m.color].hex;
        lines.push({
          // The own route leaves from the place where the raid began.
          points: [...(own && begun ? [begun] : []), ...r.points.filter(here)],
          color,
          dashed: !own,
        });
        r.points.forEach((p, i) => {
          if (here(p))
            add(
              {
                id: 'stop/' + m.userId + r.id + '/' + i,
                look: 'stop',
                text: String(i + 1),
                x: p.x,
                y: p.y,
                title: i + 1 + ' ' + p.name,
                color,
                dim: p.reached,
              },
              {
                spot: { ...p, title: i + 1 + ' ' + p.name },
                layer: own ? 'route' : 'friend',
                stop: own ? { route: r, at: i } : undefined,
                lines: [own ? r.name : m.name + 'の「' + r.name + '」'],
              },
            );
        });
      }
      if (!own && shown('friend'))
        for (const task of catalog.tasks) {
          const p = progressOf(m.book, task.id);
          if (!p.chosen || p.status === 'done' || planned.has(task.id))
            continue;
          spotsOn(task, map.id, m.book).forEach((spot, i) => {
            if (!here(spot) || (spot.goal && goalDone(m.book, task, spot.goal)))
              return;
            add(
              {
                id: 'their/' + m.userId + task.id + '/' + i,
                group: task.id,
                look: 'task',
                text: codes.get(task.id)! + spot.letter,
                x: spot.x,
                y: spot.y,
                title: m.name + ': ' + task.name,
                color: markerColors[m.color].hex,
                dashed: spot.candidate,
              },
              {
                spot: { ...spot, title: task.name },
                task,
                layer: 'friend',
                lines: [m.name + 'のタスク', spot.goal?.text ?? ''],
              },
            );
          });
        }
    }
    return { marks, lines, areas, infos, perFloor };
  }, [
    north,
    things,
    narrowed,
    muted,
    taken,
    seen,
    crew,
    live.signals,
    change,
    setPrefs,
    aligning,
    sheet,
    map,
    book,
    prefs.hidden,
    prefs.labels,
    rest,
    separate,
    floor,
    card,
    open,
    catalog,
    planned,
    shownFor,
    mates,
    guests,
    initials,
    tints,
    viewed,
    ownSpots,
    crewSpots,
    name,
    codes,
    colors,
    verdicts,
    found,
    picked,
    exit,
    state,
    routeId,
    focus,
    begun,
    shut,
    now,
  ]);
  return {
    north,
    quarters,
    start,
    map,
    floor,
    floors,
    /** False for a place on a floor that is not shown now. */
    onFloor: (f?: string) =>
      !floor || !f || f === floor || !!(separate && !separate.includes(f)),
    /** Floors that neither a picture nor a mark of this map uses. */
    spare: separate ? [] : levels.filter((f) => !floors.includes(f)),
    /** Places of chosen and held tasks on each floor. */
    perFloor,
    /** True when the drawing has nothing of its own for a floor. */
    unseen: (f: string) => !!drawing && f !== '1F' && !drawing.floors?.[f],
    rest,
    image,
    frame,
    /** The dots stand in for a drawing that is missing or failed to load. */
    terrain: !image && (!drawn || drawn.failed),
    gaps: image ? gaps : undefined,
    sheet,
    projection,
    marks,
    lines,
    areas,
    info: infos.get(card),
    adjustment,
    now,
  };
}
