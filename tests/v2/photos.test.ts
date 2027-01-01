import { expect, it } from 'vitest';
import {
  exitFiles,
  exitPhotos,
  keyFiles,
  keyPhotos,
  switchPhotos,
} from '../../src/v2/data/photos';

const customs = { key: 'customs', name: 'Customs' },
  files = (of: ReturnType<typeof keyPhotos>) => of?.files.map(([f]) => f);

it('lists pictures of the wiki by their file names', () => {
  expect(keyFiles.length).toBeGreaterThan(200);
  for (const file of [...keyFiles, ...exitFiles].flat())
    expect(file).toMatch(/^[^/:_]+\.(png|jpe?g|webp)$/i);
  for (const list of [...keyFiles, ...exitFiles]) {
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
  expect(
    switchPhotos(lab, 'メインエレベーターの呼び出しボタン'),
  ).toBeUndefined();
  // All versions of a map are on one page.
  expect(
    exitPhotos(
      { key: 'ground-zero-21', name: 'Ground Zero（Lv21以上）' },
      'Emercom Checkpoint',
    )!.page,
  ).toBe('https://escapefromtarkov.fandom.com/wiki/Ground_Zero#Extractions');
});
