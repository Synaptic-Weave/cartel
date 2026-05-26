import { PlayerActor } from './PlayerActor.js';

/**
 * Service Pattern - Singleton / Static Factory patterns
 * Manages active PlayerActor lifecycle scopes in memory, keyed by username profile scoping isolation keys.
 * Handles eviction and cleanup on user logouts to guarantee absolute memory safety.
 */
export class ActorRegistry {
  static _actors = new Map();

  /**
   * Retrieves an active in-memory PlayerActor instance.
   * If none exists, creates, caches, and returns a new PlayerActor.
   * @param {string} username - Player's unique isolation scoping key
   * @param {object} messageBus - Message bus reference
   * @param {PlayerRepository} playerRepository - Scoped repository
   * @returns {PlayerActor}
   */
  static getActor(username, messageBus, playerRepository) {
    if (!username) {
      throw new Error("[ActorRegistry] Unique username key is required to load or spawn an actor.");
    }

    if (!this._actors.has(username)) {
      if (!playerRepository) {
        throw new Error("[ActorRegistry] PlayerRepository is required to instantiate a new PlayerActor.");
      }
      const newActor = new PlayerActor(username, messageBus, playerRepository);
      this._actors.set(username, newActor);
    }

    return this._actors.get(username);
  }

  /**
   * Checks if an actor is currently cached in-memory.
   * @param {string} username 
   * @returns {boolean}
   */
  static hasActor(username) {
    if (!username) return false;
    return this._actors.has(username);
  }

  /**
   * Safely evicts an actor from memory (e.g., when the player logs out).
   * @param {string} username 
   * @returns {boolean} True if actor was found and disposed, false otherwise
   */
  static clearActor(username) {
    if (!username) return false;
    return this._actors.delete(username);
  }

  /**
   * Clears the entire registry map to flush all active sessions.
   */
  static clearAll() {
    this._actors.clear();
  }

  // Compatibility Instance Aliases
  getOrCreateActor(username, playerRepository) {
    return ActorRegistry.getActor(username, {}, playerRepository);
  }
  disposeActor(username) {
    return ActorRegistry.clearActor(username);
  }
  clear() {
    ActorRegistry.clearAll();
  }
}

// Export default ActorRegistry class to match direct static imports
export default ActorRegistry;
