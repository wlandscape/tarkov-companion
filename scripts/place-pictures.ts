/**
 * Adds the pictures that the English wiki has of the hidden stashes and the
 * landmarks to the encrypted ones of the tasks. Run by hand, never while building:
 *
 *   WIKI_PASS=… node scripts/place-pictures.ts
 *
 * It needs the password of the pictures that are there, and leaves them as they
 * are: only missing ones are fetched, and those of no place are removed. Each
 * becomes a file of its own, so that only the one of the opened place is loaded.
 */
import { readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sights from '../src/v2/data/landmark-pictures.json' with { type: 'json' };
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
  files = new Set([...stashFiles, ...sightFiles]);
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
