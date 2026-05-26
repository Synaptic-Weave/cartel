/**
 * Coad Archetype: Role (Yellow)
 * A lens applied to an Affiliate (Thing/Green) when assigned to secure a Property (Thing/Green).
 * Dynamically computes defense bonuses based on state, specialty, and upgrades.
 */
export class Guard {
  /**
   * @param {object} affiliate - Hired Affiliate instance acting in Guard role
   * @param {object} property - Target Property instance being protected
   */
  constructor(affiliate, property) {
    this.affiliate = affiliate;
    this.property = property;
  }

  /**
   * Computes the net defense rating boost provided by this guard lens.
   * Active guards provide +25 base defense rating.
   * Specialty bonuses: 'Muscle' adds +15 extra, 'Inside Man' adds +5.
   * Inactive, resting, jailed, or hospitalized guards provide 0 bonus.
   * @returns {number} Dynamic defense bonus
   */
  getDefenseBonus() {
    if (!this.affiliate || this.affiliate.state !== 'active') {
      return 0;
    }

    let bonus = 25; // Base guard bonus for any active crew assigned as guard

    if (this.affiliate.specialty === 'Muscle') {
      bonus += 15; // Muscle specialty adds major deterrent boost
    } else if (this.affiliate.specialty === 'Inside Man') {
      bonus += 5; // Inside Man monitors patrols and intercepts surveillance
    }

    return bonus;
  }

  /**
   * Computes the overall defensive power of the guarded property.
   * Combines base property defense + door upgrades + CCTV + hired guards count + assigned affiliate guard lens.
   * @returns {number} Absolute defense rating score
   */
  getTotalGuardedDefense() {
    if (!this.property) return 0;

    let baseDef = this.property.defenseRating; // Property default defense (includes reinforced doors and cctv)

    // Add active guard lens bonus
    baseDef += this.getDefenseBonus();

    return baseDef;
  }
}
