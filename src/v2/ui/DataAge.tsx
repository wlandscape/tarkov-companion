import { RefreshCw } from 'lucide-react';
import { useApp } from '../context';

/** When the game data was fetched, and the button that fetches it again. */
export function DataAge({ wide }: { wide?: boolean }) {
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
      className={wide ? undefined : 'quiet data-age'}
      title={'ゲームデータは ' + day + ' に取得。押すと更新します。'}
      disabled={data.phase !== 'idle'}
      onClick={async () =>
        notify(
          (await data.refresh())
            ? 'ゲームデータを更新しました。'
            : 'ゲームデータを更新できませんでした。前のデータを使い続けます。',
        )
      }
    >
      <RefreshCw />
      {wide ? (
        'ゲームデータを更新(前回 ' + when + ')'
      ) : (
        <>
          <span className="hidden-text">ゲームデータを更新</span>
          <span aria-hidden="true">データ {when}</span>
        </>
      )}
    </button>
  );
}
