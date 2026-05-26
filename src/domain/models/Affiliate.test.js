import { describe, it, expect, beforeEach } from 'vitest';
import { Affiliate } from './Affiliate.js';

describe('Affiliate Model', () => {
  let affiliate;

  beforeEach(() => {
    affiliate = new Affiliate('test_user', { name: 'Bob' });
  });

  it('initializes correctly', () => {
    expect(affiliate.username).toBe('test_user');
    expect(affiliate.name).toBe('Bob');
    expect(affiliate.state).toBe('active');
  });

  it('throws if instantiated without a username', () => {
    expect(() => new Affiliate()).toThrow();
  });

  it('can serialize and deserialize', () => {
    const json = affiliate.serialize();
    const newAffiliate = Affiliate.deserialize(json);
    expect(newAffiliate.username).toBe('test_user');
    expect(newAffiliate.name).toBe('Bob');
  });

  it('returns null if deserializing empty json', () => {
    expect(Affiliate.deserialize(null)).toBeNull();
  });

  it('assigns property', () => {
    affiliate.assignToProperty('prop_1');
    expect(affiliate.assignedPropertyId).toBe('prop_1');
  });

  it('can rest', () => {
    affiliate.rest();
    expect(affiliate.state).toBe('resting');
  });

  it('can activate', () => {
    affiliate.rest();
    affiliate.activate();
    expect(affiliate.state).toBe('active');
  });

  it('can recover', () => {
    affiliate.state = 'jailed';
    affiliate.recover();
    expect(affiliate.state).toBe('active');
  });

  it('gets correct recovery cost', () => {
    affiliate.state = 'jailed';
    expect(affiliate.getRecoveryCost()).toBe(3000);
    
    affiliate.state = 'hospitalized';
    expect(affiliate.getRecoveryCost()).toBe(2000);
    
    affiliate.state = 'active';
    expect(affiliate.getRecoveryCost()).toBe(0);
  });
});
