import { Affiliate } from './Affiliate.js';
import { Property } from './Property.js';
import { Rival } from './Rival.js';

// Import Specs if needed, or we can use their catalogs directly
import { PropertySpec } from './Specifications/PropertySpec.js';

/**
 * Coad Archetype: Thing (Green)
 * Aggregated Root representing a Player in the Cartel game.
 * Encapsulates the entire domain state, business logic mutations, data isolation enforcement,
 * and handles transition mechanics (traveling, buying/selling commodities, jobs execution, raids, upgrading).
 */
export class Player {
  /**
   * @param {string} username - Active player scoping key (Data Isolation)
   * @param {object} [data] - Plain JS state object representing the player
   */
  constructor(username, data = {}) {
    if (!username) {
      throw new Error("Player Aggregate Root requires a unique username for data isolation.");
    }
    this.username = username; // Scoping isolation key
    this.uid = data.uid ?? null; // Auth ID
    this.isPremium = data.isPremium ?? false;
    this.characterAvatar = data.characterAvatar ?? '👤';
    this.money = data.money ?? 12000;
    this.heat = data.heat ?? 0;
    this.turns = data.turns ?? 50;
    this.turnCount = data.turnCount ?? 0;
    this.secondsUntilNextTurn = data.secondsUntilNextTurn ?? 360;
    this.activeDistrict = data.activeDistrict ?? 'slums';
    this.shieldTurnsLeft = data.shieldTurnsLeft ?? 0;
    this.hasCompletedTutorial = data.hasCompletedTutorial ?? false;
    this.isTutorialActive = data.isTutorialActive ?? true;
    this.tutorialStep = data.tutorialStep ?? 'welcome_boot';

    // Localized respect juice per district
    this.districtJuice = data.districtJuice ?? { slums: 20, docks: 0, redlight: 0, industrial: 0, downtown: 0, marina: 0 };

    // Cargo Hold for Smuggling
    this.cargo = data.cargo ?? { precursors: 0, stims: 0, weapons: 0, counterfeit: 0 };

    // Hired affiliates (Thing - Green)
    this.affiliates = (data.affiliates ?? []).map(a => Affiliate.deserialize(a, this.username));

    // Properties (Thing - Green)
    this.properties = (data.properties ?? []).map(p => Property.deserialize(p, this.username));

    // INVARIANT ENFORCEMENT: Player must always have an HQ
    if (this.properties.length === 0) {
      const hqSpec = PropertySpec.getCatalog()['prop_hq'] || {
        id: 'prop_hq',
        name: 'Starter Safehouse HQ',
        type: 'SAFEHOUSE',
        baseDefense: 25,
        incomePerTurn: 0,
        heatPerTurn: -2
      };
      this.properties.push(new Property(
        'prop_hq',
        this.username,
        hqSpec,
        'slums'
      ));
    }

    // Faction standings & Ranks
    this.factions = data.factions ?? {
      riderz: { name: 'Demon Riderz', rank: 'Prospect', standing: 10, color: 'var(--accent-pink)' },
      people: { name: 'The People', rank: 'Grunt', standing: 10, color: 'var(--accent-green)' },
      firm: { name: 'The Firm', rank: 'Associate', standing: 5, color: 'var(--accent-gold)' },
      police: { name: 'The Thin Blue Line', rank: 'Informant', standing: 0, color: 'var(--accent-blue)' }
    };

    // Rivals (Thing - Green)
    this.rivals = (data.rivals ?? []).map(r => Rival.deserialize(r, this.username));

    // Event Logs
    this.logs = data.logs ?? [
      'Welcome to Metro City. Establish your operations in the slums to build Juice.',
      'System: Complete jobs or smuggle items to grow your bankroll.',
      'News: SWAT increases patrols in Downtown District due to high crime index.'
    ];

    this.lastRegenTimestamp = data.lastRegenTimestamp ?? null;
  }

  /**
   * Helper to append a localized event to the logs ticker.
   * @param {string} msg 
   */
  addLog(msg) {
    this.logs = [msg, ...this.logs.slice(0, 19)];
  }

  /**
   * Travel to a different district in Metro City, spending 1 energy turn.
   * Validates respect/Juice entry caps.
   * @param {string} districtId 
   * @returns {boolean} Success state
   */
  travelToDistrict(districtId) {
    let requiredJuice = 0;
    if (districtId === 'docks') requiredJuice = 15;
    else if (districtId === 'redlight') requiredJuice = 30;
    else if (districtId === 'industrial') requiredJuice = 45;
    else if (districtId === 'downtown') requiredJuice = 60;
    else if (districtId === 'marina') requiredJuice = 80;

    const totalJuice = Object.values(this.districtJuice || {}).reduce((sum, val) => sum + val, 0);

    if (totalJuice < requiredJuice) {
      this.addLog(`Access Denied: You need ${requiredJuice} Total Syndicate Juice to enter ${districtId.toUpperCase()} (Your Total: ${totalJuice} J).`);
      return false;
    }

    if (this.turns < 1) {
      this.addLog("Turns Exhausted: Wait for turns to regenerate!");
      return false;
    }

    // Execute state transition
    this.turns -= 1;
    this.activeDistrict = districtId;
    this.addLog(`Traveled: Entered the ${districtId.toUpperCase()} District.`);

    // Tick the engine
    this.tickGameEngine(1);
    return true;
  }

  /**
   * Buy commodities for smuggling, checking cargo volume limits.
   * @param {string} commodityKey 
   * @param {number} quantity 
   * @param {number} price 
   * @returns {boolean} Success state
   */
  buyCargo(commodityKey, quantity, price) {
    const totalCost = quantity * price;

    if (this.money < totalCost) {
      this.addLog(`Smuggling: Not enough cash to acquire ${quantity} cargo.`);
      return false;
    }

    const currentInventoryCount = Object.values(this.cargo || {}).reduce((a, b) => a + b, 0);
    const cargoLimit = this.isPremium ? 25 : 20; // Default starts at 20 (or Wheelman lens adds capacity)

    // Check Wheelman state
    const hasWheelman = this.affiliates.some(a => a.specialty === 'Wheelman' && a.state === 'active');
    const finalLimit = cargoLimit + (hasWheelman ? 10 : 0);

    if (currentInventoryCount + quantity > finalLimit) {
      this.addLog("Cargo Bay Full: Free space required.");
      return false;
    }

    // Mutate state
    this.money -= totalCost;
    this.cargo[commodityKey] = (this.cargo[commodityKey] ?? 0) + quantity;
    this.addLog(`Market: Purchased ${quantity}x "${commodityKey.toUpperCase()}" cargo for $${totalCost}.`);
    return true;
  }

  /**
   * Sell smuggled commodities to a district merchant for cash.
   * @param {string} commodityKey 
   * @param {number} quantity 
   * @param {number} price 
   * @returns {boolean} Success state
   */
  sellCargo(commodityKey, quantity, price) {
    const currentQty = this.cargo[commodityKey] ?? 0;

    if (currentQty < quantity) {
      this.addLog(`Smuggling: You do not possess enough units of "${commodityKey.toUpperCase()}".`);
      return false;
    }

    const revenue = quantity * price;

    // Mutate state
    this.money += revenue;
    this.cargo[commodityKey] = currentQty - quantity;
    this.addLog(`Market: Sold ${quantity}x "${commodityKey.toUpperCase()}" cargo for a total revenue of $${revenue}.`);
    return true;
  }

  /**
   * Bribe precinct patrol officers to decrease Heat index.
   * @param {number} amount 
   * @returns {boolean} Success state
   */
  bribeCops(amount) {
    if (this.money < amount) {
      this.addLog("Thin Blue Line: Not enough money to secure an officer bribe.");
      return false;
    }

    const heatReduced = Math.round(amount / 80);
    this.money -= amount;
    this.heat = Math.max(0, this.heat - heatReduced);
    this.addLog(`Bribe Paid: Transferred $${amount} to corrupt patrol contacts. Heat decreased by ${heatReduced} points.`);
    return true;
  }

  /**
   * Claims passive cash accrued at a front.
   * @param {string} propertyId 
   * @returns {boolean} Success state
   */
  claimPropertyCash(propertyId) {
    const target = this.properties.find(p => p.id === propertyId);
    if (!target) return false;

    const claimAmount = target.claimAccumulatedCash();
    if (claimAmount === 0) return false;

    this.money += claimAmount;
    this.addLog(`Claimed Cash: Laundered and withdrew $${claimAmount} from ${target.name}.`);
    return true;
  }

  /**
   * Purchase a new property front inside the current active district.
   * Max properties per district capped at 3.
   * @param {string} typeKey - 'LAUNDROMAT' | 'DRUGLAB' | 'SAFEHOUSE'
   * @returns {boolean} Success state
   */
  purchaseProperty(typeKey) {
    const specs = PropertySpec.getCatalog();
    const config = specs[typeKey];
    if (!config) return false;

    if (this.money < config.cost) {
      this.addLog(`Fronts: Insufficient cash. Requiring $${config.cost}.`);
      return false;
    }

    const localPropCount = this.properties.filter(p => p.districtId === this.activeDistrict).length;
    if (localPropCount >= 3) {
      this.addLog("Fronts: District property slots fully occupied (Limit 3 per district).");
      return false;
    }

    const newProp = new Property(this.username, {
      id: `prop_${Date.now()}`,
      name: `${config.name} - Unit ${this.properties.length + 1}`,
      districtId: this.activeDistrict,
      type: typeKey,
      defenseRating: config.baseDefense,
      upgrades: { guards: 0, reinforcedDoors: false, cctv: false },
      accumulatedCash: 0,
      activeGuardAffiliateId: null
    });

    this.money -= config.cost;
    this.properties.push(newProp);
    this.addLog(`Fronts: Successfully set up a ${config.name} in ${this.activeDistrict.toUpperCase()}.`);
    return true;
  }

  /**
   * Upgrades a property security aspect.
   * @param {string} propertyId 
   * @param {string} upgradeType 
   * @returns {boolean} Success state
   */
  upgradePropertyDefense(propertyId, upgradeType) {
    const target = this.properties.find(p => p.id === propertyId);
    if (!target) return false;

    let cost = upgradeType === 'guards' ? 2500 : 1500;

    if (this.money < cost) {
      this.addLog(`Upgrades: Insufficient funds ($${cost} needed).`);
      return false;
    }

    const initialRating = target.defenseRating;
    const actualCost = target.upgradeSecurity(upgradeType);

    if (actualCost > 0) {
      this.money -= actualCost;
      this.addLog(`Upgraded: Reinforced defense lines for "${target.name}" (+${target.defenseRating - initialRating} Defense).`);
      return true;
    }

    return false;
  }

  /**
   * Assigns an affiliate crew member to guard a property.
   * @param {string} propertyId 
   * @param {string|null} affiliateId 
   * @returns {boolean} Success state
   */
  assignCrewToGuard(propertyId, affiliateId) {
    const targetProperty = this.properties.find(p => p.id === propertyId);
    if (!targetProperty) return false;

    // Reset previous guard link
    if (targetProperty.activeGuardAffiliateId) {
      const prevGuard = this.affiliates.find(a => a.id === targetProperty.activeGuardAffiliateId);
      if (prevGuard) {
        prevGuard.assignToProperty(null);
      }
    }

    // Set new guard link
    targetProperty.assignGuard(affiliateId);

    let crewName = '';
    if (affiliateId) {
      const newGuard = this.affiliates.find(a => a.id === affiliateId);
      if (newGuard) {
        crewName = newGuard.name;
        newGuard.assignToProperty(propertyId);
      }
    }

    const actionLog = affiliateId 
      ? `Crew Assigned: Dispatched "${crewName}" to secure property defenses.` 
      : `Crew Assigned: Cleared defender positions.`;

    this.addLog(actionLog);
    return true;
  }

  /**
   * Recruits a specialist crew affiliate.
   * @param {object} affiliateTemplate 
   * @returns {boolean} Success state
   */
  recruitAffiliate(affiliateTemplate) {
    if (this.money < affiliateTemplate.cost) {
      this.addLog(`Crew Board: Insufficient funds. Requiring $${affiliateTemplate.cost}.`);
      return false;
    }

    const newCrew = new Affiliate(this.username, {
      id: `crew_${Date.now()}`,
      name: affiliateTemplate.name,
      specialty: affiliateTemplate.specialty,
      cost: affiliateTemplate.cost,
      upkeep: affiliateTemplate.upkeep,
      description: affiliateTemplate.description,
      state: 'active',
      assignedPropertyId: null
    });

    this.money -= affiliateTemplate.cost;
    this.affiliates.push(newCrew);
    this.addLog(`Crew: Recruited specialty affiliate "${newCrew.name}" (${newCrew.specialty}) into your Syndicate.`);
    return true;
  }

  /**
   * Releases/fires an affiliate crew member from payroll.
   * @param {string} affiliateId 
   * @returns {boolean} Success state
   */
  releaseAffiliate(affiliateId) {
    const targetIndex = this.affiliates.findIndex(a => a.id === affiliateId);
    if (targetIndex === -1) return false;

    const target = this.affiliates[targetIndex];

    // Detach from property guarding if assigned
    if (target.assignedPropertyId) {
      const targetProperty = this.properties.find(p => p.id === target.assignedPropertyId);
      if (targetProperty) {
        targetProperty.assignGuard(null);
      }
    }

    this.affiliates.splice(targetIndex, 1);
    this.addLog(`Crew: Fired ${target.name} from your Syndicate roster.`);
    return true;
  }

  /**
   * Pays medical bill or legal bribe to cure affiliate.
   * @param {string} affiliateId 
   * @returns {boolean} Success state
   */
  cureAffiliate(affiliateId) {
    const target = this.affiliates.find(a => a.id === affiliateId);
    if (!target) return false;

    const cost = target.getRecoveryCost();
    if (cost === 0) return false;

    if (this.money < cost) {
      this.addLog(`Medical/Legal: Insufficient funds to release/heal ${target.name} ($${cost} needed).`);
      return false;
    }

    this.money -= cost;
    target.recover();
    this.addLog(`Recovered: ${target.name} is back on active payroll.`);
    return true;
  }

  /**
   * Completes an illegal job.
   * @param {object} jobSpec 
   * @param {boolean} success - Outcome rolled
   * @returns {boolean} Outcome of the job
   */
  completeJob(jobSpec, success) {
    if (this.turns < jobSpec.turnsCost) {
      this.addLog(`Error: Insufficient turns. Required: ${jobSpec.turnsCost}.`);
      return false;
    }

    // Handles bribe job scenarios (where money cost is negative)
    if (jobSpec.rewards.money < 0) {
      const cost = Math.abs(jobSpec.rewards.money);
      if (this.money < cost) {
        this.addLog(`Bribe Aborted: You need $${cost} cash to payoff this contract.`);
        return false;
      }
    }

    let actionLog;

    if (success) {
      if (jobSpec.rewards.money > 0) {
        this.money += jobSpec.rewards.money;
      } else if (jobSpec.rewards.money < 0) {
        this.money -= Math.abs(jobSpec.rewards.money);
      }

      this.heat = Math.max(0, Math.min(100, this.heat + jobSpec.rewards.heat));
      this.districtJuice[this.activeDistrict] = Math.min(100, (this.districtJuice[this.activeDistrict] || 0) + jobSpec.rewards.juice);

      // Handle faction shifts
      if (jobSpec.faction && this.factions[jobSpec.faction]) {
        const current = this.factions[jobSpec.faction];
        const standingReward = jobSpec.rewards.standing ?? 0;
        current.standing = Math.min(100, current.standing + standingReward);
        
        // Dynamically compute faction rank thresholds
        if (current.standing >= 80) {
          if (jobSpec.faction === 'riderz') current.rank = 'Vice President';
          else if (jobSpec.faction === 'people') current.rank = 'Lieutenant';
          else if (jobSpec.faction === 'firm') current.rank = 'Underboss';
          else current.rank = 'Division Chief';
        } else if (current.standing >= 40) {
          if (jobSpec.faction === 'riderz') current.rank = 'Road Captain';
          else if (jobSpec.faction === 'people') current.rank = 'Enforcer';
          else if (jobSpec.faction === 'firm') current.rank = 'Caporegime';
          else current.rank = 'Undercover Agent';
        }
      }

      const cashLog = jobSpec.rewards.money >= 0 ? `Cash +$${jobSpec.rewards.money}` : `Cash -$${Math.abs(jobSpec.rewards.money)}`;
      const heatLog = jobSpec.rewards.heat >= 0 ? `Heat +${jobSpec.rewards.heat}` : `Heat ${jobSpec.rewards.heat}`;
      actionLog = `SUCCESS: Completed job "${jobSpec.title}"! ${cashLog}, Juice +${jobSpec.rewards.juice}, ${heatLog}.`;
    } else {
      const heatPenalty = jobSpec.rewards.heat > 0 ? Math.round(jobSpec.rewards.heat * 1.5) : 10;
      this.heat = Math.min(100, this.heat + heatPenalty);

      const activeCrew = this.affiliates.filter(a => a.state === 'active');
      const hasWheelman = activeCrew.some(c => c.specialty === 'Wheelman');

      if (activeCrew.length > 0 && !hasWheelman && Math.random() < 0.4) {
        const unluckyCrew = activeCrew[Math.floor(Math.random() * activeCrew.length)];
        const newState = Math.random() < 0.5 ? 'jailed' : 'hospitalized';
        unluckyCrew.state = newState;
        actionLog = `🚨 ALARM & BUST: Job "${jobSpec.title}" went south. Heat +${heatPenalty}. Affiliate ${unluckyCrew.name} is now ${newState.toUpperCase()}!`;
      } else if (hasWheelman) {
        actionLog = `❌ FAILURE: Job "${jobSpec.title}" failed. Heat +${heatPenalty}. Fortunately, your Wheelman secured a clean escape!`;
      } else {
        actionLog = `❌ FAILURE: Job "${jobSpec.title}" failed. Heat +${heatPenalty}. You managed to flee empty-handed.`;
      }
    }

    // Spend turns
    this.turns -= jobSpec.turnsCost;
    this.addLog(actionLog);

    // Tick passive engine
    this.tickGameEngine(jobSpec.turnsCost);
    return success;
  }

  /**
   * Main game logic countdown ticker (ticked in GameContext transaction loops).
   * Calculates turn-based passive cash generation, heat decay, active shields decays,
   * and launches automated rival attack raid events.
   * @param {number} turnsSpent - Number of turns elapsed
   */
  tickGameEngine(turnsSpent) {
    if (turnsSpent <= 0) return;

    this.turnCount += turnsSpent;
    const propertySpecs = PropertySpec.getCatalog();

    // 1. Passive income generation & heat accumulation from fronts
    this.properties.forEach(prop => {
      const spec = propertySpecs[prop.type];
      if (spec) {
        prop.tickPassiveIncome(turnsSpent, spec);
        if (spec.heatGeneration !== 0) {
          this.heat = Math.max(0, Math.min(100, this.heat + (spec.heatGeneration * turnsSpent)));
        }
        if (spec.juiceGeneration > 0) {
          if (!this.districtJuice) {
            this.districtJuice = {};
          }
          const currentJuice = this.districtJuice[prop.districtId] ?? 0;
          this.districtJuice[prop.districtId] = Math.min(100, currentJuice + (spec.juiceGeneration * turnsSpent));
        }
      }
    });

    // 2. Heat Decay (-1 point per turn spent)
    this.heat = Math.max(0, this.heat - (1 * turnsSpent));

    // 3. Safehouse Shield Ticking
    this.shieldTurnsLeft = Math.max(0, this.shieldTurnsLeft - turnsSpent);

    // 4. Rival Dynamic Attack Simulation
    // Non-onboarding players have a 5% chance per turn to get raided by rivals
    if (!this.isTutorialActive && Math.random() < 0.05 * turnsSpent && this.properties.length > 0) {
      const targetIndex = Math.floor(Math.random() * this.properties.length);
      const targetProperty = this.properties[targetIndex];
      const rival = this.rivals.length > 0 ? this.rivals[Math.floor(Math.random() * this.rivals.length)] : null;

      // Starter safehouse is immune to raids if shield is active
      const isHQShielded = targetProperty.id === 'prop_hq' && this.shieldTurnsLeft > 0;

      if (rival && !isHQShielded) {
        let defensePower = targetProperty.defenseRating; // base defense rating

        // Apply guard lens boost if active guard is assigned
        if (targetProperty.activeGuardAffiliateId) {
          const defenderAffiliate = this.affiliates.find(a => a.id === targetProperty.activeGuardAffiliateId);
          if (defenderAffiliate && defenderAffiliate.state === 'active') {
            defensePower += 25; // Base active guard bonus
          }
        }

        const netScore = rival.power - defensePower;
        let successChance = 50 + (netScore * 5);
        successChance = Math.max(10, Math.min(90, successChance));
        const roll = Math.floor(Math.random() * 100) + 1;
        const success = roll <= successChance;

        if (success) {
          // Raids rob 40% of cash stored at the property
          const stolenFromProp = Math.round(targetProperty.accumulatedCash * 0.4);
          let stolenFromVault = 0;
          
          if (stolenFromProp === 0) {
            // If the front has no cash, steal directly from player vaults (up to $800)
            stolenFromVault = Math.min(this.money, 800);
            this.money = Math.max(0, this.money - stolenFromVault);
          }

          targetProperty.accumulatedCash -= stolenFromProp;
          this.shieldTurnsLeft = 6; // Activate safehouse shield for 6 turns
          
          this.addLog(`🚨 ALARM: ${rival.name} raided your "${targetProperty.name}"! Defenses failed (Roll ${roll}/${successChance}%). Stole $${stolenFromProp || stolenFromVault}. Safehouse Shield activated!`);
        } else {
          this.addLog(`🛡️ DEFENSE: ${rival.name} attempted a heist on your "${targetProperty.name}" but was beaten back! (Roll ${roll}/${successChance}%). Your defenses held firm.`);
        }
      }
    }
  }

  /**
   * Serialization schema mapping for DB/JSON compatibility.
   */
  serialize() {
    return {
      username: this.username,
      isPremium: this.isPremium,
      characterAvatar: this.characterAvatar,
      money: this.money,
      heat: this.heat,
      turns: this.turns,
      turnCount: this.turnCount,
      secondsUntilNextTurn: this.secondsUntilNextTurn,
      activeDistrict: this.activeDistrict,
      shieldTurnsLeft: this.shieldTurnsLeft,
      hasCompletedTutorial: this.hasCompletedTutorial,
      isTutorialActive: this.isTutorialActive,
      tutorialStep: this.tutorialStep,
      districtJuice: { ...this.districtJuice },
      cargo: { ...this.cargo },
      affiliates: this.affiliates.map(a => a.serialize()),
      properties: this.properties.map(p => p.serialize()),
      factions: JSON.parse(JSON.stringify(this.factions)),
      rivals: this.rivals.map(r => r.serialize()),
      logs: [...this.logs],
      lastRegenTimestamp: this.lastRegenTimestamp
    };
  }

  /**
   * Deserialization factory.
   */
  static deserialize(json) {
    if (!json) return null;
    return new Player(json.username, json);
  }
}
