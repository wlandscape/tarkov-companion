import { expect, it } from 'vitest';
import { closedOn } from '../../src/v2/data/closed';
import { hauls } from '../../src/v2/data/loot';
import scenes from '../../src/v2/data/scene-pictures.json';
import {
  exitFiles,
  exitPhotos,
  keyFiles,
  keyPhotos,
  sceneFiles,
  scenePhotos,
  switchFiles,
  switchPhotos,
} from '../../src/v2/data/photos';

const customs = { key: 'customs', name: 'Customs' },
  files = (of: ReturnType<typeof keyPhotos>) => of?.files.map(([f]) => f);

it('lists pictures of the wiki by their file names', () => {
  expect(keyFiles.length).toBeGreaterThan(200);
  const all = [...keyFiles, ...exitFiles, ...switchFiles, ...sceneFiles];
  for (const file of all.flat())
    expect(file).toMatch(/^[^/:_]+\.(png|jpe?g|webp)$/i);
  for (const list of all) {
    expect(list.length).toBeGreaterThan(0);
    expect(new Set(list).size).toBe(list.length);
  }
});
it('begins with the door of a key, and says what each picture shows', () => {
  const photos = keyPhotos('5780cf7f2459777de4559322', 1)!;
  expect(photos.files[0]![1]).toBe('扉の場所');
  expect(photos.files.at(-1)![1]).toBe('扉の先');
  expect(photos.page).toContain('Dorm_room_314_marked_key');
  expect(photos.mixed).toBe(false);
  expect(keyPhotos('unknown', 1)).toBeUndefined();
});
it('tells two ways to the same map apart', () => {
  const woods = { key: 'woods', name: 'Woods' },
    title = 'Transit to End of the Line';
  expect(files(exitPhotos(woods, title, 1))).not.toEqual(
    files(exitPhotos(woods, title, 2)),
  );
  expect(exitPhotos(woods, title, 3)).toBeUndefined();
});
it('shows a switch only with its own picture', () => {
  expect(files(switchPhotos(customs, 'ZB-1013の電源'))).toEqual([
    'ZB013 Switch.png',
  ]);
  const lab = { key: 'the-lab', name: 'The Lab' };
  const button = 'メインエレベーターの呼び出しボタン';
  expect(switchPhotos(lab, button)!.files[0]![1]).toBe('エレベーターの扉');
  // The same rooms in the dark. The page is the one of the map.
  expect(
    switchPhotos({ key: 'the-lab-dark', name: 'The Lab(dark)' }, button),
  ).toEqual(switchPhotos(lab, button));
  expect(switchPhotos(lab, 'unknown')).toBeUndefined();
  // All versions of a map are on one page.
  expect(
    exitPhotos(
      { key: 'ground-zero-21', name: 'Ground Zero（Lv21以上）' },
      'Emercom Checkpoint',
    )!.page,
  ).toBe('https://escapefromtarkov.fandom.com/wiki/Ground_Zero#Extractions');
});
it('has pictures only for places and enemies that exist', () => {
  const spot = () => [],
    loot = Object.values(hauls).flatMap((rows) => rows.map(([name]) => name)),
    closed = Object.keys({ ...hauls, terminal: 0 }).flatMap((map) =>
      closedOn(map, spot).map((c) => c.title),
    );
  const named = (kind: string, title: string) =>
    !!scenePhotos(kind + '/' + title);
  expect(loot.filter((t) => named('loot', t)).length).toBeGreaterThan(80);
  expect(closed.filter((t) => named('closed', t))).toHaveLength(8);
  // All of them are in use, so none is there under a wrong name.
  const known = new Set([
    ...loot.filter((t) => named('loot', t)),
    ...closed.filter((t) => named('closed', t)),
  ]);
  const others = ['foe', 'hazard', 'stash'];
  expect(
    Object.keys(scenes)
      .map((id) => id.split('/'))
      .filter(([kind]) => !others.includes(kind!))
      .map(([, ...title]) => title.join('/'))
      .filter((title) => !known.has(title)),
  ).toEqual([]);
});
it('shows the pits only where there are any', () => {
  expect(scenePhotos('hazard/trap', 'the-labyrinth')).toBeDefined();
  expect(scenePhotos('hazard/trap', 'customs')).toBeUndefined();
  expect(scenePhotos('hazard/mine', 'customs')!.whole).toBe(true);
});
