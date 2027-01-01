/**
 * Fetches the pictures that the English wiki shows for tasks, makes them small
 * and encrypts them for a few friends. Run by hand, never while building:
 *
 *   WIKI_PASS=… node scripts/wiki-pictures.ts customs woods
 *
 * Without a map it takes all of them. The files replace the earlier ones, those
 * of the hidden stashes too: run scripts/stash-pictures.ts again afterwards.
 * It needs python3 with Pillow, which makes the pictures a third of the size.
 */
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  filePage,
  keyOf,
  saltSize,
  sealIndex,
  sealPictures,
  type Index,
} from '../src/v2/pictures/seal.ts';
import { ask, fetchPictures, json, password, target, wiki } from './wiki.ts';

const pass = password();

interface Task {
  id: string;
  wikiLink?: string;
  map?: string | null;
  objectives: { maps?: string[] }[];
}
const read = async <T>(mode: string, name: string) =>
  (
    await json<{ data: Record<string, Record<string, T>> }>(
      'https://json.tarkov.dev/' + mode + '/' + name,
    )
  ).data[name]!;

const maps = Object.values(
  await read<{ id: string; normalizedName: string }>('pve', 'maps'),
);
const wanted = process.argv.slice(2).map((name) => {
  const map = maps.find((m) => m.normalizedName === name);
  if (!map)
    throw new Error(
      name + ' がありません。' + maps.map((m) => m.normalizedName).join(' '),
    );
  return map.id;
});
// Some tasks exist in one of the two modes only.
const tasks = new Map(
  (
    await Promise.all(['regular', 'pve'].map((m) => read<Task>(m, 'tasks')))
  ).flatMap((all) => Object.values(all).map((t) => [t.id, t] as const)),
);
const pages = new Map<string, string[]>();
for (const t of tasks.values()) {
  const on = t.objectives.flatMap((o) => o.maps ?? []);
  if (!t.wikiLink?.startsWith(wiki + 'wiki/') || !on.length) continue;
  if (wanted.length && !wanted.some((id) => on.includes(id))) continue;
  const title = decodeURIComponent(t.wikiLink.slice((wiki + 'wiki/').length))
    .replace(/#.*/, '')
    .replaceAll('_', ' ');
  pages.set(title, [...(pages.get(title) ?? []), t.id]);
}

const plain = (text: string) =>
  text
    .replace(/<[^>]*>/g, '')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/\[\S+ ([^\]]*)\]/g, '$1')
    .replace(/'{2,}/g, '')
    .replace(/\{\{[^}]*\}\}/g, '')
    .replaceAll('&nbsp;', ' ')
    .trim();
/** The pictures in the guide of a page, in their order. */
function picturesIn(text: string) {
  const guide = /^==\s*Guide\s*==\s*$([\s\S]*?)(?=^==[^=]|(?![\s\S]))/m.exec(
    text,
  )?.[1];
  const found = new Map<string, string>();
  for (const [, body] of (guide ?? '').matchAll(
    /<gallery[^>]*>([\s\S]*?)<\/gallery>/g,
  ))
    for (const line of body!.split('\n')) {
      const [name = '', ...words] = line.trim().split('|');
      const file = name.replace(/^(File|Image):/i, '').trim();
      if (!/\.(png|jpe?g|webp)$/i.test(file) || found.has(file)) continue;
      found.set(
        file,
        plain(words.filter((w) => !/^(link|alt)=/.test(w)).join('|')),
      );
    }
  return [...found];
}

const texts = await ask([...pages.keys()], {
  prop: 'revisions',
  rvprop: 'content',
  rvslots: 'main',
});
const shown = new Map(
  [...pages.keys()].map((title) => [
    title,
    picturesIn(texts.get(title)?.revisions?.[0]?.slots.main.content ?? ''),
  ]),
);
const files = [
  ...new Set([...shown.values()].flatMap((all) => all.map(([f]) => f))),
];
const { about, data, lost } = await fetchPictures(files);

await mkdir(target, { recursive: true });
for (const old of await readdir(target))
  if (old.endsWith('.bin')) await rm(join(target, old));
const salt = crypto.getRandomValues(new Uint8Array(saltSize));
const key = await keyOf(pass, salt);
const index: Index = {};
let bytes = 0,
  count = 0;
for (const [title, all] of shown) {
  const pictures = all.flatMap(([file, note]) => {
    const info = about.get(filePage + file)?.imageinfo?.[0],
      picture = data.get(file);
    return info && picture
      ? [{ note, page: info.descriptionurl, by: info.user, data: picture }]
      : [];
  });
  if (!pictures.length) continue;
  const name = Buffer.from(crypto.getRandomValues(new Uint8Array(8))).toString(
    'hex',
  );
  for (const id of pages.get(title)!) index[id] = name;
  const sealed = await sealPictures(key, pictures);
  await writeFile(join(target, name + '.bin'), sealed);
  bytes += sealed.length;
  count += pictures.length;
}
await writeFile(join(target, 'index.bin'), await sealIndex(key, salt, index));
console.log(
  `タスク ${Object.keys(index).length} 件、画像 ${count} 枚、${(bytes / 1e6).toFixed(1)} MB`,
);
if (lost.length) console.log('取得できなかった画像:', lost.join('、'));
