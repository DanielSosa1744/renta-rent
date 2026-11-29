import { STORAGE_KEYS } from '../config/constants.js';

export const storageService = {
  save(key, value) {
    try {
      const serialized = typeof value === 'string' ? value : JSON.stringify(value);
      localStorage.setItem(key, serialized);
      return true;
    } catch (err) {
      console.error('[storageService.save]', key, err);
      return false;
    }
  },

  load(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch {
      const rawStr = localStorage.getItem(key);
      return rawStr !== null ? rawStr : fallback;
    }
  },

  loadRaw(key, fallback = null) {
    try {
      const val = localStorage.getItem(key);
      return val !== null ? val : fallback;
    } catch {
      return fallback;
    }
  },

  remove(key) {
    try {
      localStorage.removeItem(key);
      return true;
    } catch {
      return false;
    }
  },

  backup() {
    const data = {};
    Object.values(STORAGE_KEYS).forEach((k) => {
      const val = this.load(k, null);
      if (val !== null) data[k] = val;
    });
    return {
      schemaVersion: '1.0.0',
      exportedAt: new Date().toISOString(),
      data
    };
  },

  restore(snapshot) {
    if (!snapshot || typeof snapshot.data !== 'object') {
      throw new Error('Respaldo inválido');
    }
    const allowed = new Set(Object.values(STORAGE_KEYS));
    Object.entries(snapshot.data).forEach(([k, v]) => {
      if (allowed.has(k)) this.save(k, v);
    });
  }
};
