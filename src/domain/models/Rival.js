/**
 * Coad Archetype: Thing (Green)
 * Encapsulates competing rival cartels, their base operations, combat power metrics, and protective shields.
 */
export class Rival {
  /**
   * @param {string} username - Active player scoping key (Data Isolation)
   * @param {object} [data] - Rival attributes configuration
   */
  constructor(username, data = {}) {
    if (!username) {
      throw new Error("Rival domain model requires a target player's username.");
    }
    this.username = username; // Scoping Key
    this.id = data.id || 'rival_' + Math.random().toString(36).substring(2, 9);
    this.name = data.name || 'Competing Syndicate';
    this.activeDistrict = data.activeDistrict || 'slums';
    this.power = data.power ?? 30;
    this.shield = data.shield ?? false;
  }

  /**
   * Activates active shield on rival cartel.
   */
  activateShield() {
    this.shield = true;
  }

  /**
   * Lowers/breaks rival cartel shield.
   */
  breakShield() {
    this.shield = false;
  }

  /**
   * Increases power rating of rival cartel.
   * @param {number} delta 
   */
  boostPower(delta = 5) {
    this.power += delta;
  }

  /**
   * Serialization schema mapping for DB/JSON compatibility.
   */
  serialize() {
    return {
      username: this.username,
      id: this.id,
      name: this.name,
      activeDistrict: this.activeDistrict,
      power: this.power,
      shield: this.shield
    };
  }

  /**
   * Deserialization factory.
   */
  static deserialize(json, username) {
    if (!json) return null;
    const scopeUser = username || json.username;
    return new Rival(scopeUser, json);
  }
}
