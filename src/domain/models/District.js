/**
 * Coad Archetype: Thing (Green)
 * Encapsulates district attributes and localized respect/juice metrics.
 * Built with strict scoping by player username.
 */
export class District {
  /**
   * @param {string} username - Active player scoping key (Data Isolation)
   * @param {string} id - District unique ID (slums, docks, redlight, industrial, downtown, marina)
   * @param {string} name - Display name of the district
   * @param {string} securityTier - Security tier ('Null-Sec', 'Low-Sec', 'High-Sec')
   * @param {number} requiredJuice - Total respect juice required to unlock entry
   * @param {number} currentJuice - Current respect juice accumulated by player in this district
   */
  constructor(username, id, name, securityTier, requiredJuice, currentJuice = 0) {
    if (!username) {
      throw new Error("District domain model requires a target player's username.");
    }
    this.username = username; // Scoping Key
    this.id = id;
    this.name = name;
    this.securityTier = securityTier;
    this.requiredJuice = requiredJuice;
    this.currentJuice = currentJuice;
  }

  /**
   * Returns district instances initialized for a specific player username based on current juice ratings.
   * @param {string} username 
   * @param {Object.<string, number>} [currentJuiceMap] 
   * @returns {District[]}
   */
  static getDistrictsForPlayer(username, currentJuiceMap = {}) {
    return [
      new District(username, 'slums', 'Slums', 'Null-Sec', 0, currentJuiceMap.slums ?? 20),
      new District(username, 'docks', 'Docks', 'Low-Sec', 15, currentJuiceMap.docks ?? 0),
      new District(username, 'redlight', 'Redlight District', 'Low-Sec', 30, currentJuiceMap.redlight ?? 0),
      new District(username, 'industrial', 'Industrial Zone', 'Low-Sec', 45, currentJuiceMap.industrial ?? 0),
      new District(username, 'downtown', 'Downtown Central', 'High-Sec', 60, currentJuiceMap.downtown ?? 0),
      new District(username, 'marina', 'Marina Port', 'High-Sec', 80, currentJuiceMap.marina ?? 0)
    ];
  }

  /**
   * Check if the district is unlocked based on total player respect juice.
   * @param {number} totalPlayerJuice 
   * @returns {boolean}
   */
  isUnlocked(totalPlayerJuice) {
    return totalPlayerJuice >= this.requiredJuice;
  }

  /**
   * Serialization schema mapping for DB/JSON compatibility.
   */
  serialize() {
    return {
      username: this.username,
      id: this.id,
      name: this.name,
      securityTier: this.securityTier,
      requiredJuice: this.requiredJuice,
      currentJuice: this.currentJuice
    };
  }

  /**
   * Deserialization factory.
   */
  static deserialize(json, username) {
    if (!json) return null;
    const scopeUser = username || json.username;
    return new District(
      scopeUser,
      json.id,
      json.name,
      json.securityTier,
      json.requiredJuice,
      json.currentJuice ?? 0
    );
  }
}
