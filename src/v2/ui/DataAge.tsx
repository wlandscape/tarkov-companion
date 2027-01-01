import { RefreshCw } from 'lucide-react';
import { useApp } from '../context';
import { useNow } from './useNow';

const old = 3 * 86400000;
/** Offers new game data once the stored data is some days old, or shows that it
 *  is being fetched. The settings always have the same button. */
export function DataAge() {
  const { data, catalog, notify } = useApp();
  const now = useNow(600000);
  if (!catalog.updated) return null;
  const loading = data.phase === 'load';
  if (!loading && now - catalog.updated < old) return null;
  const day = new Date(catalog.updated).toLocaleDateString('ja-JP', {
    month: 'numeric',
    day: 'numeric',
  });
  const when = loading ? data.done + '/' + data.total : day;
  return (
    <button
      type="button"
      className="quiet data-age"
      title={day + 'に取得したゲームデータです。押すと更新します。'}
      disabled={data.phase !== 'idle'}
      onClick={async () =>
        notify(
          (await data.refresh())
            ? 'ゲームデータを更新しました。'
            : 'ゲームデータを更新できませんでした。取得済みのデータを引き続き使用します。',
        )
      }
    >
      <RefreshCw />
      <span className="hidden-text">ゲームデータを更新する</span>
      <span aria-hidden="true">データ {when}</span>
    </button>
  );
}
