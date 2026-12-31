import L from 'leaflet';
import { Crosshair, Expand, Minus, Plus } from 'lucide-react';
import {
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import type { Point } from '../../types/domain';
import { world } from '../../features/map/world';
import type { MapInfo } from '../types';
import { glyph, type Glyph } from './glyphs';
import type { Frame } from './drawings';
import { frameOf, type Projection } from './projection';
import { layLabels, layNames, spread } from './labels';
import { drawTerrain } from './terrain';

export interface Mark extends Point {
  id: string;
  /** Marks of the same task share a group and light up together. */
  group?: string;
  look:
    | 'task'
    | 'active'
    | 'rest'
    | 'exit'
    | 'transit'
    | 'lock'
    | 'boss'
    | 'hazard'
    | 'pin'
    | 'me'
    | 'friend'
    | 'stash'
    | 'stop';
  /** Kind of stash: round for a barrel, square for a crate. */
  shape?: string;
  glyph?: Glyph;
  text?: string;
  title: string;
  /** Shows the title beside the mark at all times. */
  named?: boolean;
  /** Shown beside the mark instead of the title, wherever there is room. */
  tag?: string;
  color?: string;
  selected?: boolean;
  dashed?: boolean;
  dim?: boolean;
  heading?: number;
  /** Floor of a place that is not at ground level. */
  level?: string;
  /** Writes the floor on the mark. */
  badge?: boolean;
  pick?: () => void;
  move?: (p: Point) => void;
}
export interface Line {
  points: Point[];
  color: string;
  dashed?: boolean;
}
export interface Area {
  points: Point[];
  color: string;
}
interface Props {
  map: MapInfo;
  projection: Projection;
  image: Blob | string | null;
  /** Place of a bundled drawing. Other pictures cover the whole projection. */
  frame: Frame | null;
  /** Dots are drawn when there is no picture. */
  terrain: boolean;
  places: boolean;
  start: { cx: number; cy: number; half: number } | null;
  marks: Mark[];
  lines: Line[];
  areas: Area[];
  hot: string;
  focus: { points: Point[]; at: number } | null;
  /** Size of the marks in percent. */
  size: number;
  aiming: boolean;
  /** Pressing a mark puts the new thing there instead of opening the mark. */
  placing: boolean;
  brightness: number;
  contrast: number;
  /** The floor is known when the press was on a mark. */
  click: (p: Point & { floor?: string }) => void;
  /** Room to keep free beside the map for the open list of layers. */
  side: number;
  /** Goes back to the own position, if there is one on this map. */
  locate?: () => void;
}

const at = (p: Point): [number, number] => [-p.y, p.x];
const order = {
  me: 900,
  task: 600,
  active: 550,
  rest: -100,
  stash: -200,
  friend: 500,
  stop: 400,
  pin: 300,
};

/** Marks that show the code of a task are kept readable at any scale. */
const coded = (mark: Mark) => mark.look === 'task' || mark.look === 'active';

/** A line from the true place to a mark that had to move, below all marks. */
function lead(place: [number, number], to: Point, color = '') {
  const el = document.createElement('span');
  el.className = 'mark-lead';
  if (color) el.style.setProperty('--mark', color);
  el.style.width = Math.hypot(to.x, to.y) + 'px';
  el.style.rotate = Math.atan2(to.y, to.x) + 'rad';
  return L.marker(place, {
    icon: L.divIcon({ html: el, className: '', iconSize: [0, 0] }),
    pane: 'leads',
    interactive: false,
    keyboard: false,
  });
}

function face(mark: Mark) {
  const el = document.createElement('span');
  el.className =
    'mark mark-' +
    mark.look +
    (mark.shape ? ' ' + mark.shape : '') +
    (mark.selected ? ' selected' : '') +
    (mark.dashed ? ' dashed' : '') +
    (mark.dim ? ' dim' : '');
  if (mark.color) el.style.setProperty('--mark', mark.color);
  if (mark.glyph) {
    const icon = glyph(mark.glyph);
    if (mark.heading !== undefined)
      icon.style.transform = 'rotate(' + mark.heading + 'deg)';
    el.append(icon);
  } else el.append(mark.text ?? '');
  if (mark.level && mark.badge) {
    // Beside the code of a task there is room, other marks carry a corner.
    const level = document.createElement(coded(mark) ? 'i' : 'small');
    level.textContent = mark.level;
    el.append(level);
  }
  if (mark.named || mark.tag) {
    const name = document.createElement('span');
    name.className = mark.tag ? 'mark-name tag' : 'mark-name';
    name.textContent = mark.tag ?? mark.title;
    el.append(name);
  }
  return el;
}
const label = (mark: Mark) =>
  mark.title + (mark.level ? '（' + mark.level + '）' : '');
const signature = ({ pick, move, ...rest }: Mark) =>
  JSON.stringify([rest, !!pick, !!move]);

export function MapCanvas({
  map,
  projection,
  image,
  frame,
  terrain,
  places,
  start,
  marks,
  lines,
  areas,
  hot,
  focus,
  size,
  aiming,
  placing,
  brightness,
  contrast,
  click,
  side,
  locate,
}: Props) {
  const box = useRef<HTMLDivElement>(null),
    leaflet = useRef<L.Map | null>(null),
    drawn = useRef(new Map<string, { sign: string; marker: L.Marker }>()),
    latest = useRef(new Map<string, Mark>()),
    pending = useRef<Point[] | null>(null),
    base = useRef(0),
    fitted = useRef(false);
  const [cursor, point] = useState(''),
    [scale, measure] = useState({ width: 0, meters: 100 }),
    [broken, fail] = useState<Blob | string | null>(null);

  // Only the positions matter here, so other changes keep the labels still.
  const spots = marks.map((m) => Math.round(m.x) + ',' + Math.round(m.y));
  const spotKey = spots.join(' ');
  const obstacles = useMemo(
    () =>
      spotKey.split(' ').flatMap((s) => {
        const [x, y] = s.split(',').map(Number);
        return x !== undefined && y !== undefined ? [{ x, y }] : [];
      }),
    [spotKey],
  );

  /** Leaves room for the tools around the map and the names beside marks. */
  const margins = () => {
    const narrow = leaflet.current!.getSize().x < 600;
    return {
      paddingTopLeft: (narrow ? [20, 60] : [66, 40]) as [number, number],
      paddingBottomRight: (narrow
        ? [20, 96]
        : [Math.max(40, side + 20), 84]) as [number, number],
    };
  };
  const bounds = () => {
    if (start)
      return L.latLngBounds(
        [-start.cy - start.half, start.cx - start.half],
        [-start.cy + start.half, start.cx + start.half],
      );
    if (image && !frame)
      return L.latLngBounds([-projection.height, 0], [0, projection.width]);
    // Loose items and spawns can lie far outside, so buildings decide.
    const pairs = map.dots.length > 80 ? map.dots : map.faint,
      points: Point[] = [];
    for (let i = 0; i < pairs.length; i += 2)
      points.push({ x: pairs[i]!, y: pairs[i + 1]! });
    const area = frameOf(points.map((p) => projection.forward(p)));
    const ways = [
      ...map.exits.filter((e) => e.faction !== 'scav'),
      ...map.transits,
    ].map((p) => at(projection.forward(p)));
    if (!area && ways.length < 2)
      return L.latLngBounds([-projection.height, 0], [0, projection.width]);
    const all = L.latLngBounds(ways);
    return area
      ? all.extend([-area.bottom, area.left]).extend([-area.top, area.right])
      : all;
  };
  const fit = (animate = true) => {
    const m = leaflet.current;
    if (!m || !m.getSize().x) return false;
    const snap = m.options.zoomSnap;
    // The usual steps would leave the map noticeably smaller than the space.
    m.options.zoomSnap = 0.02;
    m.fitBounds(bounds(), { animate, maxZoom: 2.5, ...margins() });
    m.options.zoomSnap = snap;
    base.current = m.getZoom();
    fitted.current = true;
    return true;
  };
  const fitFirst = useEffectEvent(() => fit(false));
  const go = useEffectEvent((points: Point[]) => {
    const m = leaflet.current!;
    if (!points.length) return void fit();
    const spots = points.filter((p) => projection.covers(p));
    // Another screen is still open: go there once the map appears.
    pending.current = m.getSize().x ? null : points;
    if (!spots.length || pending.current) return;
    fitted.current = false;
    const near = Math.min(2.5, base.current + 1.25),
      animate = !window.matchMedia?.('(prefers-reduced-motion: reduce)')
        .matches;
    const [first, ...more] = spots.map((p) => at(projection.forward(p)));
    if (more.length)
      m.fitBounds(L.latLngBounds([first!, ...more]), {
        ...margins(),
        maxZoom: Math.max(m.getZoom(), near),
        animate,
        duration: 0.2,
      });
    else
      m.setView(first!, Math.max(m.getZoom(), near), {
        animate,
        duration: 0.2,
      });
  });
  const zoomBy = (step: number) => {
    fitted.current = false;
    leaflet.current?.setZoom(leaflet.current.getZoom() + step);
  };
  const place = useEffectEvent((e: L.LeafletMouseEvent) => {
    const p = projection.inverse({ x: e.latlng.lng, y: -e.latlng.lat });
    if (p) click(p);
  });
  const press = useEffectEvent((id: string) => {
    const mark = latest.current.get(id);
    if (!placing) mark?.pick?.();
    else if (mark) click({ x: mark.x, y: mark.y, floor: mark.level });
  });
  const track = useEffectEvent((e: L.LeafletMouseEvent) => {
    const p = projection.inverse({ x: e.latlng.lng, y: -e.latlng.lat });
    point(
      p ? 'X ' + Math.round(world(p).x) + '  Z ' + Math.round(world(p).z) : '',
    );
  });
  // The scale bar only makes sense while one unit equals one meter.
  const rule = useEffectEvent((m: L.Map) => {
    if (image && !frame) return measure({ width: 0, meters: 0 });
    const pixels = 2 ** m.getZoom();
    const meters =
      [10, 20, 50, 100, 200, 500].find((n) => n * pixels >= 60) ?? 500;
    measure({ width: meters * pixels, meters });
  });

  useEffect(() => {
    const m = L.map(box.current!, {
      crs: L.CRS.Simple,
      minZoom: -4,
      maxZoom: 5,
      zoomSnap: 0.25,
      zoomDelta: 0.75,
      zoomControl: false,
      attributionControl: false,
      doubleClickZoom: false,
    }).setView([-projection.height / 2, projection.width / 2], -1);
    leaflet.current = m;
    m.createPane('leads').style.zIndex = '590'; // Marks are at 600.
    let done = fitFirst();
    m.on('click', place);
    const moved = () => {
      fitted.current = false;
    };
    m.on('dragstart', moved);
    box.current!.addEventListener('wheel', moved, { passive: true });
    box.current!.addEventListener('touchmove', moved, { passive: true });
    box.current!.addEventListener('keydown', moved);
    m.on('mousemove', track);
    m.on('mouseout', () => point(''));
    m.on('zoomend', () => rule(m));
    rule(m);
    const resize = new ResizeObserver(() => {
      m.invalidateSize({ animate: false });
      // A map that was mounted while hidden is framed when it first appears.
      // Until it is moved by hand, it also follows the size of its space.
      if (!done || fitted.current) done = fitFirst();
      if (pending.current) go(pending.current);
    });
    resize.observe(box.current!);
    const markers = drawn.current;
    return () => {
      resize.disconnect();
      markers.clear();
      // Leaflet would finish a running zoom on the map that is gone.
      Object.assign(m, { _animatingZoom: false });
      m.remove();
      leaflet.current = null;
    };
  }, [map, projection]);

  useEffect(() => {
    const m = leaflet.current!;
    if (!image) return;
    const url = typeof image === 'string' ? image : URL.createObjectURL(image);
    const { left, top, right, bottom } = frame ?? {
      left: 0,
      top: 0,
      right: projection.width,
      bottom: projection.height,
    };
    const overlay = L.imageOverlay(
      url,
      [
        [-bottom, left],
        [-top, right],
      ],
      { className: frame ? 'drawing' : '' },
    ).addTo(m);
    overlay.on('error', () => fail(image));
    return () => {
      overlay.remove();
      if (typeof image !== 'string') URL.revokeObjectURL(url);
    };
  }, [image, frame, projection, map]);

  useEffect(() => {
    if (!terrain) return;
    const pairs = [...map.dots, ...map.faint],
      points: Point[] = [];
    for (let i = 0; i < pairs.length; i += 2)
      points.push(projection.forward({ x: pairs[i]!, y: pairs[i + 1]! }));
    return drawTerrain(leaflet.current!, map, projection, frameOf(points));
  }, [terrain, map, projection]);

  useEffect(() => {
    if (!places) return;
    const m = leaflet.current!,
      group = L.layerGroup().addTo(m);
    const labels = map.places
      .filter((p) => projection.covers(p))
      .map((p) => {
        const el = document.createElement('span');
        el.textContent = p.name;
        const position = at(projection.forward(p));
        L.marker(position, {
          icon: L.divIcon({ html: el, className: 'place', iconSize: [0, 0] }),
          interactive: false,
          keyboard: false,
          zIndexOffset: -500,
        }).addTo(group);
        // Rounded up: Japanese letters are as wide as the font size.
        return { el, position, width: p.name.length * 13 };
      });
    const arrange = () => {
      const pixel = (p: [number, number]) => m.latLngToContainerPoint(p);
      const shifts = layLabels(
        labels.map((l) => ({ ...pixel(l.position), width: l.width })),
        obstacles.map((p) => pixel(at(projection.forward(p)))),
      );
      labels.forEach(({ el }, i) => {
        const shift = shifts[i];
        el.hidden = shift === null;
        el.style.marginTop = (shift ?? 0) + 'px';
      });
    };
    arrange();
    m.on('zoomend', arrange);
    return () => {
      m.off('zoomend', arrange);
      group.remove();
    };
  }, [places, map, projection, obstacles]);

  useEffect(() => {
    const group = L.layerGroup().addTo(leaflet.current!);
    for (const { points, color } of areas)
      if (points.every((p) => projection.covers(p)))
        L.polygon(
          points.map((p) => at(projection.forward(p))),
          { color, weight: 1.5, fillOpacity: 0.12, interactive: false },
        ).addTo(group);
    for (const { points, color, dashed } of lines) {
      const shown = points.filter((p) => projection.covers(p));
      if (shown.length > 1)
        L.polyline(
          shown.map((p) => at(projection.forward(p))),
          {
            color,
            weight: 2.5,
            dashArray: dashed ? '4 7' : undefined,
            interactive: false,
          },
        ).addTo(group);
    }
    return () => {
      group.remove();
    };
  }, [areas, lines, projection, map]);

  // Marks are updated one by one so that keyboard focus stays where it was.
  useEffect(() => {
    const m = leaflet.current!,
      old = drawn.current;
    latest.current = new Map(marks.map((mark) => [mark.id, mark]));
    for (const [id, { marker }] of old)
      if (!latest.current.has(id)) {
        marker.remove();
        old.delete(id);
      }
    for (const mark of marks) {
      const sign = signature(mark),
        known = old.get(mark.id);
      if (!projection.covers(mark)) {
        known?.marker.remove();
        old.delete(mark.id);
        continue;
      }
      if (known?.sign === sign) continue;
      const icon = L.divIcon({
        html: face(mark),
        className: 'mark-box',
        iconSize: [0, 0],
      });
      const marker =
        known?.marker ??
        L.marker(at(projection.forward(mark)), {
          icon,
          draggable: !!mark.move,
        })
          .on('click', () => press(mark.id))
          .on('dragend', () => {
            const now = latest.current.get(mark.id),
              to = marker.getLatLng(),
              p = projection.inverse({ x: to.lng, y: -to.lat });
            if (now) marker.setLatLng(at(projection.forward(now)));
            if (p) now?.move?.(p);
          })
          .addTo(m);
      const held = marker.getElement() === document.activeElement;
      marker.setIcon(icon).setLatLng(at(projection.forward(mark)));
      marker.setZIndexOffset(
        mark.selected
          ? 1500
          : (order[mark.look as keyof typeof order] ?? 0) -
              (mark.dim ? 700 : 0),
      );
      marker.unbindTooltip();
      if (!mark.named) {
        const tip = document.createElement('span');
        tip.textContent = label(mark);
        marker.bindTooltip(tip, { direction: 'top', offset: [0, -14] });
      }
      const el = marker.getElement();
      if (el) {
        el.setAttribute('aria-label', label(mark));
        el.dataset.group = mark.group ?? '';
        if (held) el.focus();
      }
      old.set(mark.id, { sign, marker });
    }
    // Dozens of stashes take one stop of the Tab key. Arrow keys go through.
    const stashes = marks.flatMap((mark) =>
      mark.look === 'stash'
        ? (old.get(mark.id)?.marker.getElement() ?? [])
        : [],
    );
    stashes.forEach((el, i) => {
      el.tabIndex = i ? -1 : 0;
      el.onkeydown = (e) => {
        const step = {
          ArrowRight: 1,
          ArrowDown: 1,
          ArrowLeft: -1,
          ArrowUp: -1,
        }[e.key];
        if (!step) return;
        e.preventDefault();
        e.stopPropagation(); // Otherwise the map moves.
        stashes.at((i + step) % stashes.length)?.focus();
      };
    });
  }, [marks, projection, map]);

  // Names go to the free side of their mark, or wait until the pointer is on it.
  useEffect(() => {
    const m = leaflet.current!,
      leads = L.layerGroup().addTo(m);
    const arrange = () => {
      const scale = size / 100;
      leads.clearLayers();
      const all = marks.map((mark) => {
        const { x, y } = m.latLngToContainerPoint(at(projection.forward(mark)));
        const box = drawn.current.get(mark.id)?.marker.getElement(),
          el = box?.querySelector<HTMLElement>('.mark-name');
        return {
          mark,
          box,
          el,
          x,
          y,
          half:
            (mark.look === 'rest' ? 6 : mark.look === 'stash' ? 5 : 13) * scale,
          tall: undefined as number | undefined,
          width: el?.offsetWidth ?? 0,
          rank: mark.selected
            ? 9
            : (order[mark.look as keyof typeof order] ?? 0) / 100,
        };
      });
      const fixed = all
        .filter((a) => a.mark.look === 'exit' || a.mark.look === 'transit')
        .map(({ x, y, half }) => ({ x, y, width: 2 * half, height: 2 * half }));
      const codes = all
        .filter((a) => coded(a.mark) && a.box)
        .sort((a, b) => b.rank - a.rank)
        .map((a) => {
          const body = a.box!.querySelector<HTMLElement>('.mark')!;
          body.classList.remove('crowded');
          return {
            a,
            body,
            x: a.x,
            y: a.y,
            width: (body.offsetWidth || 24) * scale,
            height: 24 * scale,
          };
        });
      spread(codes, fixed).forEach((to, i) => {
        const { a, body, width, height } = codes[i]!;
        body.classList.toggle('crowded', !to);
        body.style.left = (to?.x ?? 0) + 'px';
        body.style.top = (to?.y ?? 0) + 'px';
        if (to && (to.x || to.y))
          lead(at(projection.forward(a.mark)), to, a.mark.color).addTo(leads);
        a.x += to?.x ?? 0;
        a.y += to?.y ?? 0;
        a.half = to ? width / 2 : 6 * scale;
        a.tall = to ? height / 2 : undefined;
      });
      const named = all.filter((a) => a.el).sort((a, b) => b.rank - a.rank);
      layNames(named, all, m.getSize().x).forEach((side, i) => {
        named[i]!.el!.dataset.side = side ?? 'none';
      });
    };
    arrange();
    m.on('zoomend', arrange);
    // The web font arrives in parts and changes the width of the names.
    const fonts = document.fonts as FontFaceSet | undefined;
    fonts?.addEventListener('loadingdone', arrange);
    return () => {
      m.off('zoomend', arrange);
      fonts?.removeEventListener('loadingdone', arrange);
      leads.remove();
    };
  }, [marks, projection, map, size]);

  useEffect(() => {
    for (const { marker } of drawn.current.values()) {
      const el = marker.getElement();
      el?.classList.toggle('hot', !!hot && el.dataset.group === hot);
    }
  }, [hot, marks, projection, map]);

  useEffect(() => {
    if (fitted.current) fitFirst();
  }, [side]);

  useEffect(() => {
    if (focus) go(focus.points);
  }, [focus, projection, map]);

  return (
    <>
      <div
        ref={box}
        className={'canvas' + (aiming ? ' aiming' : '')}
        role="application"
        aria-label={map.name + 'の地図'}
        style={
          {
            '--size': size / 100,
            '--picture':
              'brightness(' + brightness + '%) contrast(' + contrast + '%)',
          } as CSSProperties
        }
      />
      <div className="zoom" role="group" aria-label="拡大と縮小">
        <button
          type="button"
          aria-label="拡大"
          title="拡大"
          onClick={() => zoomBy(0.75)}
        >
          <Plus />
        </button>
        <button
          type="button"
          aria-label="縮小"
          title="縮小"
          onClick={() => zoomBy(-0.75)}
        >
          <Minus />
        </button>
        <button
          type="button"
          aria-label="全体を表示"
          title="全体を表示"
          onClick={() => fit()}
        >
          <Expand />
        </button>
        {locate && (
          <button
            type="button"
            aria-label="現在地へ戻る"
            title="現在地へ戻る"
            onClick={locate}
          >
            <Crosshair />
          </button>
        )}
      </div>
      <div className="legend">
        {image && broken === image && (
          <strong role="alert">地図画像を表示できません</strong>
        )}
        {scale.width > 0 && (
          <span className="scale" style={{ width: scale.width }}>
            {scale.meters} m
          </span>
        )}
        {cursor && <span className="cursor">{cursor}</span>}
        <span className="credit">
          {image && frame && (
            <>
              <a
                href="https://github.com/the-hideout/tarkov-dev-svg-maps"
                target="_blank"
                rel="noreferrer"
              >
                地図：Shebukaほか
              </a>
              <a
                href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.ja"
                target="_blank"
                rel="noreferrer"
              >
                CC BY-NC-SA 4.0
              </a>
            </>
          )}
          <a href="https://tarkov.dev/" target="_blank" rel="noreferrer">
            座標：Tarkov.dev
          </a>
        </span>
      </div>
    </>
  );
}
