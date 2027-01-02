import { useState, useSyncExternalStore } from 'react';
import { z } from 'zod';
import { markerColorOptions, type MarkerColor } from '../../types/domain';
import { bookKey } from '../../repositories/book';
import type { Mode } from '../../types/raid';
import { Saved } from './saved';
import { localKey } from './store';

const key = 'tarkov-companion.app2.site';
/** Letters that fit beside a task and in a link. */
export const nameLength = 12;
export const cleanName = (name: string) =>
  [...name.replace(/[\p{C}\s]+/gu, ' ').trim()].slice(0, nameLength).join('');

const schema = z.object({
  /** The game mode of the last visit. */
  mode: z.enum(['regular', 'pve']).optional(),
  /** How the own team calls this player. Only leaves with a shared link. */
  name: z.string().default(''),
  /** The color by which the others in a room know this player. */
  color: z.enum(markerColorOptions).optional().catch(undefined),
  /** Whether visits start with how to use the site. */
  guided: z.boolean().catch(true).default(true),
});
type Site = z.infer<typeof schema>;

function read(raw: string | null): Site {
  try {
    return schema.parse(JSON.parse(raw ?? '{}'));
  } catch {
    return { name: '', guided: true };
  }
}

/** Whether this browser has records of a mode, also from the current site. */
const has = (mode: Mode, owner?: string) =>
  [localKey('book', mode, owner), bookKey(mode, owner)].some(
    (k) => localStorage.getItem(k) !== null,
  );

/** Settings that hold for both game modes. PvE is the mode to start with. */
export function useSite(owner?: string) {
  // Another tab can show the other mode at the same time.
  const [saved] = useState(() => new Saved<Site>(key, read, ['mode']));
  const site = useSyncExternalStore(saved.subscribe, saved.get);
  const mode: Mode = site.mode ?? 'pve';
  return {
    mode,
    name: site.name,
    color: site.color as MarkerColor | undefined,
    guided: site.guided,
    change: saved.change,
    /** PvP came first before, so its records may be missed. */
    moved: !site.mode && has('regular', owner) && !has('pve', owner),
  };
}
