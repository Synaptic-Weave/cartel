import { describe, it, expect } from 'vitest';
import { JobSpec } from './JobSpec.js';

describe('JobSpec Model', () => {
  it('can initialize correctly', () => {
    const spec = new JobSpec('test_id', 'Test Job', 'Test Description', 2, 80, 'Muscle', { money: 100, heat: 5, juice: 10, standing: 5 }, 'people');
    expect(spec.id).toBe('test_id');
    expect(spec.title).toBe('Test Job');
    expect(spec.description).toBe('Test Description');
    expect(spec.turnsCost).toBe(2);
    expect(spec.baseSuccess).toBe(80);
    expect(spec.requiredSpecialty).toBe('Muscle');
    expect(spec.rewards.money).toBe(100);
    expect(spec.rewards.heat).toBe(5);
    expect(spec.rewards.juice).toBe(10);
    expect(spec.rewards.standing).toBe(5);
    expect(spec.faction).toBe('people');
  });

  it('can get catalog', () => {
    const catalog = JobSpec.getCatalog();
    expect(catalog.slums).toBeDefined();
    expect(catalog.slums.length).toBeGreaterThan(0);
    expect(catalog.slums[0].id).toBe('sl_1');
  });

  it('can serialize and deserialize', () => {
    const spec = new JobSpec('test_id', 'Test Job', 'Test Description', 2, 80, 'Muscle', { money: 100, heat: 5, juice: 10, standing: 5 }, 'people');
    const json = spec.serialize();
    const newSpec = JobSpec.deserialize(json);
    expect(newSpec.id).toBe('test_id');
    expect(newSpec.title).toBe('Test Job');
    expect(newSpec.rewards.money).toBe(100);
    expect(newSpec.faction).toBe('people');
  });

  it('deserialize null returns null', () => {
    expect(JobSpec.deserialize(null)).toBeNull();
  });
});
