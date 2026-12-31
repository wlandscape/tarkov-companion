import { useMemo } from 'react';
import { markerColors } from '../../types/domain';
import { floors as levels, fresh, type Fix, type Pin } from '../../types/raid';
import { useApp } from '../context';
import { drawings, frameIn, useDrawing } from '../map/drawings';
import { northUp, sheetView, usePicture } from '../map/image';
import type { Area, Line, Mark } from '../map/MapCanvas';
import { isGlyph } from '../map/glyphs';
import { spotsOn } from '../logic/plan';
import { goalDone, progressOf } from '../logic/progress';
import type { Exit, Goal, Spot, Task } from '../types';
import { traderColor } from '../ui/parts';
import { useNow } from '../ui/useNow';
import { useExit } from './RouteTab';

/** What the card below the map says about the pressed mark. */
export interface Info {
  spot: Omit<Spot, 'mapId'>;
  lines: string[];
  task?: Task;
  goal?: Goal;
  exit?: Exit;
  pin?: Pin;
}

/** Everything drawn on the map, derived from the plan and the settings. */
export function useStage(card: string, open: (id: string) => void) {
  const app = useApp();
  const { map, book, prefs, state, catalog, letters, picked, pictures } = app;
  const { routeId, remote, traders, change, setPrefs } = app;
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

  const floors = useMemo(() => {
    if (!map) return [];
    if (sheetFloors && sheetFloors.length > 1) return sheetFloors;
    const used = [
      ...map.exits,
      ...book.pins,
      ...book.manual,
      ...book.routes.flatMap((r) => r.points),
      ...state.friends.flatMap((m) => m.book.pins),
    ].flatMap((p) => (p.mapId === map.id && p.floor ? [p.floor] : []));
    const known = new Set([
      '1F',
      ...(own ? [] : Object.keys(drawings[map.key]?.floors ?? {})),
      ...used,
    ]);
    return levels.filter((f) => known.has(f));
  }, [map, own, sheetFloors, book, state.friends]);

  const { marks, lines, areas, infos } = useMemo(() => {
    const marks: Mark[] = [],
      lines: Line[] = [],
      areas: Area[] = [],
      infos = new Map<string, Info>();
    if (!map) return { marks, lines, areas, infos };
    const shown = (layer: string) => !prefs.hidden.includes(layer);
    const here = (s: { mapId: string; floor?: string }) =>
      s.mapId === map.id && (!floor || !s.floor || s.floor === floor);
    const add = (mark: Mark, info: Info) => {
      marks.push({
        ...mark,
        selected: card === mark.id || mark.selected,
        pick: () => open(mark.id),
      });
      infos.set(mark.id, info);
      if (card === mark.id && info.spot.outline)
        areas.push({
          points: info.spot.outline,
          color: mark.color ?? '#d9cfa0',
        });
    };

    for (const task of catalog.tasks) {
      const text = letters.get(task.id);
      if (!text && picked !== task.id) continue;
      const color = traderColor(traders.get(task.trader)?.name);
      spotsOn(task, map.id, book).forEach((spot, i) => {
        if (!here(spot)) return;
        add(
          {
            id: 'task/' + task.id + '/' + (spot.goal?.id ?? '') + '/' + i,
            group: task.id,
            look: 'task',
            x: spot.x,
            y: spot.y,
            text: text ?? '?',
            title: (text ? text + ' ' : '') + task.name,
            color,
            dashed: spot.candidate,
          },
          {
            spot: { ...spot, title: task.name },
            task,
            goal: spot.goal,
            lines: [
              spot.goal?.text ?? '手動で補った地点。出典: ' + spot.title,
              ...(spot.candidate
                ? ['候補の 1 つです。ここにない場合もあります。']
                : []),
            ],
          },
        );
      });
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
          named: chosen,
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
          color: scav ? '#a39f8b' : '#8fcf9f',
        },
        {
          spot: e,
          exit: e,
          lines: [
            scav
              ? 'Scav 用の脱出地点'
              : e.faction === 'shared'
                ? 'PMC と Scav が一緒に使う脱出地点'
                : 'PMC の脱出地点',
            ...(e.cost ? ['必要: ' + e.cost] : []),
            ...(e.power ? ['スイッチの操作が必要'] : []),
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
      '#9cc8e0',
      '別マップへの移動地点',
    );
    spots('lock', 'lock', map.locks, '#d2b98a', 'この鍵で開く扉');
    spots('hazard', 'hazard', map.hazards, '#ef8d7a', '入ると危険な場所');
    if (shown('hazard'))
      for (const h of map.hazards)
        if (h.outline && here(h))
          areas.push({ points: h.outline, color: '#ef8d7a' });
    if (shown('boss'))
      map.bosses.forEach((b) =>
        spots(
          'boss',
          'boss',
          b.spots,
          '#e58ba0',
          'マップへの出現率 ' + Math.round(b.chance * 100) + '%',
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
                        '「' + p.name + '」を動かしました。',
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
                  ...(own ? [] : [m.name + ' のピン']),
                ],
              },
            );
      const visible = (fix: Fix) => own || fresh(fix, now);
      if (m.fix && here(m.fix) && visible(m.fix) && (own || shown('friend')))
        add(
          {
            id: 'fix/' + m.userId,
            look: own ? 'me' : 'friend',
            glyph: own || m.fix.heading !== undefined ? 'me' : undefined,
            text: m.name.slice(0, 1),
            x: m.fix.x,
            y: m.fix.y,
            title: own ? '自分の位置' : m.name,
            named: !own,
            color: markerColors[m.color].hex,
            dim: !fresh(m.fix, now),
            heading: m.fix.heading,
          },
          {
            spot: { ...m.fix, title: own ? '自分の位置' : m.name + ' の位置' },
            lines: [
              new Date(m.fix.at).toLocaleTimeString('ja-JP') + ' に手動で指定',
            ],
          },
        );
      const routes = m.book.routes.filter((r) => r.mapId === map.id);
      const route = own
        ? (routes.find((r) => r.id === routeId) ?? routes[0])
        : undefined;
      for (const r of own ? (route ? [route] : []) : routes) {
        if (!own && !shown('friend')) continue;
        const color = own ? '#ece9dc' : markerColors[m.color].hex;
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
                lines: [own ? r.name : m.name + ' の「' + r.name + '」'],
              },
            );
        });
      }
      if (!own && shown('friend'))
        for (const task of catalog.tasks) {
          const p = progressOf(m.book, task.id);
          if (!p.chosen || p.status === 'done' || letters.has(task.id))
            continue;
          spotsOn(task, map.id, m.book).forEach((spot, i) => {
            if (!here(spot) || (spot.goal && goalDone(m.book, task, spot.goal)))
              return;
            add(
              {
                id: 'their/' + m.userId + task.id + '/' + i,
                group: task.id,
                look: 'task',
                text: m.name.slice(0, 1),
                x: spot.x,
                y: spot.y,
                title: m.name + ': ' + task.name,
                color: markerColors[m.color].hex,
                dashed: spot.candidate,
              },
              {
                spot: { ...spot, title: task.name },
                task,
                goal: spot.goal,
                lines: [m.name + ' のタスク', spot.goal?.text ?? ''],
              },
            );
          });
        }
    }
    return { marks, lines, areas, infos };
  }, [
    traders,
    change,
    setPrefs,
    aligning,
    sheet,
    map,
    book,
    prefs.hidden,
    floor,
    card,
    open,
    catalog,
    letters,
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
