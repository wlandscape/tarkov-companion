import { useRef, useState } from 'react';
import { planPath } from '../logic/codes';
import { Dialog } from '../ui/parts';
import { useApp } from '../context';

/** The plan as text and link, to paste into the chat of the group. */
export function Share({ close }: { close: () => void }) {
  const { map, mode, catalog, planned, codes } = useApp();
  const text = useRef<HTMLTextAreaElement>(null),
    [note, say] = useState('');
  if (!map) return null;
  const tasks = catalog.tasks.filter((t) => planned.has(t.id));
  const link =
    location.origin +
    location.pathname +
    '#/' +
    planPath(
      mode,
      map,
      tasks.map((t) => codes.get(t.id)!),
    );
  return (
    <Dialog title="仲間に共有する" close={close}>
      <p>
        次の文章をチャットなどに貼り付けてください。仲間がリンクを開くと、同じタスクを地図に表示できます。
      </p>
      <textarea
        ref={text}
        className="plan-text"
        aria-label="共有する文章"
        readOnly
        rows={Math.min(12, tasks.length + 3)}
        value={[
          map.name + '（' + (mode === 'pve' ? 'PvE' : 'PvP') + '）',
          ...tasks.map((t) => codes.get(t.id) + ' ' + t.name),
          link,
        ].join('\n')}
        onFocus={(e) => e.currentTarget.select()}
      />
      <p className="note">
        タスクと場所は「S12a」のような番号で伝えられます。Sはトレーダー（Skier）、12はタスクの番号、aは場所です。同じゲームモードなら、誰の画面でも同じです。リンクに含まれるのはマップとタスクだけで、進捗や位置は含まれません。
      </p>
      <div className="dialog-foot">
        <span className="grow" role="status">
          {note}
        </span>
        <button type="button" onClick={close}>
          閉じる
        </button>
        <button
          type="button"
          className="primary"
          onClick={() => {
            const box = text.current!;
            // Browsers may refuse, for example on a page without HTTPS.
            Promise.resolve(navigator.clipboard?.writeText(box.value))
              .then(() => {
                if (!navigator.clipboard) throw Error('no clipboard');
                say('コピーしました。');
              })
              .catch(() => {
                box.select();
                say(
                  'コピーできませんでした。選択した文章をコピーしてください。',
                );
              });
          }}
        >
          コピーする
        </button>
      </div>
    </Dialog>
  );
}
