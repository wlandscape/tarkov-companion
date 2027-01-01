import { z } from 'zod';
import { shortId } from '../logic/team';
import { hosted, isSheet } from './hosts';

/**
 * What a picture shows, in the same few letters for everybody: the code of a
 * task or of one of its places (S12, S12a), or the short id of a place (#1x2y).
 */
export function subjectIn(text: string) {
  const plain = text.normalize('NFKC').trim();
  const [, letter, number, place] =
    /^([a-z])[\s-]?(\d{1,3})([a-z]{0,2})$/i.exec(plain) ?? [];
  if (letter) return letter.toUpperCase() + number + place!.toLowerCase();
  return /^#[0-9a-z]{1,7}$/i.test(plain) ? plain.toLowerCase() : '';
}
export const placeSubject = (id: string) => '#' + shortId(id);
export const exitSubject = (map: string, title: string) =>
  placeSubject('exit/' + map + '/' + title);
/** The task of S12a is S12. */
const whole = (on: string) => /^[A-Z]\d+/.exec(on)?.[0] ?? on;
/** A task shows the pictures of all its places. A place shows its own ones
 *  and those of the whole task. */
export const shows = (on: string, picture: { on: string }) =>
  picture.on === on || whole(picture.on) === on || picture.on === whole(on);

export const noteLength = 60,
  sourceLength = 200;
const line = (max: number) =>
  z
    .string()
    .transform((s) =>
      [...s.replace(/[\p{C}\s]+/gu, ' ').trim()].slice(0, max).join(''),
    );
export const pictureSchema = z.object({
  on: z.string().max(20).transform(subjectIn).pipe(z.string().min(1)),
  /** The page with the picture. */
  link: z
    .string()
    .max(1000)
    .transform((s) => hosted(s)?.page ?? '')
    .pipe(z.string().min(1)),
  note: line(noteLength).default(''),
  /** Where it was taken from, if somebody else made it. */
  source: line(sourceLength).default(''),
});
export type Picture = z.infer<typeof pictureSchema>;

/** Keeps what can be read, and each picture once. */
export function picturesIn(all: unknown[], most = 500): Picture[] {
  const found = new Map<string, Picture>();
  for (const one of all) {
    const read = pictureSchema.safeParse(one);
    if (read.success) found.set(read.data.on + ' ' + read.data.link, read.data);
  }
  return [...found.values()].slice(0, most);
}

/** A list in something that was saved or sent. Nothing is wrong without it. */
export const listSchema = (most?: number) =>
  z
    .array(z.unknown())
    .catch([])
    .default([])
    .transform((all) => picturesIn(all, most));

// Links go through chats that cut long messages, so the hosts become a letter.
const short: [string, string][] = [
  ['d:', 'https://drive.google.com/file/d/'],
  ['g:', 'https://github.com/'],
  ['i:', 'https://i.imgur.com/'],
];
const swap = (link: string, from: 0 | 1) => {
  const pair = short.find((p) => link.startsWith(p[from]));
  return pair ? pair[1 - from] + link.slice(pair[from].length) : link;
};
export interface Bundle {
  /** The list in the cloud, or nothing. */
  sheet: string;
  pictures: Picture[];
}
/** Pictures as a part of a link. */
export function pack({ sheet, pictures }: Bundle) {
  const text = JSON.stringify([
    sheet,
    ...pictures.map((p) => [p.on, swap(p.link, 1), p.note, p.source]),
  ]);
  const bytes = new TextEncoder().encode(text);
  return (
    btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''))
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      // Chats cut signs off the end of a link, but no letters.
      .replace(/=*$/, 'z')
  );
}
export function unpack(text: string): Bundle | null {
  try {
    const plain = atob(
      text.replace(/z$/, '').replaceAll('-', '+').replaceAll('_', '/'),
    );
    const [sheet, ...rows] = JSON.parse(
      new TextDecoder().decode(Uint8Array.from(plain, (c) => c.charCodeAt(0))),
    ) as unknown[];
    const bundle = {
      sheet: typeof sheet === 'string' && isSheet(sheet) ? sheet : '',
      pictures: picturesIn(
        (rows as string[][]).map(([on, link, note, source]) => ({
          on,
          link: swap(String(link), 0),
          note,
          source,
        })),
      ),
    };
    return bundle.sheet || bundle.pictures.length ? bundle : null;
  } catch {
    return null;
  }
}

/** What goes along with a plan: the own pictures of what is in it, as many as
 *  a message can take, and the list that the group uses. */
export function bundleFor(
  { sheet, own }: { sheet: string; own: Picture[] },
  subjects: string[],
) {
  const fitting = own.filter((p) => subjects.some((on) => shows(on, p)));
  const bundle: Bundle = { sheet, pictures: [] };
  for (const { on, link, note, source } of fitting) {
    const more = [...bundle.pictures, { on, link, note, source }];
    if (pack({ sheet, pictures: more }).length > 900) break;
    bundle.pictures = more;
  }
  return { bundle, left: fitting.length - bundle.pictures.length };
}

function cellsOf(csv: string) {
  const rows: string[][] = [[]];
  // A cell in quotes, where two quotes stand for one, or a plain cell.
  for (const [, quoted, plain, end] of csv.matchAll(
    /(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r?\n|$)/g,
  )) {
    rows.at(-1)!.push(quoted?.replaceAll('""', '"') ?? plain ?? '');
    if (end === '') break;
    if (end !== ',') rows.push([]);
  }
  return rows;
}
const columns: [keyof Picture, RegExp, number][] = [
  ['on', /番号/, 0],
  ['link', /リンク|url/i, 1],
  ['note', /説明/, 2],
  ['source', /出典/, 3],
];
/**
 * Reads the list out of a spreadsheet, one picture in each row. Without titles
 * the columns are: code, link, note, source.
 */
export function readSheet(csv: string) {
  const rows = cellsOf(csv),
    titled = !rows[0]!.some((c) => hosted(c));
  const at = Object.fromEntries(
    columns.map(([name, title, usual]) => {
      const i = titled ? rows[0]!.findIndex((c) => title.test(c)) : -1;
      return [name, i < 0 ? usual : i];
    }),
  ) as Record<keyof Picture, number>;
  const pictures: Picture[] = [],
    /** Numbers of the rows that say something, but nothing useful. */
    bad: number[] = [];
  rows.forEach((row, i) => {
    if ((titled && !i) || row.every((c) => !c.trim())) return;
    const read = pictureSchema.safeParse(
      Object.fromEntries(columns.map(([name]) => [name, row[at[name]] ?? ''])),
    );
    if (read.success) pictures.push(read.data);
    else bad.push(i + 1);
  });
  return { pictures: picturesIn(pictures), bad };
}
/** The same picture as a row to paste into the spreadsheet. */
export const rowOf = (p: Picture) =>
  [p.on, p.link, p.note, p.source].join('\t');
