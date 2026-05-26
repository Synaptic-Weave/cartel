import { describe, it, expect, beforeEach } from 'vitest';
import { Player } from './Player.js';
import { JobSpec } from './Specifications/JobSpec.js';

describe('Player Model', () => {
  let player;

  beforeEach(() => {
    player = new Player('test_user');
  });

  it('initializes with default values', () => {
    expect(player.username).toBe('test_user');
    expect(player.money).toBe(12000);
    expect(player.heat).toBe(0);
    expect(player.properties.length).toBe(1); // HQ is added by default
    expect(player.properties[0].type).toBe('SAFEHOUSE');
  });

  it('throws if instantiated without a username', () => {
    expect(() => new Player()).toThrow();
  });

  it('can deserialize from json', () => {
    const json = player.serialize();
    const newPlayer = Player.deserialize(json);
    expect(newPlayer.username).toBe('test_user');
    expect(newPlayer.money).toBe(12000);
  });

  it('returns null if deserializing empty json', () => {
    expect(Player.deserialize(null)).toBeNull();
  });

  it('can travel to another district', () => {
    // Add juice to allow travel
    player.districtJuice.slums = 20; // Need 15 for docks
    
    // travel docks
    const success = player.travelToDistrict('docks');
    expect(success).toBe(true);
    expect(player.activeDistrict).toBe('docks');
    expect(player.turns).toBe(49);
  });

  it('fails to travel without enough juice', () => {
    player.districtJuice = {};
    const success = player.travelToDistrict('downtown'); // Needs 60
    expect(success).toBe(false);
    expect(player.activeDistrict).toBe('slums');
  });

  it('fails to travel without enough turns', () => {
    player.turns = 0;
    player.districtJuice.slums = 100;
    const success = player.travelToDistrict('docks');
    expect(success).toBe(false);
  });

  it('can buy and sell cargo', () => {
    const successBuy = player.buyCargo('stims', 5, 100);
    expect(successBuy).toBe(true);
    expect(player.cargo.stims).toBe(5);
    expect(player.money).toBe(12000 - 500);

    const successSell = player.sellCargo('stims', 2, 200);
    expect(successSell).toBe(true);
    expect(player.cargo.stims).toBe(3);
    expect(player.money).toBe(11500 + 400);
  });

  it('fails to buy cargo if insufficient funds', () => {
    player.money = 0;
    const success = player.buyCargo('stims', 1, 100);
    expect(success).toBe(false);
  });

  it('fails to buy cargo if over limit', () => {
    const success = player.buyCargo('stims', 30, 10);
    expect(success).toBe(false);
  });

  it('fails to sell cargo if not enough units', () => {
    player.cargo.stims = 0;
    const success = player.sellCargo('stims', 1, 100);
    expect(success).toBe(false);
  });

  it('can bribe cops', () => {
    player.heat = 50;
    const success = player.bribeCops(800);
    expect(success).toBe(true);
    expect(player.money).toBe(12000 - 800);
    expect(player.heat).toBe(40);
  });

  it('fails to bribe cops if insufficient funds', () => {
    player.money = 100;
    const success = player.bribeCops(800);
    expect(success).toBe(false);
  });

  it('can purchase property', () => {
    const success = player.purchaseProperty('LAUNDROMAT');
    expect(success).toBe(true);
    expect(player.properties.length).toBe(2);
  });

  it('fails to purchase property if insufficient funds', () => {
    player.money = 0;
    const success = player.purchaseProperty('LAUNDROMAT');
    expect(success).toBe(false);
  });

  it('fails to purchase property if district full', () => {
    player.purchaseProperty('LAUNDROMAT');
    player.purchaseProperty('LAUNDROMAT');
    const success = player.purchaseProperty('LAUNDROMAT');
    expect(success).toBe(false); // Can only have 3, and already have HQ + 2 = 3
  });

  it('fails to purchase unknown property type', () => {
    const success = player.purchaseProperty('UNKNOWN_TYPE');
    expect(success).toBe(false);
  });

  it('can upgrade property defense', () => {
    const hq = player.properties[0];
    const initialDefense = hq.defenseRating;
    const success = player.upgradePropertyDefense(hq.id, 'reinforcedDoors');
    expect(success).toBe(true);
    expect(hq.defenseRating).toBeGreaterThan(initialDefense);
  });

  it('fails to upgrade non-existent property', () => {
    const success = player.upgradePropertyDefense('fake_id', 'reinforcedDoors');
    expect(success).toBe(false);
  });

  it('fails to upgrade if insufficient funds', () => {
    player.money = 0;
    const hq = player.properties[0];
    const success = player.upgradePropertyDefense(hq.id, 'reinforcedDoors');
    expect(success).toBe(false);
  });

  it('can recruit and release affiliates', () => {
    const recruitSuccess = player.recruitAffiliate({ name: 'Bob', specialty: 'Muscle', cost: 1000, upkeep: 50 });
    expect(recruitSuccess).toBe(true);
    expect(player.affiliates.length).toBe(1);

    const affiliate = player.affiliates[0];
    const releaseSuccess = player.releaseAffiliate(affiliate.id);
    expect(releaseSuccess).toBe(true);
    expect(player.affiliates.length).toBe(0);
  });

  it('fails to recruit if insufficient funds', () => {
    player.money = 0;
    const success = player.recruitAffiliate({ name: 'Bob', specialty: 'Muscle', cost: 1000, upkeep: 50 });
    expect(success).toBe(false);
  });

  it('fails to release non-existent affiliate', () => {
    const success = player.releaseAffiliate('fake_id');
    expect(success).toBe(false);
  });

  it('can assign and clear guard', () => {
    player.recruitAffiliate({ name: 'Bob', specialty: 'Muscle', cost: 1000, upkeep: 50 });
    const affiliate = player.affiliates[0];
    const hq = player.properties[0];

    const assignSuccess = player.assignCrewToGuard(hq.id, affiliate.id);
    expect(assignSuccess).toBe(true);
    expect(hq.activeGuardAffiliateId).toBe(affiliate.id);
    expect(affiliate.assignedPropertyId).toBe(hq.id);

    const clearSuccess = player.assignCrewToGuard(hq.id, null);
    expect(clearSuccess).toBe(true);
    expect(hq.activeGuardAffiliateId).toBe(null);
  });

  it('fails to assign guard to non-existent property', () => {
    const success = player.assignCrewToGuard('fake_id', 'fake_aff');
    expect(success).toBe(false);
  });

  it('can cure an affiliate', () => {
    player.recruitAffiliate({ name: 'Bob', specialty: 'Muscle', cost: 1000, upkeep: 50 });
    const affiliate = player.affiliates[0];
    affiliate.state = 'jailed';

    const cureSuccess = player.cureAffiliate(affiliate.id);
    expect(cureSuccess).toBe(true);
    expect(affiliate.state).toBe('active');
  });

  it('fails to cure an active affiliate', () => {
    player.recruitAffiliate({ name: 'Bob', specialty: 'Muscle', cost: 1000, upkeep: 50 });
    const affiliate = player.affiliates[0];
    const cureSuccess = player.cureAffiliate(affiliate.id);
    expect(cureSuccess).toBe(false);
  });

  it('fails to cure if insufficient funds', () => {
    player.recruitAffiliate({ name: 'Bob', specialty: 'Muscle', cost: 1000, upkeep: 50 });
    const affiliate = player.affiliates[0];
    affiliate.state = 'jailed';
    player.money = 0;

    const cureSuccess = player.cureAffiliate(affiliate.id);
    expect(cureSuccess).toBe(false);
  });

  it('completes job successfully', () => {
    const jobSpec = new JobSpec('sl_1', 'Test', 'Test', 1, 100, null, { money: 500, heat: 5, juice: 10 }, 'people');
    player.factions.people.standing = 0;
    const success = player.completeJob(jobSpec, true);

    expect(success).toBe(true);
    expect(player.money).toBe(12500); // 12000 + 500
    expect(player.heat).toBe(2); // 5 - 2 (Safehouse) - 1 (decay) = 2
    expect(player.turns).toBe(49);
    expect(player.districtJuice.slums).toBeGreaterThan(0);
    expect(player.factions.people.standing).toBe(0); // Reward standing is 0 for this test job
  });

  it('fails job', () => {
    const jobSpec = new JobSpec('sl_1', 'Test', 'Test', 1, 100, null, { money: 500, heat: 10, juice: 10 });
    const success = player.completeJob(jobSpec, false);

    expect(success).toBe(false);
    expect(player.money).toBe(12000);
    expect(player.heat).toBe(12); // 15 - 3 = 12
    expect(player.turns).toBe(49);
  });

  it('fails to complete job if insufficient turns', () => {
    const jobSpec = new JobSpec('sl_1', 'Test', 'Test', 10, 100, null, { money: 500, heat: 5, juice: 10 });
    player.turns = 5;
    const success = player.completeJob(jobSpec, true);
    expect(success).toBe(false);
  });

  it('claims property cash', () => {
    const hq = player.properties[0];
    hq.accumulatedCash = 500;
    const success = player.claimPropertyCash(hq.id);
    expect(success).toBe(true);
    expect(player.money).toBe(12500);
    expect(hq.accumulatedCash).toBe(0);
  });

  it('fails to claim if no cash', () => {
    const hq = player.properties[0];
    hq.accumulatedCash = 0;
    const success = player.claimPropertyCash(hq.id);
    expect(success).toBe(false);
  });

  it('fails to claim from non-existent property', () => {
    const success = player.claimPropertyCash('fake_id');
    expect(success).toBe(false);
  });

  it('can tick game engine', () => {
    player.heat = 10;
    player.shieldTurnsLeft = 5;
    player.tickGameEngine(2);
    
    // Heat decays by 3 per turn (2 from Safehouse HQ, 1 from base decay) * 2 = 6
    expect(player.heat).toBe(4);
    // Shield decays by 1 per turn
    expect(player.shieldTurnsLeft).toBe(3);
    // Turn count increases
    expect(player.turnCount).toBe(2);
  });

  it('tickGameEngine ignores <= 0 turns', () => {
    const count = player.turnCount;
    player.tickGameEngine(0);
    expect(player.turnCount).toBe(count);
  });

  // Added tests for >80% coverage
  it('wheelman increases cargo limit', () => {
    player.recruitAffiliate({ name: 'W', specialty: 'Wheelman', cost: 0, upkeep: 0 });
    const success = player.buyCargo('stims', 25, 10);
    expect(success).toBe(true);
  });

  it('completes bribe job (negative money)', () => {
    const jobSpec = new JobSpec('test', 'Bribe', 'Desc', 1, 100, null, { money: -500, heat: -10, juice: 0 }, 'police');
    const success = player.completeJob(jobSpec, true);
    expect(success).toBe(true);
    expect(player.money).toBe(11500); // 12000 - 500
  });

  it('fails bribe job if insufficient funds', () => {
    player.money = 0;
    const jobSpec = new JobSpec('test', 'Bribe', 'Desc', 1, 100, null, { money: -500, heat: -10, juice: 0 }, 'police');
    const success = player.completeJob(jobSpec, true);
    expect(success).toBe(false);
  });

  it('faction rank upgrades correctly based on standing', () => {
    const jobSpec = new JobSpec('test', 'Job', 'Desc', 1, 100, null, { money: 100, heat: 0, juice: 0, standing: 50 }, 'riderz');
    player.factions.riderz.standing = 0;
    player.completeJob(jobSpec, true);
    expect(player.factions.riderz.rank).toBe('Road Captain'); // >= 40

    const jobSpec2 = new JobSpec('test', 'Job', 'Desc', 1, 100, null, { money: 100, heat: 0, juice: 0, standing: 50 }, 'firm');
    player.factions.firm.standing = 40;
    player.completeJob(jobSpec2, true);
    expect(player.factions.firm.rank).toBe('Underboss'); // >= 80
    
    const jobSpec3 = new JobSpec('test', 'Job', 'Desc', 1, 100, null, { money: 100, heat: 0, juice: 0, standing: 50 }, 'people');
    player.factions.people.standing = 0;
    player.completeJob(jobSpec3, true);
    expect(player.factions.people.rank).toBe('Enforcer'); // >= 40
    
    const jobSpec4 = new JobSpec('test', 'Job', 'Desc', 1, 100, null, { money: 100, heat: 0, juice: 0, standing: 50 }, 'police');
    player.factions.police.standing = 50;
    player.completeJob(jobSpec4, true);
    expect(player.factions.police.rank).toBe('Division Chief'); // >= 80
  });

  it('busts an active crew member on job failure', () => {
    player.recruitAffiliate({ name: 'M', specialty: 'Muscle', cost: 0, upkeep: 0 });
    const jobSpec = new JobSpec('test', 'Job', 'Desc', 1, 100, null, { money: 100, heat: 10, juice: 0 });
    
    // Force Math.random to trigger bust branch (< 0.4 for bust check)
    // First Math.random is for bust check (0.1 < 0.4 -> true)
    // Second Math.random is for crew selection (0.1 -> index 0)
    // Third Math.random is for state selection (0.1 < 0.5 -> jailed)
    const originalRandom = Math.random;
    Math.random = () => 0.1;
    
    const success = player.completeJob(jobSpec, false);
    Math.random = originalRandom;

    expect(success).toBe(false);
    expect(player.affiliates[0].state).toBe('jailed');
  });

  it('wheelman prevents bust on job failure', () => {
    player.recruitAffiliate({ name: 'W', specialty: 'Wheelman', cost: 0, upkeep: 0 });
    const jobSpec = new JobSpec('test', 'Job', 'Desc', 1, 100, null, { money: 100, heat: 10, juice: 0 });
    
    const success = player.completeJob(jobSpec, false);
    expect(success).toBe(false);
    expect(player.affiliates[0].state).toBe('active'); // wheelman saved them
  });

  it('handles rival raids in game engine tick', () => {
    player.isTutorialActive = false; // Disable tutorial to allow raids
    player.properties[0].accumulatedCash = 1000;
    player.rivals = [{ name: 'Rival', power: 100, serialize: () => ({}) }];
    player.shieldTurnsLeft = 0;

    // Force random to trigger raid:
    // Math.random() < 0.05 * turns -> 0.01 < 0.05
    // targetIndex -> 0.01 * length
    // rival -> 0.01 * length
    // roll -> 0.01 * 100 + 1 = 1 <= successChance
    const originalRandom = Math.random;
    Math.random = () => 0.01;

    player.tickGameEngine(1);
    Math.random = originalRandom;

    // 40% of 1000 is 400
    expect(player.properties[0].accumulatedCash).toBe(600);
    // Ah, tick order:
    // 2. Heat Decay
    // 3. Shield Ticking
    // 4. Raid (sets shieldTurnsLeft to 6)
    expect(player.shieldTurnsLeft).toBe(6);
  });

  it('raid steals from vault if property has no cash', () => {
    player.isTutorialActive = false;
    player.properties[0].accumulatedCash = 0;
    player.rivals = [{ name: 'Rival', power: 100, serialize: () => ({}) }];
    player.shieldTurnsLeft = 0;
    player.money = 1000;

    const originalRandom = Math.random;
    Math.random = () => 0.01;
    player.tickGameEngine(1);
    Math.random = originalRandom;

    expect(player.money).toBe(200); // 1000 - 800 cap
  });

  it('raid fails if defense holds', () => {
    player.isTutorialActive = false;
    player.properties[0].accumulatedCash = 1000;
    player.rivals = [{ name: 'Weak Rival', power: 0, serialize: () => ({}) }];
    player.shieldTurnsLeft = 0;

    // roll -> 0.99 * 100 + 1 = 100 > successChance
    const originalRandom = Math.random;
    Math.random = () => 0.99;
    player.tickGameEngine(1);
    Math.random = originalRandom;

    expect(player.properties[0].accumulatedCash).toBe(1000); // Defended successfully
  });
});

