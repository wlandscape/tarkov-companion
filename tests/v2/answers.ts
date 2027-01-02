export const customs = '56f40101d2720b2a4d8b45d6',
  factory = '55f2d3fd4bdc2d5f408b4567',
  reserve = '5704e5fad2720bc05b8b4567',
  prapor = '54cb50c76803fa8b248b4571',
  jaeger = '5c0647fdd443bc2504c2d371',
  fence = '579dc571d53a0658a154fbec';
const collector = '5c51aac186f77432ea65c552',
  introduction = '5d2495a886f77425cd51e403';

const at = (x: number, z: number, y = 0) => ({ x, y, z });
const goal = (id: string, type: string, more: object = {}) => ({
  id,
  type,
  description: id + ' text',
  optional: false,
  count: 1,
  ...more,
});
const task = (id: string, more: object = {}) => ({
  id,
  name: id + ' name',
  wikiLink: 'https://escapefromtarkov.fandom.com/wiki/' + id,
  trader: prapor,
  kappaRequired: false,
  minPlayerLevel: 1,
  factionName: 'Any',
  objectives: [goal(id + '-goal', 'other')],
  ...more,
});
const after = (id: string) => [{ task: id, status: ['complete'] }];
const index = <T extends { id: string }>(rows: T[]) =>
  Object.fromEntries(rows.map((r) => [r.id, r]));

/** A small answer in the shape that json.tarkov.dev returns. */
export const raw = () => ({
  maps: {
    maps: index([
      {
        id: customs,
        name: 'customs Name',
        normalizedName: 'customs',
        coordinateToCardinalRotation: 180,
        raidDuration: 35,
        players: '10-12',
        spawns: [{ position: at(10, 20), zoneName: 'ZoneDormitory' }],
        extracts: [
          { name: 'Crossroads', faction: 'pmc', position: at(-300, -80) },
          { name: 'Old Road', faction: 'scav', position: at(-200, -70) },
        ],
        locks: [{ position: at(5, 5), key: 'key-1' }],
        lootContainers: [
          { position: at(6, 6) },
          {
            position: at(-120, 90),
            lootContainer: '5d6d2bb386f774785b07a77a',
          },
          {
            position: at(670, -48),
            lootContainer: '5d6d2b5486f774785c2ba8ea',
          },
        ],
        bosses: [
          {
            mob: 'bossBully',
            spawnChance: 0.3,
            spawnLocations: [{ positions: [at(50, 50)] }],
          },
        ],
      },
      {
        id: factory,
        name: 'factory Name',
        normalizedName: 'factory',
        coordinateToCardinalRotation: 90,
        raidDuration: 20,
        players: '4-6',
      },
      {
        id: reserve,
        name: 'reserve Name',
        normalizedName: 'reserve',
        coordinateToCardinalRotation: 195.209,
        raidDuration: 40,
        players: '9-12',
        // The exit opens with a lever and a button, as it does in the game.
        extracts: [
          {
            name: 'EXFIL_Bunker_D2',
            faction: 'pmc',
            position: at(-121.48, 172.25, -17),
          },
        ],
        switches: [
          { name: 'switch_D2_LEVER', position: at(-117.18, 22.67, -12.95) },
          { name: 'switch_GatesButton', position: at(-117.45, 168.55, -16.98) },
        ],
      },
    ]),
  },
  tasks: {
    tasks: index([
      task('first', {
        objectives: [
          goal('hide', 'plantItem', {
            maps: [customs],
            items: ['necklace'],
            count: 3,
            requiredKeys: [['key-1', 'key-2']],
            zones: [{ map: customs, position: at(180, 170) }],
          }),
          goal('bring', 'giveItem', { items: ['bolts'], count: 5 }),
        ],
      }),
      task('second', {
        taskRequirements: after('first'),
        minPlayerLevel: 3,
        objectives: [
          goal('either', 'findQuestItem', {
            questItem: 'case',
            possibleLocations: [
              { map: customs, positions: [at(0, 0), at(100, 0)] },
            ],
          }),
        ],
      }),
      task('third', { taskRequirements: after('second') }),
      task('bear', { factionName: 'BEAR' }),
      task('high', { minPlayerLevel: 20 }),
      // Text where a number belongs, as seen in the PvE data.
      task('odd', {
        objectives: [goal('odd-goal', 'giveItem', { minDurability: 'n/a' })],
      }),
      task('hunt', {
        trader: jaeger,
        objectives: [
          goal('boss', 'shoot', { targetNames: ['bossBully'], maps: [] }),
        ],
      }),
      task(introduction, { name: 'Introduction' }),
      task(collector, {
        name: 'Collector',
        trader: fence,
        taskRequirements: after('third'),
        traderRequirements: [
          {
            trader: prapor,
            requirementType: 'level',
            compareMethod: '>=',
            value: 4,
          },
          {
            trader: fence,
            requirementType: 'reputation',
            compareMethod: '>=',
            value: 3,
          },
        ],
        objectives: [
          goal('toy', 'giveItem', { items: ['toy'], foundInRaid: true }),
          goal('cup', 'giveItem', { items: ['cup'], foundInRaid: true }),
        ],
      }),
    ]),
  },
  traders: {
    traders: index([
      {
        id: prapor,
        levels: [
          { level: 4, requiredPlayerLevel: 36, requiredReputation: 0.5 },
        ],
      },
      { id: jaeger },
      { id: fence },
    ]),
  },
  maps_ja: {
    'customs Name': 'Customs',
    bossBully: 'Reshala',
    EXFIL_Bunker_D2: 'D-2',
  },
  maps_en: { 'customs Name': 'Customs', Crossroads: 'UN Checkpoint' },
  tasks_ja: { 'hide text': '寮に隠す' },
  traders_ja: {
    [prapor + ' Nickname']: 'Prapor',
    [jaeger + ' Nickname']: 'Jaeger',
    [fence + ' Nickname']: 'Fence',
  },
  items_ja: {
    'necklace Name': '金のネックレス',
    'key-1 Name': '寮の鍵 A',
    'key-2 Name': '寮の鍵 B',
    'case Name': 'ケース',
    'bolts Name': 'ボルト',
    'toy Name': 'おもちゃ',
    'cup Name': 'カップ',
  },
});
export const ids = { collector, introduction };
