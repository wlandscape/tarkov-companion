import { expect, it } from 'vitest';
import { normalize } from '../../src/v2/data/normalize';
import { exitNeeds } from '../../src/v2/data/fixes';
import {
  exitOf,
  groupsOf,
  placesOf,
  stepsAt,
  stopsOf,
} from '../../src/v2/logic/stops';
import { raw } from './answers';

/** The names that the game data uses on 2027-01-02. */
const real = {
  customs: ['DesignStuff_00034_reserve_electric_switcher_lever'],
  reserve: [
    'autoId_00632_EXFIL_reserve_electric_switcher_lever',
    'autoId_00000_D2_LEVER_reserve_electric_switcher_lever',
    '00453_Node_GatesButton',
  ],
  interchange: [
    'DesignStuff_00055_reserve_electric_switcher_lever',
    'DesignStuff_00060_Node_Start_Exfiltration',
    'DesignStuff_00064_urinal (3)',
  ],
  'the-lab': [
    '00409_power',
    '00405_call_button',
    '00410_call_button',
    'autoId_00632_EXFIL_Console',
    '00402_call_button (1)',
    '00403_floor_button (1)',
    '00404_Power',
    '00408_floor_button',
    'autoId_00014_EXFIL_Console_trigger',
    '00415_Pump_button',
    'autoId_00007_EXFIL_Power',
    '00412_floor_button',
  ],
  'end-of-the-line': ['EOL_DesignStuff_00000_Logic'],
};
/** The exits that need a switch, by their names in the data. */
const exits: Record<keyof typeof real, Record<string, string>> = {
  customs: { ex_customs_pmc_zb1013: 'ZB-1013' },
  reserve: { EXFIL_Bunker: 'Bunker Hermetic Door', EXFIL_Bunker_D2: 'D-2' },
  interchange: { ex_interchange_pmc_saferoom: 'Saferoom Exfil' },
  'the-lab': {
    lab_Elevator_Cargo: 'Cargo Elevator',
    lab_Elevator_Main: 'Main Elevator',
    lab_Elevator_Med: 'Medical Block Elevator',
    lab_Hangar_Gate: 'Hangar Gate',
    lab_Parking_Gate: 'Parking Gate',
    lab_Under_Storage_Collector: 'Sewage Conduit',
  },
  'end-of-the-line': { eol_water_exit: 'Flooded Basement' },
};
const at = (x: number, z: number) => ({ x, y: 0, z });
/** One map with its exits on one side and its switches on the other. */
function mapOf(key: keyof typeof real, as: string = key) {
  const data = raw(),
    [first] = Object.values(data.maps.maps);
  Object.assign(first!, {
    normalizedName: as,
    extracts: Object.keys(exits[key]).map((name, i) => ({
      name,
      faction: 'pmc',
      position: at(0, i * 50),
    })),
    switches: real[key].map((name, i) => ({
      name: 'switch_' + name,
      position: at(40, i * 10),
    })),
  });
  Object.assign(data.maps_ja, exits[key]);
  return normalize(data).maps.find((m) => m.key === as)!;
}
const keys = Object.keys(real) as (keyof typeof real)[];

it('lists every exit that is opened from another place', () => {
  const needing = Object.entries(exitNeeds)
    .filter(([, special]) => special.stops?.some(Boolean))
    .map(([name]) => name);
  expect(needing.sort()).toEqual(
    Object.values(exits).flatMap(Object.keys).sort(),
  );
});
it.each(keys)('knows the place and a picture of every step on %s', (key) => {
  const map = mapOf(key);
  expect(map.exits).toHaveLength(Object.keys(exits[key]).length);
  for (const exit of map.exits) {
    const stops = stopsOf(map, exit);
    expect(stops.length, exit.title).toBe(exit.steps!.length);
    for (const stop of stops) {
      expect(stop.spot, exit.title + stop.n).toBeDefined();
      expect(stop.photos, exit.title + stop.n).toBeDefined();
    }
    const places = placesOf(stops, exit);
    expect(places.at(-1)).toBe(exit);
    expect(places.length).toBeGreaterThan(1);
  }
});
it('has the same steps for The Lab in the dark', () => {
  const [lit, dark] = [mapOf('the-lab'), mapOf('the-lab', 'the-lab-dark')];
  const steps = (map: typeof lit) =>
    map.exits.map((e) =>
      stopsOf(map, e).map((s) => [s.text, s.title, s.photos!.files]),
    );
  expect(steps(dark)).toEqual(steps(lit));
});
it('has no steps for an exit that needs nothing elsewhere', () => {
  const map = mapOf('customs');
  expect(stopsOf(map, undefined)).toEqual([]);
  expect(stopsOf(map, { ...map.exits[0]!, stops: undefined })).toEqual([]);
});
it('keeps a step whose switch has gone from the data, without its place', () => {
  const map = { ...mapOf('customs'), levers: [] },
    exit = map.exits[0]!,
    stops = stopsOf(map, exit);
  expect(stops.map((s) => !!s.spot)).toEqual([false, true]);
  expect(placesOf(stops, exit)).toEqual([exit]);
});
it('puts one mark where the switch is beside the exit', () => {
  const map = mapOf('reserve'),
    exit = exitOf(map, 'D-2')!,
    button = map.levers.find((l) => l.title === 'D-2の扉のボタン')!;
  const near = (x: number, floor = exit.floor) => ({
    ...map,
    levers: map.levers.map((l) =>
      l === button ? { ...l, x: exit.x + x, y: exit.y, floor } : l,
    ),
  });
  expect(stepsAt(stopsOf(near(40), exit))).toBe('3');
  expect(stepsAt(stopsOf(near(2), exit))).toBe('2–3');
  expect(placesOf(stopsOf(near(2), exit), exit)).toHaveLength(2);
  // The floor above is another place, however close it looks on the map.
  expect(stepsAt(stopsOf(near(2, '2F'), exit))).toBe('3');
});
it('shows a picture once for steps that follow each other there', () => {
  const map = mapOf('the-lab');
  for (const exit of map.exits) {
    const stops = stopsOf(map, exit),
      groups = groupsOf(stops);
    expect(groups.flat()).toEqual(stops);
    const first = groups.map((g) => g[0]!.photos!.files[0]![0]);
    expect(first.every((f, i) => f !== first[i + 1])).toBe(true);
  }
});
it('takes the exit of PMCs where a Scav has one of the same name', () => {
  const map = mapOf('customs'),
    pmc = map.exits[0]!,
    scav = { ...pmc, faction: 'scav' as const };
  const title = pmc.title;
  expect(exitOf({ ...map, exits: [scav, pmc] }, title)).toBe(pmc);
  expect(exitOf({ ...map, exits: [scav] }, title)).toBe(scav);
  expect(exitOf(map, 'unknown')).toBeUndefined();
});
