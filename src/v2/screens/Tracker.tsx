import { useState } from 'react';
import { useApp } from '../context';
import { askTracker, isOther, isToken, news } from '../data/tracker';
import { revertProgress, setProgress } from '../logic/progress';
import { Dialog } from '../ui/parts';

const modes = { regular: 'PvP', pve: 'PvE' };

/** Settings: takes over what a player has recorded at TarkovTracker. */
export function Tracker() {
  const { catalog, book, mode, change, notify, prefs, setPrefs } = useApp();
  const [typed, type] = useState(''),
    [busy, wait] = useState(false),
    [error, fail] = useState(''),
    [next, offer] = useState<ReturnType<typeof news> | null>(null);
  async function read() {
    fail('');
    const token = typed.trim();
    if (isOther(token))
      return fail(
        'tarkovtracker.orgのトークンは使えません。ほかのサイトからの読み取りが許可されていないためです。tarkovtracker.ioのトークンを入力してください。',
      );
    if (!isToken(token)) return fail('トークンの形式が正しくありません。');
    wait(true);
    try {
      offer(news(await askTracker(token), catalog, book));
      type('');
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const higher = next && next.level > prefs.player.level ? next.level : 0;
  const some = next && (next.done || next.partly || higher);
  const close = () => offer(null);
  return (
    <section id="set-tracker">
      <h2>TarkovTrackerからの取り込み</h2>
      <p>tarkovtracker.ioに記録した進捗を、{modes[mode]}の記録に追加します。</p>
      <p className="note">
        TarkovTrackerの設定で、進捗の読み取り（Get
        progression）だけを許可したAPIトークンを作成し、貼り付けてください。トークンはTarkovTrackerだけに送信し、このサイトには保存しません。TarkovTracker側の記録は変わりません。
      </p>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          void read();
        }}
      >
        <label>
          APIトークン
          <input
            type="password"
            autoComplete="off"
            value={typed}
            onChange={(e) => type(e.target.value)}
          />
        </label>
        <button type="submit" disabled={busy || !typed.trim()}>
          {busy ? '読み込み中' : '読み込む'}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      {next && (
        <Dialog
          title={
            some
              ? modes[mode] + 'の記録に取り込みますか？'
              : '新しい記録はありません'
          }
          close={close}
        >
          {some ? (
            <>
              <dl className="facts">
                <div>
                  <dt>完了にするタスク</dt>
                  <dd>{next.done}件</dd>
                </div>
                <div>
                  <dt>途中まで進めるタスク</dt>
                  <dd>{next.partly}件</dd>
                </div>
                {higher > 0 && (
                  <div>
                    <dt>プレイヤーレベル</dt>
                    <dd>
                      {prefs.player.level}から{higher}に変更
                    </dd>
                  </div>
                )}
              </dl>
              <p>
                TarkovTrackerの記録がPvPとPvEのどちらのものかは、自動では確認できません。
                {modes[mode]}
                の記録であることを確かめてください。
              </p>
              <p className="note">
                このサイトで完了にしたタスクと、多く進めた数はそのまま残ります。失敗したタスクは取り込みません。トレーダーのLLは含まれないため、「プレイヤー情報」で入力してください。
              </p>
            </>
          ) : (
            <p>このサイトの記録は、TarkovTrackerと同じか、より進んでいます。</p>
          )}
          {next.unknown > 0 && (
            <p className="note">
              完了済みの{next.unknown}
              件は、このサイトのゲームデータにないため取り込めません。
            </p>
          )}
          <div className="dialog-foot">
            <button type="button" onClick={close}>
              {some ? 'やめる' : '閉じる'}
            </button>
            {some && (
              <button
                type="button"
                className="primary"
                onClick={() => {
                  const before = prefs.player;
                  const ids = Object.keys(next.values);
                  if (change(setProgress(next.values))) {
                    if (higher)
                      setPrefs((now) => ({
                        player: { ...now.player, level: higher },
                      }));
                    notify('TarkovTrackerの進捗を取り込みました。', () => {
                      change(revertProgress(book, ids));
                      if (higher) setPrefs({ player: before });
                    });
                  }
                  close();
                }}
              >
                取り込む
              </button>
            )}
          </div>
        </Dialog>
      )}
    </section>
  );
}
