import { Player } from '../../domain/models/Player.js';
import { PropertySpec } from '../../domain/models/Specifications/PropertySpec.js';
import { FirebaseAdapter } from './FirebaseAdapter.js';

/**
 * Service Pattern - Constructor injection (ES6 Class)
 * Coordinates fetching/persisting player state from Firestore and LocalStorage fallback.
 * Enforces strict username data isolation.
 */
export class PlayerRepository {
  /**
   * @param {object} dbOrAdapter - Firestore DB reference or FirebaseAdapter instance
   * @param {object} [cacheAdapter] - LocalStorage cache adapter instance
   */
  constructor(dbOrAdapter, cacheAdapter = null) {
    if (!dbOrAdapter) {
      throw new Error("[PlayerRepository] DB reference is required.");
    }

    // Adapt flexibly to both FirebaseAdapter and raw DB reference
    if (typeof dbOrAdapter.fetchPlayerDoc === 'function') {
      this.firebaseAdapter = dbOrAdapter;
      this.db = dbOrAdapter.db;
    } else {
      this.db = dbOrAdapter;
      this.firebaseAdapter = new FirebaseAdapter(dbOrAdapter);
    }

    this.cacheAdapter = cacheAdapter;
  }

  /**
   * Alias for loadPlayerState to support Actors layer and tests.
   */
  async load(username) {
    return this.loadPlayerState(username);
  }

  /**
   * Loads player state by username.
   * Attempts to load from Firestore, falling back to LocalStorageCache upon database failure or offline mode.
   * @param {string} username 
   * @returns {Promise<Player|null>}
   */
  async loadPlayerState(username) {
    if (!username) {
      throw new Error("[PlayerRepository] Username is required to load player state.");
    }

    let data = null;

    // 1. Attempt Firebase Load
    try {
      data = await this.firebaseAdapter.fetchPlayerDoc(username);
    } catch (dbError) {
      console.warn(`[PlayerRepository] Firestore offline or fetch failed for '${username}'. Checking cache fallback.`, dbError);
    }

    // 2. Fallback to Local Storage Cache
    if (!data && this.cacheAdapter) {
      try {
        data = typeof this.cacheAdapter.load === 'function'
          ? this.cacheAdapter.load(username)
          : this.cacheAdapter.get(username);
      } catch (cacheError) {
        console.error(`[PlayerRepository] Local cache fallback retrieval failed for '${username}':`, cacheError);
      }
    }

    // 3. If neither contains data, return null to trigger initialization upstream
    if (!data) {
      return null;
    }

    // 4. Ensure username is aligned and deserialize into Domain Player Entity
    const stateData = { ...data, username };
    try {
      return Player.deserialize(stateData);
    } catch (deserializationError) {
      console.error(`[PlayerRepository] Deserialization failed for player state of '${username}':`, deserializationError);
      // Construct a minimal/robust fallback player instead of throwing to prevent application crashes
      return new Player(username, stateData);
    }
  }

  /**
   * Alias for savePlayerState to support Actors layer and tests.
   */
  async save(playerEntity) {
    if (!playerEntity) {
      throw new Error("[PlayerRepository] Player Entity is required to save.");
    }
    return this.savePlayerState(playerEntity.username, playerEntity);
  }

  /**
   * Saves player state to Firestore and cascades writes synchronously/asynchronously to cache adapter.
   * @param {string} username 
   * @param {Player} playerEntity 
   * @returns {Promise<void>}
   */
  async savePlayerState(username, playerEntity) {
    if (!username) {
      throw new Error("[PlayerRepository] Username is required to save player state.");
    }
    if (!playerEntity) {
      throw new Error("[PlayerRepository] Player Entity is required to save player state.");
    }

    const serializedData = playerEntity.serialize();

    // 1. Update Firestore
    try {
      await this.firebaseAdapter.savePlayerDoc(username, serializedData);
    } catch (dbError) {
      console.error(`[PlayerRepository] Firestore save failed for '${username}'. Offline caching will retain changes.`, dbError);
    }

    // 2. Update Cache Adapter (for offline resilience)
    if (this.cacheAdapter) {
      try {
        if (typeof this.cacheAdapter.save === 'function') {
          this.cacheAdapter.save(username, serializedData);
        } else {
          this.cacheAdapter.set(username, serializedData);
        }
      } catch (cacheError) {
        console.error(`[PlayerRepository] Local cache persistence failed for '${username}':`, cacheError);
      }
    }
  }

  /**
   * Loads property specifications, deserializes them, and populates PropertySpec.setCatalog().
   * Falls back gracefully to PropertySpec.getCatalog() if empty or on error.
   * @returns {Promise<Object.<string, PropertySpec>>}
   */
  async loadPropertySpecs() {
    try {
      const rawSpecs = await this.firebaseAdapter.fetchPropertySpecs();
      if (rawSpecs && rawSpecs.length > 0) {
        const catalog = {};
        rawSpecs.forEach(raw => {
          const spec = PropertySpec.deserialize(raw);
          if (spec) {
            catalog[spec.id] = spec;
          }
        });
        PropertySpec.setCatalog(catalog);
        return catalog;
      }
    } catch (error) {
      console.warn("[PlayerRepository] Failed to load property specs from Firestore. Falling back to default spec catalog.", error);
    }
    // Graceful fallback to default in-memory catalog
    return PropertySpec.getCatalog();
  }

  /**
   * Saves a PropertySpec instance to the Firestore 'property_specs' collection.
   * @param {PropertySpec} spec 
   * @returns {Promise<void>}
   */
  async savePropertySpec(spec) {
    if (!spec || !spec.id) {
      throw new Error("[PlayerRepository] PropertySpec with valid ID is required to save.");
    }
    const serializedData = spec.serialize();
    await this.firebaseAdapter.savePropertySpec(spec.id, serializedData);
  }
}
