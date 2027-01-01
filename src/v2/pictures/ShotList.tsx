import { useState } from 'react';
import { useApp } from '../context';
import { copy } from '../ui/copy';
import { Dialog } from '../ui/parts';
import { go } from '../ui/route';
import { common } from './common';
import { sheetIn, sheetPage } from './hosts';
import { pack, unpack, type Bundle } from './list';

const linkTo = (bundle: Bundle) =>
  location.origin + location.pathname + '#/pictures/' + pack(bundle);

/** Settings: the pictures of this browser, and the list that a group shares. */
export function ShotList() {
  const { shots, notify } = useApp();
  const { own, sheet, list, bad, at, phase } = shots;
  const [typed, type] = useState('');
  const found = sheetIn(typed);
  const send = (bundle: Bundle) =>
    void copy(linkTo(bundle)).then((done) =>
      notify(
        done
          ? '仲間に送るリンクをコピーしました。'
          : 'コピーできませんでした。ブラウザの設定で、クリップボードへの書き込みを許可してください。',
      ),
    );
  return (
    <section id="set-pictures">
      <h2>場所の画像</h2>
      <p>
        タスクや地点の詳細に、Googleドライブなどに置いた画像を表示できます。画像はリンク先に置いたままで、このサイトにはリンクだけを保存します。表示するときは、リンク先のサービスに接続します。
      </p>
      <h3>共有の一覧</h3>
      <p className="note">
        Googleスプレッドシートに画像の一覧を作ると、同じ一覧を使う全員に同じ画像が表示されます。行を追加すると、次に開いたときに全員の画面に反映されます。
      </p>
      {sheet ? (
        <>
          <p role="status">
            {phase === 'load'
              ? '一覧を読み込んでいます。'
              : phase === 'failed'
                ? '一覧を読み込めませんでした。共有設定が「リンクを知っている全員」になっているか確認してください。'
                : ''}
            {at > 0 &&
              (phase === 'failed' ? '前回読み込んだ' : '') +
                list.length +
                '枚の画像を表示しています（' +
                new Date(at).toLocaleString('ja-JP') +
                'に取得）。'}
          </p>
          {bad.length > 0 && (
            <p role="alert">
              {bad.slice(0, 10).join('、')}行目
              {bad.length > 10 && 'など、' + bad.length + '行'}
              を読み取れません。番号と画像のリンクを確認してください。
            </p>
          )}
          <div className="row">
            <button type="button" onClick={() => send({ sheet, pictures: [] })}>
              仲間に送るリンクをコピーする
            </button>
            <a
              className="button"
              href={sheetPage(sheet)}
              target="_blank"
              rel="noreferrer"
            >
              一覧を開く
            </a>
            <button
              type="button"
              disabled={phase === 'load'}
              onClick={() => void shots.refresh()}
            >
              最新の一覧を読み込む
            </button>
            <button
              type="button"
              className="quiet"
              onClick={() => {
                shots.use('');
                notify('共有の一覧を外しました。', () => shots.use(sheet));
              }}
            >
              一覧を外す
            </button>
          </div>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!found) return;
            shots.use(found);
            type('');
          }}
        >
          <label>
            スプレッドシートの共有リンク
            <input
              autoComplete="off"
              value={typed}
              onChange={(e) => type(e.target.value)}
            />
          </label>
          {typed && !found && (
            <p role="alert">
              Googleスプレッドシートのリンクを貼り付けてください。
            </p>
          )}
          <div className="row">
            <button disabled={!found}>この一覧を使う</button>
            {common && (
              <button type="button" onClick={() => shots.use(common)}>
                共通の一覧を使う
              </button>
            )}
          </div>
        </form>
      )}
      <details>
        <summary>一覧の作り方</summary>
        <ol className="steps">
          <li>
            画像をGoogleドライブに置き、共有設定を「リンクを知っている全員」にします。画像を入れるフォルダーに設定すると、中の画像すべてに適用されます。
          </li>
          <li>
            Googleスプレッドシートを作り、1行目に「番号」「画像のリンク」「説明」「出典」と入力します。
          </li>
          <li>
            2行目から、1行に1枚ずつ入力します。番号は「S12」のようなタスクの番号です。「S12a」のように場所の文字まで入力すると、その場所だけに表示されます。
          </li>
          <li>
            スプレッドシートの共有設定も「リンクを知っている全員」にします。編集できる人は、仲間だけにしてください。
          </li>
          <li>共有リンクを上の欄に貼り付け、仲間にリンクを送ります。</li>
        </ol>
      </details>
      {own.length > 0 && (
        <>
          <h3>このブラウザで追加した画像</h3>
          <div className="row">
            <span className="grow">{own.length}枚</span>
            <button
              type="button"
              onClick={() => send({ sheet: '', pictures: own })}
            >
              仲間に送るリンクをコピーする
            </button>
            <button
              type="button"
              className="danger"
              onClick={() => {
                own.forEach(shots.drop);
                notify('画像のリンクをすべて削除しました。', () =>
                  shots.put(own),
                );
              }}
            >
              すべて削除する
            </button>
          </div>
        </>
      )}
    </section>
  );
}

/** Opens pictures that somebody sent as a link. Nothing changes until agreed. */
export function TakeShots({ part }: { part: string }) {
  const { shots, notify } = useApp();
  const bundle = unpack(part);
  const close = () => go('raid', true);
  if (!bundle)
    return (
      <Dialog title="仲間の画像" close={close}>
        <p>リンクを読み取れません。もう一度送ってもらってください。</p>
      </Dialog>
    );
  const { sheet, pictures } = bundle;
  return (
    <Dialog title="仲間の画像" close={close}>
      <p>
        {sheet
          ? '仲間が共有している画像の一覧を使います。一覧に画像が追加されると、この画面にも表示されます。'
          : pictures.length +
            '枚の画像を、タスクや地点の詳細に表示できるようにします。'}
      </p>
      {sheet && shots.sheet && sheet !== shots.sheet && (
        <p role="alert">今使っている一覧と入れ替わります。</p>
      )}
      <p className="note">
        画像を表示するときは、Googleドライブなど、画像が置かれているサービスに接続します。あとから「設定」で外せます。
      </p>
      <div className="dialog-foot">
        <button type="button" onClick={close}>
          追加しない
        </button>
        <button
          type="button"
          className="primary"
          onClick={() => {
            shots.take(bundle);
            notify(
              sheet ? '画像の一覧を設定しました。' : '画像を追加しました。',
            );
            close();
          }}
        >
          {sheet ? 'この一覧を使う' : '追加する'}
        </button>
      </div>
    </Dialog>
  );
}
