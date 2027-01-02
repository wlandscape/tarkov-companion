import exits from './exit-pictures.json';
import { keyPage } from './keyFacts';
import keys from './key-pictures.json';
import scenes from './scene-pictures.json';
import switches from './switch-pictures.json';

/** Pictures of one place in the English wiki. */
export interface Photos {
  /** The one that tells the most at a glance comes first. */
  files: (readonly [file: string, note: string])[];
  /** Where the wiki shows them. */
  page: string;
  /** Not all of them show the chosen door. */
  mixed?: boolean;
  /** A person or a sign, of which nothing may be cut off. */
  whole?: boolean;
}
/** For each key the way to its doors, then what is behind them. */
const byKey: Record<string, string[][]> = keys,
  /** By map, then by exit or way to another map. */
  byExit: Record<string, Record<string, string[]>> = exits,
  /** By map, then by title. The part of the wiki that shows them comes first,
   *  and is empty beside the exits. */
  bySwitch: Record<string, Record<string, string[]>> = switches,
  /** Places to search, enemies, dangers and blocked ways, by the kind and the
   *  name. Each file has a note of its own. */
  byScene: Record<string, string[][]> = scenes;
const wiki = 'https://escapefromtarkov.fandom.com/wiki/';

const fileLink = (file: string) => wiki + 'File:' + encodeURIComponent(file);
export function keyPhotos(id: string, doorCount: number): Photos | undefined {
  const [doors = [], inside = []] = byKey[id] ?? [],
    [first] = [...doors.slice(-1), ...inside];
  if (!first) return undefined;
  // The wiki leads from the outside to the door.
  return {
    files: [
      ...[...doors.slice(-1), ...doors.slice(0, -1)].map(
        (file) => [file, '扉の場所'] as const,
      ),
      ...inside.map((file) => [file, '扉の先'] as const),
    ],
    page: keyPage(id) ?? fileLink(first),
    mixed: doorCount > 1,
  };
}

const notes: Record<string, string> = {
  ...Object.fromEntries(
    Object.values(bySwitch).flatMap((m) =>
      Object.values(m).flatMap(([, ...files]) =>
        files.map((file) => [file, 'スイッチの場所']),
      ),
    ),
  ),
  'D2 Switch.png': '電源のレバーと、扉のボタン（右上）',
  'PowerStationSwitchOn.png': '電源が入ると、緑のランプがつきます',
  'SaferoomDoorButton.png': '扉の内側にあるボタン',
  'Lightkeeper Area Door.png': '灯台の中の扉と、その横のスイッチ',
  'Object-14 lever.png': 'Object-14のコンテナを開けるレバー',
  ...Object.fromEntries(
    ['MainElevator', 'ElevatorOfTheMedicaBlock', 'CargoElevator'].map(
      (name) => ['Labs' + name + 'Extract.png', 'エレベーターの扉'],
    ),
  ),
  'DontBelieveYourEyesSwitch.png': 'スイッチがある電気室の入口',
  'Valve handwheel attach.png': 'バルブハンドルを付ける場所',
  ...Object.fromEntries(
    Object.values(bySwitch['the-labyrinth']!).flatMap(([, file]) =>
      file!.includes('Chamber') ? [[file!, '罠がある部屋']] : [],
    ),
  ),
  'ShorelineIMIntercomButton.png': 'カードキーをかざすインターホン',
};
const noteOf = (file: string) =>
  notes[file] ?? (/Signal(Area|Zone)/.test(file) ? 'フレアを撃つ場所' : '');
interface Where {
  key: string;
  name: string;
}
const pageOf = (map: Where) =>
  wiki +
  // The name of a map can end with the levels that it is for.
  encodeURIComponent(
    map.name
      .split(/（|\(dark/)[0]!
      .trim()
      .replace(/ /g, '_'),
  ) +
  '#Extractions';
/** The Lab looks the same in the dark, apart from the light. */
const lit = (key: string) => key.replace(/-dark$/, '');
/** An exit or a way to another map. Two of the same name are told apart by a
 *  number. */
export function exitPhotos(
  map: Where,
  title: string,
  turn = 1,
): Photos | undefined {
  const files = byExit[lit(map.key)]?.[title + (turn > 1 ? '/' + turn : '')];
  return (
    files && {
      files: files.map((file) => [file, noteOf(file)] as const),
      page: pageOf(map),
    }
  );
}
export function switchPhotos(map: Where, title: string): Photos | undefined {
  const [page, ...files] = bySwitch[lit(map.key)]?.[title] ?? [];
  return files.length
    ? {
        files: files.map((file) => [file, noteOf(file)] as const),
        page: page ? wiki + page : pageOf(map),
      }
    : undefined;
}
/** By the id of the thing, such as "loot/OLI". Some hold for one map only. */
export function scenePhotos(id: string, map = ''): Photos | undefined {
  const rows = byScene[id + '/' + lit(map)] ?? byScene[id];
  return (
    rows && {
      files: rows.map(([file, note]) => [file!, note!] as const),
      page: fileLink(rows[0]![0]!),
      whole: /^(foe|hazard)/.test(id),
    }
  );
}

export const keyFiles = Object.values(byKey).map((sets) => sets.flat());
export const exitFiles = Object.values(byExit).flatMap((m) => Object.values(m));
export const switchFiles = Object.values(bySwitch).flatMap((m) =>
  Object.values(m).map(([, ...files]) => files),
);
export const sceneFiles = Object.values(byScene).map((rows) =>
  rows.map(([file]) => file!),
);
