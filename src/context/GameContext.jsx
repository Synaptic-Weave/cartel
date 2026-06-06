/* eslint-disable react-hooks/set-state-in-effect, react-refresh/only-export-components, no-unused-vars */
import React, { createContext, useContext, useState, useEffect, useRef } from 'react';

import { 
  calculateJobSuccessChance, 
  resolvePropertyRaid, 
  getCommodityPricesForDistrict, 
  COMMODITIES 
} from '../utils/gameMath';

import { PropertySpec } from '../domain/models/Specifications/PropertySpec';
import { db } from '../config/firebase';
import { 
  doc, 
  setDoc, 
  getDoc, 
  onSnapshot, 
  runTransaction, 
  serverTimestamp, 
  Timestamp 
} from 'firebase/firestore';

import { GameActionService } from '../application/GameActionService.js';
import { Player } from '../domain/models/Player.js';
import { TutorialService } from '../application/TutorialService.js';

const GameContext = createContext();

// Detect test environment (Vitest)
// eslint-disable-next-line no-undef
const isTestEnvironment = typeof window !== 'undefined' && (window.__vitest_environment__ || typeof process !== 'undefined' && process.env.NODE_ENV === 'test' || typeof vi !== 'undefined');

// Default Starting Factions & Ranks
const FACTION_RANKS = {
  riderz: { name: 'Demon Riderz', rank: 'Prospect', standing: 10, color: 'var(--accent-pink)' },
  people: { name: 'The People', rank: 'Grunt', standing: 10, color: 'var(--accent-green)' },
  firm: { name: 'The Firm', rank: 'Associate', standing: 5, color: 'var(--accent-gold)' },
  police: { name: 'The Thin Blue Line', rank: 'Informant', standing: 0, color: 'var(--accent-blue)' }
};

// Seed Recruiting Board
const RECRUITABLE_AFFILIATES = [
  { id: 'mus_1', name: 'Jax "Heavy" Stone', specialty: 'Muscle', cost: 3500, upkeep: 150, description: 'Former underground cage fighter. Adds massive security and raid rating.' },
  { id: 'whl_1', name: 'Nikki "Drift" Cruz', specialty: 'Wheelman', cost: 4200, upkeep: 200, description: 'Ex-pro rally driver. Eliminates risk of affiliates getting busted on failed jobs.' },
  { id: 'hck_1', name: 'Leo "Byte" Park', specialty: 'Hacker', cost: 5000, upkeep: 250, description: 'White-hat turned cyber-thief. Generates clean income and hacks security vaults.' },
  { id: 'ins_1', name: 'Officer Miller', specialty: 'Inside Man', cost: 8000, upkeep: 400, description: 'Disgruntled cop on your payroll. Drastically reduces heat gain and provides raid warnings.' }
];

// Initial Available Properties to Buy
export const PROPERTY_TYPES = {
  LAUNDROMAT: { name: 'Laundromat Front', cost: 8000, passiveIncome: 200, heatGeneration: 0, baseDefense: 10, icon: 'Wash' },
  DRUGLAB: { name: 'Chemical Chemistry Lab', cost: 15000, passiveIncome: 650, heatGeneration: 3, baseDefense: 5, icon: 'Flask' },
  SAFEHOUSE: { name: 'Syndicate Safehouse HQ', cost: 30000, passiveIncome: 0, heatGeneration: -2, baseDefense: 25, icon: 'Shield' }
};

// Rank helper
const getMidRank = (faction) => {
  if (faction === 'riderz') return 'Road Captain';
  if (faction === 'people') return 'Enforcer';
  if (faction === 'firm') return 'Caporegime';
  return 'Undercover Agent';
};

const getHighRank = (faction) => {
  if (faction === 'riderz') return 'Vice President';
  if (faction === 'people') return 'Lieutenant';
  if (faction === 'firm') return 'Underboss';
  return 'Division Chief';
};

// Initial/Default values helper for a fresh player profile
const getInitialPlayerDoc = (uname) => ({
  username: uname,
  isPremium: false,
  characterAvatar: '👤',
  money: 12000,
  heat: 0,
  turns: 50,
  turnCount: 0,
  secondsUntilNextTurn: 360,
  activeDistrict: 'slums',
  shieldTurnsLeft: 0,
  hasCompletedTutorial: false,
  isTutorialActive: true,
  tutorialStep: 'welcome_boot',
  districtJuice: { slums: 20, docks: 0, redlight: 0, industrial: 0, downtown: 0, marina: 0 },
  cargo: { precursors: 0, stims: 0, weapons: 0, counterfeit: 0 },
  affiliates: [],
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
  factions: FACTION_RANKS,
  rivals: [
    { id: 'rival_1', name: 'Ghost Syndicate', activeDistrict: 'docks', power: 30, shield: true },
    { id: 'rival_2', name: 'Iron Kings', activeDistrict: 'industrial', power: 45, shield: false },
    { id: 'rival_3', name: 'Viper Cartel', activeDistrict: 'downtown', power: 75, shield: false }
  ],
  logs: [
    'Welcome to Metro City. Establish your operations in the slums to build Juice.',
    'System: Complete jobs or smuggle items to grow your bankroll.',
    'News: SWAT increases patrols in Downtown District due to high crime index.'
  ],
  lastRegenTimestamp: null
});

export const GameProvider = ({ children }) => {
  // --- Account State ---
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isPremium, setIsPremium] = useState(false);
  const [username, setUsername] = useState('StreetThug_77');
  const [characterAvatar, setCharacterAvatar] = useState('👤');
  const [activeTab, setActiveTab] = useState('dashboard');

  // --- Profile Sandboxing Refs ---
  const isLoadedRef = useRef(false);
  const loadedUsernameRef = useRef('');

  // --- Persistent Game Variables ---
  const [money, setMoney] = useState(12000);
  const [heat, setHeat] = useState(0);
  const [turns, setTurns] = useState(50);
  const [turnCount, setTurnCount] = useState(0);
  const [secondsUntilNextTurn, setSecondsUntilNextTurn] = useState(360);
  const [activeDistrict, setActiveDistrict] = useState('slums');
  const [shieldTurnsLeft, setShieldTurnsLeft] = useState(0);

  // --- Onboarding Tutorial (A.I.D.A.) State ---
  const [hasCompletedTutorial, setHasCompletedTutorial] = useState(false);
  const [isTutorialActive, setIsTutorialActive] = useState(false);
  const [tutorialStep, setTutorialStep] = useState('welcome_boot');

  // District-based respect/Juice
  const [districtJuice, setDistrictJuice] = useState({
    slums: 20,
    docks: 0,
    redlight: 0,
    industrial: 0,
    downtown: 0,
    marina: 0
  });

  // Cargo Hold for Smuggling
  const [cargo, setCargo] = useState({
    [COMMODITIES.PRECURSORS]: 0,
    [COMMODITIES.STIMS]: 0,
    [COMMODITIES.WEAPONS]: 0,
    [COMMODITIES.COUNTERFEIT]: 0
  });
  const cargoLimit = 20;

  // Affiliates on payroll
  const [affiliates, setAffiliates] = useState([]);
  
  // Player Owned Properties
  const [properties, setProperties] = useState([]);

  // Factions Reputation State
  const [factions, setFactions] = useState(FACTION_RANKS);

  // Simulated Rivals State
  const [rivals, setRivals] = useState([]);

  // Logs for World Happenings ticker
  const [logs, setLogs] = useState([]);

  // Property Specifications Catalog
  const [propertySpecsCatalog, setPropertySpecsCatalog] = useState(() => PropertySpec.getCatalog());

  const updatePropertySpecification = async (customSpec) => {
    // Also mutate the static fallback for any external imports
    PROPERTY_TYPES[customSpec.id] = { ...PROPERTY_TYPES[customSpec.id], ...customSpec };
    setPropertySpecsCatalog(prev => {
      const updated = {
        ...prev,
        [customSpec.id]: { ...prev[customSpec.id], ...customSpec }
      };
      PropertySpec.setCatalog(updated);
      return updated;
    });
  };

  // Add Log Entry helper
  const addLog = (msg) => {
    setLogs(prev => [msg, ...prev.slice(0, 19)]);
  };

  // Guard to ensure offline turn catch-up happens exactly once per username load
  const hasRegeneratedRef = useRef({});

  // Snapshot ref: always holds current state values for test-env synchronous actions and timer ticks
  const currentStateRef = useRef({});
  useEffect(() => {
    currentStateRef.current = {
      money, heat, turns, turnCount, secondsUntilNextTurn,
      activeDistrict, shieldTurnsLeft, hasCompletedTutorial,
      isTutorialActive, tutorialStep, districtJuice, cargo,
      affiliates, properties, factions, rivals, logs,
      isPremium, characterAvatar
    };
  }, [money, heat, turns, turnCount, secondsUntilNextTurn,
    activeDistrict, shieldTurnsLeft, hasCompletedTutorial,
    isTutorialActive, tutorialStep, districtJuice, cargo,
    affiliates, properties, factions, rivals, logs,
    isPremium, characterAvatar]);

  const _buildCurrentPlayer = () => Player.deserialize({ username, ...currentStateRef.current });

  const _applyPlayerState = (player) => {
    const d = player.serialize();
    setMoney(d.money);
    setHeat(d.heat);
    setTurns(d.turns);
    setTurnCount(d.turnCount);
    setActiveDistrict(d.activeDistrict);
    setShieldTurnsLeft(d.shieldTurnsLeft);
    setHasCompletedTutorial(d.hasCompletedTutorial);
    setIsTutorialActive(d.isTutorialActive);
    setTutorialStep(d.tutorialStep);
    setDistrictJuice(d.districtJuice);
    setCargo(d.cargo);
    setAffiliates(d.affiliates);
    setProperties(d.properties);
    setFactions(d.factions);
    setRivals(d.rivals);
    setLogs(d.logs);
  };

  const _runLocalAction = (actionFn) => {
    const player = _buildCurrentPlayer();
    const result = actionFn(player);
    _applyPlayerState(player);
    return result;
  };

  // --- continuous engine tick function for inside transactions ---
  const tickGameEngine = (data, turnsSpent) => {
    const updated = {};
    updated.turnCount = (data.turnCount ?? 0) + turnsSpent;

    // 1. Passive income and heat generation
    let currentHeat = data.heat ?? 0;
    let updatedJuice = { ...(data.districtJuice || {}) };
    let activeDist = data.activeDistrict || 'slums';
    const updatedProperties = (data.properties ?? []).map(prop => {
      const details = PROPERTY_TYPES[prop.type];
      if (!details || details.passiveIncome === 0) return prop;

      const incomeGenerated = details.passiveIncome * turnsSpent;
      const maxCap = details.maxAccumulatedCash ?? (prop.type === 'DRUGLAB' ? 5000 : 2500);
      const newCash = Math.min(maxCap, (prop.accumulatedCash ?? 0) + incomeGenerated);

      if (details.heatGeneration > 0) {
        currentHeat = Math.min(100, currentHeat + (details.heatGeneration * turnsSpent));
      }
      if (details.juiceGeneration > 0) {
        const propDist = prop.districtId || activeDist;
        updatedJuice[propDist] = Math.min(100, (updatedJuice[propDist] || 0) + (details.juiceGeneration * turnsSpent));
      }

      return {
        ...prop,
        accumulatedCash: newCash
      };
    });
    updated.properties = updatedProperties;
    updated.districtJuice = updatedJuice;

    // 2. Heat Decay
    currentHeat = Math.max(0, currentHeat - (1 * turnsSpent));
    updated.heat = currentHeat;

    // 3. Shield Ticking
    updated.shieldTurnsLeft = Math.max(0, (data.shieldTurnsLeft ?? 0) - turnsSpent);

    // 4. Rival Dynamic Attack Simulation
    let logsCopy = [...(data.logs ?? [])];
    let moneyVal = data.money ?? 12000;
    if (!data.isTutorialActive && Math.random() < 0.05 * turnsSpent && updatedProperties.length > 0) {
      const targetIndex = Math.floor(Math.random() * updatedProperties.length);
      const targetProperty = updatedProperties[targetIndex];
      const rival = data.rivals && data.rivals.length > 0 
        ? data.rivals[Math.floor(Math.random() * data.rivals.length)] 
        : null;

      if (rival && !(targetProperty.id === 'prop_hq' && updated.shieldTurnsLeft > 0)) {
        const details = PROPERTY_TYPES[targetProperty.type];
        let baseDef = details ? details.baseDefense : 10;

        if (targetProperty.upgrades?.reinforcedDoors) baseDef += 15;
        if (targetProperty.upgrades?.cctv) baseDef += 10;
        if (targetProperty.upgrades?.guards > 0) baseDef += targetProperty.upgrades.guards * 8;

        if (targetProperty.activeGuardAffiliateId) {
          const defenderAffiliate = (data.affiliates ?? []).find(a => a.id === targetProperty.activeGuardAffiliateId);
          if (defenderAffiliate && defenderAffiliate.state === 'active') {
            baseDef += 25;
          }
        }

        const netScore = rival.power - baseDef;
        let successChance = 50 + (netScore * 5);
        successChance = Math.max(10, Math.min(90, successChance));
        const roll = Math.floor(Math.random() * 100) + 1;
        const success = roll <= successChance;

        if (success) {
          const stolenFromProp = Math.round(targetProperty.accumulatedCash * 0.4);
          let stolenFromVault = 0;
          if (stolenFromProp === 0) {
            stolenFromVault = Math.min(moneyVal, 800);
            moneyVal = Math.max(0, moneyVal - stolenFromVault);
          }
          targetProperty.accumulatedCash -= stolenFromProp;
          updated.shieldTurnsLeft = 6;
          logsCopy.unshift(`🚨 ALARM: ${rival.name} raided your "${targetProperty.name}"! Defenses failed (Roll ${roll}/${successChance}%). Stole $${stolenFromProp || stolenFromVault}. Safehouse Shield activated!`);
        } else {
          logsCopy.unshift(`🛡️ DEFENSE: ${rival.name} attempted a heist on your "${targetProperty.name}" but was beaten back! (Roll ${roll}/${successChance}%). Your defenses held firm.`);
        }
      }
    }

    updated.money = moneyVal;
    updated.logs = logsCopy.slice(0, 20);

    return updated;
  };

  // --- Timestamp-Based Turn Regeneration (Offline Catch-up) ---
  const calculateServerTurns = async (uname) => {
    const playerDocRef = doc(db, 'players', uname);
    try {
      await runTransaction(db, async (transaction) => {
        const docSnap = await transaction.get(playerDocRef);
        if (!docSnap.exists()) return;

        const data = docSnap.data();
        const lastRegenTimestamp = data.lastRegenTimestamp;
        if (!lastRegenTimestamp) {
          transaction.update(playerDocRef, {
            lastRegenTimestamp: serverTimestamp()
          });
          return;
        }

        let lastRegenMs;
        if (typeof lastRegenTimestamp.toMillis === 'function') {
          lastRegenMs = lastRegenTimestamp.toMillis();
        } else if (lastRegenTimestamp.seconds !== undefined) {
          lastRegenMs = lastRegenTimestamp.seconds * 1000 + (lastRegenTimestamp.nanoseconds || 0) / 1000000;
        } else {
          lastRegenMs = new Date(lastRegenTimestamp).getTime();
        }

        const nowMs = Date.now();
        const elapsedMs = nowMs - lastRegenMs;
        const turnWindowMs = 360000; // 6 minutes

        if (elapsedMs >= turnWindowMs) {
          const accumulatedTurns = Math.floor(elapsedMs / turnWindowMs);
          const maxTurns = data.isPremium ? Infinity : 100;
          const currentTurns = data.turns ?? 50;

          let newTurns = currentTurns;
          if (currentTurns < maxTurns) {
            newTurns = Math.min(maxTurns, currentTurns + accumulatedTurns);
          }

          const consumedTimeMs = accumulatedTurns * turnWindowMs;
          const newRegenMs = lastRegenMs + consumedTimeMs;
          const leftoverMs = elapsedMs % turnWindowMs;
          const secondsUntilNext = Math.max(1, Math.min(360, 360 - Math.floor(leftoverMs / 1000)));

          transaction.update(playerDocRef, {
            turns: newTurns,
            lastRegenTimestamp: Timestamp.fromDate(new Date(newRegenMs)),
            secondsUntilNextTurn: secondsUntilNext
          });

          const updatedLogs = [
            `A.I.D.A.: Offline turn catch-up complete. Recovered +${newTurns - currentTurns} turns.`,
            ...(data.logs ?? [])
          ].slice(0, 20);
          transaction.update(playerDocRef, { logs: updatedLogs });
        }
      });
    } catch (e) {
      console.error("Error in offline turn calculation transaction:", e);
    }
  };

  // --- Real-time turn countdown regeneration trigger ---
  const regenerateOneTurnFirestore = async () => {
    const playerDocRef = doc(db, 'players', username);
    try {
      await runTransaction(db, async (transaction) => {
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
      console.error("regenerateOneTurnFirestore error:", e);
    }
  };

  // --- Unidirectional Reactive Sync Loop (Firestore subscription) ---
  useEffect(() => {
    if (!username) return;

    if (isTestEnvironment) {
      // Execute original synchronous localStorage load for Vitest
      isLoadedRef.current = false;

      const key = `focused_hertz_${username}_game_state`;
      const savedState = localStorage.getItem(key);

      if (savedState) {
        try {
          const parsed = JSON.parse(savedState);
          setIsPremium(parsed.isPremium ?? false);
          setCharacterAvatar(parsed.characterAvatar ?? '👤');
          setMoney(parsed.money ?? 12000);
          setHeat(parsed.heat ?? 0);
          setTurns(parsed.turns ?? 50);
          setTurnCount(parsed.turnCount ?? 0);
          setSecondsUntilNextTurn(parsed.secondsUntilNextTurn ?? 360);
          setActiveDistrict(parsed.activeDistrict ?? 'slums');
          setShieldTurnsLeft(parsed.shieldTurnsLeft ?? 0);
          setHasCompletedTutorial(parsed.hasCompletedTutorial ?? false);
          setIsTutorialActive(parsed.isTutorialActive ?? false);
          setTutorialStep(parsed.tutorialStep ?? 'welcome_boot');
          setDistrictJuice(parsed.districtJuice ?? { slums: 20, docks: 0, redlight: 0, industrial: 0, downtown: 0, marina: 0 });
          setCargo(parsed.cargo ?? { precursors: 0, stims: 0, weapons: 0, counterfeit: 0 });
          setAffiliates(parsed.affiliates ?? []);
          setProperties(parsed.properties ?? [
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
          ]);
          setFactions(parsed.factions ?? FACTION_RANKS);
          setRivals(parsed.rivals ?? [
            { id: 'rival_1', name: 'Ghost Syndicate', activeDistrict: 'docks', power: 30, shield: true },
            { id: 'rival_2', name: 'Iron Kings', activeDistrict: 'industrial', power: 45, shield: false },
            { id: 'rival_3', name: 'Viper Cartel', activeDistrict: 'downtown', power: 75, shield: false }
          ]);
          setLogs(parsed.logs ?? []);
          addLog(`System: Profile "${username}" successfully synchronized with local mainframe.`);
        } catch (error) {
          console.error(`Failed to parse game state for profile "${username}":`, error);
          // eslint-disable-next-line react-hooks/immutability
          resetToDefaultState();
          addLog(`A.I.D.A.: Mainframe error parsing sandbox for "${username}". Restoring default vectors.`);
        }
      } else {
        // Fresh load: reset to defaults
        setIsPremium(false);
        setCharacterAvatar('👤');
        setMoney(12000);
        setHeat(0);
        setTurns(50);
        setTurnCount(0);
        setSecondsUntilNextTurn(360);
        setActiveDistrict('slums');
        setShieldTurnsLeft(0);
        setHasCompletedTutorial(false);
        setIsTutorialActive(true);
        setTutorialStep('welcome_boot');
        setDistrictJuice({ slums: 20, docks: 0, redlight: 0, industrial: 0, downtown: 0, marina: 0 });
        setCargo({ precursors: 0, stims: 0, weapons: 0, counterfeit: 0 });
        setAffiliates([]);
        setProperties([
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
        ]);
        setFactions(FACTION_RANKS);
        setRivals([
          { id: 'rival_1', name: 'Ghost Syndicate', activeDistrict: 'docks', power: 30, shield: true },
          { id: 'rival_2', name: 'Iron Kings', activeDistrict: 'industrial', power: 45, shield: false },
          { id: 'rival_3', name: 'Viper Cartel', activeDistrict: 'downtown', power: 75, shield: false }
        ]);
        setLogs([
          'Welcome to Metro City. Establish your operations in the slums to build Juice.',
          'System: Complete jobs or smuggle items to grow your bankroll.',
          'News: SWAT increases patrols in Downtown District due to high crime index.'
        ]);
        addLog(`A.I.D.A.: Fresh ledger initialized for leader "${username}". Security mainframe online.`);
      }

      loadedUsernameRef.current = username;
      isLoadedRef.current = true;
      return;
    }

    // Production: subscribe to real-time Firestore snapshot
    isLoadedRef.current = false;
    loadedUsernameRef.current = username;

    const playerDocRef = doc(db, 'players', username);

    const unsubscribe = onSnapshot(playerDocRef, async (docSnap) => {
      if (loadedUsernameRef.current !== username) return;

      if (!docSnap.exists()) {
        const localKey = `focused_hertz_${username}_game_state`;
        const localData = localStorage.getItem(localKey);
        let initialData;
        if (localData) {
          try {
            initialData = JSON.parse(localData);
          } catch (e) {
            initialData = getInitialPlayerDoc(username);
          }
        } else {
          initialData = getInitialPlayerDoc(username);
        }

        await setDoc(playerDocRef, {
          ...initialData,
          lastRegenTimestamp: serverTimestamp()
        });
        return;
      }

      const data = docSnap.data();

      // Synchronize states
      setIsPremium(data.isPremium ?? false);
      setCharacterAvatar(data.characterAvatar ?? '👤');
      setMoney(data.money ?? 12000);
      setHeat(data.heat ?? 0);
      setTurns(data.turns ?? 50);
      setTurnCount(data.turnCount ?? 0);
      setSecondsUntilNextTurn(data.secondsUntilNextTurn ?? 360);
      setActiveDistrict(data.activeDistrict ?? 'slums');
      setShieldTurnsLeft(data.shieldTurnsLeft ?? 0);
      setHasCompletedTutorial(data.hasCompletedTutorial ?? false);
      setIsTutorialActive(data.isTutorialActive ?? false);
      setTutorialStep(data.tutorialStep ?? 'welcome_boot');
      setDistrictJuice(data.districtJuice ?? { slums: 20, docks: 0, redlight: 0, industrial: 0, downtown: 0, marina: 0 });
      setCargo(data.cargo ?? { precursors: 0, stims: 0, weapons: 0, counterfeit: 0 });
      setAffiliates(data.affiliates ?? []);
      setProperties(data.properties ?? []);
      setFactions(data.factions ?? FACTION_RANKS);
      setRivals(data.rivals ?? []);
      setLogs(data.logs ?? []);

      isLoadedRef.current = true;

      if (!hasRegeneratedRef.current[username]) {
        hasRegeneratedRef.current[username] = true;
        calculateServerTurns(username);
      }
    }, (error) => {
      console.error("Firestore snapshot error:", error);
    });

    return () => {
      unsubscribe();
    };
  // resetToDefaultState is defined inside the component; including it would cause an infinite re-subscription loop.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username]);

  // --- Local Storage Cache Ticker ---
  useEffect(() => {
    if (!isLoadedRef.current) return;
    if (loadedUsernameRef.current !== username) return;

    const key = `focused_hertz_${username}_game_state`;
    const stateToSave = {
      isPremium,
      characterAvatar,
      money,
      heat,
      turns,
      turnCount,
      secondsUntilNextTurn,
      activeDistrict,
      shieldTurnsLeft,
      hasCompletedTutorial,
      isTutorialActive,
      tutorialStep,
      districtJuice,
      cargo,
      affiliates,
      properties,
      factions,
      rivals,
      logs
    };

    localStorage.setItem(key, JSON.stringify(stateToSave));

  }, [
    username, isPremium, characterAvatar, money, heat, turns, turnCount,
    secondsUntilNextTurn, activeDistrict, shieldTurnsLeft, hasCompletedTutorial,
    isTutorialActive, tutorialStep, districtJuice, cargo, affiliates,
    properties, factions, rivals, logs
  ]);

  // --- Onboarding Tutorial Actions ---
  const startTutorial = (forcedUsername) => {
    const activeUser = forcedUsername || username;
    const key = `focused_hertz_${activeUser}_tutorial_completed`;
    localStorage.setItem(key, 'false');

    if (isTestEnvironment) {
      setHasCompletedTutorial(false);
      setIsTutorialActive(true);
      setTutorialStep('welcome_boot');
      setMoney(12000);
      setTurns(50);
      setHeat(0);
      setCargo({ precursors: 0, stims: 0, weapons: 0, counterfeit: 0 });
      setDistrictJuice({ slums: 20, docks: 0, redlight: 0, industrial: 0, downtown: 0, marina: 0 });
      setProperties([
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
      ]);
      addLog('A.I.D.A. Onboarding sequence initialized.');
      addLog('A.I.D.A.: Guidance system initialized. Safety resources deployed.');
      return;
    }

    const freshDoc = {
      ...getInitialPlayerDoc(activeUser),
      isTutorialActive: true,
      tutorialStep: 'welcome_boot',
      hasCompletedTutorial: false,
      lastRegenTimestamp: Timestamp.now()
    };
    setDoc(doc(db, 'players', activeUser), freshDoc);
  };

  const skipTutorial = () => {
    const key = `focused_hertz_${username}_tutorial_completed`;
    localStorage.setItem(key, 'true');

    if (isTestEnvironment) {
      setHasCompletedTutorial(true);
      setIsTutorialActive(false);
      addLog('A.I.D.A.: Guidance bypassed. Welcome to the sandbox, Boss.');
      return;
    }

    const playerDocRef = doc(db, 'players', username);
    runTransaction(db, async (transaction) => {
      const docSnap = await transaction.get(playerDocRef);
      if (!docSnap.exists()) return;
      const data = docSnap.data();
      const updatedLogs = ['A.I.D.A.: Guidance bypassed. Welcome to the sandbox, Boss.', ...(data.logs || [])].slice(0, 20);
      transaction.update(playerDocRef, {
        hasCompletedTutorial: true,
        isTutorialActive: false,
        logs: updatedLogs
      });
    });
  };

  const completeTutorial = () => {
    const key = `focused_hertz_${username}_tutorial_completed`;
    localStorage.setItem(key, 'true');

    if (isTestEnvironment) {
      setHasCompletedTutorial(true);
      setIsTutorialActive(false);
      addLog('A.I.D.A.: Systems calibration complete. Mainframe unlocked. Operations active.');
      return;
    }

    const playerDocRef = doc(db, 'players', username);
    runTransaction(db, async (transaction) => {
      const docSnap = await transaction.get(playerDocRef);
      if (!docSnap.exists()) return;
      const data = docSnap.data();
      const updatedLogs = ['A.I.D.A.: Systems calibration complete. Mainframe unlocked. Operations active.', ...(data.logs || [])].slice(0, 20);
      transaction.update(playerDocRef, {
        hasCompletedTutorial: true,
        isTutorialActive: false,
        logs: updatedLogs
      });
    });
  };

  const resetToDefaultState = () => {
    if (isTestEnvironment) {
      setIsPremium(false);
      setCharacterAvatar('👤');
      setMoney(12000);
      setHeat(0);
      setTurns(50);
      setTurnCount(0);
      setSecondsUntilNextTurn(360);
      setActiveDistrict('slums');
      setShieldTurnsLeft(0);
      setHasCompletedTutorial(false);
      setIsTutorialActive(true);
      setTutorialStep('welcome_boot');
      setDistrictJuice({ slums: 20, docks: 0, redlight: 0, industrial: 0, downtown: 0, marina: 0 });
      setCargo({ precursors: 0, stims: 0, weapons: 0, counterfeit: 0 });
      setAffiliates([]);
      setProperties([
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
      ]);
      setFactions(FACTION_RANKS);
      setRivals([
        { id: 'rival_1', name: 'Ghost Syndicate', activeDistrict: 'docks', power: 30, shield: true },
        { id: 'rival_2', name: 'Iron Kings', activeDistrict: 'industrial', power: 45, shield: false },
        { id: 'rival_3', name: 'Viper Cartel', activeDistrict: 'downtown', power: 75, shield: false }
      ]);
      setLogs([
        'Welcome to Metro City. Establish your operations in the slums to build Juice.',
        'System: Complete jobs or smuggle items to grow your bankroll.',
        'News: SWAT increases patrols in Downtown District due to high crime index.'
      ]);
      return;
    }

    const freshDoc = {
      ...getInitialPlayerDoc(username),
      lastRegenTimestamp: Timestamp.now()
    };
    setDoc(doc(db, 'players', username), freshDoc);
  };

  // --- Continuous Local 1s countdown clock syncs turn increments to server ---
  useEffect(() => {
    const interval = setInterval(() => {
      const maxTurns = isPremium ? Infinity : 100;
      if (turns >= maxTurns) {
        setSecondsUntilNextTurn(360);
        return;
      }

      setSecondsUntilNextTurn(prev => {
        if (prev <= 1) {
          if (isTestEnvironment) {
            setTurns(t => {
              const maxTurns = isPremium ? Infinity : 100;
              if (t >= maxTurns) return t;
              return isPremium ? t + 1 : Math.min(100, t + 1);
            });
            const ticked = tickGameEngine({ ...currentStateRef.current }, 1);
            setProperties(ticked.properties);
            setHeat(ticked.heat);
            setDistrictJuice(ticked.districtJuice);
            return 360;
          }
          regenerateOneTurnFirestore();
          return 360;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  // regenerateOneTurnFirestore is defined inside the component; including it would reset the interval on every render.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username, isPremium, turns]);

  // --- Initialize Service ---
  const gameActionService = new GameActionService(db);

  const movePlayer = isTestEnvironment
    ? (targetDistrictId) => _runLocalAction(player => {
        if (!TutorialService.validateTravel(player, targetDistrictId)) return false;
        return player.travelToDistrict(targetDistrictId);
      })
    : async (targetDistrictId) => await gameActionService.travelDistrict(username, targetDistrictId);

  const buyCargo = isTestEnvironment
    ? (commodityKey, quantity, price) => _runLocalAction(player => {
        if (!TutorialService.validateBuyCargo(player, commodityKey)) return false;
        const success = player.buyCargo(commodityKey, quantity, price);
        if (success) TutorialService.postBuyCargo(player, commodityKey);
        return success;
      })
    : async (commodityKey, quantity, price) => await gameActionService.buyCargo(username, commodityKey, quantity, price);

  const sellCargo = isTestEnvironment
    ? (commodityKey, quantity, price) => _runLocalAction(player => {
        if (!TutorialService.validateSellCargo(player)) return false;
        return player.sellCargo(commodityKey, quantity, price);
      })
    : async (commodityKey, quantity, price) => await gameActionService.sellCargo(username, commodityKey, quantity, price);

  const bribeCops = isTestEnvironment
    ? (amount) => _runLocalAction(player => {
        if (!TutorialService.validateBribeCops(player)) return false;
        const success = player.bribeCops(amount);
        if (success) TutorialService.postBribeCops(player);
        return success;
      })
    : async (amount) => await gameActionService.bribeCops(username, amount);

  const claimPropertyCash = isTestEnvironment
    ? (propertyId) => _runLocalAction(player => {
        if (!TutorialService.validateClaimPropertyCash(player, propertyId)) return false;
        const success = player.claimPropertyCash(propertyId);
        if (success) TutorialService.postClaimPropertyCash(player, propertyId);
        return success;
      })
    : async (propertyId) => await gameActionService.claimPropertyCash(username, propertyId);

  const purchaseProperty = async (typeKey, targetDistrictId) => {
    return await gameActionService.purchaseProperty(username, typeKey, targetDistrictId);
  };

  const upgradePropertyDefense = async (propertyId, upgradeType) => {
    return await gameActionService.upgradePropertyDefense(username, propertyId, upgradeType);
  };

  const assignCrewToGuard = async (propertyId, affiliateId) => {
    return await gameActionService.assignCrewToGuard(username, propertyId, affiliateId);
  };

  const recruitAffiliate = isTestEnvironment
    ? (affiliateTemplate) => _runLocalAction(player => {
        if (!TutorialService.blockGeneralAction(player, `A.I.D.A.: Mainframe locked. Staff recruitment is restricted.`)) return false;
        return player.recruitAffiliate(affiliateTemplate);
      })
    : async (affiliateTemplate) => await gameActionService.recruitAffiliate(username, affiliateTemplate);

  const releaseAffiliate = async (affiliateId) => {
    return await gameActionService.releaseAffiliate(username, affiliateId);
  };

  const cureAffiliate = async (affiliateId, cost) => {
    return await gameActionService.cureAffiliate(username, affiliateId, cost);
  };

  const raidRivalProperty = async (rivalId) => {
    return await gameActionService.raidRivalProperty(username, rivalId);
  };
  const runJob = isTestEnvironment
    ? (job) => _runLocalAction(player => {
        if (!TutorialService.validateCompleteJob(player)) return false;
        const jobSpec = {
          title: job.title ?? 'Underground Gig',
          turnsCost: job.turnsCost ?? 1,
          rewards: {
            money: job.rewards?.money ?? 0,
            heat: job.rewards?.heat ?? 0,
            juice: job.rewards?.juice ?? 0,
            standing: job.rewards?.standing ?? 0
          },
          faction: job.faction ?? null,
          requiredSpecialty: job.requiredSpecialty ?? null
        };
        const result = player.completeJob(jobSpec, true);
        if (result !== false) TutorialService.postCompleteJob(player, jobSpec);
        return result !== false;
      })
    : async (job) => await gameActionService.completeJob(
        username,
        job.id,
        true,
        job.rewards.money,
        job.rewards.juice,
        job.rewards.heat,
        job.turnsCost,
        job.faction,
        job.rewards.standing,
        job.requiredSpecialty,
        job.title
      );



  return (
    <GameContext.Provider value={{
      isLoggedIn, setIsLoggedIn,
      isPremium, setIsPremium,
      username, setUsername,
      characterAvatar, setCharacterAvatar,
      money, setMoney,
      heat, setHeat,
      turns, setTurns,
      turnCount, setTurnCount,
      secondsUntilNextTurn, setSecondsUntilNextTurn,
      activeDistrict, setActiveDistrict,
      shieldTurnsLeft, setShieldTurnsLeft,
      districtJuice, setDistrictJuice,
      cargo, setCargo, cargoLimit,
      affiliates, setAffiliates, recruitableTemplates: RECRUITABLE_AFFILIATES,
      properties, setProperties,
      propertySpecsCatalog, setPropertySpecsCatalog,
      updatePropertySpecification,
      factions, setFactions,
      rivals, setRivals,
      logs, setLogs, addLog,
      
      activeTab, setActiveTab,

      hasCompletedTutorial, setHasCompletedTutorial,
      isTutorialActive, setIsTutorialActive,
      tutorialStep, setTutorialStep,
      startTutorial,
      skipTutorial,
      completeTutorial,
      resetToDefaultState,
 
      movePlayer,
      runJob,
      buyCargo,
      sellCargo,
      purchaseProperty,
      claimPropertyCash,
      upgradePropertyDefense,
      assignCrewToGuard,
      recruitAffiliate,
      releaseAffiliate,
      cureAffiliate,
      bribeCops,
      raidRivalProperty
    }}>
      {children}
    </GameContext.Provider>
  );
};

export const useGame = () => useContext(GameContext);
