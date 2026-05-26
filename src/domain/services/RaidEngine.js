/**
 * Coad Archetype: Moment-Interval / Pink Service
 * RaidEngine simulates rival raid events on player properties.
 * Resolves defense ratings (base + guard affiliates specialty bonus) vs. rival power,
 * rolls success/failure, applies property damage, activates safehouse shields, and logs outcomes
 * on the Player aggregate root.
 */
export class RaidEngine {
  /**
   * @param {object} [logger] - Optional injected logger dependency
   */
  constructor(logger = console) {
    this.logger = logger;
  }

  /**
   * Calculates the full defense rating for a property under threat.
   * Resolves basic structural defense + active guard specialty bonuses.
   * 
   * @param {Property} property - Property entity under threat
   * @param {Array} affiliates - Hired affiliates on payroll
   * @returns {number} Final resolved defense rating
   */
  calculatePropertyDefense(property, affiliates = []) {
    let defensePower = property.defenseRating;

    // Apply active guard boost if assigned and active
    if (property.activeGuardAffiliateId) {
      const defender = affiliates.find(a => a.id === property.activeGuardAffiliateId);
      if (defender && defender.state === 'active') {
        defensePower += 25; // Base active guard bonus
      }
    }
    return defensePower;
  }

  /**
   * Simulates a combat rating resolution.
   * Pure formula ported directly from gameMath.js resolvePropertyRaid.
   * 
   * @param {number} attackerPower - Attacking rival's combat power
   * @param {number} defenderRating - Property's defensive rating
   * @returns {object} Combat roll outcome metrics
   */
  simulateCombat(attackerPower, defenderRating) {
    const netScore = attackerPower - defenderRating;
    
    // Base success chance is 50% shifted by netScore difference (each point represents 5% shift)
    let successChance = 50 + (netScore * 5);
    successChance = Math.max(10, Math.min(90, successChance)); // Cap between 10% and 90%

    const roll = Math.floor(Math.random() * 100) + 1;
    const success = roll <= successChance;

    return {
      success,
      roll,
      successChance,
      netScore
    };
  }

  /**
   * Resolves a target property raid by a Rival against a Player aggregate root.
   * 
   * @param {Player} player - Target Player aggregate root
   * @param {Property} property - Target Property entity under attack
   * @param {Rival} rival - Attacking Rival entity
   * @returns {object} Execution result details
   */
  executeRaid(player, property, rival) {
    if (!player) {
      throw new Error("RaidEngine.executeRaid requires a valid Player entity.");
    }
    if (!property) {
      throw new Error("RaidEngine.executeRaid requires a target Property entity.");
    }
    if (!rival) {
      throw new Error("RaidEngine.executeRaid requires an attacking Rival entity.");
    }

    // Shield verification: Starter safehouse is immune to raids if shield is active
    const isHQShielded = property.id === 'prop_hq' && player.shieldTurnsLeft > 0;
    if (isHQShielded) {
      player.addLog(`Raid Blocked: "${property.name}" is shielded by your active HQ defenses.`);
      return {
        executed: false,
        reason: "HQ_SHIELDED"
      };
    }

    // 1. Calculate defense power
    const defensePower = this.calculatePropertyDefense(property, player.affiliates);

    // 2. Simulate combat
    const combatResult = this.simulateCombat(rival.power, defensePower);

    // 3. Apply property damage/losses and log outcome on Player aggregate root
    if (combatResult.success) {
      // Raids rob 40% of cash stored at the property
      const stolenFromProp = Math.round(property.accumulatedCash * 0.4);
      let stolenFromVault = 0;

      if (stolenFromProp === 0) {
        // If the front has no cash, steal directly from player vaults (up to $800)
        stolenFromVault = Math.min(player.money, 800);
        player.money = Math.max(0, player.money - stolenFromVault);
      }

      property.accumulatedCash -= stolenFromProp;
      player.shieldTurnsLeft = 6; // Safehouse Shield activated!

      const stolenAmount = stolenFromProp || stolenFromVault;
      player.addLog(`🚨 ALARM: ${rival.name} raided your "${property.name}"! Defenses failed (Roll ${combatResult.roll}/${combatResult.successChance}%). Stole $${stolenAmount}. Safehouse Shield activated!`);
    } else {
      player.addLog(`🛡️ DEFENSE: ${rival.name} attempted a heist on your "${property.name}" but was beaten back! (Roll ${combatResult.roll}/${combatResult.successChance}%). Your defenses held firm.`);
    }

    return {
      executed: true,
      success: combatResult.success,
      roll: combatResult.roll,
      successChance: combatResult.successChance,
      netScore: combatResult.netScore
    };
  }

  /**
   * Helper function triggered dynamically by game ticking to simulate passive rival threat checks.
   * Matches the 5% chance per turn dynamic simulation.
   * 
   * @param {Player} player - Player aggregate root
   * @param {number} turnsSpent - Number of turns elapsed
   * @returns {object|null} Raid result details if triggered, null otherwise
   */
  triggerRivalThreatCheck(player, turnsSpent) {
    if (player.isTutorialActive || player.properties.length === 0 || player.rivals.length === 0) {
      return null;
    }

    // 5% chance per turn spent
    if (Math.random() < 0.05 * turnsSpent) {
      const targetProperty = player.properties[Math.floor(Math.random() * player.properties.length)];
      const rival = player.rivals[Math.floor(Math.random() * player.rivals.length)];

      if (targetProperty && rival) {
        return this.executeRaid(player, targetProperty, rival);
      }
    }

    return null;
  }
}
