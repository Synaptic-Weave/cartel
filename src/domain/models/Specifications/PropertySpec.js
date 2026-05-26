/**
 * Coad Archetype: Description (Blue)
 * Represents catalog/specification entries for Property templates (Laundromat, Drug Lab, Safehouse).
 * Shared, fungible, and read-only.
 */
export class PropertySpec {
  static catalog = null;

  /**
   * @param {string} id - The unique type identifier (e.g. 'LAUNDROMAT', 'DRUGLAB', 'SAFEHOUSE')
   * @param {string} name - Display name of the property front
   * @param {number} cost - Liquid money capital required to establish
   * @param {number} passiveIncome - Cash generated per turn ticked
   * @param {number} heatGeneration - Heat increased per turn ticked
   * @param {number} baseDefense - Default structural defense rating
   * @param {string} icon - Lucide icon identifier key
   * @param {number} juiceGeneration - Respect/Juice generated per turn ticked
   * @param {number} maxAccumulatedCash - Maximum cash that can accumulate at this property
   */
  constructor(id, name, cost, passiveIncome, heatGeneration, baseDefense, icon, juiceGeneration = 0, maxAccumulatedCash = 2500) {
    this.id = id;
    this.name = name;
    this.cost = cost;
    this.passiveIncome = passiveIncome;
    this.heatGeneration = heatGeneration;
    this.baseDefense = baseDefense;
    this.icon = icon;
    this.juiceGeneration = juiceGeneration;
    this.maxAccumulatedCash = maxAccumulatedCash;
  }

  /**
   * Returns the master blue specification catalog of available property templates.
   * Mirrors properties of PROPERTY_TYPES in the legacy game context.
   * @returns {Object.<string, PropertySpec>}
   */
  static getCatalog() {
    if (!PropertySpec.catalog) {
      PropertySpec.catalog = {
        LAUNDROMAT: new PropertySpec('LAUNDROMAT', 'Laundromat Front', 8000, 200, 0, 10, 'Wash', 0, 2500),
        DRUGLAB: new PropertySpec('DRUGLAB', 'Chemical Chemistry Lab', 15000, 650, 3, 5, 'Flask', 0, 5000),
        SAFEHOUSE: new PropertySpec('SAFEHOUSE', 'Syndicate Safehouse HQ', 30000, 0, -2, 25, 'Shield', 0, 2500)
      };
    }
    return PropertySpec.catalog;
  }

  /**
   * Allows overwriting the in-memory specifications catalog.
   * @param {Object.<string, PropertySpec>} newCatalog
   */
  static setCatalog(newCatalog) {
    PropertySpec.catalog = newCatalog;
  }

  /**
   * Serialization schema mapping for DB/JSON compatibility.
   */
  serialize() {
    return {
      id: this.id,
      name: this.name,
      cost: this.cost,
      passiveIncome: this.passiveIncome,
      heatGeneration: this.heatGeneration,
      baseDefense: this.baseDefense,
      icon: this.icon,
      juiceGeneration: this.juiceGeneration,
      maxAccumulatedCash: this.maxAccumulatedCash
    };
  }

  /**
   * Deserialization factory.
   */
  static deserialize(json) {
    if (!json) return null;
    return new PropertySpec(
      json.id,
      json.name,
      json.cost,
      json.passiveIncome,
      json.heatGeneration,
      json.baseDefense,
      json.icon,
      json.juiceGeneration ?? 0,
      json.maxAccumulatedCash ?? 2500
    );
  }
}
