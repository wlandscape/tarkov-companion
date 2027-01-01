import { Image } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../context';
import type { Task } from '../types';
import { copy } from '../ui/copy';
import { go } from '../ui/route';
import { filePage } from './seal';
import { Shown, Viewer } from './Shots';
import type { Shot } from './useShots';

/** Pictures of the wiki for a task. Nothing without the password. */
export function WikiShots({ task }: { task: Task }) {
  const { vault } = useApp();
  return vault.has(task.id) && task.wikiEn ? (
    <Found key={task.id} id={task.id} page={task.wikiEn} name={task.name} />
  ) : null;
}

interface PhotoProps {
  file: string;
  name: string;
}
/** Whether the picture can be shown, or will be once the index is read. */
export function useSeen(file: string | undefined) {
  const { vault } = useApp();
  return !!file && (vault.phase === 'load' || vault.has(filePage + file));
}
/** For those without the password: the page of the picture. */
export const WikiLink = ({
  page,
  children,
}: {
  page: string;
  children: string;
}) => (
  <a
    className="pictures"
    href={'https://escapefromtarkov.fandom.com/wiki/' + page}
    target="_blank"
    rel="noreferrer"
  >
    <Image />
    {children}（英語版Wiki）
  </a>
);
/** The picture of a landmark, or the way to it. */
export function PlacePhoto({ file, name }: PhotoProps) {
  return useSeen(file) ? (
    <WikiPhoto file={file} name={name} />
  ) : (
    <WikiLink page={fileAt(file)}>この場所の写真を見る</WikiLink>
  );
}

/** The picture of a place. Its room is kept from the start, so that the
 *  card around it has the same height before and after loading. */
export function WikiPhoto({ file, name }: PhotoProps) {
  const ready = useApp().vault.has(filePage + file),
    page = 'https://escapefromtarkov.fandom.com/wiki/' + fileAt(file);
  return (
    <div className="shots">
      {ready ? <Photo key={file} {...{ file, name, page }} /> : <Waiting />}
      <Credit page={page} name={name} />
    </div>
  );
}
const Waiting = () => (
  <p className="shot-room" role="status">
    写真を読み込んでいます。
  </p>
);
function Photo({ file, name, page }: PhotoProps & { page: string }) {
  const [shots, again] = useLook(filePage + file, page),
    [open, show] = useState(false);
  if (!shots)
    return (
      <div className="shot-room">
        <p role="alert">写真を読み込めませんでした。</p>
        <button type="button" onClick={again}>
          もう一度読み込む
        </button>
      </div>
    );
  if (!shots[0]) return <Waiting />;
  return (
    <>
      <button
        type="button"
        className="shot"
        aria-label="写真を大きく表示する"
        onClick={() => show(true)}
      >
        <Shown shot={shots[0]} />
      </button>
      {open && (
        <Viewer
          shots={shots}
          at={0}
          turn={() => {}}
          name={name}
          close={() => show(false)}
        />
      )}
    </>
  );
}
function Credit({ page, name }: { page: string; name: string }) {
  return (
    <small className="shot-source">
      出典：
      <a href={page} target="_blank" rel="noreferrer">
        英語版Wiki「{name}」
      </a>
      。ゲーム画像の権利はBattlestate Gamesにあります。
    </small>
  );
}
export const fileAt = (file: string) => filePage + encodeURIComponent(file);

const few = 4;
interface Props {
  /** What the pictures are filed under. */
  id: string;
  page: string;
  name: string;
}
/** Opens the pictures of a page. None while loading, null if that failed. */
function useLook(id: string, page: string) {
  const { look } = useApp().vault;
  const [shots, set] = useState<Shot[] | null>([]),
    [turn, retry] = useState(0);
  useEffect(() => {
    let gone = false;
    look(id, page).then(
      (found) => !gone && set(found),
      () => !gone && set(null),
    );
    return () => {
      gone = true;
    };
  }, [look, id, page, turn]);
  const again = () => {
    set([]);
    retry(turn + 1);
  };
  return [shots, again] as const;
}
function Found({ id, page, name }: Props) {
  const [shots, again] = useLook(id, page),
    [open, show] = useState(-1),
    [all, more] = useState(false);
  if (!shots)
    return (
      <div className="shots">
        <p role="alert">Wikiの画像を読み込めませんでした。</p>
        <button type="button" onClick={again}>
          もう一度読み込む
        </button>
      </div>
    );
  if (!shots.length)
    return (
      <p className="note" role="status">
        Wikiの画像を読み込んでいます。
      </p>
    );
  return (
    <div className="shots">
      <ul aria-label="Wikiの画像">
        {(all ? shots : shots.slice(0, few)).map((p, i) => (
          <li key={p.link}>
            <button
              type="button"
              className="shot"
              aria-label={'Wikiの画像を大きく表示する：' + (p.note || i + 1)}
              onClick={() => show(i)}
            >
              <Shown shot={p} />
            </button>
            {p.note && <span>{p.note}</span>}
          </li>
        ))}
      </ul>
      {!all && shots.length > few && (
        <button type="button" onClick={() => more(true)}>
          残り{shots.length - few}枚の画像を表示する
        </button>
      )}
      <Credit page={page} name={name} />
      {shots[open] && (
        <Viewer
          shots={shots}
          at={open}
          turn={show}
          name={name}
          close={() => show(-1)}
        />
      )}
    </div>
  );
}

const said = {
  open: 'Wikiの画像を表示できるようになりました。',
  wrong: 'パスワードが違います。',
  failed:
    '画像を確認できませんでした。接続を確認して、もう一度試してください。',
};

/** Settings: the password for the pictures, and the link that carries it. */
export function WikiPass() {
  const { vault, notify } = useApp();
  const [typed, type] = useState(''),
    [answer, say] = useState(''),
    [busy, wait] = useState(false);
  if (!vault.possible) return null;
  const { pass, phase } = vault;
  return (
    <section id="set-wiki">
      <h2>Wikiの画像（仲間用）</h2>
      <p>
        タスク、隠しスタッシュ、目印の詳細に、英語版Wikiの画像を表示します。画像は暗号化してあり、パスワードを知っている人だけが見られます。
      </p>
      {phase === 'open' ? (
        <>
          <p role="status">
            タスク{vault.tasks}件の画像と、隠しスタッシュ{vault.stashes}
            枚、目印{vault.sights}枚の写真を表示できます。
          </p>
          <div className="row">
            <button
              type="button"
              onClick={() =>
                void copy(
                  location.origin +
                    location.pathname +
                    '#/pass/' +
                    encodeURIComponent(pass),
                ).then((done) =>
                  notify(
                    done
                      ? '仲間に送るリンクをコピーしました。'
                      : 'コピーできませんでした。ブラウザの設定で、クリップボードへの書き込みを許可してください。',
                  ),
                )
              }
            >
              仲間に送るリンクをコピーする
            </button>
            <button
              type="button"
              className="quiet"
              onClick={() => {
                vault.keep('');
                notify('Wikiの画像を非表示にしました。', () =>
                  vault.keep(pass),
                );
              }}
            >
              表示をやめる
            </button>
          </div>
          <p className="note">
            リンクを開いた人は、パスワードを入力しなくても画像を見られます。一緒にプレイする仲間だけに送ってください。
          </p>
        </>
      ) : phase === 'load' ? (
        <p role="status">画像を確認しています。</p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            wait(true);
            void vault.enter(typed).then((phase) => {
              wait(false);
              say(phase === 'open' ? '' : said[phase]);
              if (phase === 'open') {
                type('');
                notify(said.open);
              }
            });
          }}
        >
          {phase === 'wrong' && (
            <p role="alert">
              保存されているパスワードでは開けません。画像が更新された可能性があります。新しいリンクかパスワードを仲間から受け取ってください。
            </p>
          )}
          {phase === 'failed' && (
            <div className="row">
              <p role="alert">{said.failed}</p>
              <button type="button" onClick={vault.again}>
                もう一度読み込む
              </button>
            </div>
          )}
          <label>
            パスワード
            <input
              required
              autoComplete="off"
              spellCheck={false}
              value={typed}
              onChange={(e) => {
                type(e.target.value);
                say('');
              }}
            />
          </label>
          {answer && <p role="alert">{answer}</p>}
          <div className="row">
            <button disabled={!typed.trim() || busy}>画像を表示する</button>
          </div>
        </form>
      )}
    </section>
  );
}

/** Opens the link from a friend. The password leaves the address at once. */
export function TakePass({ part }: { part: string }) {
  const { vault, notify } = useApp();
  const { possible, enter } = vault;
  const taken = useRef(false);
  useEffect(() => {
    if (taken.current) return;
    taken.current = true;
    go('raid', true);
    if (!possible) notify('このサイトには、Wikiの画像がありません。');
    else
      void enter(part).then((phase) =>
        notify(
          phase === 'wrong'
            ? 'リンクのパスワードが違います。新しいリンクを仲間から受け取ってください。'
            : said[phase],
        ),
      );
  }, [part, possible, enter, notify]);
  return null;
}
