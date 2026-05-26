import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PlayerRepository } from './PlayerRepository.js';
import { LocalStorageCache } from '../cache/LocalStorageCache.js';
import { Player } from '../../domain/models/Player.js';
import { getDoc, setDoc } from 'firebase/firestore';

vi.mock('firebase/app', () => ({
  initializeApp: vi.fn(() => ({}))
}));

vi.mock('firebase/auth', () => ({
  getAuth: vi.fn(() => ({}))
}));

vi.mock('firebase/firestore', () => ({
  getFirestore: vi.fn(() => ({})),
  doc: vi.fn((db, col, key) => ({ db, col, key })),
  getDoc: vi.fn(),
  setDoc: vi.fn()
}));

vi.mock('../../config/firebase.js', () => ({
  db: {}
}));

describe('PlayerRepository Infrastructure Integration & Fallback Tests', () => {
  let mockDb;
  let cacheAdapter;
  let repository;
  const testUsername = 'test_repo_thug';

  beforeEach(() => {
    vi.clearAllMocks();
    mockDb = { type: 'mock_firestore' };
    cacheAdapter = new LocalStorageCache();
    repository = new PlayerRepository(mockDb, cacheAdapter);
    
    // Clear mock cache map
    cacheAdapter._inMemoryFallback.clear();
    if (typeof window !== 'undefined' && window.localStorage && typeof window.localStorage.removeItem === 'function') {
      window.localStorage.removeItem(`focused_hertz_${testUsername}_game_state`);
    }
  });

  describe('Constructor Requirements', () => {
    it('should throw if db reference is not provided', () => {
      expect(() => new PlayerRepository(null)).toThrow("[PlayerRepository] DB reference is required.");
    });

    it('should successfully instantiate with db and optional cacheAdapter', () => {
      const repo = new PlayerRepository(mockDb, cacheAdapter);
      expect(repo.db).toBe(mockDb);
      expect(repo.cacheAdapter).toBe(cacheAdapter);
    });
  });

  describe('loadPlayerState Method', () => {
    it('should load state from Firestore when document exists', async () => {
      const mockRawData = {
        username: testUsername,
        money: 15000,
        turns: 40,
        isPremium: true
      };

      vi.mocked(getDoc).mockResolvedValueOnce({
        exists: () => true,
        data: () => mockRawData
      });

      const playerEntity = await repository.loadPlayerState(testUsername);

      expect(playerEntity).toBeInstanceOf(Player);
      expect(playerEntity.username).toBe(testUsername);
      expect(playerEntity.money).toBe(15000);
      expect(playerEntity.turns).toBe(40);
      expect(playerEntity.isPremium).toBe(true);
      expect(getDoc).toHaveBeenCalledTimes(1);
    });

    it('should fallback to local cache when Firestore document does not exist', async () => {
      const cachedRawData = {
        username: testUsername,
        money: 22000,
        turns: 80,
        isPremium: false
      };

      // Firestore mock returns empty
      vi.mocked(getDoc).mockResolvedValueOnce({
        exists: () => false
      });

      // Save raw data to cache fallback
      cacheAdapter.save(testUsername, cachedRawData);

      const playerEntity = await repository.loadPlayerState(testUsername);

      expect(playerEntity).toBeInstanceOf(Player);
      expect(playerEntity.username).toBe(testUsername);
      expect(playerEntity.money).toBe(22000);
      expect(playerEntity.turns).toBe(80);
      expect(playerEntity.isPremium).toBe(false);
    });

    it('should fallback to local cache when Firestore throws an error (offline mode simulation)', async () => {
      const cachedRawData = {
        username: testUsername,
        money: 9000,
        turns: 33
      };

      // Firestore mock throws connection error
      vi.mocked(getDoc).mockRejectedValueOnce(new Error("Firestore Offline Simulation"));

      // Set cache
      cacheAdapter.save(testUsername, cachedRawData);

      const playerEntity = await repository.loadPlayerState(testUsername);

      expect(playerEntity).toBeInstanceOf(Player);
      expect(playerEntity.username).toBe(testUsername);
      expect(playerEntity.money).toBe(9000);
      expect(playerEntity.turns).toBe(33);
    });

    it('should throw if username is missing', async () => {
      await expect(repository.loadPlayerState(null)).rejects.toThrow("[PlayerRepository] Username is required to load player state.");
    });

    it('should return null if neither Firestore nor Cache contains the user profile', async () => {
      vi.mocked(getDoc).mockResolvedValueOnce({
        exists: () => false
      });

      const playerEntity = await repository.loadPlayerState(testUsername);
      expect(playerEntity).toBeNull();
    });

    it('should handle deserialization failure gracefully and return fallback Player', async () => {
      const mockRawData = {
        username: testUsername,
        money: 'not a number',
        // missing fields will cause deserialization to fail or at least we mock it
      };
      
      const deserializeSpy = vi.spyOn(Player, 'deserialize').mockImplementation(() => {
        throw new Error('Deserialization error');
      });
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      vi.mocked(getDoc).mockResolvedValueOnce({
        exists: () => true,
        data: () => mockRawData
      });

      const playerEntity = await repository.loadPlayerState(testUsername);

      expect(playerEntity).toBeInstanceOf(Player);
      expect(playerEntity.username).toBe(testUsername);
      expect(consoleErrorSpy).toHaveBeenCalled();
      
      deserializeSpy.mockRestore();
      consoleErrorSpy.mockRestore();
    });

    it('should call loadPlayerState from load alias', async () => {
      const loadPlayerStateSpy = vi.spyOn(repository, 'loadPlayerState').mockResolvedValue('loaded');
      const result = await repository.load(testUsername);
      expect(loadPlayerStateSpy).toHaveBeenCalledWith(testUsername);
      expect(result).toBe('loaded');
    });
  });

  describe('savePlayerState Method', () => {
    it('should call savePlayerState from save alias', async () => {
      const savePlayerStateSpy = vi.spyOn(repository, 'savePlayerState').mockResolvedValue('saved');
      const mockPlayer = new Player(testUsername, {});
      const result = await repository.save(mockPlayer);
      expect(savePlayerStateSpy).toHaveBeenCalledWith(testUsername, mockPlayer);
      expect(result).toBe('saved');
    });

    it('should throw if playerEntity is missing in save alias', async () => {
      await expect(repository.save(null)).rejects.toThrow("[PlayerRepository] Player Entity is required to save.");
    });
    
    it('should catch cache load errors in fallback', async () => {
      const badCache = { load: () => { throw new Error('cache read fail'); } };
      const customRepo = new PlayerRepository(mockDb, badCache);
      vi.mocked(getDoc).mockRejectedValueOnce(new Error('db fail'));
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      
      const playerEntity = await customRepo.loadPlayerState(testUsername);
      expect(playerEntity).toBeNull();
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        expect.stringContaining("[PlayerRepository] Local cache fallback retrieval failed for 'test_repo_thug':"),
        expect.any(Error)
      );
      consoleErrorSpy.mockRestore();
    });

    it('should accept an existing FirebaseAdapter instance in constructor', () => {
      const existingAdapter = { fetchPlayerDoc: () => {}, db: mockDb };
      const customRepo = new PlayerRepository(existingAdapter);
      expect(customRepo.firebaseAdapter).toBe(existingAdapter);
      expect(customRepo.db).toBe(mockDb);
    });

    it('should save serialized entity to Firestore and write to local cache', async () => {
      const playerEntity = new Player(testUsername, {
        money: 13500,
        turns: 45,
        isPremium: true
      });

      vi.mocked(setDoc).mockResolvedValueOnce();

      await repository.savePlayerState(testUsername, playerEntity);

      // Verify firestore was called
      expect(setDoc).toHaveBeenCalledTimes(1);

      // Verify cached value
      const cachedData = cacheAdapter.load(testUsername);
      expect(cachedData).toBeDefined();
      expect(cachedData.money).toBe(13500);
      expect(cachedData.turns).toBe(45);
      expect(cachedData.isPremium).toBe(true);
    });

    it('should successfully write to local cache even if Firestore setDoc fails (offline write buffering)', async () => {
      const playerEntity = new Player(testUsername, {
        money: 11000,
        turns: 25
      });

      vi.mocked(setDoc).mockRejectedValueOnce(new Error("Firestore Offline Simulation"));

      await repository.savePlayerState(testUsername, playerEntity);

      // Cache should still successfully get updated with the new state
      const cachedData = cacheAdapter.load(testUsername);
      expect(cachedData).toBeDefined();
      expect(cachedData.money).toBe(11000);
      expect(cachedData.turns).toBe(25);
    });
    it('should throw if username is missing', async () => {
      await expect(repository.savePlayerState(null, {})).rejects.toThrow("[PlayerRepository] Username is required to save player state.");
    });

    it('should throw if playerEntity is missing', async () => {
      await expect(repository.savePlayerState('testuser', null)).rejects.toThrow("[PlayerRepository] Player Entity is required to save player state.");
    });

    it('should call cacheAdapter.set if save is not available', async () => {
      const customCache = { set: vi.fn() };
      const customRepo = new PlayerRepository(mockDb, customCache);
      vi.mocked(setDoc).mockResolvedValueOnce();

      const playerEntity = new Player(testUsername, { money: 100 });
      await customRepo.savePlayerState(testUsername, playerEntity);

      expect(customCache.set).toHaveBeenCalled();
    });

    it('should catch cacheAdapter errors and not crash', async () => {
      const badCache = {
        save: () => { throw new Error('Cache fail'); }
      };
      const customRepo = new PlayerRepository(mockDb, badCache);
      vi.mocked(setDoc).mockResolvedValueOnce();
      
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const playerEntity = new Player(testUsername, { money: 100 });
      await expect(customRepo.savePlayerState(testUsername, playerEntity)).resolves.toBeUndefined();
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        expect.stringContaining("[PlayerRepository] Local cache persistence failed for 'test_repo_thug':"),
        expect.any(Error)
      );
      consoleErrorSpy.mockRestore();
    });
  });

  describe('Property Specifications', () => {
    it('should load property specs successfully', async () => {
      repository.firebaseAdapter.fetchPropertySpecs = vi.fn().mockResolvedValue([
        { id: 'prop1', name: 'Slums Juice Stand', basePrice: 500, type: 'business' }
      ]);

      const catalog = await repository.loadPropertySpecs();
      expect(catalog['prop1']).toBeDefined();
      expect(catalog['prop1'].name).toBe('Slums Juice Stand');
    });

    it('should gracefully handle empty fetch and return default catalog', async () => {
      repository.firebaseAdapter.fetchPropertySpecs = vi.fn().mockResolvedValue([]);
      const catalog = await repository.loadPropertySpecs();
      expect(catalog).toBeDefined();
    });

    it('should gracefully handle fetch errors and return default catalog', async () => {
      repository.firebaseAdapter.fetchPropertySpecs = vi.fn().mockRejectedValue(new Error('Fetch err'));
      const consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      
      const catalog = await repository.loadPropertySpecs();
      expect(catalog).toBeDefined();
      expect(consoleWarnSpy).toHaveBeenCalled();
      consoleWarnSpy.mockRestore();
    });

    it('should throw error when saving spec without id', async () => {
      await expect(repository.savePropertySpec({ name: 'foo' })).rejects.toThrow("[PlayerRepository] PropertySpec with valid ID is required to save.");
    });

    it('should save property spec successfully', async () => {
      const mockSpec = {
        id: 'prop2',
        name: 'Tech Startup',
        serialize: () => ({ name: 'Tech Startup' })
      };
      repository.firebaseAdapter.savePropertySpec = vi.fn().mockResolvedValue();

      await repository.savePropertySpec(mockSpec);
      expect(repository.firebaseAdapter.savePropertySpec).toHaveBeenCalledWith('prop2', { name: 'Tech Startup' });
    });
  });
});
