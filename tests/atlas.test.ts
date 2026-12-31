import { editions, matchEdition } from '../src/features/map/editions';
import { it, expect } from 'vitest';
import { calibrate, sheets, withSheets } from '../src/features/map/atlas';
import { baseCatalog, currentCatalog } from '../src/app/useCatalog';
import { project } from '../src/features/map/world';
import { localMaps } from '../localMaps';
import { existsSync, readFileSync } from 'node:fs';

it('recognizes ten independent maps and does not duplicate API or baseCatalog maps', () => {
  const ids = sheets.flatMap((s) => s.ids);
  expect(new Set(ids).size).toBe(ids.length);
  const keys = sheets.map((s) => s.key);
  const catalog = withSheets(baseCatalog, keys);
  expect(catalog.maps.length).toBe(10);
  expect(withSheets(catalog, keys).maps).toEqual(catalog.maps);
  expect(withSheets(baseCatalog, []).maps).toEqual(baseCatalog.maps);
});
it.each(sheets)(
  'projects clicks and routes in both directions for $name',
  (sheet) => {
    for (const floor of Object.keys(sheet.sections ?? { '1F': true })) {
      const t = calibrate(sheet, floor);
      for (const p of [
        { x: t.width / 2, y: t.height / 2 },
        { x: t.width * 0.48, y: t.height * 0.51 },
      ]) {
        const world = t.inverse(p);
        expect(world).not.toBeNull();
        const result = t.forward(world!);
        expect(result.x).toBeCloseTo(p.x, 7);
        expect(result.y).toBeCloseTo(p.y, 7);
      }
      expect(t.inverse({ x: t.width + 1, y: 10 })).toBeNull();
    }
  },
);
it('switches panels for the Factory office, tunnels and lab floors', () => {
  const factory = sheets.find((m) => m.key === 'factory')!,
    labs = sheets.find((m) => m.key === 'labs')!;
  const office = calibrate(factory, '3F').forward(
    project({ x: 18, z: 40, y: 9 }),
  );
  expect(Math.hypot(office.x - 53, office.y - 183)).toBeLessThan(10);
  const cellar = calibrate(factory, 'B1').forward(
    project({ x: 74, z: -29, y: -3 }),
  );
  expect(Math.hypot(cellar.x - 982, cellar.y - 74)).toBeLessThan(14);
  const hangar = calibrate(labs, '1F').forward(
    project({ x: -170, z: -219, y: 6 }),
  );
  expect(Math.hypot(hangar.x - 738, hangar.y - 434)).toBeLessThan(6);
});
function keys(on: boolean) {
  const config = localMaps(on).config as () => {
    define: { __ATLAS_KEYS__: string };
  };
  return JSON.parse(config().define.__ATLAS_KEYS__);
}
it('does not include owner assets in normal builds', () =>
  expect(keys(false)).toEqual([]));
it.skipIf(!existsSync('Maps/Customs.jpg'))(
  'recognizes all calibrated personal map files on this workstation',
  () => {
    expect(keys(true).sort()).toEqual(sheets.map((m) => m.key).sort());
  },
);

it('strips retired maps, practice missions and POIs from existing v3 caches', () => {
  const cached = currentCatalog({
    ...baseCatalog,
    maps: [
      ...baseCatalog.maps,
      { id: 'retired', width: 1, height: 1, image: 'old.png', name: 'old' },
    ],
    spots: [{ x: 1, y: 1, title: 'test', layer: 'exit', mapId: 'retired' }],
    missions: [{ practice: true } as never],
  });
  expect(cached).toEqual(baseCatalog);
});

it.each(sheets)(
  'round-trips translated, scaled and rotated map points on $name',
  (sheet) => {
    for (const floor of Object.keys(sheet.sections ?? { '1F': true })) {
      const t = calibrate(sheet, floor, {
        x: 9,
        y: -6,
        percent: 96.5,
        degrees: 3.4,
      });
      const p = { x: sheet.width / 2, y: sheet.height / 2 };
      const result = t.forward(t.inverse(p)!);
      expect(result.x).toBeCloseTo(p.x, 7);
      expect(result.y).toBeCloseTo(p.y, 7);
    }
  },
);

it('keeps a dragged landmark aligned at non-default scale and rotation, refusing impossible offsets', () => {
  const sheet = sheets[0]!;
  const current = calibrate(sheet, '1F', {
    x: 10,
    y: -15,
    percent: 111,
    degrees: 6,
  });
  const ref = current.inverse({ x: 300, y: 300 })!;
  const target = current.inverse({ x: 310, y: 290 })!;
  const newValue = current.align(ref, target)!;
  expect(newValue).toEqual({ x: 20, y: -25, percent: 111, degrees: 6 });
  const q = calibrate(sheet, '1F', newValue).forward(ref);
  expect(q.x).toBeCloseTo(310);
  expect(q.y).toBeCloseTo(290);
  expect(current.align(ref, current.inverse({ x: 440, y: 300 })!)).toBeNull();
  expect(current.covers({ x: 0, y: 0 })).toBe(false);
});

it('rejects unrecognized browser images even if they have a recognized filename', async () => {
  expect(
    await matchEdition(new File(['other'], 'Customs.jpg')),
  ).toBeUndefined();
});
it.skipIf(!existsSync('Maps/Customs.jpg'))(
  'matches all personal editions locally for browser import',
  async () => {
    for (const [id, [file]] of Object.entries(editions)) {
      const buffer = readFileSync('Maps/' + file);
      expect(await matchEdition(new Blob([new Uint8Array(buffer)]))).toBe(id);
    }
  },
);
