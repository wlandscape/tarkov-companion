import { readdirSync, statSync } from 'node:fs';
import { expect, it } from 'vitest';
import { flow, pages } from '../../src/v2/help/pages';
import frames from '../../src/v2/help/pictures/frames.json';

const folder = 'src/v2/help/pictures/';
const parts = Object.values(pages).flatMap((p) => p.parts ?? []);

it('has a step for each frame of a picture, and the other way round', () => {
  for (const { picture, steps } of parts)
    expect([picture, frames[picture].marks.length]).toEqual([
      picture,
      steps.length,
    ]);
});
it('publishes only pictures that are shown, and keeps them small', () => {
  const files = readdirSync(folder).filter((f) => f.endsWith('.webp'));
  const shown = new Set([...parts, ...flow].map((p) => p.picture + '.webp'));
  expect(files.sort()).toEqual([...shown].sort());
  expect(
    Object.keys(frames)
      .map((k) => k + '.webp')
      .sort(),
  ).toEqual(files);
  for (const f of files)
    expect([f, statSync(folder + f).size < 250_000]).toEqual([f, true]);
});
it('frames nothing beyond the edge of a picture', () => {
  for (const { marks } of Object.values(frames))
    for (const [x, y, width, height] of marks as number[][]) {
      expect(Math.min(x!, y!)).toBeGreaterThanOrEqual(0);
      expect(Math.max(x! + width!, y! + height!)).toBeLessThanOrEqual(100.2);
      expect(Math.min(width!, height!)).toBeGreaterThan(0.5);
    }
});
