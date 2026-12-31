import { sheets, withSheets } from '../features/map/atlas';
import { useState, useEffect } from 'react';
import { cache } from '../repositories/cache';
import { download } from '../services/tarkov/catalog';
import type { Catalog, Mode } from '../types/raid';
export const baseCatalog = withSheets(
  { updated: 0, maps: [], spots: [], missions: [] },
  sheets.map((s) => s.key),
);
export function currentCatalog(saved: Catalog) {
  const maps = saved.maps.filter((m) => !m.image);
  const ids = new Set(maps.map((m) => m.id));
  if (!maps.length) return baseCatalog;
  return withSheets(
    {
      ...saved,
      maps,
      spots: saved.spots.filter((s) => ids.has(s.mapId)),
      missions: saved.missions.filter((t) => !('practice' in t && t.practice)),
    },
    __ATLAS_KEYS__,
  );
}
const base = withSheets(baseCatalog, __ATLAS_KEYS__);
export function useCatalog(mode: Mode) {
  const key = 'v3/' + mode;
  const [catalog, set] = useState(base),
    [pending, busy] = useState(true),
    [message, say] = useState('');
  useEffect(() => {
    let active = true;
    void cache<Catalog>(key)
      .then((saved) => {
        if (active && saved?.maps?.length) set(currentCatalog(saved));
      })
      .catch(() => {
        if (active) say('キャッシュを読み込めません。');
      })
      .finally(() => {
        if (active) busy(false);
      });
    return () => {
      active = false;
    };
  }, [key]);
  async function refresh() {
    busy(true);
    say('');
    try {
      const next = await download(mode);
      set(currentCatalog(next));
      try {
        await cache(key, next);
        say('取得済み · ' + next.missions.length + ' 件 · 左上で地図を選択');
      } catch {
        say('端末にキャッシュできません。今回のみ利用します。');
      }
    } catch {
      say('API の取得に失敗しました。現在のデータを維持します。');
    } finally {
      busy(false);
    }
  }
  async function clear() {
    if (
      !confirm('このモードの API キャッシュを消去しますか？ 進捗は残ります。')
    )
      return;
    try {
      await cache(key, null);
      set(base);
      say('キャッシュを消去しました。');
    } catch {
      say('消去できませんでした。');
    }
  }
  return { catalog, pending, message, refresh, clear };
}
