import type { SupabaseSettings } from '../../services/supabase/settings';

/** Carries sealed texts between the browsers of a room, and keeps nothing. */
export interface Line {
  send: (text: string) => void;
  close: () => void;
}
export type Dial = (
  topic: string,
  on: { ready: (ok: boolean) => void; text: (text: string) => void },
) => Line;

/**
 * Uses only the broadcast part of the shared server. There is no account, and
 * the page policy of the new version closes the way to its data.
 */
export const serverLine =
  ({ url, publishableKey }: SupabaseSettings): Dial =>
  (topic, on) => {
    let open = false,
      closed = false,
      hangUp = () => {};
    let send: Line['send'] = () => {};
    void import('@supabase/supabase-js')
      .then(({ RealtimeClient }) => {
        if (closed) return;
        const client = new RealtimeClient(
          url.replace(/^http/, 'ws') + '/realtime/v1',
          { params: { apikey: publishableKey } },
        );
        const channel = client
          .channel('companion-v2:' + topic, {
            config: { broadcast: { self: false, ack: false } },
          })
          .on('broadcast', { event: 'm' }, ({ payload }) => {
            const text = (payload as { text?: unknown } | undefined)?.text;
            if (typeof text === 'string') on.text(text);
          });
        channel.subscribe((state) => {
          open = state === 'SUBSCRIBED';
          if (!closed) on.ready(open);
        });
        send = (text) =>
          // Without a connection the client would try the web address instead.
          void channel.send({
            type: 'broadcast',
            event: 'm',
            payload: { text },
          });
        hangUp = () => {
          void client.removeAllChannels();
          void client.disconnect();
        };
      })
      .catch(() => {
        if (!closed) on.ready(false);
      });
    return {
      send: (text) => {
        if (open) send(text);
      },
      close: () => {
        closed = true;
        open = false;
        hangUp();
      },
    };
  };

/** Passes messages on through the development server, without an account. */
export const devLine: Dial | null = import.meta.hot
  ? (topic, on) => {
      const hot = import.meta.hot!;
      const hear = (m: { topic: string; text: string }) => {
        if (m.topic === topic) on.text(m.text);
      };
      const up = () => on.ready(true),
        down = () => on.ready(false);
      hot.on('room', hear);
      hot.on('vite:ws:connect', up);
      hot.on('vite:ws:disconnect', down);
      queueMicrotask(up);
      return {
        send: (text) => hot.send('room', { topic, text }),
        close: () => {
          hot.off('room', hear);
          hot.off('vite:ws:connect', up);
          hot.off('vite:ws:disconnect', down);
        },
      };
    }
  : null;
