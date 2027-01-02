import { useMemo } from 'react';
import { project } from '../../features/map/world';
import type { Point } from '../../types/domain';
import { useApp } from '../context';
import { areas, buildings, type Building, type Room } from '../data/buildings';
import { doorOf } from '../data/keys';
import { spreadOf, useSheets, type Drawing, type Frame } from '../map/drawings';
import type { Place, Sheet, Title } from '../map/MapCanvas';
import {
  frameOfBox,
  isOn,
  unfold,
  unfoldBeside,
  unfoldBuilding,
  type Layout,
} from '../map/panels';
import type { Projection } from '../map/projection';
import type { MapInfo } from '../types';
import { headline } from './things';

/** One of the places where something is drawn: the map, or a floor beside it. */
export interface Seat {
  panel?: string;
  /** Floor of that place, where it has one. */
  floor?: string;
}
type Spot = Point & {
  title?: string;
  floor?: string;
  levels?: Record<string, unknown>;
};

const inside = (f: Frame, p: Point) =>
  p.x >= f.left && p.x <= f.right && p.y >= f.top && p.y <= f.bottom;
const sides = ['top', 'right', 'bottom', 'left'] as const;
const none: Building[] = [];

/** The floors that are drawn beside the map, and what belongs on them. */
export function useLayout(
  map: MapInfo | undefined,
  /** The drawing that is on the map. Undefined while another picture is. */
  drawing: Drawing | undefined,
  projection: Projection,
  quarters: number,
  floor: string,
  /** The building whose floors are shown, and how to choose another. */
  opened: string,
  open: (id: string) => void,
) {
  const { prefs, setPrefs, notify } = useApp();
  const beyond = drawing?.beside,
    /** What is called so can be taken apart: all floors, or what is below. */
    parts = beyond?.names.map((n) => n.replace(/（.*/, '')),
    foldable = drawing?.sheets ? '全階' : parts?.join('と'),
    /** What is beside the map then. */
    figure = parts?.at(-1) + 'の図',
    side = !!foldable && prefs.sheets;
  const here = (drawing && map && buildings[map.key]) || none,
    building = here.find((b) => b.id === opened);

  const flat = side && !floor;
  const wanted = useMemo(
    () =>
      !flat
        ? [...(building?.floors ?? [])]
        : drawing!.sheets
          ? Object.keys(drawing!.sheets.names).filter((f) => f !== '1F')
          : [
              ...new Set(
                drawing!.beside!.rows.flat().map((i) => i.view ?? i.floor),
              ),
            ],
    [flat, drawing, building],
  );
  const { urls, failed } = useSheets(
    drawing,
    wanted,
    flat && drawing!.sheets ? 0.12 : 0,
  );
  const layout = useMemo<Layout | null>(
    () =>
      !map || !drawing || failed
        ? null
        : flat
          ? (unfold(map, drawing, projection) ??
            unfoldBeside(drawing, projection))
          : building
            ? unfoldBuilding(building, drawing, projection)
            : null,
    [map, drawing, failed, flat, building, projection],
  );

  const sheets = useMemo<Sheet[]>(() => {
    if (!map) return [];
    const list = (layout?.panels ?? []).map((panel) => ({
      panel,
      url: urls[panel.view ?? panel.floor],
    }));
    const codes = drawing && areas[map.key],
      written = codes ?? building?.rooms;
    // Two wings can have a room of the same name, so its door has to be near.
    const locked = (f: string, room: string, at: Point) =>
      map.locks.some(
        (l) =>
          (l.floor ?? '1F') === f &&
          (' ' + doorOf(l.key)).includes(' ' + room) &&
          Math.hypot(l.x - at.x, l.y - at.y) < 10,
      );
    const roomsOf = (f: string): Sheet['rooms'] => {
      const put =
        (shut: boolean) =>
        ([text, x, z, size]: Room) => {
          const at = project({ x, y: 0, z });
          return {
            text,
            ...projection.forward(at),
            size: size ?? (codes ? 7 : building!.letters),
            door: shut
              ? ('shut' as const)
              : building && locked(f, text, at)
                ? ('locked' as const)
                : undefined,
          };
        };
      return [
        ...(written?.[f] ?? []).map(put(false)),
        ...(building?.shut?.[f] ?? []).map(put(true)),
      ];
    };
    const all: Sheet[] = list.map((s) => ({
      ...s,
      rooms: roomsOf(s.panel.floor).filter((r) => inside(s.panel.from, r)),
    }));
    // The codes of the areas belong on the map itself as well.
    const own = layout?.steady ? beyond!.view : floor || '1F';
    if (codes && own) {
      const whole = layout?.home ?? {
        left: 0,
        top: 0,
        right: projection.width,
        bottom: projection.height,
      };
      all.push({
        panel: { id: '', floor: own, from: whole, to: whole },
        rooms: roomsOf(own),
      });
    }
    return all;
  }, [map, drawing, beyond, layout, urls, building, projection, floor]);

  // What is in the whole building stands above its floors.
  const loot = prefs.hidden.includes('loot') ? undefined : map?.loot;
  const titles = useMemo<Title[]>(() => {
    const names = drawing?.sheets?.names,
      doors = new Set(sheets.flatMap((s) => s.rooms.map((r) => r.door)));
    if (layout?.home && names)
      return [
        ...layout.panels.map((p) => ({ floor: p.floor, to: p.to })),
        { floor: '1F', to: layout.home },
      ].map(({ floor: f, to }) => ({
        text: f + '　' + names[f],
        at: { x: to.left, y: to.top },
        action: f + 'だけを表示',
        press: () => setPrefs({ floor: f }),
      }));
    // The way back from a single floor.
    if (drawing && side && floor) {
      const { left, top } = spreadOf(drawing, projection);
      return [
        {
          text: foldable + 'を並べて表示',
          at: { x: left, y: top },
          action: foldable + 'を並べて表示',
          press: () => setPrefs({ floor: '' }),
        },
      ];
    }
    if (layout?.steady) {
      const frame = spreadOf(drawing!, projection);
      return [
        ...[frame, layout.whole].map(({ left, top }, i) => ({
          text: beyond!.names[i]!,
          at: { x: left, y: top },
          look: 'above' as const,
        })),
        ...layout.names!.map(({ text, floor: f, at }) => ({
          text,
          at,
          action: f + 'だけを表示',
          press: () => setPrefs({ floor: f }),
        })),
        {
          text: '閉じる',
          at: { x: layout.whole.right, y: layout.whole.top },
          look: 'close',
          action: figure + 'を閉じる',
          press: () => {
            setPrefs({ sheets: false });
            notify(
              figure + 'を閉じました。右上の階の選択で、もう一度表示できます。',
              () => setPrefs({ sheets: true, floor: '' }),
            );
          },
        },
      ];
    }
    if (layout && building) {
      // With the map turned, there can be too little room for more than names.
      const { left, right, top } = layout.whole,
        roomy = right - left > 4.5 * (layout.panels[0]!.to.top - top);
      return [
        {
          text: building.name,
          note: (roomy
            ? [
                doors.has('locked') && '紫：鍵が必要',
                doors.has('shut') && '灰色：入れない部屋',
              ]
            : []
          )
            .filter(Boolean)
            .join('　'),
          at: { x: layout.whole.left, y: layout.whole.top },
          look: 'name',
        },
        {
          text: '閉じる',
          at: { x: layout.whole.right, y: layout.whole.top },
          look: 'close',
          action: building.name + 'の詳細図を閉じる',
          press: () => open(''),
        },
        ...layout.names!.map(({ text, floor: f, loot: title, at }) => {
          const has = loot?.find((l) => l.title === title)?.levels?.[f];
          return {
            text,
            note: roomy && has ? headline(has) : undefined,
            at,
            look: 'floor' as const,
          };
        }),
      ];
    }
    return [];
  }, [
    layout,
    sheets,
    building,
    loot,
    drawing,
    projection,
    foldable,
    figure,
    beyond,
    side,
    floor,
    setPrefs,
    notify,
    open,
  ]);

  const places = useMemo<Place[]>(
    () =>
      here.map((b) => ({
        id: b.id,
        name: b.name,
        frame: frameOfBox(b.box, projection),
        side: sides[(sides.indexOf(b.side) + quarters) % 4]!,
        open: b.id === opened && !!layout,
        press: () => open(b.id === opened ? '' : b.id),
      })),
    [here, projection, quarters, opened, layout, open],
  );

  const seating = useMemo(() => {
    const panels = layout?.panels ?? [],
      ground = layout?.ground;
    /** Finds the floors beside the map on which a place is drawn. */
    const beside = (s: Spot): Seat[] => {
      // The whole building has its loot written above each floor.
      if (layout?.names?.some((n) => n.loot && n.loot === s.title)) return [];
      // Without a floor, a place beside or above all this belongs on the map.
      const on = s.levels
        ? Object.keys(s.levels)
        : [s.floor ?? (layout?.steady ? '' : '1F')];
      return panels.flatMap((p) =>
        on.includes(p.floor) && isOn(p, projection.forward(s))
          ? [{ panel: p.id, floor: p.floor }]
          : [],
      );
    };
    return {
      /** Each place where something is drawn. `shown`: the map shows its floor.
       *  `stays`: what is below the ground is above it on the map as well,
       *  unless each floor has a place of its own. */
      seats(s: Spot, shown: boolean, stays?: boolean): Seat[] {
        const others = beside(s);
        if (!ground && !layout?.steady)
          return [...(shown ? [{}] : []), ...others];
        // Whatever has no floor of its own belongs on the map.
        const home =
          !others.length ||
          (stays && !ground && !beyond?.view) ||
          (s.levels &&
            Object.keys(s.levels).some(
              (f) => !others.some((o) => o.floor === f),
            ));
        return [...(home ? [{ floor: ground }] : []), ...others];
      },
      /** Whether an area fits on a floor beside the map. */
      fits: (points: Point[], panel?: string) => {
        const from = panels.find((p) => p.id === panel)?.from;
        return (
          !from || points.every((p) => inside(from, projection.forward(p)))
        );
      },
      /** Where a place is that is brought into view. */
      seat: (p: Spot) => ({ ...p, panel: beside(p)[0]?.panel }),
    };
  }, [layout, beyond, projection]);

  return {
    ...seating,
    layout,
    sheets,
    titles,
    places,
    /** The two ways to show all floors, if there is more than one. */
    folds:
      foldable && !failed
        ? {
            side: foldable + 'を並べて表示',
            // What is inside is on the map itself then. Only what is below is not.
            flat:
              parts && !beyond!.view
                ? parts[0] + 'のみ'
                : foldable + 'を重ねて表示',
            /** The same in the list of floors, which is narrow. */
            short:
              parts && !beyond!.view
                ? [foldable, parts[0] + 'のみ']
                : ['並べて表示', '重ねて表示'],
            /** Whether they are side by side right now. */
            now: side && !floor,
          }
        : undefined,
    /** The building in which a place lies. */
    buildingAt: (p: Point) =>
      places.find((b) => inside(b.frame, projection.forward(p))),
  };
}
