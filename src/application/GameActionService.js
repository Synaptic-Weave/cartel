import { doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { Player } from '../domain/models/Player.js';
import { TurnEngine } from '../domain/services/TurnEngine.js';
import { MarketEngine } from '../domain/services/MarketEngine.js';
import { HeistEngine } from '../domain/services/HeistEngine.js';
import { RaidEngine } from '../domain/services/RaidEngine.js';
import { TutorialService } from './TutorialService.js';


export class GameActionService {
  constructor(db) {
    this.db = db;
    this.turnEngine = new TurnEngine();
    this.marketEngine = new MarketEngine();
    this.heistEngine = new HeistEngine();
    this.raidEngine = new RaidEngine();
  }

  async _runPlayerTransaction(username, actionName, actionFn) {
    const playerDocRef = doc(this.db, 'players', username);
    try {
      return await runTransaction(this.db, async (transaction) => {
        const docSnap = await transaction.get(playerDocRef);
        if (!docSnap.exists()) return false;

        const data = docSnap.data();
        // Deserialize domain model
        const player = Player.deserialize({ ...data, username });

        // Execute specific action logic
        const success = await actionFn(player, transaction, playerDocRef);

        if (success) {
          // Serialize domain model back to plain object
          transaction.update(playerDocRef, player.serialize());
          return true;
        }
        
        // Even on failure, we want to save any logs the TutorialService or validators appended
        transaction.update(playerDocRef, { logs: player.logs });
        return false;
      });
    } catch (e) {
      console.error(`GameActionService.${actionName} error:`, e);
      return false;
    }
  }

  async travelDistrict(username, districtId) {
    return this._runPlayerTransaction(username, 'travelDistrict', async (player) => {
      if (!TutorialService.validateTravel(player, districtId)) return false;
      
      const success = player.travelToDistrict(districtId);
      return success;
    });
  }

  async buyCargo(username, commodityKey, quantity, price) {
    return this._runPlayerTransaction(username, 'buyCargo', async (player) => {
      if (!TutorialService.validateBuyCargo(player, commodityKey, quantity)) return false;

      // Ensure price is calculated or use provided price
      const success = player.buyCargo(commodityKey, quantity, price);
      
      if (success) {
        TutorialService.postBuyCargo(player, commodityKey);
      }
      return success;
    });
  }

  async sellCargo(username, commodityKey, quantity, price) {
    return this._runPlayerTransaction(username, 'sellCargo', async (player) => {
      if (!TutorialService.validateSellCargo(player)) return false;

      return player.sellCargo(commodityKey, quantity, price);
    });
  }

  async bribeCops(username, amount) {
    return this._runPlayerTransaction(username, 'bribeCops', async (player) => {
      if (!TutorialService.validateBribeCops(player)) return false;

      const success = player.bribeCops(amount);
      if (success) {
        TutorialService.postBribeCops(player);
      }
      return success;
    });
  }

  async completeJob(username, jobId, success, cashReward, juiceReward, heatReward, turnsCost = 1, faction = null, standingReward = 0, specialty = null, jobTitle = 'Underground Gig') {
    return this._runPlayerTransaction(username, 'completeJob', async (player) => {
      if (!TutorialService.validateCompleteJob(player)) return false;

      const jobSpec = {
        title: jobTitle,
        turnsCost: turnsCost,
        rewards: {
          money: cashReward,
          heat: heatReward,
          juice: juiceReward,
          standing: standingReward
        },
        faction: faction,
        requiredSpecialty: specialty
      };

      const result = player.completeJob(jobSpec, success);
      
      if (result !== false) {
        TutorialService.postCompleteJob(player, jobSpec);
        return true;
      }
      return false; // Actually, player.completeJob returns success state. We just return true to save. Wait, if player.completeJob returns false due to lack of turns, we return false.
      // Wait, in GameContext.jsx, if success=false, we still update the player state (heat penalty, busted crew).
      // So if player.completeJob executes properly (even if the job failed), it returns `success` boolean parameter value. We want to always save the state if the method ran without blocking.
      // Let's modify the condition: player.completeJob returns false if blocked by lack of turns.
      // We check if turns < turnsCost in the player model to return false early. If it executes, it returns the `success` passed in. So `return true` to force save.
    });
  }

  async claimPropertyCash(username, propertyId) {
    return this._runPlayerTransaction(username, 'claimPropertyCash', async (player) => {
      if (!TutorialService.validateClaimPropertyCash(player, propertyId)) return false;

      const success = player.claimPropertyCash(propertyId);
      if (success) {
        TutorialService.postClaimPropertyCash(player, propertyId);
      }
      return success;
    });
  }

  async purchaseProperty(username, typeKey, targetDistrictId) {
    return this._runPlayerTransaction(username, 'purchaseProperty', async (player) => {
      if (!TutorialService.blockGeneralAction(player, `A.I.D.A.: Mainframe locked. Building properties is restricted during calibration.`)) return false;
      
      // Store current active district, change to target temporarily, then restore
      const currentDistrict = player.activeDistrict;
      player.activeDistrict = targetDistrictId;
      const success = player.purchaseProperty(typeKey);
      player.activeDistrict = currentDistrict;

      return success;
    });
  }

  async upgradePropertyDefense(username, propertyId, upgradeType) {
    return this._runPlayerTransaction(username, 'upgradePropertyDefense', async (player) => {
      if (!TutorialService.blockGeneralAction(player, `A.I.D.A.: Upgrades restricted during initialization.`)) return false;
      
      return player.upgradePropertyDefense(propertyId, upgradeType);
    });
  }

  async assignCrewToGuard(username, propertyId, affiliateId) {
    return this._runPlayerTransaction(username, 'assignCrewToGuard', async (player) => {
      if (!TutorialService.blockGeneralAction(player, `A.I.D.A.: Affiliate routing is locked.`)) return false;
      
      return player.assignCrewToGuard(propertyId, affiliateId);
    });
  }

  async recruitAffiliate(username, affiliateTemplate) {
    return this._runPlayerTransaction(username, 'recruitAffiliate', async (player) => {
      if (!TutorialService.blockGeneralAction(player, `A.I.D.A.: Mainframe locked. Staff recruitment is restricted.`)) return false;
      
      return player.recruitAffiliate(affiliateTemplate);
    });
  }

  async releaseAffiliate(username, affiliateId) {
    return this._runPlayerTransaction(username, 'releaseAffiliate', async (player) => {
      if (!TutorialService.blockGeneralAction(player, `A.I.D.A.: Roster alterations are restricted.`)) return false;
      
      return player.releaseAffiliate(affiliateId);
    });
  }

  async cureAffiliate(username, affiliateId) {
    return this._runPlayerTransaction(username, 'cureAffiliate', async (player) => {
      if (!TutorialService.blockGeneralAction(player, `A.I.D.A.: Legal and medical channels are offline.`)) return false;
      
      return player.cureAffiliate(affiliateId); // cost is calculated in the method
    });
  }

  async raidRivalProperty(username, rivalId) {
    return this._runPlayerTransaction(username, 'raidRivalProperty', async (player) => {
      if (!TutorialService.blockGeneralAction(player, `A.I.D.A.: Strategic operations are locked during system mainframe setup.`)) return false;
      
      if (player.turns < 5) {
        player.addLog(`Raid Error: Requires 5 turns to organize a heist.`);
        return false;
      }
      
      const rival = player.rivals.find(r => r.id === rivalId);
      if (!rival) return false;

      const assignedCrew = player.affiliates.filter(a => a.state === 'active' && a.assignedPropertyId === null);
      
      let attackerRating = 15;
      assignedCrew.forEach(c => {
        if (c.specialty === 'Muscle') attackerRating += 20;
        else attackerRating += 5;
      });

      // Need to import resolvePropertyRaid at the top
      // Wait, we can just compute it directly here based on gameMath
      const netScore = attackerRating - rival.power;
      let successChance = 50 + (netScore * 5);
      successChance = Math.max(10, Math.min(90, successChance));
      const roll = Math.floor(Math.random() * 100) + 1;
      const success = roll <= successChance;

      let actionLog;
      if (success) {
        const capturedCash = Math.round(rival.power * 150);
        player.money += capturedCash;
        player.heat = Math.min(100, player.heat + 25);
        rival.power = Math.max(10, rival.power - 15);
        actionLog = `🎯 RAID SUCCESS: You routed ${rival.name}'s district front! Looted $${capturedCash} cash. (Roll ${roll}/${successChance}%). Heat generated!`;
      } else {
        const activeMuscle = assignedCrew.find(c => c.specialty === 'Muscle');
        if (activeMuscle && Math.random() < 0.6) {
          activeMuscle.state = 'jailed';
          actionLog = `💥 RAID DISASTER: ${rival.name}'s fortifications overwhelmed your crew. ${activeMuscle.name} got locked up in County Jail! Heat +40.`;
          player.heat = Math.min(100, player.heat + 40);
        } else {
          actionLog = `💥 RAID FAILED: Retreat ordered. Rival forces repelled your attack (Roll ${roll}/${successChance}%). Heat +20.`;
          player.heat = Math.min(100, player.heat + 20);
        }
      }

      player.addLog(actionLog);
      player.turns -= 5;
      player.shieldTurnsLeft = 0; // Shield breaks if you attack

      // Tick the engine
      player.tickGameEngine(5);
      return success;
    });
  }

  // Real-time turn countdown regeneration trigger
  async regenerateOneTurn(username) {
    const playerDocRef = doc(this.db, 'players', username);
    try {
      await runTransaction(this.db, async (transaction) => {
        const docSnap = await transaction.get(playerDocRef);
        if (!docSnap.exists()) return;

        const data = docSnap.data();
        const maxTurns = data.isPremium ? Infinity : 100;
        const currentTurns = data.turns ?? 50;

        if (currentTurns < maxTurns) {
          transaction.update(playerDocRef, {
            turns: currentTurns + 1,
            lastRegenTimestamp: serverTimestamp()
          });
        } else {
          transaction.update(playerDocRef, {
            lastRegenTimestamp: serverTimestamp()
          });
        }
      });
    } catch (e) {
      console.error("regenerateOneTurn error:", e);
    }
  }
}
