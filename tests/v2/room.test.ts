// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { blank, type Pin } from '../../src/types/raid';
import { cipherOf, newCode, readCode } from '../../src/v2/room/cipher';
import {
  colorsFor,
  crewOf,
  placesOfCrew,
  seenByCrew,
  standOf,
} from '../../src/v2/room/crew';
import type { Dial } from '../../src/v2/room/line';
import { personSchema, type Person } from '../../src/v2/room/person';
import { RoomStore } from '../../src/v2/room/store';
import { catalog, customs } from './fixture';

const key = 'tarkov-companion.app2.room',
  peopleKey = key + '.people';
const person = (name: string, more: Partial<Person> = {}): Person => ({
  name,
  mode: 'pve',
  mapId: customs,
  raid: null,
  exit: { mapId: '', title: '' },
  tasks: {},
  held: [],
  done: null,
  spots: {},
  seen: [],
  pins: [],
  pictures: [],
  routes: [],
  fix: null,
  signals: [],
  ...more,
});

/** Stands in for the server: passes texts on and keeps only a log for tests. */
function relay() {
  const ears = new Set<{ topic: string; hear: (text: string) => void }>();
  const sent: string[] = [];
  const net = { up: true };
  const dial: Dial = (topic, on) => {
    const ear = { topic, hear: on.text };
    ears.add(ear);
    queueMicrotask(() => on.ready(net.up));
    return {
      send: (text) => {
        sent.push(text);
        for (const e of ears)
          if (e !== ear && e.topic === topic && net.up) e.hear(text);
      },
      close: () => ears.delete(ear),
    };
  };
  return { dial, sent, net, ears };
}

const stops: (() => void)[] = [];
afterEach(() => {
  stops.splice(0).forEach((stop) => stop());
  vi.restoreAllMocks();
});
/** What a browser keeps. The same one is used again after a reload. */
const disk = () => {
  const kept = new Map<string, string>();
  return {
    kept,
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  };
};
function player(
  dial: Dial,
  code: string,
  name: string,
  more: Partial<Person> = {},
  own = disk(),
) {
  const store = new RoomStore(dial, () => own);
  stops.push(store.start());
  store.open(code);
  store.tell(person(name, more));
  return Object.assign(store, { disk: own });
}
const names = (s: RoomStore) => s.get().people.map((p) => p.person.name);
const soon = (check: () => void) =>
  vi.waitFor(check, { timeout: 3000, interval: 20 });

it('takes a code out of a link and refuses everything else', () => {
  const code = newCode();
  expect(code).toMatch(/^[a-z0-9]{24}$/);
  expect(newCode()).not.toBe(code);
  expect(readCode('https://example.com/v2/#/room/' + code)).toBe(code);
  expect(readCode(' ' + code.toUpperCase() + ' ')).toBe(code);
  expect(readCode(code.slice(1))).toBeNull();
  // These letters are left out, as they look like others.
  expect(readCode('l'.repeat(24))).toBeNull();
});
it('can only be read by somebody who has the code', async () => {
  const code = newCode(),
    mine = await cipherOf(code),
    same = await cipherOf(code),
    other = await cipherOf(newCode());
  const text = await mine.seal({ name: 'momo' });
  expect(text).not.toContain('momo');
  expect(await same.open(text)).toEqual({ name: 'momo' });
  expect(await other.open(text)).toBeNull();
  expect(await same.open('???')).toBeNull();
  expect(same.topic).toBe(mine.topic);
  expect(other.topic).not.toBe(mine.topic);
  expect(mine.topic).not.toContain(code);
});
it('shows everybody the same people and passes changes on', async () => {
  const { dial, sent } = relay(),
    code = newCode();
  const a = player(dial, code, 'A');
  await soon(() => expect(a.get().live).toBe(true));
  const b = player(dial, code, 'B');
  await soon(() => expect(names(a)).toEqual(['B']));
  const c = player(dial, code, 'C');
  await soon(() => {
    expect(names(a)).toEqual(['B', 'C']);
    expect(names(b)).toEqual(['A', 'C']);
    expect(names(c)).toEqual(['A', 'B']);
  });
  expect([a, b, c].map((s) => s.get().turn)).toEqual([0, 1, 2]);
  b.tell(person('B', { tasks: { first: ['hide'] } }));
  await soon(() =>
    expect(a.get().people[0]!.person.tasks).toEqual({ first: ['hide'] }),
  );
  // Nobody in between can read a name or an id.
  expect(sent.join()).not.toMatch(/first|hide|"name"/);
  b.leave();
  await soon(() => {
    expect(names(a)).toEqual(['C']);
    expect(names(c)).toEqual(['A']);
  });
  expect(b.disk.kept.size).toBe(0);
});
it('sends the fifth player away again, and no one else', async () => {
  const { dial } = relay(),
    code = newCode(),
    stores: RoomStore[] = [];
  for (const n of ['A', 'B', 'C', 'D']) {
    const s = player(dial, code, n);
    stores.push(s);
    await soon(() => expect(s.get().live).toBe(true));
    await new Promise((r) => setTimeout(r, 5));
  }
  await soon(() =>
    stores.forEach((s) => expect(s.get().people).toHaveLength(3)),
  );
  const fifth = player(dial, code, 'E');
  await soon(() => expect(fifth.get().problem).toBe('full'));
  expect(fifth.get().code).toBe('');
  await soon(() => stores.forEach((s) => expect(names(s)).not.toContain('E')));
});
it('ends position sharing on expiry, disconnection and departure', async () => {
  let ready!: (ok: boolean) => void;
  const a = player(
    (_topic, on) => {
      ready = on.ready;
      ready(true);
      return { send() {}, close() {} };
    },
    newCode(),
    'A',
  );
  await soon(() => expect(a.get().live).toBe(true));
  const fix = { x: 1, y: 2, mapId: customs, floor: '1F', at: Date.now() };
  vi.useFakeTimers();
  try {
    a.share({ ...fix, at: Date.now() });
    vi.advanceTimersByTime(89999);
    expect(a.get().sharing).toBe(true);
    vi.advanceTimersByTime(1);
    expect(a.get().sharing).toBe(false);
    a.share(fix);
    expect(a.get().sharing).toBe(false);
    a.share({ ...fix, at: Date.now() });
    expect(a.get().sharing).toBe(true);
    ready(false);
    ready(true);
    expect(a.get().sharing).toBe(false);
    a.share({ ...fix, at: Date.now() });
    a.leave();
    expect(a.get().sharing).toBe(false);
  } finally {
    vi.useRealTimers();
  }
});

it('drops a position locally when the sender cannot deliver a stop', async () => {
  const { dial, net } = relay(),
    code = newCode();
  const a = player(dial, code, 'A');
  const b = player(dial, code, 'B');
  await soon(() => expect(names(a)).toEqual(['B']));
  const fix = {
    x: 1,
    y: 2,
    mapId: customs,
    floor: '1F',
    at: Date.now() - 88500,
  };
  b.share(fix);
  b.tell(person('B', { fix }));
  await soon(() => expect(a.get().people[0]?.person.fix?.x).toBe(1));
  net.up = false;
  await soon(() => expect(a.get().people[0]?.person.fix).toBeNull());
  expect(names(a)).toEqual(['B']);
});

it('keeps the plans over a reload, but never a position', async () => {
  const { dial } = relay(),
    code = newCode();
  const fix = { x: 1, y: 2, mapId: customs, floor: '1F', at: Date.now() };
  const a = player(dial, code, 'A');
  const b = player(dial, code, 'B', { held: ['second'] });
  await soon(() => expect(b.get().live).toBe(true));
  b.share(fix);
  b.tell(person('B', { fix, held: ['second'] }));
  await soon(() => {
    expect(a.get().people[0]?.person.fix?.x).toBe(1);
    expect(names(b)).toEqual(['A']);
  });
  const kept = a.disk.kept.get(peopleKey)!;
  expect(kept).toContain('second');
  expect(kept).toContain('"fix":null');
  expect(kept).not.toContain('"fix":{');
  // The page of A is loaded again. Its copy is there before anybody answers.
  stops.splice(0, 1)[0]!();
  const again = new RoomStore(dial, () => a.disk);
  stops.push(again.start());
  expect(names(again)).toEqual(['B']);
  expect(again.get().people[0]!.online).toBe(false);
  again.tell(person('A'));
  await soon(() => {
    expect(again.get().people[0]!.online).toBe(true);
    expect(b.get().people).toHaveLength(1);
    expect(b.get().people[0]!.online).toBe(true);
  });
  // What the disk did not keep is told again.
  await soon(() => expect(again.get().people[0]!.person.fix?.x).toBe(1));
});
it('hears from a third player what an absent one has planned', async () => {
  const { dial } = relay(),
    code = newCode();
  const a = player(dial, code, 'A', { held: ['second'] });
  // The order of people goes by the clock.
  await new Promise((r) => setTimeout(r, 5));
  const b = player(dial, code, 'B');
  await soon(() => expect(names(b)).toEqual(['A']));
  // A closes the page without leaving the room.
  window.dispatchEvent(new Event('pagehide'));
  await soon(() => expect(b.get().people[0]!.online).toBe(false));
  stops.splice(0, 1)[0]!();
  expect(a.get().code).toBe('');
  const c = player(dial, code, 'C');
  await soon(() => expect(names(c)).toEqual(['A', 'B']));
  expect(c.get().people.map((p) => p.online)).toEqual([false, true]);
  expect(c.get().people[0]!.person.held).toEqual(['second']);
  // Nobody has to look at a plan that is no longer of use.
  c.drop(c.get().people[0]!.id);
  expect(names(c)).toEqual(['B']);
});
it('stays in the room while another tab of the same browser is open', async () => {
  const { dial, sent } = relay(),
    code = newCode(),
    own = disk();
  const first = player(dial, code, 'A', {}, own);
  await soon(() => expect(first.get().live).toBe(true));
  const b = player(dial, code, 'B');
  // The second tab enters by what the first one has stored.
  const second = new RoomStore(dial, () => own);
  const stop = second.start();
  second.tell(person('A'));
  await soon(() => expect(second.get().live).toBe(true));
  await soon(() => expect(names(b)).toEqual(['A']));
  const before = sent.length;
  // Only the second one is closed.
  sent.length = 0;
  (second as unknown as { line: { send: (t: string) => void } }).line.send(
    (second as unknown as { farewell: string }).farewell,
  );
  stop();
  expect(before).toBeGreaterThan(0);
  await soon(() => expect(sent.length).toBeGreaterThan(1));
  await soon(() => expect(b.get().people[0]!.online).toBe(true));
});
it('keeps a shared position while another tab of the same player is used', async () => {
  const { dial } = relay(),
    code = newCode(),
    own = disk();
  const first = player(dial, code, 'A', {}, own);
  const c = player(dial, code, 'C');
  await soon(() => expect(names(c)).toEqual(['A']));
  await soon(() => expect(first.get().live).toBe(true));
  const place = () => c.get().people[0]!.person.fix,
    map = () => c.get().people[0]!.person.mapId;
  const fix = { x: 1, y: 2, mapId: customs, floor: '1F', at: Date.now() };
  first.share(fix);
  await soon(() => expect(place()?.x).toBe(1));
  // A tab that opens later learns of it and does not take it back.
  const second = new RoomStore(dial, () => own);
  const close = second.start();
  second.tell(person('A'));
  await soon(() => expect(second.get().live).toBe(true));
  await soon(() => expect(second.get().elsewhere).toBe(true));
  expect(second.get().sharing).toBe(false);
  const seen: unknown[] = [];
  const stop = c.subscribe(() =>
    seen.push(place() && place()!.at - fix.at < 100),
  );
  second.tell(person('A', { mapId: 'other' }));
  await soon(() => expect(map()).toBe('other'));
  // Nothing was lost in between, and the time was not extended.
  expect(new Set(seen)).toEqual(new Set([true]));
  stop();
  // Ending it in any of them ends it for good.
  first.share(null);
  await soon(() => expect(place()).toBeNull());
  await soon(() => expect(second.get().elsewhere).toBe(false));
  second.tell(person('A', { mapId: 'third' }));
  await soon(() => expect(map()).toBe('third'));
  expect(place()).toBeNull();
  first.share({ ...fix, at: Date.now() });
  await soon(() => expect(second.get().elsewhere).toBe(true));
  second.hide();
  await soon(() =>
    expect([place(), first.get().sharing]).toEqual([null, false]),
  );
  // The tab that shares it is closed: the other one withdraws it.
  second.share({ ...fix, at: Date.now() });
  await soon(() => expect(place()).not.toBeNull());
  await soon(() => expect(first.get().elsewhere).toBe(true));
  (second as unknown as { put: (f: null, l: boolean) => void }).put(null, true);
  close();
  await soon(() => expect(place()).toBeNull());
  expect(c.get().people[0]!.online).toBe(true);
});
it('gives a room only what was chosen for it', async () => {
  const { dial } = relay(),
    a = player(dial, newCode(), 'A');
  a.show(['pin', 'route'], true);
  a.showHeld(true);
  expect(JSON.parse(a.disk.kept.get(key)!)).toMatchObject({
    shown: ['pin', 'route'],
  });
  a.show(['pin'], false);
  expect(a.get().shown).toEqual(['route']);
  // It lasts over a reload, and ends with the room.
  const again = new RoomStore(dial, () => a.disk);
  stops.push(again.start());
  expect(again.get()).toMatchObject({
    shown: ['route'],
    held: true,
    asked: true,
  });
  again.open(newCode());
  expect(again.get()).toMatchObject({ shown: [], held: false, asked: false });
  // Another tab has changed it.
  const kept = JSON.parse(a.disk.kept.get(key)!) as object;
  a.disk.kept.set(key, JSON.stringify({ ...kept, shown: ['pin'] }));
  window.dispatchEvent(new StorageEvent('storage', { key }));
  expect(again.get().shown).toEqual(['pin']);
  // What an older version has stored tells nothing about a room.
  a.disk.kept.set(key, JSON.stringify({ ...kept, shown: undefined }));
  const old = new RoomStore(dial, () => a.disk);
  stops.push(old.start());
  expect(old.get().shown).toEqual([]);
});
it('never brings back what another tab has stopped sharing', async () => {
  const { dial } = relay(),
    code = newCode(),
    own = disk();
  const first = player(dial, code, 'A', {}, own);
  const b = player(dial, code, 'B');
  await soon(() => expect(names(first)).toEqual(['B']));
  first.show(['pin'], true);
  first.showHeld(true);
  first.showFinished(true);
  const second = new RoomStore(dial, () => own);
  stops.push(second.start());
  const all = { shown: ['pin'], held: true, finished: true },
    nothing = { shown: [], held: false, finished: false };
  expect(second.get()).toMatchObject(all);
  second.show(['pin'], false);
  second.showHeld(false);
  second.showFinished(false);
  const kept = () => JSON.parse(own.kept.get(key)!) as object;
  // The first tab has not heard of it yet, and saves something else.
  expect(first.get()).toMatchObject(all);
  b.leave();
  await soon(() => expect(names(first)).toEqual([]));
  expect(kept()).toMatchObject(nothing);
  window.dispatchEvent(new StorageEvent('storage', { key }));
  for (const tab of [first, second]) expect(tab.get()).toMatchObject(nothing);
  // Nor when both tabs choose something, one after the other.
  second.showHeld(true);
  first.show(['route'], true);
  expect(kept()).toMatchObject({ shown: ['route'], held: true });
  expect(first.get()).toMatchObject({ shown: ['route'], held: true });
  // A page that was put aside hears of nothing until it comes back.
  second.show(['route'], false);
  window.dispatchEvent(
    new PageTransitionEvent('pageshow', { persisted: true }),
  );
  expect(first.get().shown).toEqual([]);
});
it('goes along when another tab changes the room, and takes nothing with it', async () => {
  const { dial } = relay(),
    code = newCode(),
    own = disk();
  const first = player(dial, code, 'A', {}, own),
    second = new RoomStore(dial, () => own);
  stops.push(second.start());
  first.show(['pin'], true);
  const visit = first.get().self;
  second.open(newCode());
  // What was meant for the first room does not reach the second one.
  first.show(['other'], true);
  expect(first.get()).toMatchObject({ code: second.get().code, shown: [] });
  first.show(['pin'], true, visit);
  expect(JSON.parse(own.kept.get(key)!)).toMatchObject({ shown: [] });
  // The same room again is another visit as well.
  second.open(code);
  window.dispatchEvent(new StorageEvent('storage', { key }));
  expect(first.get()).toMatchObject({ code, self: second.get().self });
  expect(first.get().self).not.toBe(visit);
  first.show(['pin'], true, visit);
  expect(first.get().shown).toEqual([]);
  // Whoever has left does not come back by a change in a slower tab.
  second.leave();
  first.showHeld(true);
  expect(first.get().code).toBe('');
  expect(own.kept.size).toBe(0);
});
it('takes over the record of an older version', async () => {
  const { dial } = relay(),
    code = newCode(),
    own = disk();
  const a = player(dial, code, 'A', {}, own);
  const b = player(dial, code, 'B', { held: ['second'] });
  await soon(() => expect(names(a)).toEqual(['B']));
  a.show(['pin'], true);
  stops.splice(0, 1)[0]!();
  // It had everything in one place.
  const { people } = JSON.parse(own.kept.get(peopleKey)!) as object & {
    people: unknown[];
  };
  const old = { ...(JSON.parse(own.kept.get(key)!) as object), people };
  own.kept.clear();
  own.setItem(key, JSON.stringify(old));
  const again = new RoomStore(dial, () => own);
  stops.push(again.start());
  expect(again.get()).toMatchObject({ code, shown: ['pin'] });
  expect(again.get().people[0]!.person).toMatchObject({
    name: 'B',
    held: ['second'],
  });
  await soon(() => expect(again.get().live).toBe(true));
  b.leave();
  await soon(() => expect(names(again)).toEqual([]));
  // The old copy of B does not come back either.
  stops.pop()!();
  const last = new RoomStore(dial, () => own);
  stops.push(last.start());
  expect(last.get()).toMatchObject({ code, people: [], shown: ['pin'] });
});
it('stays in the room for this visit where nothing can be stored', async () => {
  const { dial } = relay(),
    code = newCode();
  const full = {
    ...disk(),
    setItem: () => {
      throw Error('full');
    },
  };
  const a = player(dial, code, 'A', {}, full);
  a.show(['pin'], true);
  a.showHeld(true);
  expect(a.get()).toMatchObject({ code, shown: ['pin'], held: true });
});
it.each([299, 300, 301])(
  'hears that a position is gone with %i places in the message',
  async (count) => {
    const { dial } = relay(),
      code = newCode();
    const a = player(dial, code, 'A'),
      b = player(dial, code, 'B');
    await soon(() => expect(names(a)).toEqual(['B']));
    // An older version sends all of them.
    const seen = Array.from({ length: count }, (_, i) => 'place' + i);
    const fix = { x: 1, y: 2, mapId: customs, floor: '1F', at: Date.now() };
    b.share(fix);
    b.tell(person('B', { seen }));
    const theirs = () => a.get().people[0]!.person;
    await soon(() => expect(theirs().fix?.x).toBe(1));
    expect(theirs().seen).toHaveLength(Math.min(count, 300));
    b.share(null);
    await soon(() => expect(theirs().fix).toBeNull());
    b.tell(person('B', { seen, mapId: 'later' }));
    await soon(() => expect(theirs().mapId).toBe('later'));
  },
);
it('shows a signal for half a minute, in this room only', async () => {
  const { dial } = relay(),
    code = newCode(),
    own = disk();
  const a = player(dial, code, 'A', {}, own);
  const b = player(dial, code, 'B');
  await soon(() => expect(names(b)).toEqual(['A']));
  await soon(() => expect(a.get().live).toBe(true));
  const signal = (age = 0) => ({
    id: crypto.randomUUID(),
    kind: 'enemy' as const,
    x: 1,
    y: 2,
    mapId: customs,
    floor: '2F',
    at: Date.now() - age,
  });
  const seen = (s: RoomStore) => s.get().people[0]!.person.signals;
  const first = signal();
  a.signal(first);
  expect(a.get().signals).toEqual([first]);
  await soon(() =>
    expect(seen(b)).toMatchObject([{ id: first.id, floor: '2F' }]),
  );
  // It needs no shared position, and takes part in none.
  expect([a.get().sharing, b.get().people[0]!.person.fix]).toEqual([
    false,
    null,
  ]);
  // A second tab of the same player keeps it and its time.
  const second = new RoomStore(dial, () => own);
  stops.push(second.start());
  second.tell(person('A', { mapId: 'other' }));
  await soon(() => expect(second.get().signals).toEqual([first]));
  await soon(() => expect(b.get().people[0]!.person.mapId).toBe('other'));
  expect(Math.abs(seen(b)[0]!.at - first.at)).toBeLessThan(100);
  second.unsignal(first.id);
  await soon(() => expect([seen(b), a.get().signals]).toEqual([[], []]));
  // One that is nearly over ends for both, also for somebody who joins late.
  a.signal(signal(28500));
  await soon(() => expect(seen(b)).toHaveLength(1));
  const late = player(dial, code, 'C');
  await soon(() => expect(names(late)).toContain('A'));
  await soon(() => expect([a.get().signals, seen(b)]).toEqual([[], []]));
  await soon(() =>
    expect(late.get().people.flatMap((p) => p.person.signals)).toEqual([]),
  );
  // Neither the disk nor the next room gets one.
  a.signal(signal());
  await soon(() => expect(seen(b)).toHaveLength(1));
  expect(b.disk.kept.get(key)).not.toContain('enemy');
  a.open(newCode());
  expect(a.get().signals).toEqual([]);
  await soon(() => expect(names(b)).not.toContain('A'));
});
it('gives nothing more time because a message was slow', async () => {
  const { dial } = relay(),
    code = newCode(),
    b = player(dial, code, 'B');
  await soon(() => expect(b.get().live).toBe(true));
  const cipher = await cipherOf(code),
    line = dial(cipher.topic, { ready: () => {}, text: () => {} });
  const id = crypto.randomUUID(),
    at = Date.now() - 20000;
  const say = async (sent: number, body: object) =>
    line.send(await cipher.seal({ id, now: sent, ...body }));
  const signal = {
    id: crypto.randomUUID(),
    kind: 'danger',
    x: 1,
    y: 2,
    mapId: customs,
    floor: '1F',
    at,
  };
  // It was under way for four seconds.
  await say(Date.now() - 4000, {
    kind: 'tell',
    people: [
      {
        id,
        at,
        since: at,
        person: person('A', { signals: [signal] as never }),
      },
    ],
  });
  const seen = () => b.get().people[0]?.person.signals[0]?.at ?? 0;
  await soon(() => expect(seen() - at).toBeGreaterThan(3900));
  await say(Date.now(), { kind: 'here', have: {} });
  await soon(() => expect(Math.abs(seen() - at)).toBeLessThan(200));
});
it('trusts no message and moves times to the own clock', async () => {
  const { dial } = relay(),
    code = newCode(),
    a = player(dial, code, 'A');
  await soon(() => expect(a.get().live).toBe(true));
  const cipher = await cipherOf(code),
    line = dial(cipher.topic, { ready: () => {}, text: () => {} });
  const hour = 3600000,
    now = Date.now() + hour,
    entry = (more: object = {}) => ({
      id: crypto.randomUUID(),
      at: now,
      since: now,
      person: person('B', {
        raid: { mapId: customs, start: now - 60000, minutes: 35 },
      }),
      ...more,
    });
  const tell = async (...people: unknown[]) =>
    line.send(
      await cipher.seal({
        kind: 'tell',
        id: crypto.randomUUID(),
        now,
        people,
      }),
    );
  line.send('no cipher text');
  line.send(await cipher.seal({ kind: 'shout' }));
  await tell(
    entry({ person: { ...person('X'), tasks: { constructor: [] } } }),
    entry({ person: { ...person('X'), name: ' ' } }),
    entry({ person: { ...person('X'), pins: [{ id: '<b>' }] } }),
    entry({ id: 'no-id' }),
  );
  await tell(entry());
  await soon(() => expect(names(a)).toEqual(['B']));
  const { start } = a.get().people[0]!.person.raid!;
  expect(Math.abs(Date.now() - 60000 - start)).toBeLessThan(3000);
});
it('leaves pins and routes out when they are too much for the server', async () => {
  const { dial } = relay(),
    code = newCode();
  const pin = (id: string): Pin => ({
    id,
    name: 'ピン',
    x: 1,
    y: 1,
    mapId: customs,
    floor: '1F',
    color: 'amber',
    icon: 'pin',
    note: '',
    shared: true,
    temporary: false,
  });
  const points = Array.from({ length: 300 }, (_, i) => ({
    name: '経由地' + i,
    x: 1,
    y: 1,
    mapId: customs,
    floor: '1F',
    reached: false,
  }));
  const a = player(dial, code, 'A');
  await soon(() => expect(a.get().live).toBe(true));
  const route = (id: string) => ({
    id,
    name: id,
    mapId: customs,
    shared: true,
    points,
  });
  const routes = Array.from({ length: 10 }, (_, i) => route('r' + i));
  const b = player(dial, code, 'B', {
    pins: [pin('p')],
    routes,
    held: ['second'],
  });
  await soon(() => expect(b.get().problem).toBe('size'));
  await soon(() =>
    expect(a.get().people[0]?.person).toMatchObject({
      held: ['second'],
      pins: [],
      routes: [],
    }),
  );
  b.tell(person('B', { pins: [pin('p')] }));
  await soon(() => expect(a.get().people[0]?.person.pins).toHaveLength(1));
  expect(b.get().problem).toBe('');
});
it('does nothing where no server is known', () => {
  const own = disk(),
    store = new RoomStore(null, () => own);
  expect(store.possible).toBe(false);
  own.setItem(
    key,
    JSON.stringify({
      code: newCode(),
      id: crypto.randomUUID(),
      since: 1,
      people: [],
    }),
  );
  stops.push(store.start());
  expect(store.get().code).toBe('');
});

it('gives each teammate a name, a colour and the plan for each map', () => {
  const data = catalog();
  const crew = (name: string, since: number, more: Partial<Person> = {}) => ({
    id: 'id-' + since,
    at: since,
    since,
    online: true,
    person: person(name, more),
  });
  const people = [
    crew('momo', 1, {
      tasks: { first: ['hide'], second: [] },
      spots: { [customs]: ['loot/A'] },
      seen: ['loot/A'],
    }),
    crew('Bob', 2, {
      raid: { mapId: customs, start: 1, minutes: 35 },
      spots: { [customs]: ['loot/A'] },
      seen: ['loot/A'],
    }),
    crew('Eve', 3, { mode: 'regular' }),
  ];
  const all = crewOf(people, ['mint', 'blue', 'rose'], 'pve', 'momo', data);
  // Two with the same name can still be told apart. Eve plays another mode.
  expect(all.map((c) => c.name)).toEqual(['momo2', 'Bob']);
  expect(all.map((c) => c.color)).toEqual(['mint', 'blue']);
  // The one goal of "first" on this map is done, so it is no longer planned.
  expect(all[0]!.mate.plans[customs]?.tasks).toEqual(['second']);
  expect(all[0]!.member.book).toMatchObject({ ...blank(), progress: {} });
  expect(placesOfCrew(all, customs)).toEqual(
    new Map([['loot/A', ['momo2', 'Bob']]]),
  );
  // Only in a raid on this map it says that somebody has been there.
  expect(seenByCrew(all, customs)).toEqual(new Map([['loot/A', ['Bob']]]));
});

it('gives everybody a color of their own, the same in every browser', () => {
  expect(colorsFor([undefined, undefined, undefined])).toEqual([
    'amber',
    'mint',
    'blue',
  ]);
  // A wish comes before the turn, and the first one to wish gets it.
  expect(colorsFor([undefined, 'amber', 'amber', 'rose'])).toEqual([
    'mint',
    'amber',
    'blue',
    'rose',
  ]);
  expect(new Set(colorsFor(['rose', 'rose', 'rose', 'rose'])).size).toBe(4);
});

it('tells finished, accepted, open and hidden tasks apart', () => {
  const mate = (more: Partial<Person>) =>
    crewOf(
      [
        {
          id: 'id-b',
          at: 1,
          since: 1,
          online: true,
          person: person('Bob', more),
        },
      ],
      ['mint'],
      'pve',
      'momo',
      catalog(),
    )[0]!;
  const shows = mate({ done: ['first'], held: ['second'] });
  expect(['first', 'second', 'hunt'].map((id) => standOf(shows, id))).toEqual([
    'done',
    'active',
    'open',
  ]);
  const hides = mate({ tasks: { second: [] } });
  expect(['first', 'second'].map((id) => standOf(hides, id))).toEqual([
    'hidden',
    'raid',
  ]);
});

it('reads what an older version sends, and what a broken one sends', () => {
  const older: Partial<Person> = person('Bob');
  delete older.done;
  expect(personSchema.parse(older)).toMatchObject({ done: null });
  expect(
    personSchema.parse({ ...older, done: 'all', color: 'black' }),
  ).toMatchObject({ name: 'Bob', done: null, color: undefined });
});
