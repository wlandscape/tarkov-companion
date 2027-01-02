import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { z } from 'zod';
import { sightPhotos } from '../data/landmarks';
import { exitFiles, keyFiles, sceneFiles, switchFiles } from '../data/photos';
import { Saved } from '../data/saved';
import stashes from '../data/stash-pictures.json';
import {
  filePage,
  keyOf,
  openIndex,
  openPictures,
  saltSize,
  type Index,
} from './seal';
import { sealed } from './sealed';
import type { Shot } from './useShots';

const stashFiles = Object.values(stashes)
  .flat()
  .map((row) => String(row[2]));
const schema = z.object({ pass: z.string().catch('').default('') });
type Ring = z.infer<typeof schema>;
const read = (raw: string | null): Ring => {
  try {
    return schema.parse(JSON.parse(raw ?? '{}'));
  } catch {
    return { pass: '' };
  }
};

const load = async (name: string) => {
  const answer = await fetch(sealed.get(name)!, {
    signal: AbortSignal.timeout(30000),
  });
  if (!answer.ok) throw Error('no file');
  return new Uint8Array(await answer.arrayBuffer());
};

type Opened = { key: CryptoKey; index: Index };
/** Null for a wrong password. Fails without a connection. */
async function unlock(pass: string): Promise<Opened | null> {
  const all = await load('index');
  const key = await keyOf(pass, all.slice(0, saltSize));
  try {
    return { key, index: await openIndex(key, all) };
  } catch {
    return null;
  }
}

/** Pictures of the wiki for those who know the password. */
export function useVault() {
  const [saved] = useState(
    () => new Saved<Ring>('tarkov-companion.app2.pass', read),
  );
  const { pass } = useSyncExternalStore(saved.subscribe, saved.get);
  const [now, turn] = useState<{
    pass: string;
    phase: 'open' | 'wrong' | 'failed';
    opened?: Opened;
  } | null>(null);
  /** Pictures that were opened stay ready while the page is open. */
  const [ready] = useState(() => new Map<string, Promise<Shot[]>>());

  const attempt = useCallback(async (pass: string) => {
    try {
      const opened = await unlock(pass);
      return opened
        ? { pass, phase: 'open' as const, opened }
        : { pass, phase: 'wrong' as const };
    } catch {
      return { pass, phase: 'failed' as const };
    }
  }, []);
  useEffect(() => {
    if (!sealed.size || !pass || now?.pass === pass) return;
    let gone = false;
    void attempt(pass).then((next) => {
      if (!gone) turn(next);
    });
    return () => {
      gone = true;
    };
  }, [attempt, pass, now]);

  /** Keeps a password that fits, and says what came of it. */
  const enter = useCallback(
    async (pass: string) => {
      const next = await attempt(pass.trim());
      if (next.phase === 'open') {
        turn(next);
        saved.change({ pass: next.pass });
      }
      return next.phase;
    },
    [attempt, saved],
  );
  const keep = useCallback((pass: string) => saved.change({ pass }), [saved]);

  const opened = now && now.pass === pass ? now.opened : undefined;
  const look = useCallback(
    (task: string, page: string) => {
      const { key, index } = opened!;
      const name = index[task]!;
      let shots = ready.get(name);
      if (!shots) {
        shots = load(name)
          .then((all) => openPictures(key, all))
          .then((list) =>
            list.map(({ note, page: link, by, data }) => ({
              on: task,
              link,
              note,
              source: page,
              own: false,
              author: by,
              src: URL.createObjectURL(
                new Blob([data], { type: 'image/webp' }),
              ),
            })),
          );
        ready.set(name, shots);
        shots.catch(() => ready.delete(name));
      }
      return shots;
    },
    [opened, ready],
  );
  const filed = Object.keys(opened?.index ?? {}),
    photos = new Set(
      filed
        .filter((id) => id.startsWith(filePage))
        .map((id) => id.slice(filePage.length)),
    ),
    some = (files: string[]) => files.some((f) => photos.has(f));
  return {
    /** Whether the site has such pictures at all. */
    possible: sealed.size > 0,
    pass,
    phase: !pass
      ? ('shut' as const)
      : now?.pass === pass
        ? now.phase
        : ('load' as const),
    tasks: filed.length - photos.size,
    stashes: stashFiles.filter((f) => photos.has(f)).length,
    sights: [...sightPhotos].filter((f) => photos.has(f)).length,
    exits: exitFiles.filter(some).length,
    keys: keyFiles.filter(some).length,
    switches: switchFiles.filter(some).length,
    scenes: sceneFiles.filter(some).length,
    has: (task: string) =>
      !!opened &&
      Object.hasOwn(opened.index, task) &&
      sealed.has(opened.index[task]!),
    look,
    enter,
    keep,
    again: () => turn(null),
  };
}
