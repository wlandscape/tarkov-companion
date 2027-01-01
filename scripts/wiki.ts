/** What the scripts that take pictures from the English wiki share. */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { filePage } from '../src/v2/pictures/seal.ts';

export const wiki = 'https://escapefromtarkov.fandom.com/';
/** Where the encrypted pictures are. */
export const target = 'src/v2/pictures/wiki';
/** Spares the wiki a second download. */
const cache = 'node_modules/.cache/wiki-pictures',
  width = 800;

export function password() {
  const pass = process.env.WIKI_PASS?.trim() ?? '';
  if (pass.length < 16)
    throw new Error('WIKI_PASS に 16 文字以上のパスワードを設定してください。');
  return pass;
}

export const json = async <T>(url: string, body?: URLSearchParams) => {
  const answer = await fetch(url, {
    method: body ? 'POST' : 'GET',
    body,
    signal: AbortSignal.timeout(60000),
  });
  if (!answer.ok) throw new Error(url + ' ' + answer.status);
  return (await answer.json()) as T;
};
interface Page {
  title: string;
  revisions?: { slots: { main: { content: string } } }[];
  imageinfo?: { thumburl: string; descriptionurl: string; user: string }[];
}
/** Asks for up to 50 pages at a time, and keeps the names that were asked. */
export async function ask(titles: string[], what: Record<string, string>) {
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
/** Small versions of pictures, with what the wiki says about each. */
export async function fetchPictures(files: string[]) {
  const about = await ask(
    files.map((f) => filePage + f),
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
        const url = about.get(filePage + file)?.imageinfo?.[0]?.thumburl;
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
          if (
            !answer.ok ||
            answer.headers.get('content-type') !== 'image/webp'
          ) {
            lost.push(file);
            continue;
          }
          await writeFile(kept, new Uint8Array(await answer.arrayBuffer()));
        }
        fetched.set(file, kept);
      }
    }),
  );

  if (fetched.size)
    execFileSync('python3', ['-I', '-c', shrink], {
      input: [...fetched.values()].join('\n'),
    });
  const data = new Map<string, Uint8Array<ArrayBuffer>>();
  for (const [file, kept] of fetched)
    data.set(file, new Uint8Array(await readFile(kept + '.small')));
  return { about, data, lost };
}
