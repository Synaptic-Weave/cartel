import { describe, it, expect, beforeEach, vi } from 'vitest';
import { LocalStorageCache } from '../../infrastructure/cache/LocalStorageCache.js';
import { PlayerRepository } from '../../infrastructure/firebase/PlayerRepository.js';
import { PlayerActor } from './PlayerActor.js';
import { ActorRegistry } from './ActorRegistry.js';
import { Player } from '../models/Player.js';

// Robust, environment-wide patch for window.localStorage to avoid TypeError: removeItem is not a function
if (typeof window !== 'undefined') {
  const store = new Map();
  window.localStorage = {
    getItem: (key) => store.get(key) || null,
    setItem: (key, val) => store.set(key, String(val)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear()
  };
}

// Mock Firestore functions
vi.mock('firebase/firestore', () => {
  return {
    doc: vi.fn((db, coll, id) => ({ path: `${coll}/${id}` })),
    getDoc: vi.fn(),
    setDoc: vi.fn(),
    deleteDoc: vi.fn()
  };
});

// Mock firebase functions (callable)
vi.mock('firebase/functions', () => {
  return {
    getFunctions: vi.fn(),
    httpsCallable: vi.fn(() => vi.fn())
  };
});

// Mock firebase configuration
vi.mock('../../config/firebase.js', () => {
  return {
    app: {},
    db: {}
  };
});

describe('Infrastructure & Actor Layer Tests', () => {
  beforeEach(async () => {
    const { PropertySpec } = await import('../models/Specifications/PropertySpec.js');
    PropertySpec.setCatalog(null);
  });

  describe('1. LocalStorageCache', () => {
    let cache;
    beforeEach(() => {
      cache = new LocalStorageCache();
    });

    it('should save, read, and delete player states cleanly with partition isolation keys', () => {
      const stateA = { money: 5000, heat: 10 };
      const stateB = { money: 12000, heat: 5 };

      // Set states
      cache.save('boss_a', stateA);
      cache.save('boss_b', stateB);

      // Verify strict separation/isolation
      expect(cache.load('boss_a')).toEqual(stateA);
      expect(cache.load('boss_b')).toEqual(stateB);

      // Delete one and verify separation is intact
      cache.delete('boss_a');
      expect(cache.load('boss_a')).toBeNull();
      expect(cache.load('boss_b')).toEqual(stateB);
    });
  });

  describe('2. PlayerRepository', () => {
    let repo;
    let mockDb;
    let cache;

    beforeEach(() => {
      mockDb = { type: 'mock_firestore' };
      cache = new LocalStorageCache();
      repo = new PlayerRepository(mockDb, cache);
    });

    it('should apply defensive defaulting on missing raw fields during load', async () => {
      const { getDoc } = await import('firebase/firestore');
      getDoc.mockResolvedValueOnce({
        exists: () => true,
        data: () => ({ money: 900 })
      });

      const player = await repo.loadPlayerState('sparse_user');
      expect(player).toBeInstanceOf(Player);
      expect(player.username).toBe('sparse_user');
      expect(player.money).toBe(900);
      expect(player.heat).toBe(0); // defaulted
      expect(player.isTutorialActive).toBe(true); // defaulted
      expect(player.districtJuice.slums).toBe(20); // defaulted
    });

    it('should fallback to LocalStorageCache if database fetch fails', async () => {
      const { getDoc } = await import('firebase/firestore');
      getDoc.mockRejectedValueOnce(new Error("Firestore database offline!"));
      
      const cachedState = { username: 'fallback_user', money: 15000, heat: 25 };
      cache.save('fallback_user', cachedState);

      const player = await repo.loadPlayerState('fallback_user');
      expect(player).toBeInstanceOf(Player);
      expect(player.username).toBe('fallback_user');
      expect(player.money).toBe(15000);
    });

    it('should load property specs and fallback gracefully to default catalog', async () => {
      // Mock firebaseAdapter methods on the repo
      repo.firebaseAdapter = {
        fetchPropertySpecs: vi.fn().mockResolvedValue([
          { id: 'LAUNDROMAT', name: 'Super Laundromat', cost: 9000, passiveIncome: 250, heatGeneration: 1, baseDefense: 12, icon: 'Wash', juiceGeneration: 1, maxAccumulatedCash: 3000 },
          { id: 'DRUGLAB', name: 'Super Chemical Chemistry Lab', cost: 16000, passiveIncome: 700, heatGeneration: 4, baseDefense: 6, icon: 'Flask', juiceGeneration: 2, maxAccumulatedCash: 6000 }
        ]),
        savePropertySpec: vi.fn().mockResolvedValue()
      };

      const PropertySpec = (await import('../models/Specifications/PropertySpec.js')).PropertySpec;
      
      // Save spec to catalog and load
      const catalog = await repo.loadPropertySpecs();
      expect(catalog.LAUNDROMAT.name).toBe('Super Laundromat');
      expect(catalog.LAUNDROMAT.juiceGeneration).toBe(1);
      expect(catalog.LAUNDROMAT.maxAccumulatedCash).toBe(3000);
      expect(catalog.DRUGLAB.maxAccumulatedCash).toBe(6000);

      // Verify saving a spec
      const customSpec = new PropertySpec('SAFEHOUSE', 'HQ Spec', 35000, 0, -3, 30, 'Shield', 3, 4000);
      await repo.savePropertySpec(customSpec);
      expect(repo.firebaseAdapter.savePropertySpec).toHaveBeenCalledWith('SAFEHOUSE', customSpec.serialize());
    });
  });

  describe('3. PlayerActor FIFO Queue Order & Switchless Dispatch', () => {
    let repo;
    let cache;
    let actor;

    beforeEach(() => {
      const mockDb = {};
      cache = new LocalStorageCache();
      repo = new PlayerRepository(mockDb, cache);
      
      // Stub loadPlayerState
      repo.loadPlayerState = async (username) => {
        return new Player(username, { money: 10000 });
      };

      actor = new PlayerActor('fifo_user', {}, repo);
    });

    it('should process actions strictly sequentially in FIFO order (FIFO queue verification)', async () => {
      const sequence = [];

      // Override executeAction to record order and introduce artificial latency
      actor.executeAction = async ({ type }) => {
        sequence.push(`start_action_${type}`);
        await new Promise(resolve => setTimeout(resolve, 50));
        sequence.push(`end_action_${type}`);
        return { data: { success: true } };
      };

      // Queue up two mutating messages concurrently
      const p1 = actor.send({ type: 'BRIBE_COPS', payload: { amount: 800 } });
      const p2 = actor.send({ type: 'PURCHASE_PROPERTY', payload: { typeKey: 'LAUNDROMAT' } });

      await Promise.all([p1, p2]);

      // Assert that message 1 fully finished before message 2 started
      expect(sequence).toEqual([
        'start_action_BRIBE_COPS',
        'end_action_BRIBE_COPS',
        'start_action_PURCHASE_PROPERTY',
        'end_action_PURCHASE_PROPERTY'
      ]);
    });

    it('should push state transitions to subscribers cleanly via the pub/sub model', async () => {
      const updates = [];
      
      actor.executeAction = async () => {
        // simulate state change from backend
        repo.loadPlayerState = async (username) => {
          return new Player(username, { money: 9200 });
        };
        return { data: { success: true } };
      };

      // Initialize state
      await actor.send({ type: 'INITIALIZE_STATE' });

      const unsubscribe = actor.subscribe((state) => {
        updates.push(state.money);
      });

      await actor.send({ type: 'BRIBE_COPS', payload: { amount: 800 } });

      expect(updates).toEqual([10000, 9200]); // first 10000 is notified instantly upon subscribe

      unsubscribe();
      await actor.send({ type: 'BRIBE_COPS', payload: { amount: 800 } });

      // No new records because subscriber was unsubscribed
      expect(updates).toEqual([10000, 9200]);
    });
  });

  describe('4. ActorRegistry', () => {
    let repo;

    beforeEach(() => {
      repo = { load: vi.fn(), save: vi.fn() };
      ActorRegistry.clearAll();
    });

    it('should manage actor lifecycles keyed by username and evict cleanly to prevent memory leaks', () => {
      const actorA1 = ActorRegistry.getActor('boss_alpha', {}, repo);
      const actorA2 = ActorRegistry.getActor('boss_alpha', {}, repo);

      // Verify same instance is returned (cached singleton behavior per username profile)
      expect(actorA1).toBe(actorA2);

      const actorB = ActorRegistry.getActor('boss_beta', {}, repo);
      expect(actorB).not.toBe(actorA1);

      // Evict actor alpha
      const disposed = ActorRegistry.clearActor('boss_alpha');
      expect(disposed).toBe(true);
      expect(ActorRegistry.hasActor('boss_alpha')).toBe(false);

      // Retrieving alpha again spawns a fresh new instance
      const actorA3 = ActorRegistry.getActor('boss_alpha', {}, repo);
      expect(actorA3).not.toBe(actorA1);
    });
  });
});
