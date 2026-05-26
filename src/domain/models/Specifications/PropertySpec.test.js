import { describe, it, expect } from 'vitest';
import { PropertySpec } from './PropertySpec.js';

describe('PropertySpec Model', () => {
  it('can initialize correctly', () => {
    const spec = new PropertySpec('test', 'Test Spec', 100, 50, 2, 10, 'Icon', 5, 1000);
    expect(spec.id).toBe('test');
    expect(spec.name).toBe('Test Spec');
    expect(spec.cost).toBe(100);
    expect(spec.passiveIncome).toBe(50);
    expect(spec.heatGeneration).toBe(2);
    expect(spec.baseDefense).toBe(10);
    expect(spec.icon).toBe('Icon');
    expect(spec.juiceGeneration).toBe(5);
    expect(spec.maxAccumulatedCash).toBe(1000);
  });

  it('can get catalog', () => {
    PropertySpec.catalog = null;
    const catalog = PropertySpec.getCatalog();
    expect(catalog.LAUNDROMAT).toBeDefined();
    expect(catalog.DRUGLAB).toBeDefined();
    expect(catalog.SAFEHOUSE).toBeDefined();
  });

  it('can set catalog', () => {
    PropertySpec.setCatalog({ test: new PropertySpec('test', 'Test Spec', 100, 50, 2, 10, 'Icon') });
    expect(PropertySpec.getCatalog().test).toBeDefined();
    PropertySpec.catalog = null; // reset
  });

  it('can serialize and deserialize', () => {
    const spec = new PropertySpec('test', 'Test Spec', 100, 50, 2, 10, 'Icon', 5, 1000);
    const json = spec.serialize();
    const newSpec = PropertySpec.deserialize(json);
    expect(newSpec.id).toBe('test');
    expect(newSpec.name).toBe('Test Spec');
    expect(newSpec.cost).toBe(100);
    expect(newSpec.juiceGeneration).toBe(5);
    expect(newSpec.maxAccumulatedCash).toBe(1000);
  });

  it('deserialize null returns null', () => {
    expect(PropertySpec.deserialize(null)).toBeNull();
  });
});
