import type { Adjustment } from './preferences';
import { calibrate, findSheet } from './atlas';
import L from 'leaflet';
import { useMemo, useEffect, useEffectEvent, useRef, useState } from 'react';
import { Expand, LocateFixed, Minus, Plus } from 'lucide-react';
import type { GameMap, Point } from '../../types/domain';
import type { Layer, Spot } from '../../types/raid';
import { toImagePoint, toLeaflet } from './coordinates';
import { gridImage, world } from './world';
import { cache } from '../../repositories/cache';

export type Node = Spot & {
  color?: string;
  symbol?: string;
  selected?: boolean;
  stale?: boolean;
  pick?: () => void;
  move?: (p: Point) => void;
};
export const symbols: Record<Layer, string> = {
  task: '◆',
  exit: '↗',
  lock: '⚿',
  transit: '⇄',
  boss: '★',
  danger: '!',
  pin: '●',
  me: '◎',
  friend: '●',
  route: '•',
};
export const shades: Record<Layer, string> = {
  task: '#ffcf70',
  exit: '#77dfaf',
  danger: '#ff917d',
  boss: '#fd9b67',
  transit: '#8ad0ff',
  pin: '#d6d2ff',
  me: '#9bf8e3',
  friend: '#abe1ff',
  route: '#d7c3ff',
  lock: '#e9e2bb',
};
export const imageKey = (map: GameMap, floor: string) =>
  'image/' + map.id + '/' + floor;
interface Props {
  map: GameMap;
  floor: string;
  imageVersion: number;
  useFolder?: boolean;
  images?: Record<string, Blob>;
  showGrid?: () => void;
  adjustment?: Adjustment;
  nodes: Node[];
  lines: { points: Point[]; color: string }[];
  focus: Point | null;
  home: () => void;
  click: (p: Point) => void;
  brightness: number;
  contrast: number;
  scale: number;
  labels: boolean;
}
function icon(node: Node, scale: number) {
  const el = document.createElement('span');
  el.className =
    'symbol ' +
    node.layer +
    (node.selected ? ' selected' : '') +
    (node.stale ? ' stale' : '');
  el.style.color = node.color || shades[node.layer];
  el.style.width = el.style.height = scale + 'px';
  el.textContent = node.symbol || symbols[node.layer];
  return L.divIcon({
    html: el,
    className: 'map-icon',
    iconSize: [scale, scale],
  });
}
export function MapView({
  map,
  floor,
  imageVersion,
  useFolder,
  images,
  showGrid,
  adjustment,
  nodes,
  lines,
  focus,
  home,
  click,
  brightness,
  contrast,
  scale,
  labels,
}: Props) {
  const sheet = useFolder ? findSheet(map, images) : undefined;
  const imported = sheet ? images?.[sheet.key] : undefined;
  const atlas = useMemo(
    () => (sheet ? calibrate(sheet, floor) : null),
    [sheet, floor],
  );
  const view = atlas ?? map;
  const [failed, setFailed] = useState('');
  const projection = useMemo(
    () => (sheet && adjustment ? calibrate(sheet, floor, adjustment) : atlas),
    [sheet, floor, adjustment, atlas],
  );
  const point = useMemo(
    () => ({
      read: (ll: L.LatLng) =>
        projection
          ? projection.inverse({ x: ll.lng, y: -ll.lat })
          : toImagePoint(ll, map),
      draw: (p: Point) => toLeaflet(projection ? projection.forward(p) : p),
    }),
    [projection, map],
  );
  const container = useRef<HTMLDivElement>(null),
    instance = useRef<L.Map | null>(null);
  const [coords, setCoords] = useState(''),
    [info, show] = useState('');
  const readClick = useEffectEvent((ll: L.LatLng) => point.read(ll));
  const place = useEffectEvent((p: Point) => click(p));
  const fit = () => {
    instance.current?.fitBounds([
      [-view.height, 0],
      [0, view.width],
    ]);
  };
  const initial = useEffectEvent((m: L.Map) => {
    const poi = nodes.filter((n) => n.layer === 'exit' || n.layer === 'task');
    if (atlas?.initial) {
      const { cx, cy, half } = atlas.initial;
      m.fitBounds([
        [-cy - half, cx - half],
        [-cy + half, cx + half],
      ]);
    } else if (!atlas && poi.length > 1)
      m.fitBounds(L.latLngBounds(poi.map(toLeaflet)).pad(0.2), { maxZoom: 2 });
    else
      m.fitBounds([
        [-view.height, 0],
        [0, view.width],
      ]);
  });
  useEffect(() => {
    const m = L.map(container.current!, {
      crs: L.CRS.Simple,
      minZoom: -5,
      maxZoom: 5,
      zoomControl: false,
      attributionControl: false,
      zoomSnap: 0.1,
      zoomDelta: 0.5,
      maxBounds: [
        [-view.height * 1.3, -view.width * 0.3],
        [view.height * 0.3, view.width * 1.3],
      ],
      doubleClickZoom: false,
    });
    instance.current = m;
    initial(m);
    m.on('click', (e) => {
      const p = readClick(e.latlng);
      if (p) place(p);
    });
    m.on('mousemove', (e) => {
      const p = readClick(e.latlng);
      setCoords(
        !p ? '' : 'X ' + world(p).x.toFixed(1) + '  Z ' + world(p).z.toFixed(1),
      );
    });
    const observer = new ResizeObserver(() => m.invalidateSize());
    observer.observe(container.current!);
    return () => {
      observer.disconnect();
      m.remove();
      instance.current = null;
    };
  }, [map, view]);
  useEffect(() => {
    const m = instance.current!;
    let active = true,
      url = '',
      overlay: L.ImageOverlay | undefined;
    const display = (src: string) => {
      overlay = L.imageOverlay(src, [
        [-view.height, 0],
        [0, view.width],
      ]).addTo(m);
    };
    if (atlas) {
      if (imported) url = URL.createObjectURL(imported);
      display(url || atlas.src);
      overlay?.on('error', () => setFailed(atlas.src));
    } else
      void cache<Blob>(imageKey(map, floor))
        .catch(() => undefined)
        .then((blob) => {
          if (!active) return;
          if (blob) {
            url = URL.createObjectURL(blob);
            display(url);
          } else display(gridImage());
          show(blob ? '個人画像' : '座標グリッド');
        });
    return () => {
      active = false;
      overlay?.remove();
      if (url) URL.revokeObjectURL(url);
    };
  }, [map, floor, imageVersion, atlas, view, imported]);
  useEffect(() => {
    if (focus && (!projection || projection.covers(focus))) {
      const m = instance.current!;
      m.setView(point.draw(focus), Math.max(m.getZoom(), 1), {
        animate: false,
      });
    }
  }, [focus, map, point, projection]);
  useEffect(() => {
    const m = instance.current!,
      group = L.layerGroup().addTo(m);
    for (const { points, color } of lines) {
      if (projection && !points.every((p) => projection.covers(p))) continue;
      L.polyline(points.map(point.draw), {
        color,
        weight: 3,
        dashArray: '7 7',
        interactive: false,
      }).addTo(group);
    }
    const single = nodes.filter((item) => item.selected).length === 1;
    for (const n of nodes) {
      if (projection && !projection.covers(n)) continue;
      if (n.outline?.length)
        L.polygon(n.outline.map(point.draw), {
          color: shades[n.layer],
          weight: 1,
          interactive: false,
        }).addTo(group);
      const marker = L.marker(point.draw(n), {
        title: n.title,
        alt: n.title,
        icon: icon(n, scale),
        draggable: !!n.move,
        zIndexOffset: n.selected
          ? 2000
          : n.layer === 'me'
            ? 1200
            : n.move
              ? 900
              : 0,
      }).addTo(group);
      const label = document.createElement('span');
      label.textContent =
        n.title +
        (n.candidate ? '（候補）' : '') +
        (n.altitude === undefined ? '' : ' · H ' + n.altitude.toFixed(1));
      marker.bindTooltip(label, {
        permanent: labels || (!!n.selected && single),
        direction: 'top',
        offset: [0, -scale / 2],
      });
      marker.on('click', () => {
        if (n.pick) n.pick();
        else marker.openTooltip();
      });
      marker.on('dragend', () => {
        const p = point.read(marker.getLatLng());
        marker.setLatLng(point.draw(n));
        if (p) n.move?.(p);
      });
    }
    return () => {
      group.remove();
    };
  }, [nodes, lines, scale, labels, map, point, projection]);
  return (
    <>
      <div
        ref={container}
        className="canvas"
        aria-label="作戦マップ"
        style={
          {
            '--filter':
              'brightness(' + brightness + '%) contrast(' + contrast + '%)',
          } as React.CSSProperties
        }
      />
      <div className="zoom">
        <button title="拡大" onClick={() => instance.current?.zoomIn()}>
          <Plus />
        </button>
        <button title="縮小" onClick={() => instance.current?.zoomOut()}>
          <Minus />
        </button>
        <button title="全体表示" onClick={fit}>
          <Expand />
        </button>
        <button title="現在地へ" onClick={home}>
          <LocateFixed />
        </button>
      </div>
      {focus && projection && !projection.covers(focus) && showGrid && (
        <button className="outside" onClick={showGrid}>
          画像の範囲外 · グリッド / 個人画像で開く
        </button>
      )}
      <div className="coords">
        {atlas
          ? failed === atlas.src
            ? '読込失敗 · 左側で背景切替'
            : imported
              ? '端末の地図 · 位置は概算'
              : 'Maps · 位置は概算'
          : info}{' '}
        {floor} {coords}
      </div>
    </>
  );
}
