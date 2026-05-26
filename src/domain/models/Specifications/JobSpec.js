/**
 * Coad Archetype: Description (Blue)
 * Represents structural definitions for illegal jobs and contracts in various city districts.
 * Shared, fungible, and read-only.
 */
export class JobSpec {
  /**
   * @param {string} id - Unique job identifier (e.g., 'sl_1', 'dk_1')
   * @param {string} title - Actionable crime title
   * @param {string} description - High-flavor description of the heist
   * @param {number} turnsCost - Number of energy turns consumed upon execution
   * @param {number} baseSuccess - Base success percentage probability (e.g. 90 for 90%)
   * @param {string|null} requiredSpecialty - Required specialist role (Muscle, Hacker, Inside Man, Wheelman)
   * @param {object} rewards - Payout metadata object
   * @param {number} rewards.money - Payout cash amount (positive for reward, negative for bribe)
   * @param {number} rewards.heat - Heat level shifted on execution
   * @param {number} rewards.juice - Respect Juice gained on success
   * @param {number} [rewards.standing] - Reputation standing change with associated faction
   * @param {string|null} faction - Faction sponsor ('people', 'riderz', 'firm', 'police')
   */
  constructor(id, title, description, turnsCost, baseSuccess, requiredSpecialty, rewards, faction = null) {
    this.id = id;
    this.title = title;
    this.description = description;
    this.turnsCost = turnsCost;
    this.baseSuccess = baseSuccess;
    this.requiredSpecialty = requiredSpecialty;
    this.rewards = {
      money: rewards.money ?? 0,
      heat: rewards.heat ?? 0,
      juice: rewards.juice ?? 0,
      standing: rewards.standing ?? 0
    };
    this.faction = faction;
  }

  /**
   * Returns the master catalog of jobs grouped by district ID.
   * Mirrors the REGIONAL_JOB_DECK from JobCard.jsx.
   * @returns {Object.<string, JobSpec[]>}
   */
  static getCatalog() {
    return {
      slums: [
        new JobSpec('sl_1', 'Pickpocket Transit Terminal', 'Snatch passenger wallets at the subway hub. Low risk, quick cash flow.', 1, 90, null, { money: 800, heat: 3, juice: 5, standing: 5 }, 'people'),
        new JobSpec('sl_2', 'Raid Corner Drug Den', 'Kick in doors on a rival block. Seize chemical product and local street credibility.', 2, 70, 'Muscle', { money: 2800, heat: 12, juice: 12, standing: 10 }, 'riderz'),
        new JobSpec('sl_3', 'Pay Off Slum Patrol', 'Supply local street beats with kickbacks in exchange for police scanner warnings.', 1, 85, 'Inside Man', { money: -800, heat: -15, juice: 8, standing: 12 }, 'police')
      ],
      docks: [
        new JobSpec('dk_1', 'Intercept Smuggled Armaments', 'Infiltrate Shipping Container 14B. High value weapons crate heist.', 3, 60, 'Muscle', { money: 7500, heat: 18, juice: 16, standing: 15 }, 'riderz'),
        new JobSpec('dk_2', 'Forge Custom Manifests', 'Log into Port Authority terminal. Alter cargo logs to slip ships through undetected.', 2, 75, 'Hacker', { money: 4500, heat: 8, juice: 12, standing: 12 }, 'firm')
      ],
      redlight: [
        new JobSpec('rl_1', 'Extort Nightclub Protection', 'Shake down the Velvet Room manager. Secure recurring weekly turf cuts.', 3, 65, 'Muscle', { money: 6000, heat: 14, juice: 15, standing: 12 }, 'people'),
        new JobSpec('rl_2', 'Launder Casino Ledgers', 'Hack underground slot machine servers. Inject legitimate accounting logs.', 2, 80, 'Hacker', { money: 5200, heat: 6, juice: 10, standing: 10 }, 'firm')
      ],
      industrial: [
        new JobSpec('ind_1', 'Hijack Chemical Precursor Tanker', 'Inbound truck hijack in the heavy logistics park. Valuable chemicals.', 4, 55, 'Muscle', { money: 9500, heat: 22, juice: 18, standing: 16 }, 'riderz'),
        new JobSpec('ind_2', 'Infiltrate Toxic Disposal Lab', 'Expose corrupt environmental dumps. Leverage files to blackmail inspectors.', 3, 80, 'Inside Man', { money: 5800, heat: 4, juice: 14, standing: 15 }, 'police')
      ],
      downtown: [
        new JobSpec('dt_1', 'Hack Financial Syndicate Vault', 'Exfiltrate high-net bullion logs from Apex Central. Elite cyber security block.', 5, 45, 'Hacker', { money: 18000, heat: 28, juice: 22, standing: 25 }, 'firm'),
        new JobSpec('dt_2', 'SWAT Raid Decoy Alarm', 'Wire a massive fake explosion warning. Divert local precincts to raid rival bases.', 3, 65, 'Inside Man', { money: 10000, heat: 10, juice: 20, standing: 30 }, 'police')
      ],
      marina: [
        new JobSpec('mr_1', 'Superyacht Vault Offshore Heist', 'Crack luxury oceanic safe. Escape via high speed watercraft.', 5, 40, 'Wheelman', { money: 26000, heat: 35, juice: 25, standing: 30 }, 'firm'),
        new JobSpec('mr_2', 'Blackmail Yacht Commodore', 'Snap illicit photos of elite politicians. Force offshore cash handovers.', 4, 55, 'Hacker', { money: 15500, heat: 15, juice: 20, standing: 40 }, 'police')
      ]
    };
  }

  /**
   * Serialization schema mapping for DB/JSON compatibility.
   */
  serialize() {
    return {
      id: this.id,
      title: this.title,
      description: this.description,
      turnsCost: this.turnsCost,
      baseSuccess: this.baseSuccess,
      requiredSpecialty: this.requiredSpecialty,
      rewards: this.rewards,
      faction: this.faction
    };
  }

  /**
   * Deserialization factory.
   */
  static deserialize(json) {
    if (!json) return null;
    return new JobSpec(
      json.id,
      json.title,
      json.description,
      json.turnsCost,
      json.baseSuccess,
      json.requiredSpecialty,
      json.rewards,
      json.faction
    );
  }
}
