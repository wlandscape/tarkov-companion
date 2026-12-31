import { calibrate, sheets } from '../src/features/map/atlas';
import { it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { normalize, resources } from '../src/services/tarkov/catalog';
// Approximate centers of printed extract symbols. Width refers to each preview,
// not the original raster. The tolerance catches gross map/axis regressions.
const landmarks: [string, number, string, number, number][] = [
  ['customs', 600, 'Crossroads', 576, 111],
  ['customs', 600, 'Trailer Park', 569, 35],
  ['factory', 740, 'Med Tent Gate', 533, 177],
  ['factory', 740, 'Office Window', 36, 125],
  ['ground', 600, 'Nakatani Basement Stairs', 327, 447],
  ['ground', 600, 'Police Cordon V-Ex', 331, 249],
  ['interchange', 600, 'Railway Exfil', 33, 50],
  ['interchange', 600, 'Emercom Checkpoint', 295, 281],
  ['labs', 740, 'Hangar Gate', 507, 295],
  ['labs', 740, 'Parking Gate', 237, 241],
  ['lighthouse', 330, 'Northern Checkpoint', 126, 62],
  ['lighthouse', 330, 'Side Tunnel', 176, 452],
  ['reserve', 600, 'Heating Pipe', 210, 60],
  ['reserve', 600, 'Checkpoint Fence', 207, 277],
  ['shoreline', 600, 'Road to Customs', 425, 226],
  ['shoreline', 600, 'Railway Bridge', 475, 310],
  ['streets', 600, 'Collapsed Crane', 228, 293],
  ['streets', 600, 'Sewer River', 456, 267],
  ['woods', 540, 'Outskirts', 124, 475],
  ['woods', 540, 'Bridge V-Ex', 432, 160],
];
for (const mode of ['regular', 'pve'])
  it.skipIf(
    resources.some(
      (k) => !existsSync('.local-tools/research/' + mode + '_' + k + '.json'),
    ),
  )('reads cached API responses ' + mode, () => {
    const result = normalize(
      Object.fromEntries(
        resources.map((k) => [
          k,
          JSON.parse(
            readFileSync(
              '.local-tools/research/' + mode + '_' + k + '.json',
              'utf8',
            ),
          ).data,
        ]),
      ),
    );
    for (const sheet of sheets)
      for (const id of sheet.ids)
        expect(result.maps.some((m) => m.id === id)).toBe(true);
    expect(
      result.missions.some((t) => t.level && t.xp && t.prereqs?.length),
    ).toBe(true);
    expect(
      result.missions.some((t) => t.goals.some((g) => g.foundInRaid)),
    ).toBe(true);
    const exits = result.spots.filter((s) => s.layer === 'exit');
    expect(
      exits.some(
        (s) => s.title.startsWith('Office Window') && s.floor === '3F',
      ),
    ).toBe(true);
    expect(
      exits.some(
        (s) => s.title.startsWith('Ventilation Shaft') && s.floor === 'B1',
      ),
    ).toBe(true);
    if (mode === 'regular') {
      const errors = landmarks.map(([key, w, name, x, y]) => {
        const sheet = sheets.find((s) => s.key === key)!;
        const exit = exits.find(
          (e) => e.mapId === sheet.ids[0] && e.title.startsWith(name),
        )!;
        const point = calibrate(sheet, exit.floor ?? '1F').forward(exit);
        const error =
          Math.hypot(
            point.x / sheet.width - x / w,
            point.y / sheet.width - y / w,
          ) * 100;
        expect(error, key + ' ' + name).toBeLessThan(3);
        return error;
      });
      expect(errors.reduce((a, b) => a + b) / errors.length).toBeLessThan(1);
    }
    expect(result.maps.length).toBeGreaterThan(10);
    expect(result.missions.length).toBeGreaterThan(400);
    expect(result.missions.some((t) => t.spots.some((s) => s.candidate))).toBe(
      true,
    );
  });
