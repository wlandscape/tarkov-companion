import { useMemo } from 'react';
import { markerColors } from '../../types/domain';
import { floors as levels, fresh, type Fix, type Pin } from '../../types/raid';
import { useApp } from '../context';
import { drawings, frameIn, useDrawing } from '../map/drawings';
import { northUp, sheetView, usePicture } from '../map/image';
import type { Area, Line, Mark } from '../map/MapCanvas';
import { isGlyph, looks } from '../map/glyphs';
import { floorsOf } from '../map/levels';
import { belongsTo, spotsOn, type TaskSpot } from '../logic/plan';
import { goalDone, progressOf } from '../logic/progress';
import { sideOf, type Exit, type Spot, type Stash, type Task } from '../types';
import { traderColor } from '../ui/parts';
import { useNow } from '../ui/useNow';
import { useExit } from './RouteTab';

/** What the card below the map says about the pressed mark. */
export interface Info {
  spot: Omit<Spot, 'mapId'>;
  lines: string[];
  task?: Task;
  stash?: Stash;
  exit?: Exit;
  pin?: Pin;
}

/** Everything drawn on the map, derived from the plan and the settings. */
export function useStage(
  card: string,
  open: (id: string, task?: string) => void,
) {
  const app = useApp();
  // Read from the plan, so that tasks of teammates are on the map as well.
  const { map, plan: book, prefs, state, catalog, picked, pictures } = app;
  const { planned, codes } = app;
  const { routeId, remote, traders, change, setPrefs } = app;
  const { verdicts, found } = app;
  const aligning = app.tool.kind === 'align';
  const now = useNow(5000);
  const exit = useExit();

  const custom = map ? prefs.customMaps.includes(map.id) : false;
  const sheetFloors = useMemo(() => {
    const view = map && !custom && sheetView(map, pictures.images, '1F');
    return view ? Object.keys(view.sheet.sections ?? {}) : null;
  }, [map, custom, pictures.images]);
  // Sheets with one drawing per floor cannot show all floors at once.
  const floor =
    sheetFloors && sheetFloors.length > 1
      ? sheetFloors.includes(prefs.floor)
        ? prefs.floor
        : '1F'
      : prefs.floor;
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
  const projection =
    sheet?.projection ??
    northUp(picture ? 0 : (drawing?.turn ?? map?.turn ?? 0));
  const frame = useMemo(
    () => (drawing ? frameIn(drawing, projection) : null),
    [drawing, projection],
  );

  const separate = sheetFloors && sheetFloors.length > 1 ? sheetFloors : null;
  const floors = useMemo(() => {
    if (!map) return [];
    if (separate) return separate;
    const used = [
      ...map.exits,
      ...book.pins,
      ...book.manual,
      ...book.routes.flatMap((r) => r.points),
      ...state.friends.flatMap((m) => m.book.pins),
    ].flatMap((p) => (p.mapId === map.id && p.floor ? [p.floor] : []));
    const known = new Set([
      '1F',
      ...floorsOf(map.key),
      ...(own ? [] : Object.keys(drawings[map.key]?.floors ?? {})),
      ...used,
    ]);
    return levels.filter((f) => known.has(f));
  }, [map, own, separate, book, state.friends]);
  // While no task is planned or held here, the map shows what there is to do.
  // It also shows what the list was narrowed to.
  const rest =
    prefs.rest ??
    (!!found ||
      !catalog.tasks.some(
        (t) =>
          planned.has(t.id) ||
          (map &&
            progressOf(book, t.id).status === 'active' &&
            belongsTo(t, map.id, book)),
      ));

  const { marks, lines, areas, infos, perFloor } = useMemo(() => {
    const marks: Mark[] = [],
      lines: Line[] = [],
      areas: Area[] = [],
      infos = new Map<string, Info>(),
      perFloor = new Map<string, number>();
    if (!map) return { marks, lines, areas, infos, perFloor };
    const shown = (layer: string) => !prefs.hidden.includes(layer);
    const here = (s: { mapId: string; floor?: string }) =>
      s.mapId === map.id &&
      (!floor ||
        !s.floor ||
        s.floor === floor ||
        // A picture without this floor can only show it on the ones it has.
        !!(separate && !separate.includes(s.floor)));
    const add = (mark: Mark, info: Info) => {
      const { floor: level } = info.spot,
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
      infos.set(mark.id, info);
      if (card === mark.id && info.spot.outline)
        areas.push({
          points: info.spot.outline,
          color: mark.color ?? '#efc374',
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
      if (!kind) continue;
      if (picked !== task.id && !(kind === 'rest' ? rest : shown(kind)))
        continue;
      const color = traderColor(traders.get(task.trader)?.name);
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
          candidate = spots.every((s) => s.candidate);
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
            color,
            dashed: candidate,
          },
          {
            spot: { ...spot, title: text + ' ' + task.name },
            task,
            lines: [
              ...new Set(
                spots.map(
                  (s) => s.goal?.text ?? '手動で追加した地点。出典：' + s.title,
                ),
              ),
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
      if (!chosen && !shown(scav ? 'scav' : 'exit')) return;
      add(
        {
          id: 'exit/' + i,
          look: 'exit',
          glyph: 'exit',
          x: e.x,
          y: e.y,
          title: e.title,
          // In a raid there is no hand free to look up which exit is which.
          named: chosen || (book.start !== null && !scav),
          selected: chosen,
          dim: scav,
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
          color: looks[scav ? 'scav' : 'exit'][1],
        },
        {
          spot: e,
          exit: e,
          lines: [
            sideOf(e) + 'の脱出地点',
            ...(e.needs ?? []).map((n) => n + '。'),
            ...(e.english ? ['英語版の表示：' + e.english] : []),
          ],
        },
      );
    });
    const spots = (
      layer: string,
      look: Mark['look'],
      list: Spot[],
      color: string,
      note: string,
    ) => {
      if (shown(layer))
        list.forEach((s, i) => {
          if (here(s) && isGlyph(look))
            add(
              {
                id: layer + '/' + s.title + '/' + i,
                look,
                glyph: look,
                x: s.x,
                y: s.y,
                title: s.title,
                color,
                dashed: s.candidate,
              },
              { spot: s, lines: [note] },
            );
        });
    };
    spots(
      'transit',
      'transit',
      map.transits,
      looks.transit[1],
      '別マップへの移動地点',
    );
    if (shown('stash'))
      for (const s of map.stashes ?? [])
        if (here(s))
          add(
            {
              id: 'stash/' + s.n,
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
              lines: [],
            },
          );
    spots('lock', 'lock', map.locks, looks.lock[1], 'この鍵で開く扉です');
    spots(
      'hazard',
      'hazard',
      map.hazards,
      looks.hazard[1],
      '地雷原または狙撃範囲です',
    );
    if (shown('hazard'))
      for (const h of map.hazards)
        if (h.outline && here(h))
          areas.push({ points: h.outline, color: looks.hazard[1] });
    if (shown('boss'))
      map.bosses.forEach((b) =>
        spots(
          'boss',
          'boss',
          b.spots,
          looks.boss[1],
          'マップへの出現率：' + Math.round(b.chance * 100) + '%',
        ),
      );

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
            heading: m.fix.heading,
          },
          {
            spot: { ...m.fix, title: own ? '現在地' : m.name + 'の位置' },
            lines: [
              new Date(m.fix.at).toLocaleTimeString('ja-JP') + 'に手動で指定',
            ],
          },
        );
      const routes = m.book.routes.filter((r) => r.mapId === map.id);
      const route = own
        ? (routes.find((r) => r.id === routeId) ?? routes[0])
        : undefined;
      for (const r of own ? (route ? [route] : []) : routes) {
        if (!shown(own ? 'route' : 'friend')) continue;
        const color = own ? '#eef1f0' : markerColors[m.color].hex;
        lines.push({
          points: r.points.filter(here),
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
                lines: [m.name + 'のタスク', spot.goal?.text ?? ''],
              },
            );
          });
        }
    }
    return { marks, lines, areas, infos, perFloor };
  }, [
    traders,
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
    codes,
    verdicts,
    found,
    picked,
    exit,
    state,
    routeId,
    now,
  ]);
  return {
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
    sheet,
    projection,
    marks,
    lines,
    areas,
    info: infos.get(card),
    remote,
    adjustment,
    now,
  };
}
