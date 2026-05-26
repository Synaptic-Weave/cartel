/**
 * Coad Archetype: Thing (Green)
 * Encapsulates built syndicate safehouses, fronts, and labs.
 * Tracks accumulated passive cash, defense systems, upgrades, and guard assignments.
 */
export class Property {
  /**
   * @param {string} username - Active player scoping key (Data Isolation)
   * @param {object} [data] - Property attributes configuration
   */
  constructor(username, data = {}) {
    if (!username) {
      throw new Error("Property domain model requires a target player's username.");
    }
    this.username = username; // Scoping Key
    this.id = data.id || 'prop_' + Math.random().toString(36).substring(2, 9);
    this.name = data.name || 'Starter Safehouse HQ';
    this.districtId = data.districtId || 'slums';
    this.type = data.type || 'SAFEHOUSE'; // SAFEHOUSE | LAUNDROMAT | DRUGLAB
    this.defenseRating = data.defenseRating ?? 25;
    this.upgrades = data.upgrades || { guards: 0, reinforcedDoors: false, cctv: false };
    this.accumulatedCash = data.accumulatedCash ?? 0;
    this.activeGuardAffiliateId = data.activeGuardAffiliateId ?? null;
  }

  /**
   * Claims and flushes accumulated passive cash.
   * @returns {number} Collected cash reward.
   */
  claimAccumulatedCash() {
    const cash = this.accumulatedCash;
    this.accumulatedCash = 0;
    return cash;
  }

  /**
   * Upgrades a property security aspect.
   * @param {string} upgradeType - 'reinforcedDoors' | 'cctv' | 'guards'
   * @returns {number} Cash investment cost of the upgrade
   */
  upgradeSecurity(upgradeType) {
    let cost = 0;
    if (upgradeType === 'reinforcedDoors') {
      if (!this.upgrades.reinforcedDoors) {
        this.upgrades.reinforcedDoors = true;
        this.defenseRating += 15;
        cost = 1500;
      }
    } else if (upgradeType === 'cctv') {
      if (!this.upgrades.cctv) {
        this.upgrades.cctv = true;
        this.defenseRating += 10;
        cost = 1500;
      }
    } else if (upgradeType === 'guards') {
      this.upgrades.guards = (this.upgrades.guards || 0) + 1;
      this.defenseRating += 8;
      cost = 2500;
    }
    return cost;
  }

  /**
   * Assigns an affiliate crew member to guard this property.
   * @param {string|null} affiliateId 
   */
  assignGuard(affiliateId) {
    this.activeGuardAffiliateId = affiliateId;
  }

  /**
   * Ticks turn-based passive cash generation.
   * Max cash caps: Drug Lab is capped at 5000, others capped at 2500.
   * @param {number} turnsSpent 
   * @param {object} spec - PropertySpec for base stats
   * @returns {number} New accumulated cash total
   */
  tickPassiveIncome(turnsSpent, spec) {
    if (!spec || spec.passiveIncome === 0) return this.accumulatedCash;
    const incomeGenerated = spec.passiveIncome * turnsSpent;
    const maxCap = spec.maxAccumulatedCash ?? (this.type === 'DRUGLAB' ? 5000 : 2500);
    this.accumulatedCash = Math.min(maxCap, this.accumulatedCash + incomeGenerated);
    return this.accumulatedCash;
  }

  /**
   * Serialization schema mapping for DB/JSON compatibility.
   */
  serialize() {
    return {
      username: this.username,
      id: this.id,
      name: this.name,
      districtId: this.districtId,
      type: this.type,
      defenseRating: this.defenseRating,
      upgrades: {
        guards: this.upgrades.guards,
        reinforcedDoors: this.upgrades.reinforcedDoors,
        cctv: this.upgrades.cctv
      },
      accumulatedCash: this.accumulatedCash,
      activeGuardAffiliateId: this.activeGuardAffiliateId
    };
  }

  /**
   * Deserialization factory.
   */
  static deserialize(json, username) {
    if (!json) return null;
    const scopeUser = username || json.username;
    return new Property(scopeUser, json);
  }
}
