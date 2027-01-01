/** Keeps a copy of this page for times without a connection. */
export function keepCopy() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const start = () =>
    void navigator.serviceWorker
      .register('sw.js', {
        updateViaCache: 'none',
      })
      .then(() => navigator.serviceWorker.ready)
      .then(({ active }) =>
        active?.postMessage(
          performance.getEntriesByType('resource').map((entry) => entry.name),
        ),
      )
      // Everything else works without it, for example in a private window.
      .catch(() => {});
  // The map comes first.
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}
