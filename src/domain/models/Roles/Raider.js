/**
 * Coad Archetype: Role (Yellow)
 * A lens applied to a Rival cartel (Thing/Green) or the Player (Thing/Green) when launching an offensive raid/heist.
 * Calculates dynamic combat power scores and attack success odds.
 */
export class Raider {
  /**
   * @param {object} attacker - The attacking Entity (either a Rival instance or Player instance)
   */
  constructor(attacker) {
    if (!attacker) {
      throw new Error("Raider role requires an attacking entity.");
    }
    this.attacker = attacker;
  }

  /**
   * Computes the dynamic offensive power score of this raider lens.
   * If the attacker is a Rival, their offense score is directly mapped from their Rival power.
   * If the attacker is the Player, base offense is 15. Every active 'Muscle' affiliate grants +20 offense.
   * @returns {number} Dynamic combat power rating
   */
  getCombatPower() {
    // Check if attacker is a Rival (which has a direct power property)
    if (this.attacker.power !== undefined) {
      return this.attacker.power;
    }

    // Attacker is the Player - compute offense from muscle power
    let power = 15; // Player baseline heist offense

    const affiliates = Array.isArray(this.attacker.affiliates) ? this.attacker.affiliates : [];
    const activeMuscleCount = affiliates.filter(
      a => a.specialty === 'Muscle' && a.state === 'active'
    ).length;

    power += activeMuscleCount * 20; // major escalation per active heavy muscle affiliate

    return power;
  }

  /**
   * Evaluates the heist success chance against a defended target.
   * Success probability is 50% shifted by the difference between combat power and defense rating.
   * Each point of difference shifts success odds by 5%.
   * Caps final success odds between 10% and 90%.
   * @param {number} targetDefenseRating - Defensive score of target property
   * @returns {object} { chance: number, netScore: number }
   */
  calculateRaidSuccessOdds(targetDefenseRating) {
    const combatPower = this.getCombatPower();
    const netScore = combatPower - targetDefenseRating;

    let successChance = 50 + (netScore * 5);
    successChance = Math.max(10, Math.min(90, successChance)); // Clamp within safety envelope

    return {
      chance: successChance,
      netScore: netScore
    };
  }

  /**
   * Rolls dice to resolve the raid.
   * @param {number} targetDefenseRating 
   * @returns {object} { success: boolean, roll: number, chance: number, netScore: number }
   */
  executeRaid(targetDefenseRating) {
    const { chance, netScore } = this.calculateRaidSuccessOdds(targetDefenseRating);
    const roll = Math.floor(Math.random() * 100) + 1;
    const success = roll <= chance;

    return {
      success,
      roll,
      chance,
      netScore
    };
  }
}
