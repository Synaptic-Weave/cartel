import { describe, it, expect, beforeEach } from 'vitest';
import { Rival } from './Rival.js';

describe('Rival Model', () => {
  let rival;

  beforeEach(() => {
    rival = new Rival('test_user', { name: 'Test Rival' });
  });

  it('initializes correctly', () => {
    expect(rival.username).toBe('test_user');
    expect(rival.name).toBe('Test Rival');
    expect(rival.shield).toBe(false);
  });

  it('throws if instantiated without a username', () => {
    expect(() => new Rival()).toThrow();
  });

  it('can serialize and deserialize', () => {
    const json = rival.serialize();
    const newRival = Rival.deserialize(json);
    expect(newRival.username).toBe('test_user');
    expect(newRival.name).toBe('Test Rival');
  });

  it('returns null if deserializing empty json', () => {
    expect(Rival.deserialize(null)).toBeNull();
  });

  it('can activate and break shield', () => {
    rival.activateShield();
    expect(rival.shield).toBe(true);

    rival.breakShield();
    expect(rival.shield).toBe(false);
  });

  it('can boost power', () => {
    const initialPower = rival.power;
    rival.boostPower(10);
    expect(rival.power).toBe(initialPower + 10);
    
    rival.boostPower();
    expect(rival.power).toBe(initialPower + 15); // default delta is 5
  });
});
