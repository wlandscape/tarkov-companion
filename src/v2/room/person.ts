import { z } from 'zod';
import {
  fixSchema,
  fresh,
  pinSchema,
  routeSchema,
  type Fix,
} from '../../types/raid';
import { markerColorOptions } from '../../types/domain';
import { cleanName } from '../data/useSite';
import { listSchema } from '../pictures/list';

const key = z
  .string()
  .min(1)
  .max(100)
  .refine((k) => !Object.hasOwn(Object.prototype, k) && k !== 'prototype');
/** How much one player sends. Older versions drop the whole message if there
 *  is more in it, so nothing beyond this may be sent. */
export const mostKeys = 300,
  mostPins = 100,
  mostRoutes = 10,
  mostPictures = 50;
/** A list that is too long is cut. Refusing it would also refuse what comes
 *  with it, such as the end of a shared position. */
const upTo = <T extends z.ZodType>(most: number, item: T) =>
  z
    .array(z.unknown())
    .transform((all) => all.slice(0, most))
    .pipe(z.array(item));
const keys = upTo(mostKeys, key);

/** A sign for the others that goes away by itself. */
export const signalSchema = z.object({
  id: z.uuid(),
  kind: z.enum(['enemy', 'gather', 'danger']),
  x: z.number(),
  y: z.number(),
  mapId: z.string().max(100),
  floor: z.string().max(10),
  at: z.number(),
});
export type Signal = z.infer<typeof signalSchema>;
export const signalNames: Record<Signal['kind'], string> = {
  enemy: '敵発見',
  gather: '集合',
  danger: '危険',
};
export const signalLifetime = 30000,
  mostSignals = 5;
/** Clocks can be a little apart even after they were compared. */
export const standing = (s: Signal, now: number) =>
  now - s.at > -2000 && now - s.at < signalLifetime;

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
  /** Finished tasks. Null: the player does not show them, or has an older
   *  version, which does not send any. */
  done: z.array(key).max(1000).nullable().catch(null),
  /** The color that the player would like to have. */
  color: z.enum(markerColorOptions).optional().catch(undefined),
  /** Places, keys and enemies in the raid, by map. */
  spots: z.record(key, keys),
  /** The ones of them that are done. */
  seen: keys,
  pins: upTo(mostPins, pinSchema),
  routes: upTo(mostRoutes, routeSchema),
  /** Links to pictures of the places, never the pictures themselves. */
  pictures: listSchema(mostPictures),
  /** Only while its owner shares it, and only for 90 seconds. */
  fix: fixSchema.nullable(),
  /** Older versions do not send any. */
  signals: z.array(signalSchema).max(mostSignals).catch([]),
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
  signals: person.signals.map((s) => ({ ...s, at: s.at + by })),
});
/** An outdated position is not passed on. */
export const current = (fix: Fix | null, now: number) =>
  fix && fresh(fix, now) ? fix : null;
