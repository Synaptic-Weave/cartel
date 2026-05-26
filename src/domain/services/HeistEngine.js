/**
 * Coad Archetype: Moment-Interval / Pink Service
 * HeistEngine calculates success probability, rolls outcomes, and resolves illegal jobs
 * on the Player aggregate root, shifting standings and applying crew capture/hospitalization penalties.
 */
export class HeistEngine {
  /**
   * @param {object} [logger] - Optional injected logger dependency
   */
  constructor(logger = console) {
    this.logger = logger;
  }

  /**
   * Calculates the exact success probability of a district job.
   * Mirrors the mathematical formula from gameMath.js exactly.
   * 
   * @param {number} baseChance - Base job success rate (e.g., 70 for 70%)
   * @param {number} heat - Player's current Heat level (0 to 100)
   * @param {Array} assignedCrew - Array of hired affiliates assigned to this job
   * @param {string} requiredSpecialty - Optional specialty required for this job
   * @returns {object} { chance: number, modifierDetails: Array }
   */
  calculateSuccessChance(baseChance, heat, assignedCrew = [], requiredSpecialty = null) {
    let chance = baseChance;
    const modifierDetails = [];

    // Heat Penalty: -0.3% success chance per point of Heat
    if (heat > 0) {
      const heatPenalty = Math.round(heat * 0.3);
      chance -= heatPenalty;
      modifierDetails.push({ name: 'Local Heat Penalty', value: -heatPenalty });
    }

    // Specialty Boosts
    assignedCrew.forEach(crew => {
      if (requiredSpecialty && crew.specialty === requiredSpecialty && crew.state === 'active') {
        chance += 20;
        modifierDetails.push({ name: `Specialist Match (${crew.name})`, value: 20 });
      } else if (crew.state === 'active') {
        // General assistance from active crew
        chance += 5;
        modifierDetails.push({ name: `Crew Assistance (${crew.name})`, value: 5 });
      }
    });

    // Cap final chance between 5% and 95% (always a small risk of getting caught!)
    chance = Math.max(5, Math.min(95, chance));

    return { chance, modifierDetails };
  }

  /**
   * Resolves a heist execution on a Player aggregate root.
   * 
   * @param {Player} player - The Player aggregate root executing the job
   * @param {JobSpec} jobSpec - The job specification rules/rewards
   * @param {Array} assignedCrew - Optional array of crew members participating
   * @returns {object} Outcome report including success state, final success chance, roll value, and modifiers
   */
  executeHeist(player, jobSpec, assignedCrew = []) {
    if (!player) {
      throw new Error("HeistEngine.executeHeist requires a valid Player entity.");
    }
    if (!jobSpec) {
      throw new Error("HeistEngine.executeHeist requires a valid JobSpec specification.");
    }

    // Verify turn costs beforehand
    if (player.turns < jobSpec.turnsCost) {
      throw new Error(`Insufficient turns. Required: ${jobSpec.turnsCost}, Available: ${player.turns}`);
    }

    // Calculate dynamic success chance
    const { chance, modifierDetails } = this.calculateSuccessChance(
      jobSpec.baseSuccess,
      player.heat,
      assignedCrew,
      jobSpec.requiredSpecialty
    );

    // Roll random percentage (1-100)
    const roll = Math.floor(Math.random() * 100) + 1;
    const success = roll <= chance;

    // Mutate player model and apply payouts/penalties using domain completeJob method
    const outcomeResult = player.completeJob(jobSpec, success);

    return {
      success,
      roll,
      successChance: chance,
      modifierDetails,
      outcomeResult
    };
  }
}
