import { useEffect, useState } from 'react';
import { cache } from '../../repositories/cache';
import { editions, matchEdition } from './editions';

// Only known editions can use the precomputed atlas. Keep arbitrary images in
// the existing manual calibration flow, separate from the ten recognized files.
export type BrowserMaps = Record<string, Blob>;
export function useBrowserMaps(userId: string) {
  const key = 'atlas/v1/' + userId;
  const [images, setImages] = useState<BrowserMaps>({});
  const [busy, wait] = useState(true);
  const [message, say] = useState('');
  useEffect(() => {
    let active = true;
    void cache<BrowserMaps>(key)
      .then((data) => {
        if (active && data)
          setImages(
            Object.fromEntries(
              Object.entries(data).filter(
                ([id, file]) =>
                  Object.hasOwn(editions, id) && file instanceof Blob,
              ),
            ),
          );
      })
      .catch(() => {
        if (active) say('端末の地図画像を読み込めません。');
      })
      .finally(() => {
        if (active) wait(false);
      });
    return () => {
      active = false;
    };
  }, [key]);

  async function store(files: File[] | null) {
    if (busy) return;
    wait(true);
    try {
      const next = files ? { ...images } : {};
      let count = 0;
      for (const file of files ?? []) {
        const id = await matchEdition(file);
        if (!id) continue;
        const mime = editions[id]![0].endsWith('.jpg')
          ? 'image/jpeg'
          : 'image/webp';
        next[id] = file.slice(0, file.size, mime);
        count++;
      }
      if (!files || count) {
        await cache(key, files ? next : null);
        setImages(next);
      }
      say(
        files
          ? '読込 ' +
              count +
              ' 件 / 対象外 ' +
              (files.length - count) +
              ' 件。対象外の画像は左側の「この階の画像を設定」で個別に調整できます。'
          : '端末に一括保存した地図を消去しました。',
      );
    } catch {
      say('保存できません。ブラウザーの空き容量と設定を確認してください。');
    } finally {
      wait(false);
    }
  }
  return { images, store, busy, message };
}
