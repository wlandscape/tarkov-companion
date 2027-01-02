import { localMaps } from './localMaps.ts';
import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import { readMode } from './src/services/supabase/settings.ts';

export default defineConfig(({ mode, command }) => ({
  base: './',
  test: { include: ['tests/**/*.test.{ts,tsx}'] },
  build: {
    assetsDir: 'v1/assets',
    license: { fileName: 'v1/THIRD_PARTY_LICENSES.md' },
    rolldownOptions: {
      input: 'v1/index.html',
      output: {
        codeSplitting: {
          groups: [{ name: 'leaflet', test: /node_modules[\\/]leaflet[\\/]/ }],
        },
      },
    },
  },
  plugins: [
    react(),
    {
      name: 'pages-security',
      apply: 'build',
      transformIndexHtml() {
        const target = readMode(loadEnv(mode, process.cwd(), 'VITE_SUPABASE_'));
        const url = 'settings' in target ? target.settings.url : '';
        const socket = url.replace(/^http/, 'ws');
        return [
          {
            tag: 'meta',
            attrs: {
              'http-equiv': 'Content-Security-Policy',
              content:
                "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src 'self' https://json.tarkov.dev " +
                url +
                ' ' +
                socket +
                "; form-action 'none'; base-uri 'none'; object-src 'none'",
            },
            injectTo: 'head-prepend',
          },
        ];
      },
    },
    {
      // Rooms of the new version: passes their sealed messages on.
      name: 'v2-room-relay',
      apply: 'serve',
      configureServer({ ws }) {
        ws.on('room', (data, sender) => {
          for (const client of ws.clients)
            if (client !== sender) client.send('room', data);
        });
      },
    },
    localMaps(
      command === 'serve' && mode === 'development' && !process.env.VITEST,
    ),
  ],
  envPrefix: [],
  server: { watch: { ignored: ['**/.local-tools/**'] } },
  optimizeDeps: { entries: ['index.html', 'v1/index.html', 'v2/index.html'] },
  define: {
    __COMPANION_MODE__: JSON.stringify(
      readMode(loadEnv(mode, process.cwd(), 'VITE_SUPABASE_')),
    ),
  },
}));
