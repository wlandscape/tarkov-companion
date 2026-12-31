import { useMemo, useSyncExternalStore } from 'react';

const listen = (changed: () => void) => {
  window.addEventListener('hashchange', changed);
  return () => window.removeEventListener('hashchange', changed);
};
const read = () => window.location.hash;

/** Screens live in the hash so that Back and reload keep the place. */
export function useRoute() {
  const hash = useSyncExternalStore(listen, read);
  return useMemo(() => {
    const parts = hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
    return { screen: parts[0] || 'raid', part: parts[1] ?? '' };
  }, [hash]);
}
export function go(path: string, replace = false) {
  const next = '#/' + path;
  if (next === window.location.hash) return;
  if (replace) {
    window.history.replaceState(null, '', next);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else window.location.hash = next;
}
