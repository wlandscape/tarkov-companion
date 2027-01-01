import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSyncExternalStore } from 'react';
import { z } from 'zod';
import { Saved } from '../data/saved';
import type { Crewmate } from '../room/crew';
import { isSheet, sheetData } from './hosts';
import {
  listSchema,
  picturesIn,
  readSheet,
  type Bundle,
  type Picture,
} from './list';

const key = 'tarkov-companion.app2.pictures';
/**
 * The list that everybody sees who has not chosen another one: the id of a
 * spreadsheet and of its page, as in "1AbC…/0". Empty means none.
 */
const common = '';

const schema = z.object({
  /** Pictures added in this browser. */
  own: listSchema(),
  sheet: z
    .string()
    .refine((s) => !s || isSheet(s))
    .catch(common)
    .default(common),
  /** What the spreadsheet said last, for when it cannot be reached. */
  list: listSchema(),
  bad: z.array(z.number()).catch([]).default([]),
  at: z.number().catch(0).default(0),
});
type Shelf = z.infer<typeof schema>;
const read = (raw: string | null): Shelf => {
  try {
    return schema.parse(JSON.parse(raw ?? '{}'));
  } catch {
    return schema.parse({});
  }
};

/** A picture as the page shows it. */
export interface Shot extends Picture {
  /** Added in this browser, so it can be taken away here. */
  own: boolean;
  /** Who in the room has added it. */
  by?: string;
}

/** Pictures of places, the same in both game modes. */
export function useShots(crew: Crewmate[]) {
  const [saved] = useState(() => new Saved<Shelf>(key, read));
  const shelf = useSyncExternalStore(saved.subscribe, saved.get);
  const { own, sheet, list, at, bad } = shelf;
  const [phase, turn] = useState<'' | 'load' | 'failed'>('');

  const refresh = useCallback(async () => {
    if (!sheet) return;
    turn('load');
    try {
      const answer = await fetch(sheetData(sheet), {
        credentials: 'omit',
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
      });
      const text = await answer.text();
      // Without permission, Google answers with a page to sign in.
      if (!answer.ok || /^\s*</.test(text)) throw Error('no list');
      const { pictures, bad } = readSheet(text);
      if (saved.get().sheet !== sheet) return;
      saved.change({ list: pictures, bad, at: Date.now() });
      turn('');
    } catch {
      if (saved.get().sheet === sheet) turn('failed');
    }
  }, [saved, sheet]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- shows that the list is being fetched
    void refresh();
  }, [refresh]);

  const all = useMemo(() => {
    const shots = new Map<string, Shot>();
    const add = (p: Picture, own: boolean, by?: string) => {
      const id = p.on + ' ' + p.link;
      if (!shots.has(id)) shots.set(id, { ...p, own, by });
    };
    own.forEach((p) => add(p, true));
    list.forEach((p) => add(p, false));
    for (const c of crew)
      c.person.pictures.forEach((p) => add(p, false, c.name));
    return [...shots.values()];
  }, [own, list, crew]);

  const put = useCallback(
    (pictures: Picture[]) =>
      saved.change((now) => ({ own: picturesIn([...now.own, ...pictures]) })),
    [saved],
  );
  const drop = useCallback(
    (p: Picture) =>
      saved.change((now) => ({
        own: now.own.filter((o) => o.on !== p.on || o.link !== p.link),
      })),
    [saved],
  );
  const use = useCallback(
    (sheet: string) => saved.change({ sheet, list: [], bad: [], at: 0 }),
    [saved],
  );
  /** Takes over what came with a link. */
  const take = useCallback(
    ({ sheet, pictures }: Bundle) => {
      if (pictures.length) put(pictures);
      if (sheet && sheet !== saved.get().sheet) use(sheet);
    },
    [saved, put, use],
  );
  return {
    all,
    own,
    sheet,
    list,
    bad,
    at,
    phase,
    refresh,
    put,
    drop,
    use,
    take,
  };
}
