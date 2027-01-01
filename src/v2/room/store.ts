import { z } from 'zod';
import { positionLifetime, type Fix } from '../../types/raid';
import { cipherOf, readCode, type Cipher } from './cipher';
import type { Dial, Line } from './line';
import {
  current,
  entrySchema,
  messageSchema,
  moved,
  type Entry,
  type Message,
  type Person,
} from './person';

const key = 'tarkov-companion.app2.room';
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
  live: boolean;
  /** The others, in the order in which they came in. */
  people: Crew[];
  /** Position in that order, the same in every browser. */
  turn: number;
  /** The own position is sent along. Never kept beyond this visit. */
  sharing: boolean;
  problem: '' | 'full' | 'size';
}
const none: RoomState = {
  code: '',
  live: false,
  people: [],
  turn: 0,
  sharing: false,
  problem: '',
};

const savedSchema = z.object({
  code: z.string(),
  id: z.uuid(),
  since: z.number(),
  people: z.array(z.unknown()).catch([]),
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
  private timer = 0;
  private expiry = 0;
  private receivedExpiry = 0;
  private soon = 0;
  private asked = 0;
  private visit = 0;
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
      const { fix } = entry.person;
      if (!fix) continue;
      if (!current(fix, now)) entry.person = { ...entry.person, fix: null };
      else next = Math.min(next, fix.at + positionLifetime);
    }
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
      if (e.key !== key) return;
      const next = this.read();
      // Another tab has entered or left a room.
      if (next?.code !== (this.state.code || undefined)) {
        this.shut();
        if (next) this.enter(next);
      }
    };
    const saved = this.read();
    if (saved) this.enter(saved);
    const away = () => {
      if (this.farewell) this.line?.send(this.farewell);
    };
    const back = (e: PageTransitionEvent) => {
      if (e.persisted) this.here(true);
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
  private read() {
    if (!this.dial) return null;
    try {
      const saved = savedSchema.parse(JSON.parse(this.storage().getItem(key)!));
      return readCode(saved.code) ? saved : null;
    } catch {
      return null;
    }
  }
  private save() {
    try {
      this.storage().setItem(
        key,
        JSON.stringify({
          code: this.state.code,
          id: this.id,
          since: this.since,
          people: [...this.others.values()].map((e) => ({
            ...e,
            person: { ...e.person, fix: null },
          })),
        }),
      );
    } catch {
      // The room stays open for this visit.
    }
  }

  /** Enters a room, or makes one if the code is new. */
  open = (code: string) => {
    if (code === this.state.code) return;
    this.leave();
    this.enter({
      code,
      id: crypto.randomUUID(),
      since: Date.now(),
      people: [],
    });
    this.save();
  };

  private enter(saved: z.infer<typeof savedSchema>) {
    const visit = ++this.visit,
      now = Date.now();
    this.id = saved.id;
    this.since = saved.since;
    this.others = new Map(
      saved.people.flatMap((p) => {
        const e = entrySchema.safeParse(p).data;
        return e && now - e.at < keep ? [[e.id, { ...e, heard: 0 }]] : [];
      }),
    );
    this.state = { ...none, code: saved.code };
    this.emit();
    void cipherOf(saved.code).then((cipher) => {
      if (visit !== this.visit) return;
      this.cipher = cipher;
      void cipher.seal(this.sign({ kind: 'away' })).then((text) => {
        if (visit === this.visit) this.farewell = text;
      });
      this.line = this.dial!(cipher.topic, {
        ready: (live) => {
          if (visit !== this.visit) return;
          if (!live) this.share(null);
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
    this.line?.close();
    this.line = null;
    this.cipher = null;
    this.farewell = '';
    this.own = null;
    this.others.clear();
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
    this.storage().removeItem(key);
    this.shut();
    if (problem) this.emit({ problem });
  };
  /** Takes an absent player off the own list. */
  drop = (id: string) => {
    const entry = this.others.get(id);
    if (!entry) return;
    this.gone.set(id, entry.at);
    this.others.delete(id);
    this.save();
    this.emit();
  };
  /** Consent ends with this position, even while another screen is open. */
  share = (fix: Fix | null) => {
    window.clearTimeout(this.expiry);
    const now = Date.now();
    if (this.state.live && fix && current(fix, now)) {
      this.expiry = window.setTimeout(
        () => this.share(null),
        fix.at + positionLifetime - now,
      );
      if (!this.state.sharing) this.emit({ sharing: true });
    } else if (this.state.sharing) {
      // A reconnect may request our snapshot before React renders again.
      if (this.own?.person.fix) this.tell({ ...this.own.person, fix: null });
      this.emit({ sharing: false });
    }
  };

  /** Says what the others should see. Does nothing if that is unchanged. */
  tell = (person: Person) => {
    if (!this.state.code) return;
    if (this.own && JSON.stringify(this.own.person) === JSON.stringify(person))
      return;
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
  };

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
        fix:
          this.state.sharing && id === this.id
            ? current(person.fix, now)
            : null,
      },
    }));
    const full = JSON.stringify(people).length > longest;
    if (full)
      for (const p of people) p.person = { ...p.person, pins: [], routes: [] };
    if (full !== (this.state.problem === 'size'))
      this.emit({ problem: full ? 'size' : '' });
    this.send({ kind: 'tell', people });
  }

  private hear(message: Message) {
    const { id } = message,
      now = Date.now();
    if (id === this.id) {
      // Another tab of this browser was closed, but the player is still here.
      if (message.kind === 'away') this.here();
      return;
    }
    const known = this.others.get(id);
    if (message.kind === 'bye') {
      if (known) this.gone.set(id, Math.max(known.at, now));
      this.others.delete(id);
      this.save();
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
      const shift = now - message.now;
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
      this.save();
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
