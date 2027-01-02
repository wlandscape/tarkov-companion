import {
  blank,
  bookSchema,
  type Book,
  type Fix,
  type Member,
  type Mode,
} from '../../types/raid';
import { readBook } from '../../repositories/book';
import { createLocalWorkspaceRepository } from '../../repositories/localWorkspaceRepository';
import { rpc, snapshot, subscribe, type Remote } from '../../repositories/room';
import { replaceAll, seenBy, type Patch } from '../logic/progress';
import { oneFactory } from './factory';

/** Separate from the keys of the current site, which this app only reads. */
export const localKey = (kind: string, mode: Mode, owner?: string) =>
  'tarkov-companion.app2.' + kind + '.' + mode + (owner ? '.' + owner : '');

/** The room returns the same records with their keys in another order. */
const ordered = (value: unknown): unknown =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(
        Object.entries(value)
          .sort(([a], [b]) => (a < b ? -1 : 1))
          .map(([k, v]) => [k, ordered(v)]),
      )
    : Array.isArray(value)
      ? value.map(ordered)
      : value;
const same = (a: Book, b: Book) =>
  JSON.stringify(ordered(a)) === JSON.stringify(ordered(b));

const current = createLocalWorkspaceRepository(() => window.localStorage);

export const stillShared =
  '位置共有の停止を確認できないため、切り替えを中止しました。通信状況を確認してから、もう一度お試しください。';
const unreadable =
  '保存データを読み込めません。元のデータは変更していません。設定の「記録の書き出しと復元」で、書き出したファイルから復元するか、記録をすべて削除すると、また使えるようになります。';
const outdated =
  '確認中に記録が更新されたため、処理を中止しました。最新の記録を確認してから、もう一度操作してください。';

export interface StoreState {
  ready: boolean;
  book: Book;
  friends: Member[];
  name: string;
  color: Member['color'];
  /** Changes that are visible here but not confirmed by the room. */
  pending: number;
  saving: boolean;
  offline: boolean;
  live: boolean;
  problem: string;
  /** Tasks copied from the current site on the first visit. */
  copied: number;
  fix: Fix | null;
  sharing: boolean;
  sending: boolean;
  unconfirmed: boolean;
}
export interface StoreOptions {
  mode: Mode;
  remote: Remote | null;
  owner?: string;
  migrate?: boolean;
}

/**
 * Holds one raid book. Local books are written at once. Room books show the
 * change at once, then save in order; edits made while a save is running wait
 * in the queue instead of being refused.
 */
export class BookStore {
  private state: StoreState = {
    ready: false,
    book: blank(),
    friends: [],
    name: '自分',
    color: 'mint',
    pending: 0,
    saving: false,
    offline: false,
    live: false,
    problem: '',
    copied: 0,
    fix: null,
    sharing: false,
    sending: false,
    unconfirmed: false,
  };
  private listeners = new Set<() => void>();
  private base = blank();
  private revision = 0;
  private queue: Patch[] = [];
  private busy = false;
  private reading = false;
  private again = false;
  private failures = 0;
  private version = 0;
  private active = false;
  private mustClear = false;
  /** What the browser holds is not a book. Only a replacement is taken. */
  private broken = false;
  /** The room revision that a waiting full replacement was agreed on. */
  private agreed = 0;
  /** Stays on screen even if other changes are saved afterwards. */
  private stopped = '';
  private key: string;

  constructor(private options: StoreOptions) {
    this.key = localKey('book', options.mode, options.owner);
    if (!options.remote) this.readLocal();
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  get = () => this.state;
  private emit(change: Partial<StoreState>) {
    const { start } = this.state.book;
    this.state = { ...this.state, ...change };
    this.listeners.forEach((l) => l());
    // The next raid begins elsewhere, whichever tab has ended this one.
    if (start !== null && this.state.book.start === null && this.state.fix)
      void this.position(null, false);
  }
  private view(base = this.base, queue = this.queue) {
    return queue.reduce((book, patch) => patch(book), base);
  }

  private readLocal() {
    const { mode, owner, migrate } = this.options;
    try {
      const raw = localStorage.getItem(this.key);
      let copied = 0;
      if (raw === null) {
        this.base = oneFactory(readBook(mode, current, owner, migrate));
        copied = Object.values(this.base.progress).filter(
          (p) => p.status !== 'open',
        ).length;
        localStorage.setItem(this.key, JSON.stringify(this.base));
      } else this.base = oneFactory(bookSchema.parse(JSON.parse(raw)));
      this.emit({
        ready: true,
        book: this.base,
        copied,
        ...(this.broken && { problem: '' }),
      });
      this.broken = false;
    } catch {
      this.broken = true;
      this.emit({ ready: false, problem: unreadable });
    }
  }
  /** What the current site keeps on this device, or null if it has nothing. */
  currentBook() {
    const { mode, owner, migrate, remote } = this.options;
    if (remote) return null;
    const book = oneFactory(readBook(mode, current, owner, migrate));
    return JSON.stringify(book) === JSON.stringify(blank()) ? null : book;
  }
  /** Replaces this app's local copy with the data of the current site. */
  copyCurrent() {
    try {
      const book = this.currentBook();
      return !!book && this.change(replaceAll(this.state.book, book));
    } catch {
      this.emit({ problem: '現行バージョンのデータを読み込めませんでした。' });
      return false;
    }
  }

  start = () => {
    const { remote } = this.options;
    this.active = true;
    if (!remote) {
      const reload = (e: StorageEvent) => {
        if (e.key === this.key) this.readLocal();
      };
      window.addEventListener('storage', reload);
      return () => {
        this.active = false;
        window.removeEventListener('storage', reload);
      };
    }
    void this.refresh();
    const stop = subscribe(remote, this.refresh, (live) => {
      if (this.active) this.emit({ live });
    });
    const timer = window.setInterval(this.refresh, 15000);
    const leave = (e: BeforeUnloadEvent) => {
      if (this.queue.length) e.preventDefault();
    };
    window.addEventListener('online', this.refresh);
    window.addEventListener('beforeunload', leave);
    return () => {
      this.active = false;
      stop();
      window.clearInterval(timer);
      window.removeEventListener('online', this.refresh);
      window.removeEventListener('beforeunload', leave);
    };
  };

  refresh = async () => {
    const { remote, mode } = this.options;
    if (!remote || !this.active || this.busy) return;
    if (this.reading) {
      this.again = true;
      return;
    }
    this.reading = true;
    const version = this.version;
    try {
      const next = await snapshot(remote, mode);
      if (this.active && version === this.version) {
        this.base = next.book;
        this.revision = next.revision;
        this.dropStale();
        this.emit({
          ready: true,
          book: this.view(),
          friends: next.friends,
          name: next.name,
          color: next.color,
          offline: false,
        });
      }
    } catch {
      if (this.active) this.emit({ offline: true });
    } finally {
      this.reading = false;
      if (this.again) {
        this.again = false;
        void this.refresh();
      }
    }
    if (!this.state.offline && this.failures < 2) void this.flush();
  };

  change = (patch: Patch): boolean => {
    const seen = seenBy(patch),
      repairs = this.broken && !!seen;
    if (!this.state.ready && !repairs) {
      this.emit({
        problem: this.broken
          ? unreadable
          : 'データの読み込みが完了してから操作してください。',
      });
      return false;
    }
    if (seen && this.queue.length) {
      this.emit({ problem: '保存が完了してから、もう一度操作してください。' });
      return false;
    }
    let latest: Book;
    try {
      latest = repairs ? this.state.book : this.latest();
    } catch {
      this.emit({
        problem:
          'ブラウザの記録を読み込めないため、保存できませんでした。元のデータは変更していません。',
      });
      return false;
    }
    if (seen && !same(seen, latest)) {
      this.emit({ book: latest, problem: outdated });
      return false;
    }
    const result = bookSchema.safeParse(patch(latest));
    if (!result.success) {
      this.emit({
        problem:
          '名前の長さまたは件数が上限を超えているため、保存できませんでした。',
      });
      return false;
    }
    if (!this.options.remote) {
      try {
        localStorage.setItem(this.key, JSON.stringify(result.data));
      } catch {
        this.emit({
          problem:
            'ブラウザに保存できません。空き容量とブラウザの設定を確認してください。',
        });
        return false;
      }
      this.base = result.data;
      this.broken = false;
      this.emit({ ready: true, book: result.data, problem: '' });
      return true;
    }
    if (seen) this.agreed = this.revision;
    this.queue.push(patch);
    this.emit({
      book: result.data,
      pending: this.queue.length,
      problem: this.failures < 2 ? this.stopped : this.state.problem,
    });
    if (!this.state.offline && this.failures < 2) void this.flush();
    return true;
  };

  /** The records right now, also if another tab has just changed them. */
  current = () => {
    try {
      const book = this.latest();
      if (this.state.ready && !same(book, this.state.book)) this.readLocal();
    } catch {
      // The next change says what is wrong.
    }
    return this.state.book;
  };
  /** Another tab may have saved something this one has not heard of yet. */
  private latest() {
    const raw = this.options.remote ? null : localStorage.getItem(this.key);
    return raw === null
      ? this.state.book
      : oneFactory(bookSchema.parse(JSON.parse(raw)));
  }
  /** A room that has moved on must not be replaced by an older decision. */
  private dropStale() {
    if (this.revision === this.agreed || !this.queue.some(seenBy)) return;
    this.queue = this.queue.filter((p) => !seenBy(p));
    this.failures = 0;
    this.stopped = outdated;
    this.emit({ pending: this.queue.length, problem: outdated });
  }

  private async flush() {
    const { remote, mode } = this.options;
    if (!remote || !this.active || this.busy || !this.queue.length) return;
    this.busy = true;
    this.version++;
    const count = this.queue.length,
      body = bookSchema.safeParse(this.view(this.base, this.queue));
    this.emit({ saving: true });
    try {
      if (!body.success) throw Error('invalid');
      const revision = await rpc(remote.client, 'save_book', {
        p_room: remote.room.id,
        p_mode: mode,
        p_body: body.data,
        p_revision: this.revision,
      });
      this.base = body.data;
      this.revision = typeof revision === 'number' ? revision : this.revision;
      this.queue.splice(0, count);
      this.failures = 0;
      this.busy = false;
      this.emit({
        saving: false,
        pending: this.queue.length,
        book: this.view(),
        problem: this.stopped,
      });
      if (this.queue.length) void this.flush();
      else void this.refresh();
    } catch {
      this.failures++;
      this.busy = false;
      this.emit({
        saving: false,
        problem:
          this.failures < 2
            ? this.stopped
            : 'ルームに保存できていない変更が ' +
              this.queue.length +
              '件あります。',
      });
      void this.refresh();
    }
  }
  /** Saves the waiting changes again on top of the newest room copy. */
  retry = () => {
    this.failures = 0;
    this.emit({ problem: '' });
    void this.refresh();
  };
  /** Drops changes the room never confirmed. */
  discard = () => {
    this.queue = [];
    this.failures = 0;
    this.emit({ pending: 0, problem: '', book: this.base });
    void this.refresh();
  };
  dismiss = () => {
    this.stopped = '';
    this.emit({ problem: '' });
  };

  /**
   * Friends must not keep seeing a position once this mode or room is closed.
   * Returns false if the room has not confirmed that sharing has stopped.
   */
  leave = async (): Promise<boolean> =>
    !(this.state.sharing || this.state.unconfirmed || this.state.sending) ||
    this.position(null, false);

  /** Positions are only ever set by hand and only sent while sharing is on. */
  position = async (next: Fix | null, on: boolean): Promise<boolean> => {
    const { remote, mode } = this.options;
    if (this.state.sending) return false;
    if (next) this.emit({ fix: next });
    const was = this.state.sharing;
    if (!on) this.emit({ sharing: false });
    if (remote && (was || on || this.mustClear)) {
      this.mustClear = true;
      this.emit({ sending: true });
      try {
        await rpc(remote.client, 'set_position', {
          p_room: remote.room.id,
          p_mode: mode,
          p_fix: on ? next : null,
        });
        this.mustClear = on && !!next;
        this.emit({ unconfirmed: false });
      } catch {
        // The room may have received the request although no reply arrived.
        this.emit({ sharing: false, unconfirmed: true });
        if (!on) this.emit({ fix: next });
        return false;
      } finally {
        this.emit({ sending: false });
      }
    }
    this.emit({ fix: next, sharing: on && !!remote });
    return true;
  };
}
