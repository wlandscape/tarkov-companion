import L from 'leaflet';
import { Expand, Minus, Plus } from 'lucide-react';
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import type { Point } from '../../types/domain';
import { world } from '../../features/map/world';
import type { MapInfo } from '../types';
import { glyph, type Glyph } from './glyphs';
import { frameOf, type Projection } from './projection';
import { drawTerrain } from './terrain';

export interface Mark extends Point {
  id: string;
  /** Marks of the same task share a group and light up together. */
  group?: string;
  look:
    | 'task'
    | 'exit'
    | 'transit'
    | 'lock'
    | 'boss'
    | 'hazard'
    | 'pin'
    | 'me'
    | 'friend'
    | 'stop';
  glyph?: Glyph;
  text?: string;
  title: string;
  /** Shows the title beside the mark at all times. */
  named?: boolean;
  color?: string;
  selected?: boolean;
  dashed?: boolean;
  dim?: boolean;
  heading?: number;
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
  /** Picture placed over the whole projection. */
  image: Blob | string | null;
  /** Dots are drawn when there is no picture. */
  terrain: boolean;
  places: boolean;
  start: { cx: number; cy: number; half: number } | null;
  marks: Mark[];
  lines: Line[];
  areas: Area[];
  hot: string;
  focus: { point: Point; at: number } | null;
  aiming: boolean;
  brightness: number;
  contrast: number;
  click: (p: Point) => void;
}

const at = (p: Point): [number, number] => [-p.y, p.x];
const order = { me: 900, task: 600, friend: 500, stop: 400, pin: 300 };

function face(mark: Mark) {
  const el = document.createElement('span');
  el.className =
    'mark mark-' +
    mark.look +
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
  if (mark.named) {
    const name = document.createElement('span');
    name.className = 'mark-name';
    name.textContent = mark.title;
    el.append(name);
  }
  return el;
}
const signature = ({ pick, move, ...rest }: Mark) =>
  JSON.stringify([rest, !!pick, !!move]);

export function MapCanvas({
  map,
  projection,
  image,
  terrain,
  places,
  start,
  marks,
  lines,
  areas,
  hot,
  focus,
  aiming,
  brightness,
  contrast,
  click,
}: Props) {
  const box = useRef<HTMLDivElement>(null),
    leaflet = useRef<L.Map | null>(null),
    drawn = useRef(new Map<string, { sign: string; marker: L.Marker }>()),
    latest = useRef(new Map<string, Mark>()),
    base = useRef(0);
  const [cursor, point] = useState(''),
    [scale, measure] = useState({ width: 0, meters: 100 }),
    [broken, fail] = useState<Blob | string | null>(null);

  const bounds = () => {
    if (start)
      return L.latLngBounds(
        [-start.cy - start.half, start.cx - start.half],
        [-start.cy + start.half, start.cx + start.half],
      );
    const pairs = [...map.dots, ...map.faint],
      points: Point[] = [];
    if (!image) {
      for (let i = 0; i < pairs.length; i += 2)
        points.push({ x: pairs[i]!, y: pairs[i + 1]! });
      points.push(...map.exits.filter((e) => e.faction !== 'scav'));
    }
    const frame = frameOf(points.map((p) => projection.forward(p)));
    return frame
      ? L.latLngBounds(
          [-frame.bottom, frame.left],
          [-frame.top, frame.right],
        ).pad(0.04)
      : L.latLngBounds([-projection.height, 0], [0, projection.width]);
  };
  const fit = (animate = true) => {
    const m = leaflet.current;
    if (!m || !m.getSize().x) return false;
    m.fitBounds(bounds(), { animate, maxZoom: 2.5 });
    base.current = m.getZoom();
    return true;
  };
  const fitFirst = useEffectEvent(() => fit(false));
  const place = useEffectEvent((e: L.LeafletMouseEvent) => {
    const p = projection.inverse({ x: e.latlng.lng, y: -e.latlng.lat });
    if (p) click(p);
  });
  const track = useEffectEvent((e: L.LeafletMouseEvent) => {
    const p = projection.inverse({ x: e.latlng.lng, y: -e.latlng.lat });
    point(
      p ? 'X ' + Math.round(world(p).x) + '  Z ' + Math.round(world(p).z) : '',
    );
  });
  // The scale bar only makes sense while one unit equals one meter.
  const rule = useEffectEvent((m: L.Map) => {
    if (image) return measure({ width: 0, meters: 0 });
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
    let done = fitFirst();
    m.on('click', place);
    m.on('mousemove', track);
    m.on('mouseout', () => point(''));
    m.on('zoomend', () => rule(m));
    rule(m);
    const resize = new ResizeObserver(() => {
      m.invalidateSize({ animate: false });
      // A map that was mounted while hidden is framed when it first appears.
      if (!done) done = fitFirst();
    });
    resize.observe(box.current!);
    const markers = drawn.current;
    return () => {
      resize.disconnect();
      markers.clear();
      m.remove();
      leaflet.current = null;
    };
  }, [map, projection]);

  useEffect(() => {
    const m = leaflet.current!;
    if (!image) return;
    const url = typeof image === 'string' ? image : URL.createObjectURL(image);
    const overlay = L.imageOverlay(url, [
      [-projection.height, 0],
      [0, projection.width],
    ]).addTo(m);
    overlay.on('error', () => fail(image));
    return () => {
      overlay.remove();
      if (typeof image !== 'string') URL.revokeObjectURL(url);
    };
  }, [image, projection, map]);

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
    const group = L.layerGroup().addTo(leaflet.current!);
    for (const p of map.places) {
      if (!projection.covers(p)) continue;
      const el = document.createElement('span');
      el.textContent = p.name;
      L.marker(at(projection.forward(p)), {
        icon: L.divIcon({ html: el, className: 'place', iconSize: [0, 0] }),
        interactive: false,
        keyboard: false,
        zIndexOffset: -500,
      }).addTo(group);
    }
    return () => {
      group.remove();
    };
  }, [places, map, projection]);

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
          .on('click', () => latest.current.get(mark.id)?.pick?.())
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
        tip.textContent = mark.title;
        marker.bindTooltip(tip, { direction: 'top', offset: [0, -14] });
      }
      const el = marker.getElement();
      if (el) {
        el.setAttribute('aria-label', mark.title);
        el.dataset.group = mark.group ?? '';
        if (held) el.focus();
      }
      old.set(mark.id, { sign, marker });
    }
  }, [marks, projection, map]);

  useEffect(() => {
    for (const { marker } of drawn.current.values()) {
      const el = marker.getElement();
      el?.classList.toggle('hot', !!hot && el.dataset.group === hot);
    }
  }, [hot, marks, projection, map]);

  useEffect(() => {
    const m = leaflet.current!;
    if (!focus || !projection.covers(focus.point) || !m.getSize().x) return;
    const zoom = Math.max(m.getZoom(), Math.min(2.5, base.current + 1.25));
    m.setView(at(projection.forward(focus.point)), zoom, {
      animate: !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
      duration: 0.2,
    });
  }, [focus, projection, map]);

  return (
    <>
      <div
        ref={box}
        className={'canvas' + (aiming ? ' aiming' : '')}
        role="application"
        aria-label={map.name + ' の地図'}
        style={
          {
            '--picture':
              'brightness(' + brightness + '%) contrast(' + contrast + '%)',
          } as CSSProperties
        }
      />
      <div className="zoom" role="group" aria-label="拡大と縮小">
        <button
          type="button"
          aria-label="拡大"
          onClick={() => leaflet.current?.zoomIn()}
        >
          <Plus />
        </button>
        <button
          type="button"
          aria-label="縮小"
          onClick={() => leaflet.current?.zoomOut()}
        >
          <Minus />
        </button>
        <button type="button" onClick={() => fit()}>
          <Expand />
          <span>全体</span>
        </button>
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
        <a href="https://tarkov.dev/" target="_blank" rel="noreferrer">
          座標 Tarkov.dev
        </a>
      </div>
    </>
  );
}
