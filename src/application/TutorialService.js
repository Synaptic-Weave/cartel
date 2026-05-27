import { COMMODITIES } from '../utils/gameMath.js';

/**
 * Service to encapsulate tutorial constraints and state transitions.
 * Returns { allowed: boolean } and optionally mutates the player's tutorialStep and logs.
 */
export class TutorialService {
  /**
   * Validates travel actions during tutorial.
   * @param {Player} player 
   * @param {string} districtId 
   * @returns {boolean} allowed
   */
  static validateTravel(player, districtId) {
    if (!player.isTutorialActive) return true;

    if (player.tutorialStep === 'map_navigation') {
      if (districtId !== 'docks') {
        player.addLog(`A.I.D.A.: Travel restricted. Route coordinates are locked to Docks.`);
        return false;
      }
      player.tutorialStep = 'smuggling_arbitrage';
      player.addLog(`A.I.D.A.: Safe arrival at Docks. Smuggling channels are ready.`);
      return true; // We allow the travel engine to proceed. GameActionService will call player.travelToDistrict after this returns true.
      // Wait, GameActionService needs to know if the validation failed.
    }
    
    player.addLog(`A.I.D.A.: Mainframe locked. Focus on the current tutorial objective.`);
    return false;
  }

  static validateBuyCargo(player, commodityKey) {
    if (!player.isTutorialActive) return true;

    if (player.tutorialStep === 'smuggling_arbitrage') {
      if (commodityKey !== COMMODITIES.PRECURSORS) {
        player.addLog(`A.I.D.A.: Route analysis recommends precursors for our current vectors.`);
        return false;
      }
      
      // If we are here, buying precursors is allowed. The transition to the next step
      // will happen after the buy is successful. We handle that in a post-hook.
      return true;
    }

    player.addLog(`A.I.D.A.: Commodity markets are locked during initial main systems calibration.`);
    return false;
  }

  static postBuyCargo(player, commodityKey) {
    if (!player.isTutorialActive) return;
    if (player.tutorialStep === 'smuggling_arbitrage' && commodityKey === COMMODITIES.PRECURSORS) {
      if ((player.cargo[COMMODITIES.PRECURSORS] || 0) >= 2) {
        player.tutorialStep = 'contract_deck';
        player.addLog(`A.I.D.A.: Precursors secured. Operational guidelines set to heist deck.`);
      }
    }
  }

  static validateSellCargo(player) {
    if (!player.isTutorialActive) return true;
    player.addLog(`A.I.D.A.: Market trading restricted. Keep commodities intact.`);
    return false;
  }

  static validateBribeCops(player) {
    if (!player.isTutorialActive) return true;
    if (player.tutorialStep === 'heat_mitigation') {
      // Step transition will happen post-bribe.
      return true;
    }
    player.addLog(`A.I.D.A.: Precinct channels are restricted.`);
    return false;
  }

  static postBribeCops(player) {
    if (!player.isTutorialActive) return;
    if (player.tutorialStep === 'heat_mitigation') {
      player.tutorialStep = 'master_freedom';
      player.addLog(`A.I.D.A.: Bribe registered. Systems scan complete. Launch parameters ready.`);
    }
  }

  static validateCompleteJob(player) {
    if (!player.isTutorialActive) return true;
    if (player.tutorialStep === 'contract_deck') {
      return true; // We allow the job to complete
    }
    player.addLog(`A.I.D.A.: Job execution is restricted during this initialization stage.`);
    return false;
  }

  static postCompleteJob(player, jobSpec) {
    if (!player.isTutorialActive) return;
    if (player.tutorialStep === 'contract_deck') {
      player.tutorialStep = 'established_fronts';
      
      // Special tutorial override: inject $1500 cash into the HQ vault
      const hq = player.properties.find(p => p.id === 'prop_hq');
      if (hq) {
        hq.accumulatedCash = 1500;
      }
      player.addLog(`SUCCESS: Completed job "${jobSpec.title}"! Cash +$${jobSpec.rewards.money}, Juice +${jobSpec.rewards.juice}, Heat +${jobSpec.rewards.heat}. (Roll 100/100% Guidance Override)`);
    }
  }

  static validateClaimPropertyCash(player, propertyId) {
    if (!player.isTutorialActive) return true;
    if (player.tutorialStep === 'established_fronts') {
      if (propertyId !== 'prop_hq') {
        player.addLog(`A.I.D.A.: Only Safehouse HQ cash claims are accessible.`);
        return false;
      }
      return true;
    }
    player.addLog(`A.I.D.A.: Income claim channels are locked.`);
    return false;
  }

  static postClaimPropertyCash(player, propertyId) {
    if (!player.isTutorialActive) return;
    if (player.tutorialStep === 'established_fronts' && propertyId === 'prop_hq') {
      player.tutorialStep = 'heat_mitigation';
      player.addLog(`A.I.D.A.: Cash claim laundered. Cop bribe protocol initialized.`);
    }
  }

  static blockGeneralAction(player, msg) {
    if (!player.isTutorialActive) return true;
    player.addLog(msg);
    return false;
  }
}
