import { Image } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../context';
import type { Photos } from '../data/photos';
import type { Task } from '../types';
import { copy } from '../ui/copy';
import { go } from '../ui/route';
import { filePage } from './seal';
import { Shown, Viewer } from './Shots';
import type { Shot } from './useShots';

export const wiki = 'https://escapefromtarkov.fandom.com/wiki/';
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
/** For those without the password: where the wiki has the picture. */
export const WikiLink = ({
  page,
  children,
}: {
  page: string;
  children: string;
}) => (
  <a className="pictures" href={page} target="_blank" rel="noreferrer">
    <Image />
    {children}（英語版Wiki）
  </a>
);
/** The picture of a landmark, or the way to it. */
export function PlacePhoto({ file, name }: PhotoProps) {
  return useSeen(file) ? (
    <WikiPhoto file={file} name={name} />
  ) : (
    <WikiLink page={wiki + fileAt(file)}>この場所の写真を見る</WikiLink>
  );
}

/** The picture of a place. Its room is kept from the start, so that the
 *  card around it has the same height before and after loading. */
export function WikiPhoto({ file, name }: PhotoProps) {
  const ready = useApp().vault.has(filePage + file),
    page = wiki + fileAt(file);
  return (
    <div className="shots">
      {ready ? <Photo key={file} {...{ file, name, page }} /> : <Waiting />}
      <Credit page={page} name={name} />
    </div>
  );
}
/** One step on the way to an exit: a picture, or the way to it. */
export function StepPhoto({ of, name }: { of: Photos; name: string }) {
  const { vault } = useApp(),
    file = of.files[0]![0];
  return vault.has(filePage + file) ? (
    <Photo key={file} {...{ file, name }} page={of.page} />
  ) : vault.phase === 'load' ? (
    <Waiting />
  ) : (
    <div className="shot-room">
      <WikiLink page={of.page}>写真を見る</WikiLink>
    </div>
  );
}
const thumbs = 4;
/** All pictures of an exit or a key: a large one, and the others in a row below
 *  it. Their room is kept from the start as well. */
export function PhotoSet({ of, name }: { of: Photos; name: string }) {
  const { vault } = useApp(),
    files = of.files.filter(
      ([file]) => vault.phase === 'load' || vault.has(filePage + file),
    );
  if (!files.length)
    return <WikiLink page={of.page}>この場所の写真を見る</WikiLink>;
  return <Album key={files[0]![0]} {...of} {...{ files, name }} />;
}
function Album({ files, name, page, mixed, whole }: Photos & { name: string }) {
  const { phase, look } = useApp().vault;
  const [shots, set] = useState<Shot[] | null>([]),
    [turn, retry] = useState(0),
    [open, show] = useState(-1);
  useEffect(() => {
    if (phase !== 'open') return;
    let gone = false;
    Promise.all(
      files.map(([file, note]) =>
        look(filePage + file, page).then(([shot]) => ({ ...shot!, note })),
      ),
    ).then(
      (found) => !gone && set(found),
      () => !gone && set(null),
    );
    return () => {
      gone = true;
    };
    // The list is made anew with every rendering, with the same files in it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, look, page, turn]);
  const [first, ...rest] = files,
    left = rest.length - thumbs;
  return (
    <div className="shots">
      {!shots ? (
        <div className="shot-room">
          <p role="alert">写真を読み込めませんでした。</p>
          <button
            type="button"
            onClick={() => {
              set([]);
              retry(turn + 1);
            }}
          >
            もう一度読み込む
          </button>
        </div>
      ) : shots[0] ? (
        <button
          type="button"
          className={whole ? 'shot whole' : 'shot'}
          aria-label="写真を大きく表示する"
          onClick={() => show(0)}
        >
          <Shown shot={shots[0]} />
        </button>
      ) : (
        <Waiting />
      )}
      {first![1] && <span className="note">{first![1]}</span>}
      {rest.length > 0 && (
        <ul className="thumbs" aria-label="ほかの写真">
          {rest.slice(0, thumbs).map(([file, note], i) => (
            <li key={file}>
              <button
                type="button"
                className="shot"
                disabled={!shots?.[i + 1]}
                aria-label={
                  `写真${i + 2}を大きく表示する` + (note && '：' + note)
                }
                onClick={() => show(i + 1)}
              >
                {shots?.[i + 1] && <Shown shot={shots[i + 1]!} />}
              </button>
              <span>{note}</span>
            </li>
          ))}
        </ul>
      )}
      {left > 0 && (
        <button
          type="button"
          disabled={!shots?.length}
          onClick={() => show(thumbs + 1)}
        >
          残り{left}枚の写真を見る
        </button>
      )}
      {mixed && (
        <p className="note">
          この鍵で開く扉は複数あります。写真には、ほかの扉も含まれます。
        </p>
      )}
      <Credit page={page} name={name} />
      {shots?.[open] && (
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
        タスク、脱出地点、スイッチ、鍵、漁る場所、敵、隠しスタッシュ、目印などの詳細に、英語版Wikiの画像を表示します。画像は暗号化してあり、パスワードを知っている人だけが見られます。
      </p>
      {phase === 'open' ? (
        <>
          <p role="status">
            タスク{vault.tasks}件、脱出地点と移動地点{vault.exits}か所、スイッチ
            {vault.switches}か所、鍵{vault.keys}本、隠しスタッシュ
            {vault.stashes}か所、目印{vault.sights}枚、漁る場所や敵など
            {vault.scenes}件の写真を表示できます。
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
