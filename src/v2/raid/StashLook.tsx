import { Image } from 'lucide-react';
import { stashNames } from '../data/normalize';
import pictures from '../data/stash-pictures.json';
import { useApp } from '../context';
import { filePage } from '../pictures/seal';
import { fileAt, WikiPhoto } from '../pictures/WikiShots';
import type { Stash } from '../types';

const table = pictures as Record<string, (string | number)[][]>;

/** The wiki has a photo of each stash. The closest one within a few metres is
 *  taken, since the numbers shift when the game adds a stash. */
export function photoOf(map: string, { x, y }: { x: number; y: number }) {
  const [near] = (table[map] ?? [])
    .map((row) => ({
      file: String(row[2]),
      away: Math.hypot(Number(row[0]) - x, Number(row[1]) - y),
    }))
    .sort((a, b) => a.away - b.away);
  return near && near.away < 3 ? near.file : undefined;
}

const about = {
  barrel: {
    text: '地面に埋まった樽です。見えるのは、白い縁のある黒っぽい丸いふただけです。',
    size: '3×4',
    page: 'Buried_barrel_cache',
  },
  crate: {
    text: '黄緑色の葉のような覆いをかぶせた木箱です。草むらの中の低い山に見えます。',
    size: '4×4',
    page: 'Ground_cache',
  },
};
/** Grass blades as [x, y, height, lean]. */
const blades = (list: number[][]) =>
  list
    .map(
      ([x, y, h, lean]) =>
        `M${x! - 2} ${y}Q${x} ${y! - h! / 2} ${x! + lean!} ${y! - h!}Q${x! + 2} ${y! - h! / 2} ${x! + 2} ${y}Z`,
    )
    .join('');
const grass = {
  back: blades([
    [24, 78, 34, -8],
    [36, 74, 28, 6],
    [58, 66, 30, -4],
    [186, 66, 32, 8],
    [204, 74, 36, -5],
    [220, 82, 28, 9],
  ]),
  front: blades([
    [18, 118, 30, 6],
    [46, 124, 40, -7],
    [70, 122, 30, 8],
    [88, 126, 24, -5],
    [150, 126, 30, 6],
    [172, 122, 42, -8],
    [198, 124, 34, 9],
    [224, 118, 28, -6],
  ]),
};

/** Leaves in rows over the mound, as [x, y, turn]. */
const leaves = Array.from({ length: 84 }, (_, i) => {
  const row = i % 7,
    along = Math.floor(i / 7) - 5.5,
    half = 34 + row * 7;
  return [
    121 + (along / 5.5) * half + (row % 2) * 4,
    50 + row * 8 + (along / 5.5) ** 2 * (15 - row * 2),
    (i * 47) % 150,
  ] as const;
});

function Barrel() {
  return (
    <>
      <ellipse cx="122" cy="88" rx="50" ry="21" fill="#2a241b" />
      <ellipse cx="122" cy="85" rx="47" ry="19" fill="#d9dcd6" />
      <ellipse cx="122" cy="82.5" rx="44" ry="17" fill="#33373a" />
      <ellipse cx="122" cy="82.5" rx="36" ry="13.5" fill="#4a5053" />
      <ellipse cx="122" cy="82.5" rx="24" ry="8.5" fill="#33373a" />
      <ellipse cx="122" cy="82" rx="20" ry="7" fill="#50575a" />
    </>
  );
}
function Crate() {
  return (
    <>
      <path
        fill="#4d5a26"
        d="M34 108c6-34 40-62 87-62s81 28 87 62c-28 8-146 8-174 0Z"
      />
      {leaves.map(([x, y, turn], i) => (
        <ellipse
          key={i}
          cx={x}
          cy={y}
          rx="11"
          ry="4"
          fill={['#a8b250', '#bcc465', '#8a963f', '#ccd27c'][i % 4]}
          transform={`rotate(${turn} ${x} ${y})`}
        />
      ))}
    </>
  );
}

/** What a hidden stash looks like, as a drawing made for this site. */
export function StashLook({ map, stash }: { map: string; stash: Stash }) {
  const { kind } = stash,
    { text, size, page } = about[kind],
    photo = photoOf(map, stash),
    { vault } = useApp(),
    shown = !!photo && vault.has(filePage + photo);
  return (
    <>
      {shown && <WikiPhoto file={photo} name={stash.title} />}
      <figure className="stash-look">
        <svg
          viewBox="0 0 240 132"
          role="img"
          aria-label={stashNames[kind] + 'の見た目のイラスト'}
        >
          <rect width="240" height="132" fill="#4a4030" />
          <ellipse cx="121" cy="92" rx="92" ry="34" fill="#3a3226" />
          <path fill="#5f7a35" d={grass.back} />
          {kind === 'barrel' ? <Barrel /> : <Crate />}
          <path fill="#7f9c45" d={grass.front} />
        </svg>
        <figcaption>
          <strong>{stashNames[kind]}</strong>（イラスト）
          <span>{text}</span>
          <span>収納：{size}マス</span>
        </figcaption>
      </figure>
      {/* The picture above has its own link to the page. */}
      {!shown && (
        <a
          className="pictures"
          href={
            'https://escapefromtarkov.fandom.com/wiki/' +
            (photo ? fileAt(photo) : page)
          }
          target="_blank"
          rel="noreferrer"
        >
          <Image />
          {photo ? 'この場所の写真を見る' : '実物の写真を見る'}（英語版Wiki）
        </a>
      )}
    </>
  );
}
