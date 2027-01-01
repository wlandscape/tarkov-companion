import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  ImagePlus,
} from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../context';
import { copy } from '../ui/copy';
import { Dialog } from '../ui/parts';
import { hosted, sheetPage } from './hosts';
import {
  noteLength,
  pictureSchema,
  rowOf,
  shows,
  sourceLength,
  type Picture,
} from './list';
import type { Shot } from './useShots';

/** Where a picture is from. Whoever shows the work of others has to say so. */
function Source({ shot }: { shot: Shot }) {
  const url = /^https?:\/\/\S+$/.test(shot.source) ? shot.source : '';
  return (
    <>
      {shot.source && (
        <span className="shot-source">
          出典：
          {url ? (
            <a href={url} target="_blank" rel="noreferrer">
              {new URL(url).hostname}
            </a>
          ) : (
            shot.source
          )}
        </span>
      )}
      {shot.author && (
        <span className="shot-source">投稿者：{shot.author}</span>
      )}
      {shot.by && <span className="shot-source">追加した人：{shot.by}</span>}
    </>
  );
}

export function Shown({
  shot,
  large = false,
}: {
  shot: Shot;
  large?: boolean;
}) {
  const [lost, lose] = useState(false);
  const { src, host } = shot.src
    ? { src: shot.src, host: '' }
    : hosted(shot.link)!;
  return lost ? (
    <span className="shot-lost">
      画像を表示できません。
      {host &&
        host +
          'の共有設定が「リンクを知っている全員」になっているか確認してください。'}
    </span>
  ) : (
    <img
      src={src}
      alt={shot.note || shot.on + 'の画像'}
      loading={large ? undefined : 'lazy'}
      // The host need not know which page shows the picture.
      referrerPolicy="no-referrer"
      onError={() => lose(true)}
    />
  );
}

/** Pictures of a task or a place, and the way to add one. */
export function Shots({ on, name }: { on: string; name: string }) {
  const { shots } = useApp();
  const [open, show] = useState(-1),
    [adding, add] = useState(false);
  const here = shots.all.filter((p) => shows(on, p));
  return (
    <div className="shots">
      {here.length > 0 && (
        <ul>
          {here.map((p, i) => (
            <li key={p.on + p.link}>
              <button
                type="button"
                className="shot"
                aria-label={'画像を大きく表示する：' + (p.note || name)}
                onClick={() => show(i)}
              >
                <Shown shot={p} />
              </button>
              {p.note && <span>{p.note}</span>}
              <Source shot={p} />
            </li>
          ))}
        </ul>
      )}
      <button type="button" onClick={() => add(true)}>
        <ImagePlus />
        画像を追加する
      </button>
      {here[open] && (
        <Viewer
          shots={here}
          at={open}
          turn={show}
          name={name}
          close={() => show(-1)}
        />
      )}
      {adding && <AddShot on={on} name={name} close={() => add(false)} />}
    </div>
  );
}

export function Viewer({
  shots: all,
  at,
  turn,
  name,
  close,
}: {
  shots: Shot[];
  at: number;
  turn: (at: number) => void;
  name: string;
  close: () => void;
}) {
  const { shots, notify } = useApp();
  const shot = all[at]!;
  return (
    <Dialog title={name} close={close} wide>
      <figure className="viewer">
        <Shown key={shot.link} shot={shot} large />
        <figcaption>
          {shot.note && <span>{shot.note}</span>}
          <Source shot={shot} />
        </figcaption>
      </figure>
      <div className="dialog-foot">
        {shot.own && (
          <button
            type="button"
            className="danger"
            onClick={() => {
              shots.drop(shot);
              notify('画像のリンクを削除しました。', () => shots.put([shot]));
              close();
            }}
          >
            削除する
          </button>
        )}
        {all.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => turn((at || all.length) - 1)}
              aria-label="前の画像"
            >
              <ChevronLeft />
            </button>
            <span className="viewer-count">
              {at + 1}/{all.length}
            </span>
            <button
              type="button"
              onClick={() => turn((at + 1) % all.length)}
              aria-label="次の画像"
            >
              <ChevronRight />
            </button>
          </>
        )}
        <a className="button" href={shot.link} target="_blank" rel="noreferrer">
          元のページを開く
          <ExternalLink />
        </a>
      </div>
    </Dialog>
  );
}

function AddShot({
  on,
  name,
  close,
}: {
  on: string;
  name: string;
  close: () => void;
}) {
  const { shots, notify } = useApp();
  const [link, type] = useState(''),
    [note, describe] = useState(''),
    [source, credit] = useState('');
  const read = pictureSchema.safeParse({ on, link, note, source });
  const picture: Picture | undefined = read.data;
  return (
    <Dialog title={'画像の追加：' + name} close={close}>
      <form
        className="shot-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!picture) return;
          shots.put([picture]);
          notify('画像を追加しました。', () => shots.drop(picture));
          close();
        }}
      >
        <label>
          画像のリンク
          <input
            autoFocus
            required
            autoComplete="off"
            value={link}
            onChange={(e) => type(e.target.value)}
          />
          <small>
            Googleドライブ、GitHub、Imgurに置いた画像の、共有リンクを貼り付けてください。Googleドライブでは、先に共有設定を「リンクを知っている全員」にしてください。
          </small>
        </label>
        {link && !picture && (
          <p role="alert">
            このリンクの画像は表示できません。フォルダーやアルバムではなく、画像1枚のリンクを貼り付けてください。
          </p>
        )}
        {picture && (
          <figure className="viewer small">
            <Shown key={picture.link} shot={{ ...picture, own: true }} large />
          </figure>
        )}
        <label>
          説明（任意）
          <input
            maxLength={noteLength}
            autoComplete="off"
            placeholder="例：2階の奥、机の左側に設置"
            value={note}
            onChange={(e) => describe(e.target.value)}
          />
        </label>
        <label>
          出典（引用の場合は必須）
          <input
            maxLength={sourceLength}
            autoComplete="off"
            placeholder="例：https://wikiwiki.jp/eft/…"
            value={source}
            onChange={(e) => credit(e.target.value)}
          />
          <small>
            自分で撮影した画像か、使用を許可された画像を登録してください。ほかの人の画像を引用するときは、元のページのアドレスを入力してください。
          </small>
        </label>
        <p className="note">
          画像はリンク先に置いたままで、このサイトにはリンクだけを保存します。
          {shots.sheet
            ? '共有の一覧に載せる場合は、行をコピーして、スプレッドシートの新しい行に貼り付けてください。'
            : '仲間には、計画の共有リンクかルームで表示されます。'}
        </p>
        <div className="dialog-foot">
          {shots.sheet && (
            <button
              type="button"
              disabled={!picture}
              onClick={() => {
                void copy(rowOf(picture!)).then((done) => {
                  notify(
                    done
                      ? '一覧に貼り付ける行をコピーしました。'
                      : 'コピーできませんでした。',
                  );
                });
                window.open(sheetPage(shots.sheet), '_blank', 'noreferrer');
              }}
            >
              行をコピーして一覧を開く
            </button>
          )}
          <button className="primary" disabled={!picture}>
            追加する
          </button>
        </div>
      </form>
    </Dialog>
  );
}
