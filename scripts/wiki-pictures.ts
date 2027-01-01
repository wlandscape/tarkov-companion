/**
 * Fetches the pictures that the English wiki shows for tasks, makes them small
 * and encrypts them for a few friends. Run by hand, never while building:
 *
 *   WIKI_PASS=… node scripts/wiki-pictures.ts customs woods
 *
 * Without a map it takes all of them. The files replace the earlier ones.
 * It needs python3 with Pillow, which makes the pictures a third of the size.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  keyOf,
  saltSize,
  sealIndex,
  sealPictures,
  type Index,
} from '../src/v2/pictures/seal.ts';

const wiki = 'https://escapefromtarkov.fandom.com/',
  target = 'src/v2/pictures/wiki',
  /** Spares the wiki a second download. */
  cache = 'node_modules/.cache/wiki-pictures',
  width = 800;
const pass = process.env.WIKI_PASS?.trim() ?? '';
if (pass.length < 16)
  throw new Error('WIKI_PASS に 16 文字以上のパスワードを設定してください。');

interface Task {
  id: string;
  wikiLink?: string;
  map?: string | null;
  objectives: { maps?: string[] }[];
}
const json = async <T>(url: string, body?: URLSearchParams) => {
  const answer = await fetch(url, {
    method: body ? 'POST' : 'GET',
    body,
    signal: AbortSignal.timeout(60000),
  });
  if (!answer.ok) throw new Error(url + ' ' + answer.status);
  return (await answer.json()) as T;
};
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

interface Page {
  title: string;
  revisions?: { slots: { main: { content: string } } }[];
  imageinfo?: { thumburl: string; descriptionurl: string; user: string }[];
}
/** Asks for up to 50 pages at a time, and keeps the names that were asked. */
async function ask(titles: string[], what: Record<string, string>) {
  const found = new Map<string, Page>();
  for (let i = 0; i < titles.length; i += 50) {
    const part = titles.slice(i, i + 50);
    const { query } = await json<{
      query: {
        pages: Page[];
        normalized?: { from: string; to: string }[];
        redirects?: { from: string; to: string }[];
      };
    }>(
      wiki + 'api.php',
      new URLSearchParams({
        action: 'query',
        format: 'json',
        formatversion: '2',
        redirects: '1',
        titles: part.join('|'),
        ...what,
      }),
    );
    const named = new Map(query.pages.map((p) => [p.title, p]));
    const moved = new Map(
      [...(query.normalized ?? []), ...(query.redirects ?? [])].map((m) => [
        m.from,
        m.to,
      ]),
    );
    for (const title of part) {
      let name = title;
      for (let n = 0; n < 4 && moved.has(name); n++) name = moved.get(name)!;
      const page = named.get(name);
      if (page) found.set(title, page);
    }
  }
  return found;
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
const about = await ask(
  files.map((f) => 'File:' + f),
  { prop: 'imageinfo', iiprop: 'url|user', iiurlwidth: String(width) },
);

await mkdir(cache, { recursive: true });
const fetched = new Map<string, string>();
const lost: string[] = [];
const queue = [...files];
/** A few at a time, so that the wiki is not burdened. */
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let file = queue.shift(); file; file = queue.shift()) {
      const url = about.get('File:' + file)?.imageinfo?.[0]?.thumburl;
      if (!url) {
        lost.push(file);
        continue;
      }
      const kept = join(
        cache,
        createHash('sha256').update(url).digest('hex') + '.webp',
      );
      if (!existsSync(kept)) {
        const answer = await fetch(url, {
          headers: { accept: 'image/webp' },
          signal: AbortSignal.timeout(60000),
        });
        if (!answer.ok || answer.headers.get('content-type') !== 'image/webp') {
          lost.push(file);
          continue;
        }
        await writeFile(kept, new Uint8Array(await answer.arrayBuffer()));
      }
      fetched.set(file, kept);
    }
  }),
);

// The wiki's own small versions are made for quality, not for size.
const shrink = `
import os, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
def one(path):
    if not os.path.exists(path + '.small'):
        Image.open(path).convert('RGB').save(path + '.small', 'WEBP', quality=50, method=6)
with ThreadPoolExecutor(4) as pool:
    list(pool.map(one, sys.stdin.read().split('\\n')))
`;
if (fetched.size)
  execFileSync('python3', ['-I', '-c', shrink], {
    input: [...fetched.values()].join('\n'),
  });
const data = new Map<string, Uint8Array<ArrayBuffer>>();
for (const [file, kept] of fetched)
  data.set(file, new Uint8Array(await readFile(kept + '.small')));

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
    const info = about.get('File:' + file)?.imageinfo?.[0],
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
