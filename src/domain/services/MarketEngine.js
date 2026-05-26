import { CargoSpec } from '../models/Specifications/CargoSpec.js';

/**
 * Coad Archetype: Moment-Interval / Pink Service
 * MarketEngine models dynamic arbitrage pricing and commodity trading rules.
 * Uses a Sine-wave tide model to compute district buy/sell prices, verifies cargo holds, and
 * executes transactions on the Player aggregate root.
 */
export class MarketEngine {
  /**
   * @param {object} [logger] - Optional injected logger dependency
   */
  constructor(logger = console) {
    this.logger = logger;
  }

  /**
   * Generates district-specific prices for smuggling cargo based on current turn count.
   * Sine-wave model replicates gameMath.js exactly.
   * 
   * @param {string} districtId - The ID of the target district
   * @param {number} turnCount - Current game turn count used as sine seed
   * @returns {object} Map of commodity ID to { buy: number, sell: number }
   */
  getCommodityPricesForDistrict(districtId, turnCount = 0) {
    const prices = {};
    const marketTide = Math.sin(turnCount * 0.15) * 0.12; // +/- 12% fluctuation over turns

    switch (districtId) {
      case 'slums': // Null-Sec: Producers of raw precursors & stims
        prices['precursors'] = { buy: 180, sell: 120 };
        prices['stims'] = { buy: 95, sell: 60 };
        prices['weapons'] = { buy: 1400, sell: 1200 };
        prices['counterfeit'] = { buy: 290, sell: 220 };
        break;
        
      case 'docks': // Low-Sec: Major smuggling inlet
        prices['precursors'] = { buy: 260, sell: 200 };
        prices['stims'] = { buy: 140, sell: 100 };
        prices['weapons'] = { buy: 1300, sell: 1100 }; // Cheapest place to import weapons
        prices['counterfeit'] = { buy: 360, sell: 300 };
        break;
   
      case 'redlight': // Low-Sec: High consumption of stims and counterfeit bills
        prices['precursors'] = { buy: 310, sell: 260 };
        prices['stims'] = { buy: 210, sell: 140 }; // High selling price for stims
        prices['weapons'] = { buy: 1850, sell: 1600 };
        prices['counterfeit'] = { buy: 420, sell: 350 }; // Good place to clean counterfeit cash
        break;
        
      case 'industrial': // Low-Sec: Produces chemicals
        prices['precursors'] = { buy: 200, sell: 150 }; // Low precursor price
        prices['stims'] = { buy: 150, sell: 110 };
        prices['weapons'] = { buy: 1650, sell: 1400 };
        prices['counterfeit'] = { buy: 380, sell: 310 };
        break;
        
      case 'downtown': // High-Sec: Maximum consumer market, high security checks
        prices['precursors'] = { buy: 420, sell: 350 };
        prices['stims'] = { buy: 320, sell: 240 }; // Massive demand, sell stims here!
        prices['weapons'] = { buy: 2400, sell: 2000 }; // Heavy premiums on weapons
        prices['counterfeit'] = { buy: 590, sell: 480 }; // Perfect spot for counterfeit bills
        break;
        
      case 'marina': // High-Sec: Elite, gold-standard consumer port
        prices['precursors'] = { buy: 450, sell: 380 };
        prices['stims'] = { buy: 370, sell: 280 }; // Luxury stim sales
        prices['weapons'] = { buy: 2700, sell: 2200 };
        prices['counterfeit'] = { buy: 650, sell: 520 }; // High-stakes laundry
        break;
        
      default: {
        // Fallback matching gameMath.js
        const catalog = CargoSpec.getCatalog();
        Object.keys(catalog).forEach(key => {
          const spec = catalog[key];
          prices[key] = { buy: Math.round(spec.basePrice * 1.3), sell: spec.basePrice };
        });
        break;
      }
    }

    // Apply market wave tide fluctuation to make the board feel dynamically alive
    Object.keys(prices).forEach(key => {
      const item = prices[key];
      const fluctuation = 1 + marketTide;
      item.buy = Math.round(item.buy * fluctuation);
      item.sell = Math.round(item.sell * fluctuation);
    });

    return prices;
  }

  /**
   * Validates and executes a cargo purchase on the Player aggregate root.
   * 
   * @param {Player} player - The Player aggregate root
   * @param {string} commodityKey - Key of the commodity to buy ('precursors', 'stims', etc.)
   * @param {number} quantity - Quantity of units to buy
   * @returns {boolean} Success state
   */
  buyCargo(player, commodityKey, quantity) {
    if (!player) {
      throw new Error("MarketEngine.buyCargo requires a valid Player entity.");
    }
    if (quantity <= 0) {
      return false;
    }

    const prices = this.getCommodityPricesForDistrict(player.activeDistrict, player.turnCount);
    const priceInfo = prices[commodityKey];
    if (!priceInfo) {
      throw new Error(`Commodity key "${commodityKey}" is invalid or not available in the market.`);
    }

    return player.buyCargo(commodityKey, quantity, priceInfo.buy);
  }

  /**
   * Validates and executes a cargo sale on the Player aggregate root.
   * 
   * @param {Player} player - The Player aggregate root
   * @param {string} commodityKey - Key of the commodity to sell ('precursors', 'stims', etc.)
   * @param {number} quantity - Quantity of units to sell
   * @returns {boolean} Success state
   */
  sellCargo(player, commodityKey, quantity) {
    if (!player) {
      throw new Error("MarketEngine.sellCargo requires a valid Player entity.");
    }
    if (quantity <= 0) {
      return false;
    }

    const prices = this.getCommodityPricesForDistrict(player.activeDistrict, player.turnCount);
    const priceInfo = prices[commodityKey];
    if (!priceInfo) {
      throw new Error(`Commodity key "${commodityKey}" is invalid or not available in the market.`);
    }

    return player.sellCargo(commodityKey, quantity, priceInfo.sell);
  }
}
