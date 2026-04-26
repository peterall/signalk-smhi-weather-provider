'use strict';

class TtlCache {
  constructor() {
    this.entries = new Map();
  }

  get(key) {
    const entry = this.entries.get(key);
    if (!entry) {
      return undefined;
    }
    if (entry.expiresAt <= Date.now()) {
      this.entries.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set(key, value, ttlSeconds) {
    this.entries.set(key, {
      value,
      expiresAt: Date.now() + Math.max(0, ttlSeconds) * 1000
    });
  }

  clear() {
    this.entries.clear();
  }
}

module.exports = { TtlCache };
