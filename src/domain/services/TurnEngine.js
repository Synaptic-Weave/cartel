import { PropertySpec } from '../models/Specifications/PropertySpec.js';

/**
 * Coad Archetype: Moment-Interval / Pink Service
 * TurnEngine handles passive income calculations, turn ticking, heat generation/decay,
 * safehouse shield ticking, and offline turn catch-up regeneration.
 */
export class TurnEngine {
  /**
   * @param {object} [logger] - Optional injected logger dependency
   */
  constructor(logger = console) {
    this.logger = logger;
  }

  /**
   * Ticks a set number of turns for a player, applying passive cash generation,
   * heat accumulation/decay, and safehouse shield decay.
   * 
   * @param {Player} player - Player aggregate root
   * @param {number} turnsSpent - Number of turns elapsed
   */
  tickTurns(player, turnsSpent) {
    if (!player) {
      throw new Error("TurnEngine.tickTurns requires a valid Player aggregate root.");
    }
    if (turnsSpent <= 0) return;

    player.turnCount += turnsSpent;
    const propertySpecs = PropertySpec.getCatalog();

    // 1. Passive income generation & heat accumulation/reduction from fronts
    player.properties.forEach(prop => {
      const spec = propertySpecs[prop.type];
      if (spec) {
        // Enforce passive income caps inside the property
        prop.tickPassiveIncome(turnsSpent, spec);

        // Enforce heat generation (+3 for DRUGLAB, -2 for SAFEHOUSE)
        if (spec.heatGeneration !== 0) {
          player.heat = Math.max(0, Math.min(100, player.heat + (spec.heatGeneration * turnsSpent)));
        }

        // Enforce respect/juice generation
        if (spec.juiceGeneration > 0) {
          if (!player.districtJuice) {
            player.districtJuice = {};
          }
          const currentJuice = player.districtJuice[prop.districtId] ?? 0;
          player.districtJuice[prop.districtId] = Math.min(100, currentJuice + (spec.juiceGeneration * turnsSpent));
        }
      }
    });

    // 2. Heat Decay (-1 point per turn spent)
    player.heat = Math.max(0, player.heat - (1 * turnsSpent));

    // 3. Safehouse Shield Ticking
    player.shieldTurnsLeft = Math.max(0, player.shieldTurnsLeft - turnsSpent);
  }

  /**
   * Calculates offline turn recovery (catch-up) based on elapsed time.
   * Also ticks the recovered turns on the player's properties and heat.
   * 
   * @param {Player} player - Player aggregate root
   * @param {number|Date|string} lastRegenTime - Last regeneration timestamp
   * @param {number|Date|string} currentTime - Current timestamp
   * @returns {object} Details of the regeneration catch-up containing recoveredTurns, secondsUntilNextTurn, and newRegenMs
   */
  calculateOfflineRegen(player, lastRegenTime, currentTime) {
    if (!player) {
      throw new Error("TurnEngine.calculateOfflineRegen requires a valid Player aggregate root.");
    }

    if (!lastRegenTime) {
      return { recoveredTurns: 0, secondsUntilNextTurn: 360, leftoverMs: 0 };
    }

    const lastRegenMs = lastRegenTime instanceof Date 
      ? lastRegenTime.getTime() 
      : typeof lastRegenTime === 'object' && lastRegenTime.toMillis 
        ? lastRegenTime.toMillis() 
        : typeof lastRegenTime === 'object' && lastRegenTime.seconds 
          ? lastRegenTime.seconds * 1000 
          : new Date(lastRegenTime).getTime();

    const currentMs = currentTime instanceof Date 
      ? currentTime.getTime() 
      : Number(currentTime);

    if (isNaN(lastRegenMs) || isNaN(currentMs) || currentMs <= lastRegenMs) {
      return { recoveredTurns: 0, secondsUntilNextTurn: 360, leftoverMs: 0 };
    }

    const elapsedMs = currentMs - lastRegenMs;
    const turnWindowMs = 360000; // 6 minutes (360 seconds)

    if (elapsedMs < turnWindowMs) {
      const leftoverMs = elapsedMs % turnWindowMs;
      const secondsUntilNext = Math.max(1, Math.min(360, 360 - Math.floor(leftoverMs / 1000)));
      return {
        recoveredTurns: 0,
        secondsUntilNextTurn: secondsUntilNext,
        leftoverMs
      };
    }

    const accumulatedTurns = Math.floor(elapsedMs / turnWindowMs);
    const maxTurns = player.isPremium ? Infinity : 100;
    const currentTurns = player.turns ?? 50;

    let recoveredTurns = 0;
    if (currentTurns < maxTurns) {
      recoveredTurns = Math.min(maxTurns - currentTurns, accumulatedTurns);
      player.turns += recoveredTurns;
    }

    const consumedTimeMs = accumulatedTurns * turnWindowMs;
    const leftoverMs = elapsedMs % turnWindowMs;
    const secondsUntilNext = Math.max(1, Math.min(360, 360 - Math.floor(leftoverMs / 1000)));
    const newRegenMs = lastRegenMs + consumedTimeMs;

    // Perform passive ticking for the recovered turns
    if (recoveredTurns > 0) {
      this.tickTurns(player, recoveredTurns);
      player.addLog(`A.I.D.A.: Offline turn catch-up complete. Recovered +${recoveredTurns} turns.`);
    }

    return {
      recoveredTurns,
      secondsUntilNextTurn: secondsUntilNext,
      leftoverMs,
      newRegenMs
    };
  }
}
