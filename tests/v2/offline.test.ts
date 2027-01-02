// @vitest-environment node
import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';

const root = 'https://site.invalid/tarkov-companion/',
  store = 'tarkov-companion.app2.root.files';
type Answer = Response | Error | ((url: string) => Response);

/** Runs the worker with a server and a store that only exist here. */
function start(app: string, kept = new Map<string, Response>()) {
  const on: Record<string, (event: unknown) => void> = {};
  const server = { answer: new Error('no connection') as Answer };
  const url = (r: string | Request) => (typeof r === 'string' ? r : r.url);
  const fetch = vi.fn(async (r: string | Request) => {
    const a = server.answer;
    if (a instanceof Error) throw a;
    return typeof a === 'function' ? a(url(r)) : a.clone();
  });
  const cache = {
    match: async (r: string) => kept.get(url(r))?.clone(),
    put: async (r: string, res: Response) => void kept.set(url(r), res),
    add: async (r: string) => void kept.set(r, await fetch(r)),
    addAll: async (all: string[]) => {
      for (const r of all) kept.set(r, await fetch(r));
    },
    keys: async () => [...kept.keys()].map((url) => ({ url })),
    delete: async (r: { url: string }) => kept.delete(r.url),
  };
  const code = readFileSync('src/v2/offline/worker.js', 'utf8').replace(
    '__V2_FILES__',
    JSON.stringify({
      page: app,
      files: [app, 'assets/map.svg'],
      others: ['assets/a.woff2'],
    }),
  );
  new Function('self', 'caches', 'fetch', code)(
    {
      location: { href: root + 'sw.js' },
      addEventListener: (name: string, f: (event: unknown) => void) =>
        (on[name] = f),
      clients: { claim: async () => {} },
    },
    {
      open: async (name: string) => (expect(name).toBe(store), cache),
      match: cache.match,
    },
    fetch,
  );
  const send = async (name: string, event: object = {}) => {
    let wait: unknown;
    on[name]!({ ...event, waitUntil: (p: unknown) => (wait = p) });
    await wait;
  };
  /** Undefined when the worker leaves a request to the page. */
  const ask = async (url: string, mode = 'no-cors') => {
    let answer: Promise<Response> | undefined;
    on.fetch!({
      request: { url, mode, method: 'GET' },
      respondWith: (p: Promise<Response>) => (answer = p),
      waitUntil: () => {},
    });
    const res = await answer;
    return res && [res.status, await res.text()].join(' ');
  };
  return { server, kept, send, ask };
}
const site = (app: string) => (url: string) =>
  new Response(url === root ? `<script src="${app}">` : 'file ' + url);
const open = (w: ReturnType<typeof start>) => w.ask(root, 'navigate');

it('opens without a connection, and never prefers its copy to a new version', async () => {
  const one = start('assets/one.js');
  one.server.answer = site('assets/one.js');
  await one.send('install');
  await one.send('message', {
    data: [root + 'assets/a.woff2', 'https://other.invalid/x.png'],
  });
  expect([...one.kept.keys()].sort()).toEqual(
    ['', 'assets/a.woff2', 'assets/map.svg', 'assets/one.js'].map(
      (n) => root + n,
    ),
  );
  one.server.answer = new Error('no connection');
  expect(await open(one)).toContain('assets/one.js');
  expect(await one.ask(root + 'assets/map.svg')).toContain('map.svg');
  one.server.answer = new Response('down', { status: 503 });
  expect(await open(one)).toContain('assets/one.js');
  one.server.answer = new Response('gone', { status: 404 });
  expect(await open(one)).toBe('404 gone');

  // The worker of the version before already shows the new page.
  one.server.answer = site('assets/two.js');
  expect(await open(one)).toContain('assets/two.js');
  const two = start('assets/two.js', one.kept);
  two.server.answer = site('assets/two.js');
  await two.send('install');
  // A window with the version before may still need its files.
  expect(two.kept.has(root + 'assets/one.js')).toBe(true);
  await two.send('activate');
  expect(two.kept.has(root + 'assets/one.js')).toBe(false);
  two.server.answer = new Error('no connection');
  expect(await open(two)).toContain('assets/two.js');
});

it('keeps no mixture of two versions, and leaves other requests to the page', async () => {
  const two = start('assets/two.js');
  two.server.answer = site('assets/one.js');
  await expect(two.send('install')).rejects.toThrow('not this version');
  expect(two.kept.size).toBe(0);
  for (const url of [
    'https://site.invalid/',
    'https://json.tarkov.dev/pve/tasks',
    root + 'sw.js',
    root + 'v1/',
    root + 'v1/assets/index.js',
  ])
    expect(await two.ask(url, 'navigate')).toBeUndefined();
});
