/**
 * services/cacheService.js
 * Bộ nhớ đệm TTL (Time-To-Live) trong RAM cho các truy vấn API ngoài
 * (Pinterest oEmbed, Thời tiết Open-Meteo, Geocoding Nominatim).
 */

class TTLCache {
  constructor(defaultTtlMs = 10 * 60 * 1000, maxEntries = 500) {
    this.defaultTtlMs = defaultTtlMs;
    this.maxEntries = maxEntries;
    this.store = new Map();
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) return undefined;

    if (Date.now() >= entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }

    return entry.value;
  }

  set(key, value, ttlMs = this.defaultTtlMs) {
    if (this.store.size >= this.maxEntries) {
      // Xóa phần tử cũ nhất (FIFO) để tránh tràn RAM
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }

    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
    });
    return value;
  }

  async getOrSet(key, loader, ttlMs = this.defaultTtlMs) {
    const cached = this.get(key);
    if (cached !== undefined) {
      return cached;
    }

    const freshValue = await loader();
    if (freshValue !== undefined && freshValue !== null) {
      this.set(key, freshValue, ttlMs);
    }
    return freshValue;
  }

  clear() {
    this.store.clear();
  }

  size() {
    return this.store.size;
  }
}

const externalApiCache = new TTLCache(15 * 60 * 1000, 500);

module.exports = {
  TTLCache,
  externalApiCache,
};
