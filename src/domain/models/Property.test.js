import { describe, it, expect, beforeEach } from 'vitest';
import { Property } from './Property.js';

describe('Property Model', () => {
  let property;

  beforeEach(() => {
    property = new Property('test_user', { name: 'Test Safehouse', type: 'SAFEHOUSE' });
  });

  it('initializes correctly', () => {
    expect(property.username).toBe('test_user');
    expect(property.name).toBe('Test Safehouse');
    expect(property.accumulatedCash).toBe(0);
  });

  it('throws if instantiated without a username', () => {
    expect(() => new Property()).toThrow();
  });

  it('can serialize and deserialize', () => {
    const json = property.serialize();
    const newProperty = Property.deserialize(json);
    expect(newProperty.username).toBe('test_user');
    expect(newProperty.name).toBe('Test Safehouse');
  });

  it('returns null if deserializing empty json', () => {
    expect(Property.deserialize(null)).toBeNull();
  });

  it('claims accumulated cash', () => {
    property.accumulatedCash = 1000;
    const claimed = property.claimAccumulatedCash();
    expect(claimed).toBe(1000);
    expect(property.accumulatedCash).toBe(0);
  });

  it('upgrades security', () => {
    const cost = property.upgradeSecurity('reinforcedDoors');
    expect(cost).toBe(1500);
    expect(property.upgrades.reinforcedDoors).toBe(true);

    const cost2 = property.upgradeSecurity('reinforcedDoors');
    expect(cost2).toBe(0); // already upgraded

    const cost3 = property.upgradeSecurity('cctv');
    expect(cost3).toBe(1500);
    expect(property.upgrades.cctv).toBe(true);

    const cost4 = property.upgradeSecurity('guards');
    expect(cost4).toBe(2500);
    expect(property.upgrades.guards).toBe(1);
  });

  it('assigns guard', () => {
    property.assignGuard('aff_1');
    expect(property.activeGuardAffiliateId).toBe('aff_1');
  });

  it('ticks passive income', () => {
    const spec = { passiveIncome: 100 };
    property.tickPassiveIncome(2, spec);
    expect(property.accumulatedCash).toBe(200);
  });

  it('ignores tick if no passive income', () => {
    const spec = { passiveIncome: 0 };
    property.tickPassiveIncome(2, spec);
    expect(property.accumulatedCash).toBe(0);
  });

  it('respects drug lab max cap', () => {
    const lab = new Property('test_user', { type: 'DRUGLAB' });
    const spec = { passiveIncome: 1000 };
    lab.tickPassiveIncome(10, spec);
    expect(lab.accumulatedCash).toBe(5000); // 1000 * 10 is 10000, cap is 5000
  });

  it('respects default max cap', () => {
    const spec = { passiveIncome: 1000 };
    property.tickPassiveIncome(10, spec);
    expect(property.accumulatedCash).toBe(2500); // 1000 * 10 is 10000, cap is 2500
  });
});
