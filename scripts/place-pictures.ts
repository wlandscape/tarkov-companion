/**
 * Adds the pictures that the English wiki has of the hidden stashes, the
 * landmarks, the exits, the switches, the doors of keys, the places to search,
 * the enemies and the dangers to the encrypted ones of the tasks.
 * Run by hand, never while building:
 *
 *   WIKI_PASS=… node scripts/place-pictures.ts
 *
 * It needs the password of the pictures that are there, and leaves them as they
 * are: only missing ones are fetched, and those of no place are removed. Each
 * becomes a file of its own, so that only the one of the opened place is loaded.
 */
import { readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import exits from '../src/v2/data/exit-pictures.json' with { type: 'json' };
import doors from '../src/v2/data/key-pictures.json' with { type: 'json' };
import sights from '../src/v2/data/landmark-pictures.json' with { type: 'json' };
import scenes from '../src/v2/data/scene-pictures.json' with { type: 'json' };
import switches from '../src/v2/data/switch-pictures.json' with { type: 'json' };
import stashes from '../src/v2/data/stash-pictures.json' with { type: 'json' };
import {
  filePage,
  keyOf,
  openIndex,
  saltSize,
  sealIndex,
  sealPictures,
  type Index,
} from '../src/v2/pictures/seal.ts';
import { fetchPictures, password, target } from './wiki.ts';

const at = join(target, 'index.bin'),
  all = new Uint8Array(await readFile(at)),
  salt = all.slice(0, saltSize),
  key = await keyOf(password(), salt);
const index: Index = await openIndex(key, all).catch(() => {
  throw new Error('WIKI_PASS が、いまある画像のパスワードと違います。');
});
const stashFiles = Object.values(stashes)
    .flat()
    .map((row) => String(row[2])),
  sightFiles = Object.values(sights).flatMap((m) => Object.values(m).flat()),
  exitFiles = Object.values(exits).flatMap((m) =>
    Object.values(m as Record<string, string[]>).flat(),
  ),
  doorFiles = Object.values(doors).flat(2),
  switchFiles = Object.values(switches).flatMap((m) =>
    Object.values(m as Record<string, string[]>).flatMap((row) => row.slice(1)),
  ),
  sceneFiles = Object.values(scenes).flatMap((rows) =>
    rows.map(([file]) => String(file)),
  ),
  files = new Set([
    ...sceneFiles,
    ...stashFiles,
    ...sightFiles,
    ...exitFiles,
    ...doorFiles,
    ...switchFiles,
  ]);
for (const [page, name] of Object.entries(index))
  if (page.startsWith(filePage) && !files.delete(page.slice(filePage.length))) {
    await rm(join(target, name + '.bin'), { force: true });
    delete index[page];
  }
const { about, data, lost } = await fetchPictures([...files]);

let bytes = 0;
for (const file of files) {
  const info = about.get(filePage + file)?.imageinfo?.[0],
    picture = data.get(file);
  if (!info || !picture) continue;
  const name = Buffer.from(crypto.getRandomValues(new Uint8Array(8))).toString(
    'hex',
  );
  const sealed = await sealPictures(key, [
    { note: '', page: info.descriptionurl, by: info.user, data: picture },
  ]);
  await writeFile(join(target, name + '.bin'), sealed);
  index[filePage + file] = name;
  bytes += sealed.length;
}
await writeFile(at, await sealIndex(key, salt, index));
console.log(`場所の写真を ${data.size} 枚追加、${(bytes / 1e6).toFixed(1)} MB`);
if (lost.length) console.log('取得できなかった画像:', lost.join('、'));
