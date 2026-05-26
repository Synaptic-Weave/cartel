import { onCall, HttpsError } from "firebase-functions/v2/https";
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

// Domain Services
import { TurnEngine } from "./src/domain/services/TurnEngine.js";
import { HeistEngine } from "./src/domain/services/HeistEngine.js";
import { MarketEngine } from "./src/domain/services/MarketEngine.js";
import { RaidEngine } from "./src/domain/services/RaidEngine.js";
import { Player } from "./src/domain/models/Player.js";

initializeApp();
const db = getFirestore();

// Instantiate engines (stateless)
const turnEngine = new TurnEngine();
const heistEngine = new HeistEngine();
const marketEngine = new MarketEngine();
const raidEngine = new RaidEngine();

export const executeAction = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "User must be logged in.");
  }

  const { type, payload } = request.data;
  if (!type) {
    throw new HttpsError("invalid-argument", "Action type is required.");
  }

  // Find user by UID to get username
  // In a real app we'd map uid to username efficiently. 
  // Let's query the players collection by uid.
  const playersRef = db.collection("players");
  const snapshot = await playersRef.where("uid", "==", request.auth.uid).limit(1).get();
  
  if (snapshot.empty) {
    throw new HttpsError("not-found", "Player profile not found.");
  }

  const playerDoc = snapshot.docs[0];
  const playerData = playerDoc.data();
  const username = playerDoc.id;

  const player = new Player(username, playerData);

  let result = null;

  try {
    switch (type) {
      case 'TICK_TURN': {
        const { turnsSpent } = payload || { turnsSpent: 1 };
        turnEngine.tickTurns(player, turnsSpent);
        raidEngine.triggerRivalThreatCheck(player, turnsSpent);
        result = { success: true };
        break;
      }
      case 'TRAVEL_DISTRICT': {
        const { districtId } = payload;
        const success = player.travelToDistrict(districtId);
        result = { success };
        break;
      }
      case 'BUY_CARGO': {
        const { commodityKey, quantity } = payload;
        const success = marketEngine.buyCargo(player, commodityKey, quantity);
        result = { success };
        break;
      }
      case 'SELL_CARGO': {
        const { commodityKey, quantity } = payload;
        const success = marketEngine.sellCargo(player, commodityKey, quantity);
        result = { success };
        break;
      }
      case 'EXECUTE_JOB': {
        const { jobSpec, assignedCrew } = payload;
        result = heistEngine.executeHeist(player, jobSpec, assignedCrew);
        break;
      }
      case 'EXECUTE_RAID': {
        const { property, rival } = payload;
        result = raidEngine.executeRaid(player, property, rival);
        break;
      }
      case 'PURCHASE_PROPERTY': {
        const { typeKey } = payload;
        const success = player.purchaseProperty(typeKey);
        result = { success };
        break;
      }
      case 'UPGRADE_PROPERTY': {
        const { propertyId, upgradeType } = payload;
        const success = player.upgradePropertyDefense(propertyId, upgradeType);
        result = { success };
        break;
      }
      case 'CLAIM_PROPERTY_CASH': {
        const { propertyId } = payload;
        const success = player.claimPropertyCash(propertyId);
        result = { success };
        break;
      }
      case 'ASSIGN_CREW_GUARD': {
        const { propertyId, affiliateId } = payload;
        const success = player.assignCrewToGuard(propertyId, affiliateId);
        result = { success };
        break;
      }
      case 'RECRUIT_AFFILIATE': {
        const { affiliateTemplate } = payload;
        const success = player.recruitAffiliate(affiliateTemplate);
        result = { success };
        break;
      }
      case 'RELEASE_AFFILIATE': {
        const { affiliateId } = payload;
        const success = player.releaseAffiliate(affiliateId);
        result = { success };
        break;
      }
      case 'CURE_AFFILIATE': {
        const { affiliateId } = payload;
        const success = player.cureAffiliate(affiliateId);
        result = { success };
        break;
      }
      case 'BRIBE_COPS': {
        const { amount } = payload;
        const success = player.bribeCops(amount);
        result = { success };
        break;
      }
      default:
        throw new HttpsError("invalid-argument", `Unhandled action type: ${type}`);
    }

    // Save mutated state back to Firestore
    await playerDoc.ref.set(JSON.parse(JSON.stringify(player)));
    
    return result;
  } catch (error) {
    console.error("Action Error:", error);
    throw new HttpsError("internal", error.message);
  }
});
