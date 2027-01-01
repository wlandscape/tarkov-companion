import exits from './exit-pictures.json';
import { keyPage } from './keyFacts';
import keys from './key-pictures.json';

/** Pictures of one place in the English wiki. */
export interface Photos {
  /** The one that tells the most at a glance comes first. */
  files: (readonly [file: string, note: string])[];
  /** Where the wiki shows them. */
  page: string;
  /** Not all of them show the chosen door. */
  mixed?: boolean;
}
/** For each key the way to its doors, then what is behind them. */
const byKey: Record<string, string[][]> = keys,
  /** By map, then by exit or way to another map. */
  byExit: Record<string, Record<string, string[]>> = exits;

export function keyPhotos(id: string, doorCount: number): Photos | undefined {
  const [doors = [], inside = []] = byKey[id] ?? [],
    page = keyPage(id);
  if (!page || !(doors.length + inside.length)) return undefined;
  // The wiki leads from the outside to the door.
  return {
    files: [
      ...[...doors.slice(-1), ...doors.slice(0, -1)].map(
        (file) => [file, '扉の場所'] as const,
      ),
      ...inside.map((file) => [file, '扉の先'] as const),
    ],
    page,
    mixed: doorCount > 1,
  };
}

/** Pictures of switches by their titles. The wiki has them beside the exits, and
 *  an exit can have more switches than it shows. */
const switches: Record<string, string> = {
  'ZB-1013の電源': 'ZB013 Switch.png',
  'Bunker Hermetic Doorの電源': 'BunkerHermeticDoorExtractTrigger.png',
  // It shows both.
  'D-2の電源': 'D2 Switch.png',
  'D-2の扉のボタン': 'D2 Switch.png',
  貨物エレベーターの電源: 'LabsCargoElevatorExtractTrigger.png',
  メインエレベーターの電源: 'LabsMainElevatorExtractTrigger.png',
  医療区画エレベーターの電源: 'LabsElevatorOfTheMedicaBlockExtractTrigger.png',
  格納庫ゲートのスイッチ: 'LabsHangarGateExtractTrigger.png',
  駐車場ゲートのスイッチ: 'LabsParkingGateExtractTrigger.png',
  下水管の水位のスイッチ: 'LabsSewageConduitExtractTrigger.png',
  'Object 14のコンテナのレバー': 'Object-14 lever.png',
};
const notes: Record<string, string> = {
  ...Object.fromEntries(
    Object.values(switches).map((file) => [file, 'スイッチの場所']),
  ),
  'Object-14 lever.png': 'Object-14のコンテナを開けるレバー',
  'ShorelineIMIntercomButton.png': 'カードキーをかざすインターホン',
};
const noteOf = (file: string) =>
  notes[file] ?? (/Signal(Area|Zone)/.test(file) ? 'フレアを撃つ場所' : '');
interface Where {
  key: string;
  name: string;
}
const pageOf = (map: Where) =>
  'https://escapefromtarkov.fandom.com/wiki/' +
  // The name of a map can end with the levels that it is for.
  encodeURIComponent(map.name.split('（')[0]!.replace(/ /g, '_')) +
  '#Extractions';
/** An exit or a way to another map. Two of the same name are told apart by a
 *  number. */
export function exitPhotos(
  map: Where,
  title: string,
  turn = 1,
): Photos | undefined {
  const files = byExit[map.key]?.[title + (turn > 1 ? '/' + turn : '')];
  return (
    files && {
      files: files.map((file) => [file, noteOf(file)] as const),
      page: pageOf(map),
    }
  );
}
export function switchPhotos(map: Where, title: string): Photos | undefined {
  const file = switches[title];
  return file
    ? { files: [[file, noteOf(file)]], page: pageOf(map) }
    : undefined;
}

export const keyFiles = Object.values(byKey).map((sets) => sets.flat());
export const exitFiles = Object.values(byExit).flatMap((m) => Object.values(m));
