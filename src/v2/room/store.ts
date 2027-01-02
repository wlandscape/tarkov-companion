import { z } from 'zod';
import { fixSchema, positionLifetime, type Fix } from '../../types/raid';
import { cipherOf, readCode, type Cipher } from './cipher';
import type { Dial, Line } from './line';
import {
  current,
  entrySchema,
  messageSchema,
  mostSignals,
  moved,
  signalLifetime,
  signalSchema,
  standing,
  type Entry,
  type Message,
  type Person,
  type Signal,
} from './person';

/** What the player has chosen: the room, and what it may see. */
const key = 'tarkov-companion.app2.room';
/** What the others have sent. Every message writes it, in every tab, so it is
 *  kept apart: a tab that lags behind must not bring an old choice back. */
const peopleKey = key + '.people';
/** A group in the game has four players at most. */
export const roomLimit = 4;
const beat = 20000,
  /** Browsers wake a covered window only once a minute. */
  silence = 150000,
  /** Plans of people who have not come back for so long are dropped. */
  keep = 7 * 86400000,
  /** The server takes 256 KB. Encryption makes a text a third longer. */
  longest = 170000;

export interface Crew extends Entry {
  online: boolean;
}
export interface RoomState {
  /** Empty while this browser is in no room. */
  code: string;
  /** The own id in this room. Whoever comes in again gets a new one, so it
   *  tells for which visit something was chosen. */
  self: string;
  live: boolean;
  /** The others, in the order in which they came in. */
  people: Crew[];
  /** Position in that order, the same in every browser. */
  turn: number;
  /** The own position is sent along. Never kept beyond this visit. */
  sharing: boolean;
  /** The same player shares a position from another tab. */
  elsewhere: boolean;
  /** Own pins and routes that this room may see. No other room gets them. */
  shown: string[];
  /** This room may also see accepted tasks that are not in the raid. */
  held: boolean;
  /** This room may also see which tasks are finished. */
  finished: boolean;
  /** The player has said whether accepted tasks are shown. */
  asked: boolean;
  /** Own signals that are still standing. */
  signals: Signal[];
  problem: '' | 'full' | 'size';
}
const none: RoomState = {
  code: '',
  self: '',
  live: false,
  people: [],
  turn: 0,
  sharing: false,
  elsewhere: false,
  shown: [],
  held: false,
  finished: false,
  asked: false,
  signals: [],
  problem: '',
};

const savedSchema = z.object({
  code: z.string(),
  id: z.uuid(),
  since: z.number(),
  /** Older versions keep the others in here as well. */
  people: z.array(z.unknown()).catch([]),
  shown: z.array(z.string()).catch([]),
  held: z.boolean().catch(false),
  finished: z.boolean().catch(false),
  asked: z.boolean().catch(false),
});
const peopleSchema = z.object({ id: z.uuid(), people: z.array(z.unknown()) });
type Choice = Pick<RoomState, 'shown' | 'held' | 'finished' | 'asked'>;

/** What the tabs of one player tell each other, as it is not stored. */
const wordSchema = z.object({
  id: z.uuid(),
  /** Without it, a new tab asks whether another one shares anything. */
  word: z
    .object({
      fix: fixSchema.nullable(),
      signals: z.array(signalSchema).max(mostSignals),
      at: z.number(),
      /** That tab cannot tell the room any more. */
      lost: z.boolean(),
    })
    .optional(),
});

const before = (
  a: Pick<Entry, 'since' | 'id'>,
  b: Pick<Entry, 'since' | 'id'>,
) => a.since - b.since || (a.id < b.id ? -1 : 1);

/**
 * A room without a server that remembers anything. Every browser owns its own
 * entry and keeps the last copy of the others'. Each says regularly what it
 * has; whoever holds something newer answers. That covers new members, lost
 * messages and people who have left for a while in the same way.
 */
export class RoomStore {
  private state = none;
  private listeners = new Set<() => void>();
  private line: Line | null = null;
  private cipher: Cipher | null = null;
  private id = '';
  private since = 0;
  private own: Entry | null = null;
  private others = new Map<string, Entry & { heard: number }>();
  /** People who left on purpose. Old copies must not bring them back. */
  private gone = new Map<string, number>();
  /** How far each clock is behind the own one, by the fastest message. */
  private lags = new Map<string, number>();
  private timer = 0;
  private expiry = 0;
  /** The shared position, whichever tab of this player it comes from. */
  private fix: Fix | null = null;
  private signals: Signal[] = [];
  /** When one of these two was changed last, in any tab. */
  private fixedAt = 0;
  private tabs: BroadcastChannel | null = null;
  private receivedExpiry = 0;
  private soon = 0;
  private asked = 0;
  private visit = 0;
  /** This browser remembers the room, so without a record it was left. */
  private kept = false;
  private order: Promise<void> = Promise.resolve();
  /** Written in advance, as a page that closes cannot wait for the cipher. */
  private farewell = '';

  constructor(
    private dial: Dial | null,
    private storage: () => Pick<
      Storage,
      'getItem' | 'setItem' | 'removeItem'
    > = () => window.localStorage,
  ) {}

  /** Whether this page can reach a server for rooms at all. */
  get possible() {
    return !!this.dial;
  }
  /** When this player came in. */
  get joined() {
    return this.since;
  }
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  get = () => this.state;
  private emit(change: Partial<RoomState> = {}) {
    const now = Date.now(),
      old = this.state.people;
    // A peer may disappear without ever sending a stop message.
    window.clearTimeout(this.receivedExpiry);
    let next = Infinity;
    for (const entry of this.others.values()) {
      const { fix, signals } = entry.person;
      if (fix && !current(fix, now))
        entry.person = { ...entry.person, fix: null };
      else if (fix) next = Math.min(next, fix.at + positionLifetime);
      if (!signals.every((s) => standing(s, now)))
        entry.person = {
          ...entry.person,
          signals: signals.filter((s) => standing(s, now)),
        };
    }
    if (!this.signals.every((s) => standing(s, now))) {
      this.signals = this.signals.filter((s) => standing(s, now));
      change = { ...change, signals: this.signals };
    }
    for (const s of [
      ...this.signals,
      ...[...this.others.values()].flatMap((e) => e.person.signals),
    ])
      next = Math.min(next, s.at + signalLifetime);
    if (Number.isFinite(next))
      this.receivedExpiry = window.setTimeout(() => this.emit(), next - now);
    const people = [...this.others.values()]
      .sort(before)
      .map(({ heard, ...e }) => ({ ...e, online: now - heard < silence }));
    const still =
      people.length === old.length &&
      people.every((p, i) => {
        const o = old[i]!;
        return (
          p.id === o.id &&
          p.at === o.at &&
          p.online === o.online &&
          p.person === o.person
        );
      });
    // Regular messages mostly bring no news, and the map is costly to draw.
    if (still && !Object.keys(change).length) return;
    this.state = {
      ...this.state,
      ...change,
      people: still ? old : people,
      turn: people.filter(
        (p) => before(p, { id: this.id, since: this.since }) < 0,
      ).length,
    };
    this.listeners.forEach((l) => l());
  }

  /** Goes back into the room of the last visit. */
  start = () => {
    const follow = (e: StorageEvent) => {
      // Without a key, everything was erased.
      if (e.key === null || e.key === key) this.sync();
    };
    this.sync();
    const away = () => {
      if (this.state.sharing) this.put(null, true);
      if (this.farewell) this.line?.send(this.farewell);
    };
    const back = (e: PageTransitionEvent) => {
      // A page that was put aside has heard of nothing in the meantime.
      if (e.persisted && this.sync()) this.here(true);
    };
    window.addEventListener('storage', follow);
    window.addEventListener('pagehide', away);
    window.addEventListener('pageshow', back);
    return () => {
      window.removeEventListener('storage', follow);
      window.removeEventListener('pagehide', away);
      window.removeEventListener('pageshow', back);
      this.shut();
    };
  };
  /**
   * Takes over what was chosen in another tab. Returns false if that tab has
   * gone into another room, or out of this one, and this tab went along.
   */
  private sync() {
    const saved = this.read();
    if (!saved && !this.kept) return true;
    if (saved?.id !== (this.state.self || undefined)) {
      this.shut();
      if (saved) this.enter(saved);
      return false;
    }
    if (saved) {
      const { shown, held, finished, asked } = saved,
        now = this.state;
      if (
        held !== now.held ||
        asked !== now.asked ||
        finished !== now.finished ||
        shown.join() !== now.shown.join()
      )
        this.emit({ shown, held, finished, asked });
    }
    return true;
  }
  private load<T>(at: string, schema: z.ZodType<T>) {
    try {
      return schema.parse(JSON.parse(this.storage().getItem(at)!));
    } catch {
      return null;
    }
  }
  private read() {
    const saved = this.dial && this.load(key, savedSchema);
    if (!saved || !readCode(saved.code)) return null;
    const others = this.load(peopleKey, peopleSchema);
    return others?.id === saved.id ? { ...saved, ...others } : saved;
  }
  private write(at: string, value: object) {
    try {
      this.storage().setItem(at, JSON.stringify(value));
      return true;
    } catch {
      // The room stays open for this visit.
      return false;
    }
  }
  /** Only after the player has chosen something here. */
  private save() {
    const { code, self: id, shown, held, finished, asked } = this.state;
    this.kept = this.write(key, {
      code,
      id,
      since: this.since,
      shown,
      held,
      finished,
      asked,
    });
  }
  private savePeople() {
    this.write(peopleKey, {
      id: this.id,
      people: [...this.others.values()].map((e) => ({
        ...e,
        // A copy without these is an older one, so that they come again.
        at: e.person.fix || e.person.signals.length ? e.at - 1 : e.at,
        person: { ...e.person, fix: null, signals: [] },
      })),
    });
  }

  /** Enters a room, or makes one if the code is new. Accepted and finished
   *  tasks are only sent along if the player agreed to that. */
  open = (code: string, tasks = false) => {
    if (code === this.state.code) return;
    this.leave();
    this.enter({
      code,
      id: crypto.randomUUID(),
      since: Date.now(),
      people: [],
      shown: [],
      held: tasks,
      finished: tasks,
      asked: tasks,
    });
    this.save();
  };

  private enter(saved: z.infer<typeof savedSchema>) {
    const visit = ++this.visit,
      now = Date.now();
    this.kept = true;
    this.id = saved.id;
    this.since = saved.since;
    this.others = new Map(
      saved.people.flatMap((p) => {
        const e = entrySchema.safeParse(p).data;
        return e && now - e.at < keep ? [[e.id, { ...e, heard: 0 }]] : [];
      }),
    );
    const { code, id: self, shown, held, finished, asked } = saved;
    this.state = none;
    this.emit({ code, self, shown, held, finished, asked });
    this.meet();
    void cipherOf(saved.code).then((cipher) => {
      if (visit !== this.visit) return;
      this.cipher = cipher;
      void cipher.seal(this.sign({ kind: 'away' })).then((text) => {
        if (visit === this.visit) this.farewell = text;
      });
      this.line = this.dial!(cipher.topic, {
        ready: (live) => {
          if (visit !== this.visit) return;
          if (!live && this.state.sharing) this.put(null, true);
          this.emit({ live });
          if (live) this.here(true);
        },
        text: (text) => {
          if (text.length > 2 * longest) return;
          void cipher.open(text).then((value) => {
            const message = messageSchema.safeParse(value).data;
            if (message && visit === this.visit) this.hear(message);
          });
        },
      });
      this.timer = window.setInterval(() => {
        this.here();
        this.emit();
      }, beat);
    });
  }
  private shut() {
    this.visit++;
    this.kept = false;
    this.line?.close();
    this.line = null;
    this.cipher = null;
    this.farewell = '';
    this.own = null;
    this.fix = null;
    this.signals = [];
    this.fixedAt = 0;
    this.tabs?.close();
    this.tabs = null;
    this.others.clear();
    this.lags.clear();
    this.gone.clear();
    window.clearInterval(this.timer);
    window.clearTimeout(this.receivedExpiry);
    window.clearTimeout(this.expiry);
    window.clearTimeout(this.soon);
    this.soon = 0;
    this.state = none;
    this.listeners.forEach((l) => l());
  }
  /** The others drop this player's plan at once. */
  leave = (problem: RoomState['problem'] = '') => {
    if (!this.state.code) return;
    const line = this.line;
    if (line && this.cipher) {
      // The connection must last until the goodbye is out.
      this.line = null;
      const text = this.cipher.seal(this.sign({ kind: 'bye' }));
      void this.order
        .then(() => text)
        .then((t) => line.send(t))
        .finally(() => window.setTimeout(line.close, 300));
    }
    for (const at of [key, peopleKey]) this.storage().removeItem(at);
    this.shut();
    if (problem) this.emit({ problem });
  };
  /** Takes an absent player off the own list. */
  drop = (id: string) => {
    const entry = this.others.get(id);
    if (!entry) return;
    this.gone.set(id, entry.at);
    this.others.delete(id);
    this.savePeople();
    this.emit();
  };
  /**
   * Changes what this room may see, on top of what another tab has chosen
   * last. Does nothing if it was meant for another visit than this one.
   */
  private choose(change: (now: Choice) => Partial<Choice>, self: string) {
    if (!self || self !== this.state.self || !this.sync()) return;
    this.emit(change(this.state));
    this.save();
  }
  /** Chooses which own pins and routes this room may see. */
  show = (ids: string[], on: boolean, self = this.state.self) =>
    this.choose(({ shown }) => {
      const rest = shown.filter((id) => !ids.includes(id));
      return { shown: on ? [...rest, ...ids] : rest };
    }, self);
  /** Chooses whether accepted tasks outside the raid are sent as well. */
  showHeld = (held: boolean, self = this.state.self) =>
    this.choose(() => ({ held, asked: true }), self);
  /** Chooses whether finished tasks are sent. */
  showFinished = (finished: boolean) =>
    this.choose(() => ({ finished }), this.state.self);

  /** Consent ends with this position, even while another screen is open. */
  share = (fix: Fix | null) => {
    if (this.state.live && current(fix, Date.now())) this.put(fix);
    else if (this.state.sharing) this.put(null);
  };
  /** Ends sharing, also of a position from another tab. */
  hide = () => {
    if (this.fix) this.put(null);
  };
  /** Changes the shared position and lets the other tabs know. */
  private put(fix: Fix | null, lost = false) {
    this.fix = fix;
    this.spread(lost);
    this.settle(!!fix, false);
  }
  /** Shows the others a sign that is gone again after half a minute. */
  signal = (signal: Signal) => {
    if (!this.state.live) return;
    this.mark([...this.signals.slice(1 - mostSignals), signal]);
  };
  unsignal = (id: string) => {
    this.mark(this.signals.filter((s) => s.id !== id));
  };
  private mark(signals: Signal[]) {
    this.signals = signals;
    this.spread();
    this.emit({ signals });
  }
  private spread(lost = false) {
    const { fix, signals } = this;
    // A reconnect may request our snapshot before React renders again.
    if (this.own) this.record({ ...this.own.person, fix, signals });
    this.fixedAt = Math.max(Date.now(), this.fixedAt + 1, this.own?.at ?? 0);
    this.tabs?.postMessage({
      id: this.id,
      word: { fix, signals, at: this.fixedAt, lost },
    });
  }
  /** Every tab ends the sharing by its own clock. */
  private settle(sharing: boolean, elsewhere: boolean) {
    window.clearTimeout(this.expiry);
    if (this.fix)
      this.expiry = window.setTimeout(
        () => {
          this.fix = null;
          if (this.own) this.tell(this.own.person);
          this.settle(false, false);
        },
        this.fix.at + positionLifetime - Date.now(),
      );
    if (sharing !== this.state.sharing || elsewhere !== this.state.elsewhere)
      this.emit({ sharing, elsewhere });
  }
  /**
   * Tabs of one player speak with one voice, and the latest wins. So each has
   * to know of a position that another one shares, or it would take it back
   * with its next message. The position goes from tab to tab and is not kept.
   */
  private meet() {
    if (typeof BroadcastChannel === 'undefined') return;
    const tabs = new BroadcastChannel(key);
    this.tabs = tabs;
    tabs.onmessage = ({ data }: MessageEvent) => {
      const heard = wordSchema.safeParse(data).data;
      if (!heard || heard.id !== this.id || tabs !== this.tabs) return;
      const { word } = heard;
      if (!word) {
        const { fix, signals, fixedAt: at } = this;
        if (fix || signals.length)
          tabs.postMessage({
            id: this.id,
            word: { fix, signals, at, lost: false },
          });
        return;
      }
      if (word.at <= this.fixedAt) return;
      const now = Date.now(),
        // A signal of the other tab leaves the position of this one alone.
        same = JSON.stringify(word.fix) === JSON.stringify(this.fix);
      this.fixedAt = word.at;
      this.fix = current(word.fix, now);
      this.signals = word.signals.filter((s) => standing(s, now));
      if (this.own) {
        this.own = {
          ...this.own,
          person: {
            ...this.own.person,
            fix: this.fix,
            signals: this.signals,
          },
        };
        // What this tab has said in the meantime did not know of it yet.
        if (word.lost || this.own.at >= word.at) this.record(this.own.person);
      }
      if (!same) this.settle(false, !!this.fix);
      this.emit({ signals: this.signals });
    };
    tabs.postMessage({ id: this.id });
  }

  /** Says what the others should see. Does nothing if that is unchanged. */
  tell = (plan: Omit<Person, 'fix' | 'signals'>) => {
    if (!this.state.code) return;
    const person = { ...plan, fix: this.fix, signals: this.signals };
    if (this.own && JSON.stringify(this.own.person) === JSON.stringify(person))
      return;
    this.record(person);
  };
  private record(person: Person) {
    this.own = {
      id: this.id,
      since: this.since,
      at: Math.max(Date.now(), (this.own?.at ?? 0) + 1),
      person,
    };
    if (!this.soon)
      this.soon = window.setTimeout(() => {
        this.soon = 0;
        this.pass(this.own ? [this.own] : []);
      }, 250);
  }

  private sign = (
    body:
      | { kind: 'here'; hello?: boolean; have: Record<string, number> }
      | { kind: 'tell'; people: Entry[] }
      | { kind: 'bye' | 'away' },
  ) => ({ ...body, id: this.id, now: Date.now() });
  /** Sealing takes time, so messages wait for the one before. */
  private send(body: Parameters<RoomStore['sign']>[0]) {
    const { line, cipher } = this;
    if (!line || !cipher || !this.state.live) return;
    const text = cipher.seal(this.sign(body));
    this.order = this.order
      .then(async () => line.send(await text))
      .catch(() => {
        // The next regular message makes up for a lost one.
      });
  }
  private here(hello = false) {
    this.asked = Date.now();
    this.send({
      kind: 'here',
      hello,
      have: Object.fromEntries(
        [...this.others.values(), ...(this.own ? [this.own] : [])].map((e) => [
          e.id,
          e.at,
        ]),
      ),
    });
  }
  private pass(entries: Entry[]) {
    if (!entries.length) return;
    const now = Date.now();
    const people = entries.map(({ id, at, since, person }) => ({
      id,
      at,
      since,
      // An absent player's plan can be relayed, never their position.
      person: {
        ...person,
        fix: id === this.id ? current(this.fix, now) : null,
        signals: person.signals.filter((s) => standing(s, now)),
      },
    }));
    const full = JSON.stringify(people).length > longest;
    if (full)
      for (const p of people) p.person = { ...p.person, pins: [], routes: [] };
    if (full !== (this.state.problem === 'size'))
      this.emit({ problem: full ? 'size' : '' });
    this.send({ kind: 'tell', people });
  }

  /**
   * The time a message needs looks like a difference between the clocks, and
   * would give a position or a signal more time. The fastest one comes closest.
   */
  private lag(id: string, lag: number) {
    const best = this.lags.get(id);
    // A clock that was set anew is off by more than a slow message.
    if (best !== undefined && lag >= best && lag < best + 60000) return best;
    this.lags.set(id, lag);
    const entry = this.others.get(id);
    if (entry && best !== undefined)
      entry.person = moved(entry.person, lag - best);
    return lag;
  }
  private hear(message: Message) {
    const { id } = message,
      now = Date.now();
    if (id === this.id) {
      // Another tab of this browser was closed, but the player is still here.
      if (message.kind === 'away') this.here();
      return;
    }
    const known = this.others.get(id),
      shift = this.lag(id, now - message.now);
    if (message.kind === 'bye') {
      if (known) this.gone.set(id, Math.max(known.at, now));
      this.others.delete(id);
      this.savePeople();
      this.emit();
      return;
    }
    if (message.kind === 'away') {
      if (known) known.heard = 0;
      this.emit();
      return;
    }
    if (known) known.heard = now;
    this.gone.delete(id);
    if (message.kind === 'here') {
      const { have } = message;
      const newer = (e: Entry) => (have[e.id] ?? -1) < e.at;
      this.pass(
        [
          ...(this.own ? [this.own] : []),
          // Those who are here speak for themselves.
          ...[...this.others.values()].filter(
            (e) => e.id !== id && now - e.heard >= silence,
          ),
        ].filter(newer),
      );
      // Something of theirs is missing here, so they have to hear that.
      const lacking = (have[id] ?? 0) > (known?.at ?? 0);
      if (message.hello || (lacking && now - this.asked > 1000)) this.here();
    } else {
      for (const value of message.people) {
        const entry = entrySchema.safeParse(value).data;
        if (!entry || entry.id === this.id) continue;
        const held = this.others.get(entry.id);
        if ((held?.at ?? this.gone.get(entry.id) ?? -1) >= entry.at) continue;
        this.others.set(entry.id, {
          ...entry,
          person: moved(entry.person, shift),
          heard: entry.id === id ? now : (held?.heard ?? 0),
        });
      }
      this.savePeople();
    }
    this.emit();
    // The fifth to come in has to go, in every browser the same one.
    if (
      this.state.people.filter(
        (p) => p.online && before(p, { id: this.id, since: this.since }) < 0,
      ).length >= roomLimit
    )
      this.leave('full');
  }
}
