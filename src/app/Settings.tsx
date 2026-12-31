import type { useBrowserMaps } from '../features/map/useBrowserMaps';
import { useState } from 'react';
import { backup, restore, type Kind } from '../repositories/book';
import { blank, type Book, type Mode, type Update } from '../types/raid';
import type { useCatalog } from './useCatalog';
import { Database, Download } from 'lucide-react';
export function Settings({
  api,
  browserMaps,
  book,
  mode,
  update,
  reset,
}: {
  api: ReturnType<typeof useCatalog>;
  browserMaps: ReturnType<typeof useBrowserMaps>;
  book: Book;
  mode: Mode;
  update: Update;
  reset: () => void;
}) {
  const [msg, tell] = useState('');
  const save = (kind: Kind) => {
    const url = URL.createObjectURL(
      new Blob([backup(book, mode, kind)], { type: 'application/json' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = 'companion-' + mode + '-' + kind + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  return (
    <div className="stack">
      <h3>
        <Database />
        Tarkov.dev · {mode === 'regular' ? 'PvP' : 'PvE'}
      </h3>
      <small>
        {api.catalog.updated
          ? new Date(api.catalog.updated).toLocaleString()
          : 'タスク未取得'}
      </small>
      <button className="primary" disabled={api.pending} onClick={api.refresh}>
        {api.pending ? '読込中…' : 'マップ・タスク更新'}
      </button>
      {api.message && <p role="status">{api.message}</p>}
      <button disabled={api.pending} onClick={api.clear}>
        API キャッシュを消去
      </button>
      <hr />
      <h3>端末の地図 · {Object.keys(browserMaps.images).length} / 10 枚</h3>
      <small>
        利用権のある対応版の画像をまとめて選べます。画像はこのブラウザー内だけに保存し、外部へ送信しません。
      </small>
      <input
        type="file"
        aria-label="地図画像をまとめて読み込む"
        multiple
        accept="image/jpeg,image/webp"
        disabled={browserMaps.busy}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = '';
          if (files.length) void browserMaps.store(files);
        }}
      />
      {browserMaps.message && (
        <small role="status">{browserMaps.message}</small>
      )}
      {Object.keys(browserMaps.images).length > 0 && (
        <button
          disabled={browserMaps.busy}
          onClick={() => {
            if (
              confirm(
                'この端末で一括保存した地図画像をすべて消去しますか？ 元ファイルと個人設定は残ります。',
              )
            )
              void browserMaps.store(null);
          }}
        >
          一括保存した画像を消去
        </button>
      )}
      <hr />
      <h3>
        <Download />
        自分のデータを書き出す
      </h3>
      <div className="row">
        {(['all', 'progress', 'pins', 'routes'] as const).map((k, i) => (
          <button key={k} onClick={() => save(k)}>
            {['全データ', '進捗', 'ピン', 'ルート'][i]}
          </button>
        ))}
      </div>
      <small>
        JSON v2 ·
        同じモードの対象データを置換します。復元したピンとルートは個人用になります。ルームでは進捗が共有されます。
      </small>
      <input
        aria-label="JSON を復元"
        type="file"
        accept="application/json,.json"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          try {
            if (file.size > 8e6) throw Error();
            const raw = await file.text(),
              next = restore(raw, book, mode);
            if (
              confirm(
                '現在の ' + JSON.parse(raw).kind + ' データを置換しますか？',
              )
            ) {
              update(next);
              tell('復元を依頼しました。保存状態をご確認ください。');
            }
          } catch {
            tell(
              '読み込めません。形式・バージョン・モード・容量を確認してください。',
            );
          }
        }}
      />
      {msg && <small role="status">{msg}</small>}
      <button
        className="danger"
        onClick={() => {
          if (
            confirm(
              '現在の保存先の ' +
                mode +
                ' の自分の進捗・ピン・ルート・計画を全消去しますか？',
            )
          ) {
            reset();
            update(blank());
            tell('リセットを依頼しました。');
          }
        }}
      >
        ワイプ後のリセット
      </button>
    </div>
  );
}
