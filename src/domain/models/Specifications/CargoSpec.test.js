import { describe, it, expect } from 'vitest';
import { CargoSpec } from './CargoSpec.js';

describe('CargoSpec Model', () => {
  it('can initialize correctly', () => {
    const spec = new CargoSpec('test', 'Test Cargo', 100, 2);
    expect(spec.id).toBe('test');
    expect(spec.name).toBe('Test Cargo');
    expect(spec.basePrice).toBe(100);
    expect(spec.volumeIndex).toBe(2);
  });

  it('can get catalog', () => {
    const catalog = CargoSpec.getCatalog();
    expect(catalog.precursors).toBeDefined();
    expect(catalog.precursors.name).toBe('Chemical Precursors');
  });

  it('can serialize and deserialize', () => {
    const spec = new CargoSpec('test', 'Test Cargo', 100, 2);
    const json = spec.serialize();
    const newSpec = CargoSpec.deserialize(json);
    expect(newSpec.id).toBe('test');
    expect(newSpec.name).toBe('Test Cargo');
    expect(newSpec.basePrice).toBe(100);
    expect(newSpec.volumeIndex).toBe(2);
  });

  it('deserialize null returns null', () => {
    expect(CargoSpec.deserialize(null)).toBeNull();
  });

  it('deserialize without volumeIndex uses default 1', () => {
    const spec = CargoSpec.deserialize({ id: 'test', name: 'Test Cargo', basePrice: 100 });
    expect(spec.volumeIndex).toBe(1);
  });
});
