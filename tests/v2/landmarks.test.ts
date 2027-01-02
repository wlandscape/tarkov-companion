import { expect, it } from 'vitest';
import pictures from '../../src/v2/data/landmark-pictures.json';
import {
  landmarks,
  sightPhoto,
  sightPhotos,
} from '../../src/v2/data/landmarks';
import stashes from '../../src/v2/data/stash-pictures.json';

it('has a picture for every place of the landmarks it lists', () => {
  for (const [map, list] of Object.entries(pictures))
    for (const [name, files] of Object.entries<string | string[]>(list)) {
      const mark = landmarks[map]?.find((l) => l[1] === name);
      expect(mark, name).toBeDefined();
      const places = mark!.length - 2;
      if (Array.isArray(files)) expect(files, name).toHaveLength(places);
      for (let i = 0; i < places; i++)
        expect(sightPhoto(map, name, i)).toMatch(/^[^/:]+\.(png|jpg)$/);
    }
});
it('shows each place its own picture', () => {
  expect(sightPhoto('lighthouse', 'BRDM装甲車', 2)).toBe(
    'Revision2BRDMUNCheckpoint.png',
  );
  // All versions of a map have the same landmarks.
  expect(sightPhoto('ground-zero-21', 'Empire', 0)).toBe(
    sightPhoto('ground-zero', 'Empire', 0),
  );
  expect(sightPhoto('terminal', 'コンテナ船', 0)).toBeUndefined();
  expect(sightPhoto('unknown', 'Empire', 0)).toBeUndefined();
});
it('never counts a picture of a stash as one of a landmark', () => {
  for (const row of Object.values(stashes).flat())
    expect(sightPhotos.has(String(row[2]))).toBe(false);
});
