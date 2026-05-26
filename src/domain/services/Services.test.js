import { describe, it, expect, beforeEach } from 'vitest';
import { Player } from '../models/Player.js';
import { Property } from '../models/Property.js';
import { Rival } from '../models/Rival.js';
import { Affiliate } from '../models/Affiliate.js';
import { PropertySpec } from '../models/Specifications/PropertySpec.js';
import { JobSpec } from '../models/Specifications/JobSpec.js';

import { TurnEngine } from './TurnEngine.js';
import { HeistEngine } from './HeistEngine.js';
import { MarketEngine } from './MarketEngine.js';
import { RaidEngine } from './RaidEngine.js';

describe('Domain Services - White Box & Integration Tests', () => {
  let player;
  let turnEngine;
  let heistEngine;
  let marketEngine;
  let raidEngine;

  beforeEach(() => {
    // Standard test player initialization
    player = new Player('test_boss', {
      money: 10000,
      heat: 20,
      turns: 50,
      turnCount: 0,
      shieldTurnsLeft: 0,
      isTutorialActive: false,
      properties: [
        {
          id: 'prop_hq',
          name: 'Starter Safehouse HQ',
          districtId: 'slums',
          type: 'SAFEHOUSE',
          defenseRating: 25,
          upgrades: { guards: 0, reinforcedDoors: false, cctv: false },
          accumulatedCash: 0,
          activeGuardAffiliateId: null
        }
      ],
      affiliates: [],
      cargo: { precursors: 0, stims: 0, weapons: 0, counterfeit: 0 },
      districtJuice: { slums: 20, docks: 0, redlight: 0, industrial: 0, downtown: 0, marina: 0 }
    });

    turnEngine = new TurnEngine();
    heistEngine = new HeistEngine();
    marketEngine = new MarketEngine();
    raidEngine = new RaidEngine();
  });

  describe('1. TurnEngine Service', () => {
    it('should generate passive income and apply caps for Laundromat and Drug Lab', () => {
      // Setup a Laundromat and Drug Lab on the player
      player.properties.push(
        new Property('test_boss', {
          id: 'laundromat_1',
          name: 'Main Laundromat',
          type: 'LAUNDROMAT',
          accumulatedCash: 2400
        }),
        new Property('test_boss', {
          id: 'druglab_1',
          name: 'Heavy Drug Lab',
          type: 'DRUGLAB',
          accumulatedCash: 4500
        })
      );

      // Ticking 1 turn (Laundromat yields +200, Drug Lab yields +650)
      turnEngine.tickTurns(player, 1);

      const laundromat = player.properties.find(p => p.id === 'laundromat_1');
      const druglab = player.properties.find(p => p.id === 'druglab_1');

      // Laundromat adds 200, caps at 2500
      expect(laundromat.accumulatedCash).toBe(2500);
      // Drug Lab adds 650, caps at 5000
      expect(druglab.accumulatedCash).toBe(5000);
    });

    it('should generate heat for Drug Lab and reduce heat for Safehouses', () => {
      player.heat = 20;
      // Setup: 1 Drug Lab (+3 heat) and 1 Safehouse (-2 heat)
      player.properties = [
        new Property('test_boss', { type: 'DRUGLAB' }),
        new Property('test_boss', { type: 'SAFEHOUSE' })
      ];

      // Net spec heat change: Drug Lab (+3) + Safehouse (-2) = +1 heat
      // Also heat decay (-1 per turn spent) is applied globally
      // Let's verify the sequential calculation of passive spec ticking followed by heat decay.
      turnEngine.tickTurns(player, 1);

      // Math:
      // Start: 20
      // Drug Lab: +3 -> 23
      // Safehouse: -2 -> 21
      // Decay: -1 -> 20
      expect(player.heat).toBe(20);
    });

    it('should handle heat decay and shield ticking correctly', () => {
      player.heat = 30;
      player.shieldTurnsLeft = 10;
      player.properties = []; // no passive property modifiers

      turnEngine.tickTurns(player, 5);

      // Heat decay: -1 * 5 turns = -5 -> 25
      expect(player.heat).toBe(25);
      // Shield decay: -5 turns -> 5
      expect(player.shieldTurnsLeft).toBe(5);
    });

    it('should calculate offline catch-up regeneration and tick passive operations for premium vs free tier', () => {
      const lastRegen = new Date(Date.now() - 3600000); // 60 minutes ago = 10 turns (6 min each)
      player.turns = 95;
      player.isPremium = false; // Free cap is 100

      const result = turnEngine.calculateOfflineRegen(player, lastRegen, Date.now());

      // Free tier: Recover max up to 100 turns (can only recover +5 turns)
      expect(result.recoveredTurns).toBe(5);
      expect(player.turns).toBe(100);
      expect(player.turnCount).toBe(5); // ticked 5 turns on the engine
    });

    it('should allow Premium Tier players to recover turns uncapped during offline catch-up', () => {
      const lastRegen = new Date(Date.now() - 7200000); // 120 minutes ago = 20 turns
      player.turns = 95;
      player.isPremium = true; // Premium is uncapped

      const result = turnEngine.calculateOfflineRegen(player, lastRegen, Date.now());

      // Premium: recovered all 20 turns
      expect(result.recoveredTurns).toBe(20);
      expect(player.turns).toBe(115);
      expect(player.turnCount).toBe(20);
    });

    it('should handle invalid or missing lastRegenTime gracefully', () => {
      const resultNoTime = turnEngine.calculateOfflineRegen(player, null, Date.now());
      expect(resultNoTime.recoveredTurns).toBe(0);

      const resultInvalidTime = turnEngine.calculateOfflineRegen(player, 'invalid_date', Date.now());
      expect(resultInvalidTime.recoveredTurns).toBe(0);
      
      const resultFutureTime = turnEngine.calculateOfflineRegen(player, Date.now() + 10000, Date.now());
      expect(resultFutureTime.recoveredTurns).toBe(0);
    });

    it('should return early with no turns recovered if elapsed time is less than turn window', () => {
      const now = Date.now();
      const lastRegen = now - 1000; // 1 second ago
      const result = turnEngine.calculateOfflineRegen(player, lastRegen, now);
      expect(result.recoveredTurns).toBe(0);
      expect(result.leftoverMs).toBe(1000);
      expect(result.secondsUntilNextTurn).toBeLessThan(360);
    });

    it('should handle lastRegenTime in different formats (toMillis, seconds)', () => {
      const pastMillis = Date.now() - 360000;
      
      const formatToMillis = turnEngine.calculateOfflineRegen(player, { toMillis: () => pastMillis }, Date.now());
      expect(formatToMillis.recoveredTurns).toBe(1);
      
      const formatSeconds = turnEngine.calculateOfflineRegen(player, { seconds: pastMillis / 1000 }, Date.now());
      // We pass in Date.now() which is slightly later, so elapsed time is >= 360000
      expect(formatSeconds.recoveredTurns).toBeGreaterThanOrEqual(1);
    });

    it('should throw error or return early if tickTurns/calculateOfflineRegen receives invalid parameters', () => {
      expect(() => turnEngine.calculateOfflineRegen(null, Date.now(), Date.now())).toThrow();
      expect(() => turnEngine.tickTurns(null, 1)).toThrow();
      
      player.turnCount = 10;
      turnEngine.tickTurns(player, 0);
      expect(player.turnCount).toBe(10);
      turnEngine.tickTurns(player, -5);
      expect(player.turnCount).toBe(10);
    });

    it('should generate juice and enforce cap if property spec has juiceGeneration', () => {
      const originalCatalog = PropertySpec.getCatalog();
      PropertySpec.setCatalog({
        ...originalCatalog,
        JUICER: new PropertySpec('JUICER', 'Juicer', 1000, 0, 0, 10, 'Zap', 5, 1000)
      });
      
      const juicerProp = new Property('test_boss', { type: 'JUICER', districtId: 'marina' });
      player.properties = [juicerProp];
      player.districtJuice = null;

      turnEngine.tickTurns(player, 2);
      expect(player.districtJuice.marina).toBe(10);
      
      turnEngine.tickTurns(player, 20); // 20 * 5 = 100 + 10 = 110 -> max 100
      expect(player.districtJuice.marina).toBe(100);

      PropertySpec.setCatalog(originalCatalog);
    });
  });

  describe('2. HeistEngine Service', () => {
    it('should calculate success probability matching gameMath.js rules exactly', () => {
      // 70% base, 50 Heat (-15% local heat penalty) -> 55%
      const chanceInfo = heistEngine.calculateSuccessChance(70, 50, [], null);
      expect(chanceInfo.chance).toBe(55);
      expect(chanceInfo.modifierDetails[0]).toEqual({ name: 'Local Heat Penalty', value: -15 });
    });

    it('should apply affiliate specialist bonuses (+20% match, +5% assist)', () => {
      const crew = [
        new Affiliate('test_boss', { name: 'Jax Stone', specialty: 'Muscle', state: 'active' }),
        new Affiliate('test_boss', { name: 'Leo Park', specialty: 'Hacker', state: 'active' })
      ];

      // Base 60%, heat 0, required Muscle
      // Jax Stone is Muscle Specialist match: +20%
      // Leo Park is General assistance: +5%
      // Total success: 60 + 20 + 5 = 85%
      const chanceInfo = heistEngine.calculateSuccessChance(60, 0, crew, 'Muscle');
      expect(chanceInfo.chance).toBe(85);
      expect(chanceInfo.modifierDetails.length).toBe(2);
      expect(chanceInfo.modifierDetails[0].value).toBe(20);
      expect(chanceInfo.modifierDetails[1].value).toBe(5);
    });

    it('should cap final success probabilities between 5% and 95%', () => {
      // Extremely low chance
      const lowChance = heistEngine.calculateSuccessChance(10, 100, [], null); // 10 - 30 = -20% -> capped at 5%
      expect(lowChance.chance).toBe(5);

      // Extremely high chance
      const highChance = heistEngine.calculateSuccessChance(90, 0, [
        new Affiliate('test_boss', { specialty: 'Muscle', state: 'active' })
      ], 'Muscle'); // 90 + 20 = 110% -> capped at 95%
      expect(highChance.chance).toBe(95);
    });

    it('should execute heists and resolve completeJob on the Player model', () => {
      const jobSpec = new JobSpec('sl_1', 'Pickpocket transit', 'Desc', 1, 100, null, {
        money: 1000,
        heat: 5,
        juice: 10
      });

      player.turns = 10;
      const heistOutcome = heistEngine.executeHeist(player, jobSpec, []);

      // Since success chance has a 6% penalty from 20 heat (100 - 6 = 94), let's look at the result
      expect(heistOutcome.successChance).toBe(94); 
      expect(player.turns).toBe(9); // spent 1 turn
      if (heistOutcome.success) {
        expect(player.money).toBe(11000);
        expect(player.heat).toBe(22); // 20 - 2 (safehouse mitigation) - 1 (decay) + 5 (reward) = 22
      } else {
        expect(player.money).toBe(10000);
        expect(player.heat).toBe(25); // 20 - 2 (safehouse mitigation) - 1 (decay) + 8 (penalty) = 25
      }
    });
  });

  describe('3. MarketEngine Service', () => {
    it('should calculate dynamic prices utilizing the sine-wave model', () => {
      // Get prices in slums for turn 0 (no sine-wave shift since Math.sin(0) is 0)
      const pricesTurn0 = marketEngine.getCommodityPricesForDistrict('slums', 0);
      expect(pricesTurn0.precursors.buy).toBe(180);
      expect(pricesTurn0.stims.sell).toBe(60);

      // Get prices in slums for turn 10 ( Math.sin(1.5) is approx 0.997 * 0.12 = +11.96% fluctuation )
      const pricesTurn10 = marketEngine.getCommodityPricesForDistrict('slums', 10);
      expect(pricesTurn10.precursors.buy).toBeGreaterThan(180);
      expect(pricesTurn10.stims.sell).toBeGreaterThan(60);
    });

    it('should validate and execute buyCargo transactions on the Player model', () => {
      player.money = 1000;
      player.activeDistrict = 'slums';
      player.turnCount = 0; // Precursors buy price in slums is exactly 180

      const success = marketEngine.buyCargo(player, 'precursors', 2);
      expect(success).toBe(true);
      expect(player.money).toBe(1000 - (180 * 2)); // 640
      expect(player.cargo.precursors).toBe(2);
    });

    it('should validate and execute sellCargo transactions on the Player model', () => {
      player.money = 1000;
      player.activeDistrict = 'slums';
      player.turnCount = 0; // Precursors sell price in slums is exactly 120
      player.cargo.precursors = 5;

      const success = marketEngine.sellCargo(player, 'precursors', 3);
      expect(success).toBe(true);
      expect(player.money).toBe(1000 + (120 * 3)); // 1360
      expect(player.cargo.precursors).toBe(2);
    });

    it('should fail transaction gracefully if budget is insufficient', () => {
      player.money = 100;
      player.activeDistrict = 'slums';
      player.turnCount = 0; // Precursors buy price: 180

      const success = marketEngine.buyCargo(player, 'precursors', 1);
      expect(success).toBe(false);
      expect(player.money).toBe(100);
      expect(player.cargo.precursors).toBe(0);
    });

    it('should return correct prices for all specific districts', () => {
      expect(marketEngine.getCommodityPricesForDistrict('docks', 0).precursors.buy).toBe(260);
      expect(marketEngine.getCommodityPricesForDistrict('redlight', 0).precursors.buy).toBe(310);
      expect(marketEngine.getCommodityPricesForDistrict('industrial', 0).precursors.buy).toBe(200);
      expect(marketEngine.getCommodityPricesForDistrict('downtown', 0).precursors.buy).toBe(420);
      expect(marketEngine.getCommodityPricesForDistrict('marina', 0).precursors.buy).toBe(450);
      // Fallback matching gameMath.js default cases
      expect(marketEngine.getCommodityPricesForDistrict('unknown_district', 0).precursors.buy).toBeGreaterThan(0); 
    });

    it('should fail buyCargo if quantity <= 0, player is null, or commodity invalid', () => {
      expect(marketEngine.buyCargo(player, 'precursors', 0)).toBe(false);
      expect(marketEngine.buyCargo(player, 'precursors', -5)).toBe(false);
      expect(() => marketEngine.buyCargo(null, 'precursors', 1)).toThrow();
      expect(() => marketEngine.buyCargo(player, 'invalid_item', 1)).toThrow();
    });

    it('should fail sellCargo if quantity <= 0, player is null, or commodity invalid', () => {
      expect(marketEngine.sellCargo(player, 'precursors', 0)).toBe(false);
      expect(marketEngine.sellCargo(player, 'precursors', -5)).toBe(false);
      expect(() => marketEngine.sellCargo(null, 'precursors', 1)).toThrow();
      expect(() => marketEngine.sellCargo(player, 'invalid_item', 1)).toThrow();
    });
  });

  describe('4. RaidEngine Service', () => {
    it('should resolve base property defense ratings including active guard buffs', () => {
      const property = new Property('test_boss', {
        defenseRating: 15,
        activeGuardAffiliateId: 'guard_1'
      });
      const affiliates = [
        new Affiliate('test_boss', { id: 'guard_1', specialty: 'Guard', state: 'active' })
      ];

      const fullDefense = raidEngine.calculatePropertyDefense(property, affiliates);
      expect(fullDefense).toBe(40); // 15 + 25 active guard bonus
    });

    it('should calculate combat success rates matching gameMath.js resolver exactly', () => {
      // Attacker: 50, Defender: 40 -> Net difference: 10
      // Success chance = 50 + (10 * 5) = 100% (capped at 90%)
      const combat = raidEngine.simulateCombat(50, 40);
      expect(combat.successChance).toBe(90);
    });

    it('should execute property raids looting cash, triggering vaults, and activating shields', () => {
      const property = new Property('test_boss', {
        id: 'front_1',
        defenseRating: 50,
        accumulatedCash: 1000
      });
      player.properties = [property];
      player.shieldTurnsLeft = 0;
      player.money = 5000;

      // Force a weak rival setup to guarantee 10% minimal hit, or we can mock/stub
      const weakRival = new Rival('test_boss', { id: 'rival_1', name: 'Iron Kings', power: 10 }); // Net: 10 - 50 = -40. Chance: 50 - 200 = -150 capped at 10%
      
      // Let's execute the raid
      const raidResult = raidEngine.executeRaid(player, property, weakRival);

      expect(raidResult.executed).toBe(true);
      if (raidResult.success) {
        // Successful raid: stole 40% of cash ($400)
        expect(property.accumulatedCash).toBe(600);
        expect(player.shieldTurnsLeft).toBe(6); // shield activated
        expect(player.logs[0]).toContain('Iron Kings raided your "Starter Safehouse HQ"'); // wait, the property name is 'Starter Safehouse HQ' or 'front_1'? Oh, property has name 'Starter Safehouse HQ' by default in property constructor if not specified.
      } else {
        // Defense held
        expect(property.accumulatedCash).toBe(1000);
        expect(player.shieldTurnsLeft).toBe(0);
        expect(player.logs[0]).toContain('Your defenses held firm');
      }
    });

    it('should steal up to $800 from player vault if property contains zero stored cash during a successful raid', () => {
      const property = new Property('test_boss', {
        id: 'prop_empty',
        defenseRating: 5,
        accumulatedCash: 0
      });
      player.properties = [property];
      player.money = 5000;

      // Mock simulateCombat to guarantee success
      raidEngine.simulateCombat = () => ({ success: true, roll: 5, successChance: 90, netScore: 10 });

      const strongRival = new Rival('test_boss', { name: 'Viper Cartel', power: 80 });
      const raidResult = raidEngine.executeRaid(player, property, strongRival);

      expect(raidResult.success).toBe(true);
      expect(property.accumulatedCash).toBe(0);
      expect(player.money).toBe(4200); // 5000 - 800 stolen
      expect(player.shieldTurnsLeft).toBe(6);
    });

    it('should throw errors if executeRaid receives invalid parameters', () => {
      expect(() => raidEngine.executeRaid(null, {}, {})).toThrow();
      expect(() => raidEngine.executeRaid(player, null, {})).toThrow();
      expect(() => raidEngine.executeRaid(player, {}, null)).toThrow();
    });

    it('should block raid and return early if HQ is shielded', () => {
      const property = new Property('test_boss', { id: 'prop_hq', name: 'Starter Safehouse HQ' });
      player.shieldTurnsLeft = 5;
      const result = raidEngine.executeRaid(player, property, new Rival('test_boss', { id: 'rival_1' }));
      expect(result.executed).toBe(false);
      expect(result.reason).toBe('HQ_SHIELDED');
    });

    it('should return null from triggerRivalThreatCheck if conditions are not met', () => {
      player.isTutorialActive = true;
      expect(raidEngine.triggerRivalThreatCheck(player, 1)).toBeNull();
      player.isTutorialActive = false;
      player.properties = [];
      expect(raidEngine.triggerRivalThreatCheck(player, 1)).toBeNull();
      player.properties = [new Property('test_boss', { id: 'prop_1' })];
      player.rivals = [];
      expect(raidEngine.triggerRivalThreatCheck(player, 1)).toBeNull();
    });

    it('should conditionally trigger a raid based on probability', () => {
      player.properties = [new Property('test_boss', { id: 'prop_1', defenseRating: 0 })];
      player.rivals = [new Rival('test_boss', { id: 'rival_1', power: 0 })];
      
      // Mock Math.random to always pass the 0.05 * turnsSpent check
      const originalRandom = Math.random;
      Math.random = () => 0.01; // Below 0.05
      
      const result = raidEngine.triggerRivalThreatCheck(player, 2);
      expect(result).not.toBeNull();
      expect(result.executed).toBe(true);

      Math.random = () => 0.99; // Fails check
      const failedResult = raidEngine.triggerRivalThreatCheck(player, 2);
      expect(failedResult).toBeNull();
      
      Math.random = originalRandom;
    });
  });
});
