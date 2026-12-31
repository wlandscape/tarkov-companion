import type { GameMap, Point } from '../../types/domain';

export function toLeaflet({ x, y }: Point): [number, number] {
  return [-y, x];
}

export function toImagePoint(
  { lat, lng }: { lat: number; lng: number },
  { width, height }: Pick<GameMap, 'width' | 'height'>,
): Point | null {
  const x = lng;
  const y = -lat;
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    x < 0 ||
    y < 0 ||
    x > width ||
    y > height
  ) {
    return null;
  }
  return { x: Math.max(0, Math.round(x)), y: Math.max(0, Math.round(y)) };
}
