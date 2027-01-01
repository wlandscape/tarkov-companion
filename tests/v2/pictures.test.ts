import { expect, test } from 'vitest';
import { hosted, sheetData, sheetIn } from '../../src/v2/pictures/hosts';
import {
  bundleFor,
  pack,
  picturesIn,
  readSheet,
  rowOf,
  shows,
  subjectIn,
  unpack,
  type Picture,
} from '../../src/v2/pictures/list';

const id = '1AbCdEfGhIjKlMnOpQrStUvWxYz_012345';
const drive = 'https://drive.google.com/file/d/' + id + '/view';

test('reads every kind of link to the same picture alike', () => {
  for (const link of [
    drive + '?usp=sharing',
    ' https://drive.google.com/file/d/' + id + '/edit?usp=drive_link',
    'https://drive.google.com/file/u/1/d/' + id,
    'https://drive.google.com/open?id=' + id,
    'https://drive.google.com/uc?export=view&id=' + id,
    'https://lh3.googleusercontent.com/d/' + id + '=w800',
  ])
    expect(hosted(link)?.page).toBe(drive);
  expect(hosted(drive)?.src).toBe(
    'https://lh3.googleusercontent.com/d/' + id + '=w1600',
  );
  const blob = 'https://github.com/a/b/blob/main/map%20a/x.PNG',
    raw = 'https://raw.githubusercontent.com/a/b/main/map%20a/x.PNG';
  expect(hosted(blob + '?raw=true')).toMatchObject({ src: raw, page: blob });
  // The token of a private file is not passed on.
  expect(hosted(raw + '?token=secret')).toMatchObject({ src: raw, page: blob });
  expect(hosted('https://imgur.com/AbCdEf1')?.src).toBe(
    'https://i.imgur.com/AbCdEf1.jpg',
  );
});

test('refuses what is not a single picture on a known host', () => {
  for (const link of [
    '',
    'x',
    'javascript:alert(1)',
    'data:image/png;base64,AAAA',
    'https://drive.google.com/drive/folders/' + id,
    'https://docs.google.com/spreadsheets/d/' + id + '/edit',
    'https://github.com/a/b',
    'https://github.com/a/b/blob/main/page.html',
    'https://imgur.com/a/AbCdEf1',
    'https://imgur.com/gallery/AbCdEf1',
    'https://drive.google.com.example.com/file/d/' + id,
    'https://example.com/x.png',
  ])
    expect(hosted(link), link).toBeNull();
});

test('files a picture under a task, a place of it, or any other place', () => {
  expect(
    ['Ｓ１２ａ', 's 12', '#1AB2', 'hello', 'S1234'].map(subjectIn),
  ).toEqual(['S12a', 'S12', '#1ab2', '', '']);
  const on = (on: string) => ({ on });
  // The task shows all, a place its own ones and those of the whole task.
  expect(shows('S12', on('S12a'))).toBe(true);
  expect(shows('S12a', on('S12'))).toBe(true);
  expect(shows('S12a', on('S12b'))).toBe(false);
  expect(shows('S1', on('S12'))).toBe(false);
  expect(shows('#1ab', on('#1ab2'))).toBe(false);
});

const picture: Picture = {
  on: 'S12a',
  link: drive,
  note: '2階の奥、"机"の左',
  source: 'https://wikiwiki.jp/eft/',
};

test('reads the list of a spreadsheet with or without titles', () => {
  const row = `"s12a","${drive}?usp=sharing","2階の奥、""机""の左","https://wikiwiki.jp/eft/"`;
  expect(readSheet(row)).toEqual({ pictures: [picture], bad: [] });
  const titled = [
    '"説明","タスク名","番号","画像のリンク","出典"',
    `"2階の奥、""机""の左","Chumming","S12a","${drive}","https://wikiwiki.jp/eft/"`,
    '"","","","",""',
    '"リンクなし","","S13","",""',
    `"番号なし","","","${drive}",""`,
  ].join('\n');
  expect(readSheet(titled)).toEqual({ pictures: [picture], bad: [4, 5] });
  // What the page copies for the sheet can be read back.
  const cells = rowOf(picture)
    .split('\t')
    .map((c) => '"' + c.replaceAll('"', '""') + '"');
  expect(readSheet(cells.join(',')).pictures).toEqual([picture]);
  expect(readSheet('')).toEqual({ pictures: [], bad: [] });
});

test('finds the spreadsheet and its page in a link', () => {
  const base = 'https://docs.google.com/spreadsheets/';
  expect(sheetIn(base + 'd/' + id + '/edit?gid=7#gid=7')).toBe(id + '/7');
  expect(sheetIn(base + 'u/1/d/' + id + '/edit?usp=sharing')).toBe(id + '/0');
  expect(sheetIn(base + 'd/e/2PACX-' + id + '/pubhtml')).toBeNull();
  expect(sheetIn('https://example.com/spreadsheets/d/' + id)).toBeNull();
  expect(sheetData(id + '/7')).toBe(
    base + 'd/' + id + '/gviz/tq?tqx=out:csv&headers=0&gid=7',
  );
});

test('sends pictures in a link that says nothing when it was changed', () => {
  const bundle = { sheet: id + '/0', pictures: [picture] };
  const text = pack(bundle);
  expect(text).toMatch(/^[\w-]+z$/);
  expect(unpack(text)).toEqual(bundle);
  for (const broken of [
    '',
    'z',
    text.slice(4),
    pack({ sheet: '', pictures: [] }),
  ])
    expect(unpack(broken)).toBeNull();
  // Somebody could write a link by hand.
  const bad = { ...picture, link: 'https://example.com/x.png' };
  expect(unpack(pack({ sheet: 'javascript:1', pictures: [bad] }))).toBeNull();
});

test('adds only pictures of the plan, and not more than a message takes', () => {
  const own = Array.from({ length: 30 }, (_, i) => ({
    ...picture,
    on: 'S12' + (i % 2 ? 'a' : 'b'),
    link: drive.replace('012345', String(100000 + i)),
  }));
  const other = { ...picture, on: 'P1' };
  const { bundle, left } = bundleFor({ sheet: '', own: [...own, other] }, [
    'S12',
  ]);
  expect(bundle.pictures.length).toBeGreaterThan(3);
  expect(bundle.pictures.length + left).toBe(30);
  expect(pack(bundle).length).toBeLessThanOrEqual(900);
});

test('keeps what can be read out of saved pictures', () => {
  expect(
    picturesIn([
      picture,
      picture,
      null,
      { on: 'S12a' },
      { ...picture, on: '?' },
    ]),
  ).toEqual([picture]);
});
