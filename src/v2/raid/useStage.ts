import { useMemo } from 'react';
import { markerColors, type Point } from '../../types/domain';
import {
  floors as levels,
  fresh,
  type Fix,
  type Pin,
  type Route,
} from '../../types/raid';
import { useApp } from '../context';
import {
  drawings,
  gapsOf,
  pictureIn,
  spreadOf,
  useDrawing,
  type Turned,
} from '../map/drawings';
import { northUp, sheetView, usePicture } from '../map/image';
import type { Area, Line, Mark } from '../map/MapCanvas';
import type { Placed } from '../map/panels';
import {
  exitTiles,
  stepTile,
  gateTiles,
  hues,
  looks,
  pieceTile,
  signalLooks,
} from '../map/glyphs';
import { signalLifetime, signalNames } from '../room/person';
import { onLevel } from '../map/levels';
import { useFloor } from './useFloor';
import { useLayout, type Seat } from './useLayout';
import { useNear } from './useNear';
import { northAt, spun } from '../map/projection';
import { project, size } from '../../features/map/world';
import { gates, named as toldAbove, pieces, shortOf } from '../data/gates';
import { exitPhotos, type Photos } from '../data/photos';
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
import { stepsAt, stopsOf } from '../logic/stops';
import { exitOf, useExit, useShut, useStart } from './choice';
import {
  choosable,
  comesAt,
  keyOn,
  layerTiles,
  linesOn,
  stashId,
  useThings,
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
  photos?: Photos;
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

/** A place whose height is not known. */
const onGround = ([x, z]: readonly [number, number]): Point => {
  const at = project({ x, y: 0, z });
  return { x: at.x, y: at.y };
};
/** The id of a place without the floor beside the map on which it was pressed. */
const bare = (id: string) => id.split('@')[0]!;

/** Everything drawn on the map, derived from the plan and the settings. */
export function useStage(
  card: string,
  open: (id: string, task?: string) => void,
  /** The building whose floors are shown beside the map. */
  opened: string,
  enter: (id: string) => void,
) {
  const app = useApp();
  // Read from the plan, so that tasks of teammates are on the map as well.
  const { map, plan: book, prefs, state, catalog, picked, pictures } = app;
  const { planned, codes, colors, shownFor, mates, guests, initials, name } =
    app;
  const { routeId, change, notify, setPrefs, focus, crew, live } = app;
  const { verdicts, found } = app;
  const aligning = app.tool.kind === 'align';
  const now = useNow(5000);
  const exit = useExit(),
    stops = useMemo(() => (map ? stopsOf(map, exit) : []), [map, exit]),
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
  // With its inside beside it, the map shows what is outside.
  const outside = map && !floor && prefs.sheets && drawings[map.key]?.beside,
    drawn = useDrawing(
      own ? undefined : map,
      (outside && outside.view) || floor,
    );
  const image = own ?? drawn?.image ?? null;
  const drawing = drawn?.drawing;
  // While a picture is being aligned, it stays as it is in the file.
  const quarters =
    aligning || !map
      ? 0
      : (prefs.turns[map.id] ?? (own ? 0 : (drawing?.quarters ?? 0)));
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
    () => (drawing ? spreadOf(drawing, projection) : null),
    [drawing, projection],
  );
  const placed = useMemo<Turned>(() => {
    if (drawing) return pictureIn(drawing, projection, quarters);
    const { width, height } = projection,
      lying = quarters % 2 === 1;
    return {
      x: width / 2,
      y: height / 2,
      width: lying ? height : width,
      height: lying ? width : height,
      angle: 90 * quarters,
    };
  }, [drawing, projection, quarters]);

  const { seats, fits, ...beside } = useLayout(
    map,
    own || aligning || drawn?.failed ? undefined : drawing,
    projection,
    quarters,
    floor,
    opened,
    enter,
  );
  const unfolded = !!beside.layout?.ground;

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

  // They stand out as long as they are recommended.
  const around = useNear(),
    advised = app.near > 0 || bare(card) === 'start',
    near = useMemo(() => (advised ? around : []), [advised, around]);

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
    type Here = Point & {
      mapId: string;
      floor?: string;
      levels?: Record<string, unknown>;
    };
    const shownFloor = (s: Here) =>
      onLevel(s, floor) ||
      // A picture without this floor can only show it on the ones it has.
      !!(separate && s.floor && !separate.includes(s.floor));
    /** Where it is drawn: on the map, on a floor beside it, or on both. */
    const seated = (s: Here, stays?: boolean) =>
      s.mapId === map.id ? seats(s, shownFloor(s), stays) : [];
    const here = (s: Here) => seated(s).length > 0;
    /** Its place on the floors side by side, if that is how they are shown. */
    const on = (s: Here): Placed => ({
      x: s.x,
      y: s.y,
      panel: unfolded ? seated(s)[0]?.panel : undefined,
    });
    /** An area, on each of the floors on which its place is drawn. */
    const addArea = (s: Here, area: Area) => {
      for (const { panel } of seated(s))
        if (fits(area.points, panel)) areas.push({ ...area, panel });
    };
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
    const add = (
      mark: Mark,
      info: Info,
      /** What there is to say about only one of several floors. */
      on?: (
        floor: string,
        beside: boolean,
      ) => {
        note?: string;
        lines: string[];
        tiles?: Mark['tiles'];
        named?: boolean;
        firm?: boolean;
      },
      levels?: Record<string, unknown>,
    ) => {
      const level = info.spot.storey ?? info.spot.floor,
        upper = level && level !== '1F',
        place = { ...info.spot, mapId: map.id, levels },
        // The way to an exit begins on the map, whatever floor it is on.
        found = seated(place, !!info.exit),
        // One name is enough for the places of one task.
        first = !(mark.group && marks.some((m) => m.group === mark.group));
      const chosen = bare(card) === mark.id;
      // A signal is on the map even when its floor is not.
      for (const { panel, floor: own } of found.length ? found : [{} as Seat]) {
        const id = panel ? mark.id + '@' + panel : mark.id,
          {
            note = mark.note,
            lines = info.lines,
            tiles = mark.tiles,
            named = mark.named,
            firm = mark.firm,
          } = on?.(own ?? floor, !!panel) ?? {};
        marks.push({
          ...mark,
          id,
          panel,
          note,
          tiles,
          firm,
          level: upper ? level : undefined,
          floor: own ?? info.spot.floor,
          // A floor with its own drawing has its name above it.
          badge: !floor && !own && mark.look !== 'rest',
          // The floors in its name are another floor each now.
          name: own
            ? (mark.name ?? mark.title).replace(/（[^（）]*階[^（）]*）$/, '')
            : mark.name,
          named:
            named ||
            (prefs.labels &&
              mark.look !== 'rest' &&
              mark.look !== 'stash' &&
              first),
          selected: chosen || mark.selected,
          pick: () => open(id, info.task?.id),
        });
        const whole = {
          ...info,
          lines,
          subject:
            info.subject ??
            (info.choice
              ? placeSubject(info.choice)
              : info.exit && exitSubject(map.key, info.exit.title)),
        };
        infos.set(id, whole);
        // The floors beside the map can close while the card stays open.
        if (!infos.has(mark.id)) infos.set(mark.id, whole);
      }
      if (chosen && info.spot.outline)
        addArea(place, {
          points: info.spot.outline,
          color: mark.ring ?? mark.color ?? '#efc374',
        });
    };

    // What was just looked up in a list is shown in any case.
    const asked = (...at: Spot[]) =>
      !!focus?.points.some((p) => at.some((s) => p.x === s.x && p.y === s.y));
    const close = new Map(near.map((n) => [n.task.id, n]));
    for (const task of catalog.tasks) {
      const chosen = planned.has(task.id),
        first = close.get(task.id)?.spot,
        code = codes.get(task.id)!,
        { status } = progressOf(book, task.id);
      const usual =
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
      const kind = usual ?? (first ? 'rest' : null);
      if (
        !kind ||
        (chosen && !first && picked !== task.id && !shownFor(task.id))
      )
        continue;
      // Who needs it, in the same order on every screen.
      const mine = chosen && !guests.has(task.id),
        people = chosen ? (mates.needs.get(task.id) ?? []) : [];
      const there =
        picked === task.id ||
        (usual && (kind === 'rest' ? rest : shown(kind))) ||
        (rest && !!found?.includes(task));
      if (!there && !first) continue;
      // Looking up a finished task or goal shows where it was.
      const all = status === 'done' && !chosen;
      const met = (s: TaskSpot) => !!s.goal && goalDone(book, task, s.goal);
      // Goals at the same place share one mark.
      const places = new Map<string, TaskSpot[]>();
      [
        ...spotsOn(task, map.id, book, all),
        ...(focus && !all
          ? spotsOn(task, map.id, book, true).filter((s) => met(s) && asked(s))
          : []),
      ].forEach((spot, i) => {
        const key = spot.goal ? spot.letter : 'own' + i;
        places.set(key, [...(places.get(key) ?? []), spot]);
      });
      for (const [key, spots] of places) {
        const isNear =
          !!first && spots.some((s) => s.x === first.x && s.y === first.y);
        // Of a task that is not on the map, only the place close by.
        if (!there && !isNear) continue;
        const look = isNear && kind === 'rest' ? 'active' : kind;
        const spot = spots[0]!,
          text = code + spot.letter,
          candidate = spots.every((s) => s.candidate),
          hours = timesOf(spots.flatMap((s) => s.goal ?? []));
        if (usual && kind !== 'rest' && spot.floor)
          perFloor.set(spot.floor, (perFloor.get(spot.floor) ?? 0) + 1);
        if (!here(spot)) continue;
        add(
          {
            id: 'task/' + task.id + '/' + key,
            group: task.id,
            look,
            x: spot.x,
            y: spot.y,
            text: look === 'rest' ? '' : text,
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
              ...(spots.every(met) ? ['達成済みの目標です。'] : []),
              ...(hours.length ? ['進められる時間：' + hours.join('、')] : []),
              ...(candidate
                ? ['候補地点の1つです。ほかの候補地点の場合もあります。']
                : []),
            ],
          },
        );
      }
    }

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
          tiles: [
            ...(chosen && stops.length ? [stepTile(stepsAt(stops))] : []),
            ...exitTiles(e.ways, scav),
          ],
          // It opens last.
          turn: chosen && stops.length ? stops.length + 1 : undefined,
          x: e.x,
          y: e.y,
          title: e.title + (termsOf(e) && '（' + termsOf(e) + '）'),
          name: e.title,
          note: shut(e)
            ? '使用不可'
            : [
                scav && 'Scav用',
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
          behind: scav,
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
          photos: exitPhotos(map, e.title),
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
      map.transits.forEach((t, i, all) => {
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
              photos: exitPhotos(
                map,
                t.title,
                // From the lowest to the highest.
                all.filter(
                  (o) =>
                    o.title === t.title &&
                    (o.altitude ?? 0) <= (t.altitude ?? 0),
                ).length,
              ),
              layer: 'transit',
              lines: ['別マップへの移動地点です。'],
            },
          );
      });
    if (shown('gate'))
      (gates[map.key] ?? []).forEach((g, i, list) => {
        const at = onGround(g.at),
          first = list.findIndex((o) => o.name === g.name) === i,
          // It is on both floors, and beside each other both are there.
          levels = { B1: true, '1F': true },
          tiles = gateTiles(i + 1),
          lines = [
            g.out
              ? '地下からここに出られます。外からは入れません。'
              : '地下から上がると、ここに出ます。',
            ...(g.note ? ['場所：' + g.note] : []),
            '同じ番号が、地下の図と地上の地図の両方にあります。',
          ];
        const title = '地下の出入口' + (i + 1) + '：' + g.name,
          place = { ...at, mapId: map.id, title };
        if (!here({ ...place, levels })) return;
        add(
          {
            id: 'gate/' + (i + 1),
            look: 'gate',
            tiles,
            ...at,
            title,
            name: g.piece ? shortOf(g.piece) : g.name,
            named: true,
            color: hues.way,
          },
          { spot: place, layer: 'gate', lines },
          (f, beside) => ({
            lines,
            tiles: beside && g.piece ? [...tiles, pieceTile(g.piece)] : tiles,
            // The piece tells the rest where several lead to one building.
            named:
              beside && f === 'B1'
                ? !g.piece || first
                : !toldAbove.includes(map.key),
          }),
          levels,
        );
      });
    // On every floor of the map, as everybody calls the buildings like this.
    for (const p of pieces[map.key] ?? []) {
      const at = onGround(p.at);
      add(
        {
          id: 'piece/' + p.name,
          look: 'piece',
          tiles: [pieceTile(p)],
          ...at,
          title: p.name + '（' + p.what + '）',
          name: shortOf(p),
          named: true,
          firm: true,
          color: hues.plain,
        },
        {
          spot: { ...at, title: p.name },
          lines: [
            p.what + 'です。建物に描かれたこの駒が、呼び名になっています。',
          ],
        },
      );
    }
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
          addArea(h, {
            points: h.outline,
            color: looks.hazard[1],
            // The edge of the map and shelling cover much more than mines.
            dashed: h.kind === 'mortar',
            fill: { mortar: 0.04, border: 0.1 }[h.kind as string] ?? 0.22,
          });
    for (const t of things) {
      const on = t.look === 'key' ? keyOn(t, shown) : t.layers.some(shown);
      const step =
        t.look === 'lever' &&
        t.urgent &&
        stops.find((s) => s.title === t.title);
      // The chosen ones do not keep out what is needed.
      const wanted =
        t.urgent && (t.look !== 'key' || on) && !(step && step.beside);
      if (
        !wanted &&
        !(t.chosen && !off.has(t.look)) &&
        !asked(...t.spots) &&
        (t.absent || t.chosen || narrow.has(t.look) || !on)
      )
        continue;
      t.spots.forEach((s, i) => {
        if (!here({ ...s, levels: t.levels })) return;
        const spot = { ...s, levels: t.levels };
        if (t.look === 'loot' && s.outline)
          addArea(spot, {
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
            tiles: step ? [stepTile(step.n), ...t.tiles] : t.tiles,
            turn: step ? step.n : undefined,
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
            photos: t.photos,
            choice: choosable(t) ? t.id : undefined,
          },
          t.levels && !t.absent
            ? (f) => ({
                note: t.levels![f]?.note ?? t.note,
                lines: linesOn(t, f),
              })
            : undefined,
          t.levels,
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
          // The codes of the tasks around it need the room.
          named: !near.length,
          color: hues.plain,
          along: near.map(({ spot }) => on(spot)),
        },
        {
          spot: { ...begun, title: '湧いた地点' },
          lines: ['使える脱出地点と、近くのおすすめタスクの判定に使います。'],
          mark: 'start',
        },
      );
    for (const { task, spot } of begun ? close.values() : [])
      lines.push({
        points: [on({ ...begun!, mapId: map.id }), on(spot)],
        color: colors.get(task.id) ?? hues.plain,
        dashed: true,
      });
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
                      const put = (to: Partial<Pin>) =>
                        change((b) => ({
                          ...b,
                          pins: b.pins.map((x) =>
                            x.id === p.id ? { ...x, ...to } : x,
                          ),
                        }));
                      // Back to this place, wherever it was moved since.
                      if (put(to))
                        notify(
                          '「' + p.name + '」を移動しました。',
                          () => void put({ x: p.x, y: p.y, floor: p.floor }),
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
        // The own route leaves from the place where the raid began.
        const way = [...(own && begun ? [begun] : []), ...r.points];
        const style = { color, dashed: !own };
        if (unfolded)
          way.forEach((p, i) => {
            const last = way[i - 1];
            if (!last) return;
            const a = on(last),
              b = on(p);
            lines.push({
              points: [a, b],
              ...style,
              faint: a.panel !== b.panel,
            });
          });
        else {
          lines.push({
            points: way.filter((p) => p === begun || shownFloor(p)),
            ...style,
          });
          way.forEach((p, i) => {
            const last = way[i - 1],
              panel = seated(p).find((s) => s.panel)?.panel;
            if (last && panel && seated(last).some((s) => s.panel === panel))
              lines.push({
                points: [
                  { ...last, panel },
                  { ...p, panel },
                ],
                ...style,
              });
          });
        }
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
    seats,
    fits,
    unfolded,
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
    stops,
    state,
    routeId,
    focus,
    begun,
    near,
    shut,
    now,
    notify,
  ]);
  /** Whatever somebody has put on this map, shown or not. It is new when it is
   *  put somewhere else. */
  const put = useMemo(() => {
    const all = new Map<string, string>();
    // The time of a friend moves a little with each message, so it says nothing.
    const set = (id: string, p: Point & { mapId: string }, at?: number) =>
      p.mapId === map?.id && all.set(id, [p.x, p.y, at].join());
    if (begun) set('start', begun);
    for (const s of [...live.signals, ...crew.flatMap((c) => c.person.signals)])
      set('signal/' + s.id, s);
    for (const p of book.pins) set('pin/' + p.id, p);
    // With steps to take, they come one after another instead.
    if (map && exit && !stops.length)
      set('exit/' + map.exits.indexOf(exit), { ...exit, mapId: map.id });
    if (state.fix) set('fix/', state.fix, state.fix.at);
    for (const { userId, book, fix } of state.friends) {
      for (const p of book.pins) set('pin/' + userId + p.id, p);
      if (fix) set('fix/' + userId, fix);
    }
    return all;
  }, [
    map,
    begun,
    live.signals,
    crew,
    book,
    exit,
    stops,
    state.fix,
    state.friends,
  ]);
  return {
    north,
    quarters,
    picture: placed,
    start,
    map,
    floor,
    floors,
    ...beside,
    /** False for a place on a floor that is not shown now. */
    onFloor: (f?: string) =>
      !floor || !f || f === floor || !!(separate && !separate.includes(f)),
    /** Floors that neither a picture nor a mark of this map uses. Only own
     *  pictures can be for one of them. */
    spare: separate || !custom ? [] : levels.filter((f) => !floors.includes(f)),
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
    put,
    lines,
    areas,
    infos,
    info: infos.get(card) ?? infos.get(bare(card)),
    adjustment,
    now,
  };
}
