/**
 * Coad Archetype: Description (Blue)
 * Represents catalog/specification entries for cargo/commodities available for smuggling.
 * Shared, fungible, and read-only.
 */
export class CargoSpec {
  /**
   * @param {string} id - Unique commodity identifier (e.g. 'precursors', 'stims')
   * @param {string} name - Display name of the contraband commodity
   * @param {number} basePrice - Global wholesale market value index
   * @param {number} volumeIndex - Weight or volume occupancy coefficient in cargo holds (default 1)
   */
  constructor(id, name, basePrice, volumeIndex = 1) {
    this.id = id;
    this.name = name;
    this.basePrice = basePrice;
    this.volumeIndex = volumeIndex;
  }

  /**
   * Returns the master blue specification catalog of smuggling commodities.
   * @returns {Object.<string, CargoSpec>}
   */
  static getCatalog() {
    return {
      precursors: new CargoSpec('precursors', 'Chemical Precursors', 250, 1),
      stims: new CargoSpec('stims', 'Contraband Stims', 120, 1),
      weapons: new CargoSpec('weapons', 'Military Weapons Crate', 1500, 1),
      counterfeit: new CargoSpec('counterfeit', 'Counterfeit Banknotes', 400, 1)
    };
  }

  /**
   * Serialization schema mapping for DB/JSON compatibility.
   */
  serialize() {
    return {
      id: this.id,
      name: this.name,
      basePrice: this.basePrice,
      volumeIndex: this.volumeIndex
    };
  }

  /**
   * Deserialization factory.
   */
  static deserialize(json) {
    if (!json) return null;
    return new CargoSpec(
      json.id,
      json.name,
      json.basePrice,
      json.volumeIndex ?? 1
    );
  }
}
