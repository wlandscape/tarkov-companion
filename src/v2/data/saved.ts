/**
 * Settings in the browser's storage that all open tabs share. Before it
 * writes, a tab takes over what another one has saved since, so that none
 * undoes the choices of another.
 */
export class Saved<T extends object> {
  private now: T;
  /** The stored text that `now` was read from or written to. */
  private raw: string | null;
  private listeners = new Set<() => void>();

  constructor(
    private key: string,
    private read: (raw: string | null) => T,
    /** What a tab is looking at. Every open tab keeps its own, and a new one
     *  starts with what was saved last. */
    private own: readonly (keyof T)[] = [],
  ) {
    this.raw = this.stored();
    this.now = read(this.raw);
  }
  private stored() {
    try {
      return localStorage.getItem(this.key);
    } catch {
      return null;
    }
  }
  get = () => this.now;
  /** What is stored right now, also if another tab has just changed it. */
  latest = () => {
    if (this.pull()) this.tell();
    return this.now;
  };
  subscribe = (listener: () => void) => {
    if (!this.listeners.size) window.addEventListener('storage', this.follow);
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
      if (!this.listeners.size)
        window.removeEventListener('storage', this.follow);
    };
  };
  private tell() {
    this.listeners.forEach((l) => l());
  }
  private follow = (e: StorageEvent) => {
    // Without a key, the whole storage was cleared.
    if ((e.key === null || e.key === this.key) && this.pull()) this.tell();
  };
  private pull() {
    const raw = this.stored();
    if (raw === this.raw) return false;
    const next = this.read(raw);
    for (const k of this.own) next[k] = this.now[k];
    this.raw = raw;
    this.now = next;
    return true;
  }
  change = (part: Partial<T> | ((now: T) => Partial<T>)) => {
    this.pull();
    this.now = {
      ...this.now,
      ...(typeof part === 'function' ? part(this.now) : part),
    };
    try {
      const raw = JSON.stringify(this.now);
      localStorage.setItem(this.key, raw);
      this.raw = raw;
    } catch {
      // The settings stay in memory for this visit.
    }
    this.tell();
  };
}
