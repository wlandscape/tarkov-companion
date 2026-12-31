import { RefreshCw } from 'lucide-react';
import { useApp } from '../context';

/** When the game data was fetched, and the button that fetches it again. */
export function DataAge() {
  const { data, catalog, notify } = useApp();
  if (!catalog.updated) return null;
  const loading = data.phase === 'load',
    day = new Date(catalog.updated).toLocaleDateString('ja-JP', {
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
