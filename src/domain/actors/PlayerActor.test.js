import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PlayerActor } from './PlayerActor.js';
import { ActorRegistry } from './ActorRegistry.js';

vi.mock('firebase/functions', () => ({
  getFunctions: vi.fn(),
  httpsCallable: vi.fn(() => vi.fn())
}));

vi.mock('../../config/firebase.js', () => ({
  app: {},
  db: {}
}));

describe('PlayerActor and ActorRegistry Coverage', () => {
  let mockRepo;
  
  beforeEach(() => {
    mockRepo = {
      load: vi.fn(),
      save: vi.fn()
    };
    ActorRegistry.clearAll();
  });

  describe('ActorRegistry', () => {
    it('should throw error if username is missing', () => {
      expect(() => ActorRegistry.getActor(null, {}, mockRepo)).toThrowError();
    });

    it('should throw error if repository is missing when creating', () => {
      expect(() => ActorRegistry.getActor('user1', {}, null)).toThrowError();
    });

    it('should support instance aliases', () => {
      const registry = new ActorRegistry();
      const actor = registry.getOrCreateActor('user2', mockRepo);
      expect(actor).toBeInstanceOf(PlayerActor);
      
      registry.disposeActor('user2');
      expect(ActorRegistry.hasActor('user2')).toBe(false);
      
      registry.getOrCreateActor('user3', mockRepo);
      registry.clear();
      expect(ActorRegistry.hasActor('user3')).toBe(false);
    });

    it('hasActor should return false for missing username', () => {
      expect(ActorRegistry.hasActor(null)).toBe(false);
      expect(ActorRegistry.clearActor(null)).toBe(false);
    });
  });

  describe('PlayerActor', () => {
    it('constructor variations and errors', () => {
      expect(() => new PlayerActor(null, mockRepo)).toThrowError();
      expect(() => new PlayerActor('u1', null)).toThrowError();

      // arg2 is msgBus, arg3 is repo, arg4 is svcs
      const actor2 = new PlayerActor('u1', {}, mockRepo, { s1: 1 });
      expect(actor2.playerRepository).toBe(mockRepo);

      // arg2 is repo, arg3 is svcs
      const actor3 = new PlayerActor('u1', mockRepo, { s2: 2 });
      expect(actor3.playerRepository).toBe(mockRepo);

      // arg2 is repo, arg3 is undefined
      const actor4 = new PlayerActor('u1', mockRepo);
      expect(actor4.playerRepository).toBe(mockRepo);

      // check early return in _notifySubscribers
      actor4._player = null;
      actor4._notifySubscribers(); // should not throw
    });

    it('send should reject on invalid message', async () => {
      const actor = new PlayerActor('u1', mockRepo);
      await expect(actor.send(null)).rejects.toThrowError();
      await expect(actor.send({ type: 123 })).rejects.toThrowError();
    });

    it('dispatch is an alias to send', async () => {
      const actor = new PlayerActor('u1', mockRepo);
      await expect(actor.dispatch({ type: 123 })).rejects.toThrowError();
    });

    it('subscribe should throw if callback is not a function', () => {
      const actor = new PlayerActor('u1', mockRepo);
      expect(() => actor.subscribe(null)).toThrowError();
    });
    
    it('subscribe should catch errors if callback throws during initial notify', async () => {
      const actor = new PlayerActor('u1', mockRepo);
      mockRepo.load.mockResolvedValueOnce({ username: 'u1' });
      await actor.send({ type: 'INITIALIZE_STATE' });
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      actor.subscribe(() => { throw new Error('Subscriber error') });
      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });

    it('should throw error for unhandled message type', async () => {
      const actor = new PlayerActor('u1', mockRepo);
      mockRepo.load.mockResolvedValueOnce({});
      await expect(actor.send({ type: 'UNKNOWN_MSG' })).rejects.toThrowError();
    });

    it('should lazy load state correctly and notify subscribers', async () => {
      const actor = new PlayerActor('u1', mockRepo);
      mockRepo.load.mockResolvedValueOnce(null); // will trigger new Player()
      
      const spy = vi.fn();
      actor.subscribe(spy);
      
      await actor.send({ type: 'GET_STATE' });
      
      expect(actor.state).not.toBeNull();
      // Should create new player and save
      expect(mockRepo.save).toHaveBeenCalled();
    });

    it('should handle remote action failure', async () => {
      const actor = new PlayerActor('u1', mockRepo);
      mockRepo.load.mockResolvedValueOnce({});
      
      actor.executeAction = vi.fn().mockRejectedValue(new Error('Network error'));
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      
      await expect(actor.send({ type: 'TICK_TURN' })).rejects.toThrowError('Network error');
      
      consoleSpy.mockRestore();
    });

    it('should correctly dispatch all handlers', async () => {
      const actor = new PlayerActor('u1', mockRepo);
      mockRepo.load.mockResolvedValue({});
      
      actor.executeAction = vi.fn().mockResolvedValue({ data: { success: true } });

      const types = [
        'TICK_TURN', 'TRAVEL_DISTRICT', 'BUY_CARGO', 'SELL_CARGO',
        'EXECUTE_JOB', 'EXECUTE_RAID', 'PURCHASE_PROPERTY', 'UPGRADE_PROPERTY',
        'CLAIM_PROPERTY_CASH', 'ASSIGN_CREW_GUARD', 'RECRUIT_AFFILIATE',
        'RELEASE_AFFILIATE', 'CURE_AFFILIATE', 'BRIBE_COPS'
      ];

      for (const t of types) {
        const res = await actor.send({ type: t, payload: { a: 1 } });
        expect(res).toEqual({ success: true });
        expect(actor.executeAction).toHaveBeenCalledWith({ type: t, payload: { a: 1 } });
      }
    });

    it('should handle reset state', async () => {
      const actor = new PlayerActor('u1', mockRepo);
      mockRepo.load.mockResolvedValueOnce(null);
      const res = await actor.send({ type: 'RESET_STATE', payload: { money: 500 } });
      expect(res.money).toBe(500);
    });

    it('should handle get state returning serialized player', async () => {
      const actor = new PlayerActor('u1', mockRepo);
      mockRepo.load.mockResolvedValueOnce(null);
      // Let's create the state first via init
      await actor.send({ type: 'INITIALIZE_STATE' });
      // Then get state
      const res = await actor.send({ type: 'GET_STATE' });
      expect(res.username).toBe('u1');
    });
    
    it('should handle update tutorial step', async () => {
      const actor = new PlayerActor('u1', mockRepo);
      mockRepo.load.mockResolvedValueOnce({ username: 'u1', tutorialStep: 'step1' });
      await actor.send({ type: 'UPDATE_TUTORIAL_STEP', payload: { step: 'step2' } });
      expect(actor.state.tutorialStep).toBe('step2');
    });

    it('should handle start, skip, and complete tutorial', async () => {
      const actor = new PlayerActor('u1', mockRepo);
      mockRepo.load.mockResolvedValueOnce({});
      
      await actor.send({ type: 'START_TUTORIAL' });
      expect(actor.state.isTutorialActive).toBe(true);
      
      await actor.send({ type: 'SKIP_TUTORIAL' });
      expect(actor.state.hasCompletedTutorial).toBe(true);
      expect(actor.state.isTutorialActive).toBe(false);
      
      await actor.send({ type: 'START_TUTORIAL' });
      await actor.send({ type: 'COMPLETE_TUTORIAL' });
      expect(actor.state.hasCompletedTutorial).toBe(true);
      expect(actor.state.isTutorialActive).toBe(false);
    });

    it('should catch subscriber error during normal notify', async () => {
      const actor = new PlayerActor('u1', mockRepo);
      mockRepo.load.mockResolvedValueOnce({});
      await actor.send({ type: 'INITIALIZE_STATE' });
      
      const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
      actor.subscribe(() => { throw new Error('sub error'); });
      actor._notifySubscribers();
      expect(spy).toHaveBeenCalled();
      spy.mockRestore();
    });

    it('should handle INITIALIZE_STATE early return if already initialized', async () => {
      const actor = new PlayerActor('u1', mockRepo);
      mockRepo.load.mockResolvedValueOnce({});
      await actor.send({ type: 'INITIALIZE_STATE' });
      const res = await actor.send({ type: 'INITIALIZE_STATE' });
      expect(res).toBe(actor.state);
    });

    it('should handle INITIALIZE_STATE creating a new player', async () => {
      const actor = new PlayerActor('u1', mockRepo);
      mockRepo.load.mockResolvedValueOnce(null);
      const res = await actor.send({ type: 'INITIALIZE_STATE', payload: { money: 100 } });
      expect(mockRepo.save).toHaveBeenCalled();
      expect(res.money).toBe(100);
    });
  });
});
