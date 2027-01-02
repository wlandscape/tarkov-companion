/**
 * Keeps a copy of the new version in the browser, so that it opens without a
 * connection. The build writes the two values below.
 *
 * With a connection the page itself always comes from the server. A new
 * version is therefore there with the next load, whatever this copy holds.
 * All other files have names that change with their content.
 */
const { page, files, others } = __V2_FILES__;
const store = 'tarkov-companion.app2.root.files';
const root = new URL('./', self.location.href).href;
const here = (name) => new URL(name, root).href;
/** A slow answer is as good as none when there is a copy. */
const patience = 4000;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const html = await fetch(root, { cache: 'reload' });
      // While a new version is on its way, the server can mix it with the old.
      if (!html.ok || !(await html.clone().text()).includes(page))
        throw Error('not this version');
      const cache = await caches.open(store);
      const known = new Set((await cache.keys()).map((r) => r.url));
      await cache.addAll(files.map(here).filter((url) => !known.has(url)));
      // Last, so that a page never lacks a file it needs.
      await cache.put(root, html);
    })(),
  );
});

// It begins once no window shows the version before, which may need its files.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([root, ...[...files, ...others].map(here)]);
      const cache = await caches.open(store);
      for (const request of await cache.keys())
        if (!keep.has(request.url)) await cache.delete(request);
      await self.clients.claim();
    })(),
  );
});

// What a page has loaded before it had this copy, such as its fonts.
self.addEventListener('message', (event) => {
  const own = new Set([...files, ...others].map(here));
  event.waitUntil(
    (async () => {
      const cache = await caches.open(store);
      for (const url of event.data)
        if (own.has(url) && !(await cache.match(url))) await cache.add(url);
    })().catch(() => {}),
  );
});

async function newest(event) {
  const copy = () => caches.match(root, { cacheName: store });
  const answer = fetch(event.request.url, { cache: 'no-cache' });
  const late = new Promise((done) => setTimeout(done, patience));
  try {
    const first = await Promise.race([answer, late]);
    // A failure of the server is not a reason to show nothing. A page that has
    // been taken away is gone.
    if (first && first.status < 500) return first;
    return (await copy()) ?? (await answer);
  } catch {
    return (await copy()) ?? Response.error();
  }
}
async function kept(event) {
  const cache = await caches.open(store),
    copy = await cache.match(event.request.url);
  if (copy) return copy;
  const answer = await fetch(event.request);
  if (answer.ok) event.waitUntil(cache.put(event.request.url, answer.clone()));
  return answer;
}
self.addEventListener('fetch', (event) => {
  const { request } = event,
    { href, pathname } = new URL(request.url);
  // Game data, pictures and rooms are left to the page.
  if (request.method !== 'GET' || !href.startsWith(root)) return;
  const name = pathname.slice(new URL(root).pathname.length);
  if (request.mode === 'navigate' && (!name || name === 'index.html'))
    event.respondWith(newest(event));
  else if (
    request.mode === 'navigate' &&
    (name === 'v2/' || name === 'v2/index.html')
  )
    event.respondWith(
      fetch(request).catch(
        async () =>
          (await caches.match(here('v2/index.html'), { cacheName: store })) ??
          Response.error(),
      ),
    );
  else if (name.startsWith('assets/')) event.respondWith(kept(event));
});
