import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

// Limit local delivery to the exact owner-supplied editions used for calibration.
// Never copy personal files to public/, dist/ or a browser bundle.
import { editions } from './src/features/map/editions.ts';
export function localMaps(enabled: boolean): Plugin {
  const assets = new Map<string, { data: Buffer; type: string }>();
  if (enabled && existsSync('Maps') && !lstatSync('Maps').isSymbolicLink()) {
    for (const [id, [file, checksum]] of Object.entries(editions)) {
      const path = resolve('Maps', file);
      if (!existsSync(path) || !lstatSync(path).isFile()) continue;
      const data = readFileSync(path);
      if (
        createHash('sha256')
          .update(data)
          .digest('hex')
          .slice(0, 20)
          .toUpperCase() !== checksum
      )
        continue;
      assets.set(id, {
        data,
        type: file.endsWith('.jpg') ? 'image/jpeg' : 'image/webp',
      });
    }
  }
  return {
    name: 'companion-personal-maps',
    config: () => ({
      define: { __ATLAS_KEYS__: JSON.stringify([...assets.keys()]) },
    }),
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const key = req.url?.match(/^\/__atlas\/([a-z]+)$/)?.[1];
        if (!key) return next();
        const item = assets.get(key);
        if (
          !item ||
          !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(
            req.socket.remoteAddress ?? '',
          ) ||
          req.method !== 'GET'
        ) {
          res.statusCode = 404;
          res.end();
          return;
        }
        res.setHeader('Content-Type', item.type);
        res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
        res.setHeader('Cache-Control', 'private, max-age=3600');
        res.end(item.data);
      });
    },
  };
}
