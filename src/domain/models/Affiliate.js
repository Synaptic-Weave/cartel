/**
 * Coad Archetype: Thing (Green)
 * Encapsulates hired crew members (specialists, muscle, drivers, inside contacts) on the syndicate payroll.
 */
export class Affiliate {
  /**
   * @param {string} username - Active player scoping key (Data Isolation)
   * @param {object} [data] - Affiliate attributes configuration
   */
  constructor(username, data = {}) {
    if (!username) {
      throw new Error("Affiliate domain model requires a target player's username.");
    }
    this.username = username; // Scoping Key
    this.id = data.id || 'crew_' + Math.random().toString(36).substring(2, 9);
    this.name = data.name || 'Unnamed Operative';
    this.specialty = data.specialty || 'Muscle'; // Muscle | Wheelman | Hacker | Inside Man
    this.cost = data.cost ?? 1000;
    this.upkeep = data.upkeep ?? 50;
    this.description = data.description || '';
    this.state = data.state || 'active'; // 'active' | 'resting' | 'jailed' | 'hospitalized'
    this.assignedPropertyId = data.assignedPropertyId ?? null;
  }

  /**
   * Assigns this crew member to guard a property.
   * @param {string|null} propertyId 
   */
  assignToProperty(propertyId) {
    this.assignedPropertyId = propertyId;
  }

  /**
   * Sets affiliate status to resting.
   */
  rest() {
    this.state = 'resting';
  }

  /**
   * Activates affiliate.
   */
  activate() {
    this.state = 'active';
  }

  /**
   * Cures/liberates this affiliate, changing status to active.
   */
  recover() {
    this.state = 'active';
  }

  /**
   * Gets cure/bribe cost to recover affiliate from jail or hospital.
   * @returns {number} Cash cost
   */
  getRecoveryCost() {
    if (this.state === 'jailed') return 3000;
    if (this.state === 'hospitalized') return 2000;
    return 0;
  }

  /**
   * Serialization schema mapping for DB/JSON compatibility.
   */
  serialize() {
    return {
      username: this.username,
      id: this.id,
      name: this.name,
      specialty: this.specialty,
      cost: this.cost,
      upkeep: this.upkeep,
      description: this.description,
      state: this.state,
      assignedPropertyId: this.assignedPropertyId
    };
  }

  /**
   * Deserialization factory.
   */
  static deserialize(json, username) {
    if (!json) return null;
    const scopeUser = username || json.username;
    return new Affiliate(scopeUser, json);
  }
}
