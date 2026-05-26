/**
 * Service Pattern - ES6 class
 * Handles client-side local caching scoped with data isolation prefixing:
 * `focused_hertz_${username}_game_state`.
 * Uses a robust in-memory Map fallback when window.localStorage is unavailable.
 */
export class LocalStorageCache {
  constructor() {
    this._inMemoryFallback = new Map();
  }

  /**
   * Helper to construct the isolation namespace key.
   * @param {string} username 
   * @returns {string}
   */
  _getKey(username) {
    return `focused_hertz_${username}_game_state`;
  }

  /**
   * Retrieves player data from cache.
   * Matches expected method 'load' in PlayerRepository.test.js.
   * @param {string} username 
   * @returns {object|null}
   */
  load(username) {
    if (!username) return null;
    const key = this._getKey(username);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const val = window.localStorage.getItem(key);
        return val ? JSON.parse(val) : null;
      }
    } catch (error) {
      console.warn(`[LocalStorageCache] Read failed for ${username}, using fallback map.`, error);
    }
    return this._inMemoryFallback.get(key) || null;
  }

  /**
   * Writes player data to cache.
   * Matches expected method 'save' in PlayerRepository.test.js.
   * @param {string} username 
   * @param {object} data 
   * @returns {boolean} Success state
   */
  save(username, data) {
    if (!username) return false;
    const key = this._getKey(username);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, JSON.stringify(data));
        return true;
      }
    } catch (error) {
      console.warn(`[LocalStorageCache] Write failed for ${username}, using fallback map.`, error);
    }
    this._inMemoryFallback.set(key, data);
    return true;
  }

  /**
   * Deletes player data from cache.
   * @param {string} username 
   * @returns {boolean} Success state
   */
  delete(username) {
    if (!username) return false;
    const key = this._getKey(username);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
        return true;
      }
    } catch (error) {
      console.warn(`[LocalStorageCache] Delete failed for ${username}, using fallback map.`, error);
    }
    return this._inMemoryFallback.delete(key);
  }

  // Compatibility aliases
  get(username) {
    return this.load(username);
  }
  set(username, data) {
    return this.save(username, data);
  }
}
