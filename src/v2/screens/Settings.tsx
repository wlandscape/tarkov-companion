import { ExternalLink } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Members } from '../../features/auth/Access';
import { sheets } from '../../features/map/atlas';
import { paintMap } from '../../features/map/world';
import { backup, restore, type Kind } from '../../repositories/book';
import { cache } from '../../repositories/cache';
import { blank, floors, type Book } from '../../types/raid';
import { oneFactory } from '../data/factory';
import { useApp } from '../context';
import { stillShared } from '../data/store';
import { replaceAll } from '../logic/progress';
import { pictureKey } from '../map/image';
import { WikiPass } from '../pictures/WikiShots';
import { ShotList } from '../pictures/ShotList';
import { noPlans } from '../data/usePrefs';
import { Dialog } from '../ui/parts';
import { Profile } from '../ui/Profile';
import { Tracker } from './Tracker';

const kindNames: Record<Kind, string> = {
  all: 'すべて',
  progress: 'タスクの進捗',
  pins: 'ピン',
  routes: 'ルート',
};
const count = (b: Book) => {
  const p = Object.values(b.progress);
  return (
    '完了' +
    p.filter((x) => x.status === 'done').length +
    '件、受注中' +
    p.filter((x) => x.status === 'active').length +
    '件、レイドに追加' +
    p.filter((x) => x.chosen).length +
    '件、ピン' +
    b.pins.length +
    '個、ルート' +
    b.routes.length +
    '本'
  );
};

export function Settings({ part }: { part: string }) {
  const app = useApp();
  const { data, catalog, mode, runtime, account } = app;
  const page = useRef<HTMLElement>(null);
  useEffect(() => {
    if (part)
      page.current
        ?.querySelector('#set-' + CSS.escape(part))
        ?.scrollIntoView?.({ block: 'start' });
  }, [part]);
  const connection = 'connection' in runtime ? runtime.connection : null;
  return (
    <section className="page" ref={page}>
      <h1>設定</h1>
      <section id="set-profile">
        <h2>プレイヤー情報（{mode === 'pve' ? 'PvE' : 'PvP'}）</h2>
        <p className="note">
          受注可能なタスクを見分けるために使います。入力した内容はこのブラウザだけに保存され、ほかの人の画面には影響しません。入力しなくても、すべてのタスクを利用できます。
        </p>
        <Profile />
      </section>
      <section id="set-data">
        <h2>ゲームデータ</h2>
        <p>
          {catalog.updated
            ? new Date(catalog.updated).toLocaleString('ja-JP') +
              'に取得しました。タスク' +
              catalog.tasks.length +
              '件、マップ' +
              catalog.maps.length +
              '種類。'
            : 'まだ取得していません。'}
        </p>
        <button
          type="button"
          disabled={data.phase !== 'idle'}
          onClick={async () => {
            if (await data.refresh())
              app.notify('ゲームデータを更新しました。');
          }}
        >
          {data.phase === 'load'
            ? '取得中 ' + data.done + '/' + data.total
            : '最新のデータに更新する'}
        </button>
        {data.error && <p role="alert">{data.error}</p>}
        <p className="note">
          ゲームのアップデートやワイプの後に更新してください。通信量は約2MBです。一度開いたサイトは、通信できないときも開けます。
        </p>
      </section>
      <Tracker />
      <WikiPass />
      <ShotList />
      <MapImages />
      <Records />
      <section>
        <h2>現行バージョン</h2>
        <p>
          このページは試作中の新バージョンです。現行バージョンの画面と記録には影響しません。
          {account
            ? 'ルームの記録は、両方のバージョンで共通です。'
            : '試験中はログイン機能がなく、記録はこのブラウザだけに保存されます。' +
              (app.room.possible
                ? '仲間とは、「仲間」のルームか、レイドの「タスク」タブの「仲間に共有する」で計画を共有できます。'
                : '仲間には、レイドの「タスク」タブの「仲間に共有する」で計画のリンクを送れます。自動で同期したい場合は、現行バージョンを使ってください。')}
        </p>
        <div className="row">
          <a className="button" href="../">
            現行バージョンを開く
          </a>
          {!app.remote && <CopyCurrent />}
        </div>
      </section>
      {account && connection && (
        <section>
          <h2>アカウント</h2>
          <button
            type="button"
            onClick={async () => {
              if (!(await app.store.leave())) {
                app.notify(stillShared);
                return;
              }
              const { error } = await connection.client.auth.signOut({
                scope: 'local',
              });
              if (error)
                app.notify(
                  'ログアウトできませんでした。ページを再読み込みしてください。',
                );
            }}
          >
            ログアウト
          </button>
          {account.admin && (
            <details className="members">
              <summary>利用者の承認（管理者）</summary>
              <Members connection={connection} />
            </details>
          )}
        </section>
      )}
      <section>
        <h2>データの出典</h2>
        <p>
          マップの座標とタスクは、Tarkov.devの公開データを使用しています。受注条件はwikiwiki.jp、鍵と脱出条件は英語版Wikiの記載と照合し、誤りを修正しています。
        </p>
        <p>
          地図画像は、Shebukaほかが制作したtarkov-dev-svg-mapsをCC BY-NC-SA
          4.0に従って使用しています。営利目的では使用できません。階を切り替えるために一部を非表示にし、色を調整しています。全階の展開表示と建物の詳細図は、この地図を階ごとに並べて番号を付けたもの、場所の図は、切り抜いて印を付けたもので、どちらも同じライセンスです。号室などの番号は、英語版WikiにあるRE3MRほかの地図で確認しました。
        </p>
        <p>
          文字には、IBM Plex Sans JP（SIL Open Font License
          1.1）を使用しています。
        </p>
        <p className="note">
          非公式のツールであり、Battlestate
          Gamesとは関係ありません。ゲームの画面、通信、メモリは読み取りません。現在地は、手動で指定したときだけ記録します。
        </p>
        <p className="sources">
          <a href="https://wikiwiki.jp/eft/" target="_blank" rel="noreferrer">
            wikiwiki.jp/eft
            <ExternalLink />
          </a>
          <a
            href="https://escapefromtarkov.fandom.com/"
            target="_blank"
            rel="noreferrer"
          >
            英語版Wiki
            <ExternalLink />
          </a>
          <a href="https://tarkov.dev/" target="_blank" rel="noreferrer">
            Tarkov.dev
            <ExternalLink />
          </a>
          <a
            href="https://github.com/the-hideout/tarkov-dev-svg-maps"
            target="_blank"
            rel="noreferrer"
          >
            tarkov-dev-svg-maps
            <ExternalLink />
          </a>
          <a
            href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.ja"
            target="_blank"
            rel="noreferrer"
          >
            CC BY-NC-SA 4.0
            <ExternalLink />
          </a>
          {import.meta.env.PROD && (
            <a
              href="./THIRD_PARTY_LICENSES.md"
              target="_blank"
              rel="noreferrer"
            >
              ライセンス
            </a>
          )}
        </p>
      </section>
    </section>
  );
}

function CopyCurrent() {
  const { store, book, notify } = useApp();
  const [asking, ask] = useState(false);
  const [available] = useState(() => {
    try {
      return store.currentBook() !== null;
    } catch {
      return false;
    }
  });
  // Copying nothing would only empty the records of this version.
  if (!available) return null;
  return (
    <>
      <button type="button" onClick={() => ask(true)}>
        現行バージョンの記録を取り込み直す
      </button>
      {asking && (
        <Dialog title="記録を取り込み直しますか？" close={() => ask(false)}>
          <p>
            新バージョンにある次の記録を、現行バージョンの内容に置き換えます。
            <br />
            {count(book)}
          </p>
          <div className="dialog-foot">
            <button type="button" onClick={() => ask(false)}>
              やめる
            </button>
            <button
              type="button"
              className="primary"
              onClick={() => {
                if (store.copyCurrent()) {
                  const back = replaceAll(store.get().book, book);
                  notify('現行バージョンの記録を取り込みました。', () =>
                    store.change(back),
                  );
                }
                ask(false);
              }}
            >
              取り込む
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}

function Records() {
  const { book, state, mode, change, remote, prefs, setPrefs, notify } =
    useApp();
  const [next, offer] = useState<{
      kind: Kind;
      raw: string;
      seen: Book;
      book: Book;
    } | null>(null),
    [error, fail] = useState(''),
    [clearing, clear] = useState<Book | null>(null);
  const save = (kind: Kind) => {
    const url = URL.createObjectURL(
        new Blob([backup(book, mode, kind)], { type: 'application/json' }),
      ),
      link = document.createElement('a');
    link.href = url;
    link.download = 'companion-' + mode + '-' + kind + '.json';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  return (
    <section id="set-records">
      <h2>記録の書き出しと復元</h2>
      <p>{count(book)}</p>
      {!remote && (
        <p className="note">
          進捗、ピン、ルート、持ち物、プレイヤー情報、読み込んだ画像は、このブラウザだけに保存されます。同じブラウザを使う人には表示されます。閲覧データを削除すると一緒に消えるため、残したい記録は書き出してください。
        </p>
      )}
      <div className="row">
        {(Object.keys(kindNames) as Kind[]).map((k) => (
          <button type="button" key={k} onClick={() => save(k)}>
            {kindNames[k]}を書き出す
          </button>
        ))}
      </div>
      <label>
        書き出したファイルから復元する
        <input
          type="file"
          accept="application/json,.json"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            fail('');
            try {
              if (file.size > 8e6) throw Error('size');
              const raw = await file.text();
              offer({
                raw,
                seen: book,
                book: oneFactory(restore(raw, book, mode)),
                kind: (JSON.parse(raw) as { kind: Kind }).kind,
              });
            } catch {
              fail(
                'ファイルを読み込めません。このサイトの同じゲームモードで書き出したファイルを選択してください。',
              );
            }
          }}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      {next && (
        <Dialog title="記録を復元しますか？" close={() => offer(null)}>
          <p>「{kindNames[next.kind]}」をファイルの内容に置き換えます。</p>
          <dl className="facts">
            <div>
              <dt>現在</dt>
              <dd>{count(next.seen)}</dd>
            </div>
            <div>
              <dt>復元後</dt>
              <dd>{count(next.book)}</dd>
            </div>
          </dl>
          <div className="dialog-foot">
            <button type="button" onClick={() => offer(null)}>
              やめる
            </button>
            <button
              type="button"
              className="primary"
              onClick={() => {
                const { kind, raw, seen } = next;
                // One part goes on top of the newest records, so whatever
                // was saved while this question was open stays. Records that
                // cannot be read are only ever replaced.
                if (kind === 'all' || !state.ready)
                  change(
                    replaceAll(seen, next.book),
                    '記録を復元しました。',
                    replaceAll(next.book, seen),
                  );
                else
                  change(
                    (b) => restore(raw, b, mode),
                    '記録を復元しました。',
                    (b) => ({ ...b, [kind]: book[kind] }),
                  );
                offer(null);
              }}
            >
              復元する
            </button>
          </div>
        </Dialog>
      )}
      <p className="note">
        ワイプ後に最初から記録し直すときは、現在の記録をすべて削除してください。
      </p>
      <div>
        <button type="button" className="danger" onClick={() => clear(book)}>
          記録をすべて削除する
        </button>
      </div>
      {clearing && (
        <Dialog title="記録をすべて削除しますか？" close={() => clear(null)}>
          <p>
            {remote ? '「' + remote.room.name + '」' : 'このブラウザ'}の
            {mode === 'pve' ? 'PvE' : 'PvP'}
            の記録をすべて削除します。先に書き出しておくと、あとから復元できます。
            <br />
            {count(clearing)}
          </p>
          <p className="note">
            追加した地点、持っている鍵、選んだ脱出地点、仲間から受け取ったタスクも削除します。これらは書き出したファイルに含まれません。プレイヤー情報と表示の設定は残ります。
          </p>
          <div className="dialog-foot">
            <button type="button" onClick={() => save('all')}>
              先に書き出す
            </button>
            <button
              type="button"
              className="danger"
              onClick={() => {
                const before = Object.fromEntries(
                  Object.keys(noPlans).map((k) => [
                    k,
                    prefs[k as keyof typeof noPlans],
                  ]),
                );
                if (change(replaceAll(clearing, blank()))) {
                  setPrefs(noPlans);
                  notify('記録をすべて削除しました。', () => {
                    change(replaceAll(blank(), clearing));
                    setPrefs(before);
                  });
                }
                clear(null);
              }}
            >
              削除する
            </button>
          </div>
        </Dialog>
      )}
    </section>
  );
}

function MapImages() {
  const { pictures, catalog, map, notify, setPrefs } = useApp();
  const { images, busy, message, store } = pictures;
  const [clearing, clear] = useState(false),
    [mapId, pick] = useState(map?.id ?? ''),
    [floor, level] = useState('1F'),
    [error, fail] = useState('');
  const target = catalog.maps.find((m) => m.id === mapId) ?? map;
  const names = sheets.filter((s) => images[s.key]).map((s) => s.name);
  return (
    <section id="set-maps">
      <h2>地図画像</h2>
      <p>
        ほとんどのマップには地図画像を用意しています。The
        Labyrinth、Icebreakerには使用できる画像がないため、点で表示します。使用許諾のある画像をお持ちの場合は、読み込んで背景に設定できます。画像はこのブラウザだけに保存され、外部には送信されません。
      </p>
      <label>
        対応している地図画像をまとめて読み込む
        <input
          type="file"
          multiple
          accept="image/jpeg,image/webp"
          disabled={busy}
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = '';
            if (files.length) void store(files);
          }}
        />
      </label>
      {message && (
        <p role="status">
          {message.replace(
            '対象外の画像は左側の「この階の画像を設定」で個別に調整できます。',
            '対応していない画像は、下の「ほかの画像を使う」から設定できます。',
          )}
        </p>
      )}
      {names.length > 0 && (
        <>
          <p className="note">
            読み込み済み：{names.join('、')}。現行バージョンと共用です。
          </p>
          <button type="button" disabled={busy} onClick={() => clear(true)}>
            読み込んだ画像を削除する
          </button>
        </>
      )}
      {clearing && (
        <Dialog title="地図画像を削除しますか？" close={() => clear(false)}>
          <p>
            {names.length}{' '}
            枚の画像をこのブラウザから削除します。現行バージョンでも使えなくなります。元のファイルは残ります。
          </p>
          <div className="dialog-foot">
            <button type="button" onClick={() => clear(false)}>
              やめる
            </button>
            <button
              type="button"
              className="danger"
              onClick={() => {
                void store(null);
                clear(false);
              }}
            >
              削除する
            </button>
          </div>
        </Dialog>
      )}
      <details>
        <summary>ほかの画像を使う</summary>
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!target) return;
            const f = new FormData(e.currentTarget);
            fail('');
            try {
              const blob = await paintMap(f.get('file') as File, {
                x: Number(f.get('x')),
                z: Number(f.get('z')),
                scale: Number(f.get('scale')),
                degrees: Number(f.get('angle')),
              });
              await cache(pictureKey(target, floor), blob);
              setPrefs((now) => ({
                customMaps: [
                  ...now.customMaps.filter((id) => id !== target.id),
                  target.id,
                ],
                mapId: target.id,
                floor,
              }));
              notify(target.name + 'の' + floor + 'に画像を設定しました。');
            } catch {
              fail(
                '画像を変換できません。25MB以下のPNG、JPEG、WebPを選択してください。',
              );
            }
          }}
        >
          <div className="fields">
            <label>
              マップ
              <select value={mapId} onChange={(e) => pick(e.target.value)}>
                {catalog.maps.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              階
              <select value={floor} onChange={(e) => level(e.target.value)}>
                {floors.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </label>
          </div>
          <label>
            画像
            <input
              name="file"
              type="file"
              required
              accept="image/png,image/webp,image/jpeg"
            />
          </label>
          <div className="fields">
            {(
              [
                ['x', '画像中心のX座標', 0],
                ['z', '画像中心のZ座標', 0],
                ['scale', '1pxあたりの長さ（m）', 1],
                ['angle', '時計回りの角度（°）', 0],
              ] as const
            ).map(([name, text, value]) => (
              <label key={name}>
                {text}
                <input
                  name={name}
                  type="number"
                  step="any"
                  min={name === 'scale' ? 0.0001 : undefined}
                  required
                  defaultValue={value}
                />
              </label>
            ))}
          </div>
          {error && <p role="alert">{error}</p>}
          <div className="row">
            <button>この階に設定する</button>
            <button
              type="button"
              onClick={async () => {
                if (!target) return;
                const key = pictureKey(target, floor);
                try {
                  const old = await cache<Blob>(key);
                  if (!old) {
                    notify('この階に設定した画像はありません。');
                    return;
                  }
                  await cache(key, null);
                  setPrefs((now) => ({
                    customMaps: now.customMaps.filter((x) => x !== target.id),
                  }));
                  notify(target.name + 'の' + floor + 'の画像を解除しました。');
                } catch {
                  fail('画像を解除できませんでした。');
                }
              }}
            >
              この階の画像を解除する
            </button>
          </div>
        </form>
      </details>
    </section>
  );
}
