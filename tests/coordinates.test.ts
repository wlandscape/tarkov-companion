import { describe, expect, it } from 'vitest';
import { toImagePoint, toLeaflet } from '../src/features/map/coordinates';

const map = { width: 1440, height: 1000 };

describe('image coordinates', () => {
  it('preserves the top-left origin and downward y-axis', () => {
    expect(toLeaflet({ x: 300, y: 429 })).toEqual([-429, 300]);
    expect(toImagePoint({ lat: -429, lng: 300 }, map)).toEqual({
      x: 300,
      y: 429,
    });
    expect(toImagePoint({ lat: 0, lng: 0 }, map)).toEqual({ x: 0, y: 0 });
  });

  it('rounds in-bounds coordinates and accepts the image edge', () => {
    expect(toImagePoint({ lat: -998.6, lng: 1439.8 }, map)).toEqual({
      x: 1440,
      y: 999,
    });
    expect(toImagePoint({ lat: -1000, lng: 1440 }, map)).toEqual({
      x: 1440,
      y: 1000,
    });
  });

  it.each([
    { lat: 0, lng: -0.1 },
    { lat: 0, lng: 1440.1 },
    { lat: 0.1, lng: 1 },
    { lat: -1000.1, lng: 1 },
    { lat: NaN, lng: 1 },
  ])('rejects coordinates outside the image: %j', (point) => {
    expect(toImagePoint(point, map)).toBeNull();
  });
});
