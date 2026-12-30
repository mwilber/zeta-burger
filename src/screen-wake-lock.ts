/** Keep the display awake only during active play, regardless of input device. */
export class ScreenWakeLock {
  private active = false;
  private revision = 0;
  private lock: WakeLockSentinel | undefined;

  constructor(private read: () => WakeLock | undefined = () => typeof navigator === 'undefined' ? undefined : navigator.wakeLock) {}

  setActive(active: boolean) {
    if (active === this.active) return;
    this.active = active;
    const revision = ++this.revision;
    if (active) void this.acquire(revision);
    else {
      const lock = this.lock;
      this.lock = undefined;
      if (lock) void this.release(lock);
    }
  }

  private async acquire(revision: number) {
    try {
      const lock = await this.read()?.request('screen');
      if (!lock) return;
      // A request can finish after pause, a tab switch, or another resume.
      if (revision !== this.revision) { await this.release(lock); return; }
      this.lock = lock;
      lock.addEventListener('release', () => {
        if (this.lock === lock) this.lock = undefined;
      }, { once: true });
    } catch {
      // Unsupported browsers, power saving, and denied permissions must not
      // interrupt play. Try again on the next resume, never every frame.
    }
  }

  private async release(lock: WakeLockSentinel) {
    try { await lock.release(); }
    catch { /* The browser may already have released the lock. */ }
  }
}
