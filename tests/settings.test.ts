import { describe, expect, it } from 'vitest';
import { readMode } from '../src/services/supabase/settings';
import { createSupabaseConnection } from '../src/services/supabase/client';
import { afterEach, vi } from 'vitest';

const key = 'sb_publishable_example_for_test';

describe('mode selection', () => {
  it('starts local only when both values are empty', () => {
    expect(readMode({})).toEqual({ mode: 'local' });
    expect(
      readMode({ VITE_SUPABASE_URL: '  ', VITE_SUPABASE_PUBLISHABLE_KEY: '' }),
    ).toEqual({ mode: 'local' });
  });

  it.each([
    'https://project.example.test/',
    'http://127.0.0.1:54321',
    'http://[::1]:54321',
  ])('accepts a trusted configuration format: %s', (url) => {
    expect(
      readMode({ VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key }),
    ).toEqual({
      mode: 'supabase',
      settings: { url: new URL(url).origin, publishableKey: key },
    });
  });

  it.each([
    ['https://project.example.test', undefined],
    [undefined, key],
    ['https://project.example.test', 'sb_secret_for_test'],
    ['https://project.example.test', 'legacy.jwt.example'],
    ['http://project.example.test', key],
    ['https://project.example.test/auth/v1', key],
    ['https://myuser@example.test', key],
    ['https://project.example.test?x=1', key],
  ])(
    'keeps Supabase mode on invalid configuration (%s, %s)',
    (url, publishableKey) => {
      expect(
        readMode({
          VITE_SUPABASE_URL: url,
          VITE_SUPABASE_PUBLISHABLE_KEY: publishableKey,
        }),
      ).toMatchObject({ mode: 'supabase', error: expect.any(String) });
    },
  );
});

describe('Supabase availability check', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('probes Auth settings using the public key without following redirects', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ external: {} }));
    vi.stubGlobal('fetch', fetch);
    const signal = new AbortController().signal;
    const connection = createSupabaseConnection({
      url: 'https://project.example.test',
      publishableKey: key,
    });

    await expect(connection.check(signal)).resolves.toBeUndefined();
    fetch.mockResolvedValueOnce(
      Response.json({ external: {}, disable_signup: true }),
    );
    await expect(connection.check(signal)).resolves.toBe(true);
    expect(fetch).toHaveBeenLastCalledWith(
      'https://project.example.test/auth/v1/settings',
      {
        headers: { apikey: key },
        redirect: 'error',
        cache: 'no-store',
        signal,
      },
    );
  });

  it.each(['invalid-response', 'network-error'])(
    'reports a failed check: %s',
    async (scenario) => {
      const fetch = vi.fn();
      if (scenario === 'network-error')
        fetch.mockRejectedValue(new Error('network'));
      else fetch.mockResolvedValue(Response.json({ other: true }));
      vi.stubGlobal('fetch', fetch);
      const connection = createSupabaseConnection({
        url: 'https://project.example.test',
        publishableKey: key,
      });
      await expect(
        connection.check(new AbortController().signal),
      ).rejects.toThrow();
    },
  );
});
