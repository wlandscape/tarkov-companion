import { z } from 'zod';
import {
  fixSchema,
  fresh,
  pinSchema,
  routeSchema,
  type Fix,
} from '../../types/raid';
import { cleanName } from '../data/useSite';
import { listSchema } from '../pictures/list';

const key = z
  .string()
  .min(1)
  .max(100)
  .refine((k) => !Object.hasOwn(Object.prototype, k) && k !== 'prototype');
const keys = z.array(key).max(300);

export const mostPictures = 50;

/** What one player shows to the others in the room. Nothing else is sent. */
export const personSchema = z.object({
  name: z.string().transform(cleanName).pipe(z.string().min(1)),
  mode: z.enum(['regular', 'pve']),
  /** The map that is open. */
  mapId: z.string().max(100),
  /** The running raid. */
  raid: z
    .object({
      mapId: z.string().max(100),
      start: z.number(),
      minutes: z.number(),
    })
    .nullable(),
  exit: z.object({ mapId: z.string().max(100), title: z.string().max(200) }),
  /** Goals that are done, by task in the raid. */
  tasks: z.record(key, keys),
  /** Other tasks that were accepted from a trader, if the player shows them. */
  held: keys,
  /** Places, keys and enemies in the raid, by map. */
  spots: z.record(key, keys),
  /** The ones of them that are done. */
  seen: keys,
  pins: z.array(pinSchema).max(100),
  routes: z.array(routeSchema).max(10),
  /** Links to pictures of the places, never the pictures themselves. */
  pictures: listSchema(mostPictures),
  /** Only while its owner shares it, and only for 90 seconds. */
  fix: fixSchema.nullable(),
});
export type Person = z.infer<typeof personSchema>;

/** One player's latest word. */
export const entrySchema = z.object({
  id: z.uuid(),
  /** Grows with every change, so that an older copy never wins. */
  at: z.number().nonnegative(),
  /** When this player came into the room. */
  since: z.number().nonnegative(),
  person: personSchema,
});
export type Entry = z.infer<typeof entrySchema>;

const head = { id: z.uuid(), now: z.number() };
export const messageSchema = z.discriminatedUnion('kind', [
  /** I am here, and this is what I know of whom. */
  z.object({
    ...head,
    kind: z.literal('here'),
    /** Just connected, and wants to hear who else is here. */
    hello: z.boolean().optional(),
    have: z.record(z.uuid(), z.number()),
  }),
  z.object({
    ...head,
    kind: z.literal('tell'),
    people: z.array(z.unknown()).max(12),
  }),
  /** Left for good, or just closed the page. */
  z.object({ ...head, kind: z.literal('bye') }),
  z.object({ ...head, kind: z.literal('away') }),
]);
export type Message = z.infer<typeof messageSchema>;

/** Clocks differ between computers, so times are moved to the own clock. */
export const moved = (person: Person, by: number): Person => ({
  ...person,
  raid: person.raid && { ...person.raid, start: person.raid.start + by },
  fix: person.fix && { ...person.fix, at: person.fix.at + by },
});
/** An outdated position is not passed on. */
export const current = (fix: Fix | null, now: number) =>
  fix && fresh(fix, now) ? fix : null;
