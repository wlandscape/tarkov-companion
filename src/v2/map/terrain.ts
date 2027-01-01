import L from 'leaflet';
import type { MapInfo } from '../types';
import type { Projection } from './projection';

const at = (p: { x: number; y: number }): [number, number] => [-p.y, p.x];

/** A part of the map in the plane of the records. */
export interface Gap {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

type Canvas = L.Canvas & { _ctx?: unknown; _redraw: () => void };
/**
 * Leaflet can still have a frame waiting when the map is closed, and drawing
 * it then fails.
 */
const Dots = L.Canvas.extend({
  _redraw(this: Canvas) {
    if (this._ctx) (L.Canvas.prototype as Canvas)._redraw.call(this);
  },
}) as unknown as new (options: L.RendererOptions) => L.Canvas;

/**
 * Draws a rough picture of the map from public coordinates: a faint grid of
 * 100 m squares, and one dot per container, door, loose item and spawn.
 */
export function drawTerrain(
  target: L.Map,
  map: MapInfo,
  projection: Projection,
  frame: { left: number; right: number; top: number; bottom: number } | null,
  /** Fills the parts that a drawing leaves out, and nothing else. */
  gaps?: Gap[],
) {
  const pane = gaps && 'ground';
  const renderer = new Dots({ padding: 0.4, ...(pane && { pane }) });
  const [dotted, faint] = [map.dots, map.faint].map((list) =>
    gaps
      ? list.filter((_, i) => {
          const at = i - (i % 2);
          return gaps.some(
            (g) =>
              list[at]! >= g.left &&
              list[at]! <= g.right &&
              list[at + 1]! >= g.top &&
              list[at + 1]! <= g.bottom,
          );
        })
      : list,
  ) as [number[], number[]];
  const group = L.layerGroup().addTo(target);
  if (frame) {
    const from = (n: number) => Math.floor((n - 150) / 100) * 100,
      to = (n: number) => Math.ceil((n + 150) / 100) * 100;
    const line = (points: [number, number][]) =>
      L.polyline(points, {
        renderer,
        color: '#222b2d',
        weight: 1,
        interactive: false,
      }).addTo(group);
    for (let x = from(frame.left); x <= to(frame.right); x += 100)
      line([
        [-from(frame.top), x],
        [-to(frame.bottom), x],
      ]);
    for (let y = from(frame.top); y <= to(frame.bottom); y += 100)
      line([
        [-y, from(frame.left)],
        [-y, to(frame.right)],
      ]);
  }
  // Soft squares merge into the outlines of buildings and yards.
  const block = (list: number[], half: number) => {
    for (let i = 0; i < list.length; i += 2) {
      const { x, y } = projection.forward({ x: list[i]!, y: list[i + 1]! });
      L.rectangle(
        [
          [-y - half, x - half],
          [-y + half, x + half],
        ],
        {
          renderer,
          stroke: false,
          fillColor: '#2c3739',
          fillOpacity: 1,
          interactive: false,
        },
      ).addTo(group);
    }
  };
  block(faint, 5);
  block(dotted, 8);
  const dots: { dot: L.CircleMarker; base: number }[] = [];
  const plot = (
    list: number[],
    color: string,
    opacity: number,
    base: number,
  ) => {
    for (let i = 0; i < list.length; i += 2)
      dots.push({
        base,
        dot: L.circleMarker(
          at(projection.forward({ x: list[i]!, y: list[i + 1]! })),
          {
            renderer,
            stroke: false,
            fillColor: color,
            fillOpacity: opacity,
            radius: base,
            interactive: false,
          },
        ).addTo(group),
      });
  };
  plot(faint, '#7d8c90', 0.6, 1);
  plot(dotted, '#c6d0cd', 0.85, 1.6);
  const resize = () => {
    const grow = Math.min(3, Math.max(0.8, 2 ** (target.getZoom() * 0.55)));
    for (const { dot, base } of dots) dot.setRadius(base * grow);
  };
  resize();
  target.on('zoomend', resize);
  return () => {
    target.off('zoomend', resize);
    group.remove();
    renderer.remove();
  };
}
