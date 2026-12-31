import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  blank,
  bookSchema,
  colors,
  fixSchema,
  type Member,
  type Mode,
} from '../types/raid';

export const roomList = z.array(
  z.object({ id: z.uuid(), name: z.string(), invite: z.uuid() }),
);
export type Room = z.infer<typeof roomList>[number];
export interface Remote {
  client: SupabaseClient;
  userId: string;
  room: Room;
}
const row = z.object({
  userId: z.uuid(),
  name: z.string(),
  color: colors,
  online: z.boolean(),
  revision: z.number().nullable(),
  book: z.unknown(),
  fix: z.unknown(),
});
export async function rpc(
  client: SupabaseClient,
  name: string,
  params: Record<string, unknown>,
) {
  const { error, data } = await client
    .rpc(name, params)
    .abortSignal(AbortSignal.timeout(12000));
  if (error) throw Error(error.message);
  return data;
}
export async function snapshot(remote: Remote, mode: Mode) {
  const rows = z.array(row).parse(
    await rpc(remote.client, 'room_snapshot', {
      p_room: remote.room.id,
      p_mode: mode,
    }),
  );
  const own = rows.find((r) => r.userId === remote.userId);
  if (!own) throw Error('membership');
  const book = bookSchema.parse(own.book ?? blank());
  const friends: Member[] = rows
    .filter((r) => r !== own)
    .map((r) => ({
      ...r,
      book:
        bookSchema.safeParse({
          ...blank(),
          ...z.record(z.string(), z.unknown()).safeParse(r.book ?? {}).data,
        }).data ?? blank(),
      fix: fixSchema.safeParse(r.fix).data ?? null,
    }));
  return {
    book,
    friends,
    revision: own.revision ?? 0,
    name: own.name,
    color: own.color,
  };
}
export function subscribe(
  { client, userId }: Remote,
  refresh: () => void,
  status: (ok: boolean) => void,
) {
  let active = true;
  const channel = client
    .channel('companion:' + userId, { config: { private: true } })
    .on('broadcast', { event: 'refresh' }, refresh);
  void client.realtime
    .setAuth()
    .then(() => {
      if (active)
        channel.subscribe((state) => {
          status(state === 'SUBSCRIBED');
          if (state === 'SUBSCRIBED') refresh();
        });
    })
    .catch(() => status(false));
  return () => {
    active = false;
    void client.removeChannel(channel);
  };
}
