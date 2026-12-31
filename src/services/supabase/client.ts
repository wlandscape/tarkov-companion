import { createClient } from '@supabase/supabase-js';
import type { SupabaseSettings } from './settings';

export function createSupabaseConnection({
  url,
  publishableKey,
}: SupabaseSettings) {
  const client = createClient(url, publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  });

  return {
    client,
    async check(signal: AbortSignal) {
      const response = await fetch(`${url}/auth/v1/settings`, {
        headers: { apikey: publishableKey },
        redirect: 'error',
        cache: 'no-store',
        signal,
      });

      if (!response.ok) throw new Error('Supabase check failed');

      const settings: unknown = await response.json();
      if (
        !settings ||
        typeof settings !== 'object' ||
        !('external' in settings)
      ) {
        throw new Error('Unexpected Auth settings');
      }
      return 'disable_signup' in settings &&
        typeof settings.disable_signup === 'boolean'
        ? settings.disable_signup
        : undefined;
    },
  };
}

export type SupabaseConnection = ReturnType<typeof createSupabaseConnection>;
