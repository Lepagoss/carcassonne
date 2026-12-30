// Fixed memory, monotonic timestamps, no player, room, IP or request identifiers.
const WINDOW_MS = 15 * 60_000, CAPACITY = 512;
export class RecentMoveLatency {
  #samples = new Array(CAPACITY);
  #cursor = 0;
  add(ms, now) {
    if (!Number.isFinite(ms) || ms < 0 || !Number.isFinite(now)) return;
    this.#samples[this.#cursor] = { ms, now };
    this.#cursor = (this.#cursor + 1) % CAPACITY;
  }
  snapshot(now) {
    const values = this.#samples.filter(s => s.now <= now && now - s.now < WINDOW_MS).map(s => s.ms).sort((a,b) => a-b);
    const q = p => values.length ? Math.round(values[Math.ceil(values.length*p)-1]*10)/10 : null;
    return { count: values.length, p50: q(.5), p95: q(.95), max: q(1), windowMinutes: WINDOW_MS/60_000, maxSamples: CAPACITY };
  }
}
