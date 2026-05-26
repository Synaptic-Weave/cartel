/**
 * Coad Archetype: Role (Yellow)
 * A lens applied to a Player (Thing/Green) or an Affiliate (Thing/Green) when engaging in black market smuggling.
 * Computes cargo inventory volume constraints and negotiates premium black-market trade prices.
 */
export class Smuggler {
  /**
   * @param {object} player - Player instance acting as master smuggler
   * @param {object|null} [assignedAffiliate] - Optional active affiliate (e.g. Wheelman, Inside Man) assigned to assist trade
   */
  constructor(player, assignedAffiliate = null) {
    this.player = player;
    this.assignedAffiliate = assignedAffiliate || null;
  }

  /**
   * Computes the maximum allowed cargo inventory units.
   * Default starting capacity is 20.
   * Having an active 'Wheelman' on the payroll or assigned to the trade grants +10 extra cargo capacity slots.
   * Premium tier players get +5 additional slots.
   * @returns {number} Maximum cargo hold capacity limit
   */
  getCargoCapacity() {
    let limit = 20;

    // Inside affiliates: find if any active affiliate is a Wheelman
    let hasWheelman = false;
    if (this.assignedAffiliate && this.assignedAffiliate.specialty === 'Wheelman' && this.assignedAffiliate.state === 'active') {
      hasWheelman = true;
    } else if (this.player && Array.isArray(this.player.affiliates)) {
      hasWheelman = this.player.affiliates.some(
        a => a.specialty === 'Wheelman' && a.state === 'active'
      );
    }

    if (hasWheelman) {
      limit += 10;
    }

    if (this.player && this.player.isPremium) {
      limit += 5;
    }

    return limit;
  }

  /**
   * Evaluates if there is enough space in the cargo hold to fit additional cargo.
   * @param {number} currentCargoCount 
   * @param {number} newQuantity 
   * @returns {boolean}
   */
  canFitCargo(currentCargoCount, newQuantity) {
    return (currentCargoCount + newQuantity) <= this.getCargoCapacity();
  }

  /**
   * Negotiates prices based on smuggler status and active crew modifiers.
   * Active 'Inside Man' grants a 5% discount on buys and a 5% premium on sells.
   * Active 'Hacker' grants a 2% discount on buys and a 3% premium on sells.
   * @param {number} basePrice - Baseline price for district/turn
   * @param {string} action - 'buy' | 'sell'
   * @returns {number} Final negotiated price rounded to nearest integer
   */
  getNegotiatedPrice(basePrice, action) {
    if (!this.player) return basePrice;

    let modifier = 1.0;
    const affiliates = Array.isArray(this.player.affiliates) ? this.player.affiliates : [];
    
    const hasInsideMan = affiliates.some(a => a.specialty === 'Inside Man' && a.state === 'active');
    const hasHacker = affiliates.some(a => a.specialty === 'Hacker' && a.state === 'active');

    if (action === 'buy') {
      if (hasInsideMan) modifier -= 0.05; // -5% buy price
      if (hasHacker) modifier -= 0.02; // -2% buy price
    } else if (action === 'sell') {
      if (hasInsideMan) modifier += 0.05; // +5% sell price
      if (hasHacker) modifier += 0.03; // +3% sell price
    }

    return Math.round(basePrice * modifier);
  }
}
