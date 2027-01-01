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
    let path = hash.replace(/^#\/?/, '');
    try {
      path = decodeURIComponent(path);
    } catch {
      path = '';
    }
    const [screen, ...parts] = path.split('/');
    return { screen: screen || 'raid', part: parts[0] ?? '', parts };
  }, [hash]);
}
export const screenNow = () => /^#\/?(\w+)/.exec(read())?.[1] ?? 'raid';
export function go(path: string, replace = false) {
  const next = '#/' + path;
  if (next === window.location.hash) return;
  if (replace) {
    window.history.replaceState(null, '', next);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else window.location.hash = next;
}
