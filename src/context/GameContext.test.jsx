// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { doc, setDoc } from 'firebase/firestore';

// Define Firebase mocks BEFORE importing GameContext
vi.mock('firebase/app', () => ({
  initializeApp: vi.fn(() => ({})),
}));

vi.mock('firebase/auth', () => ({
  getAuth: vi.fn(() => ({})),
}));

vi.mock('firebase/firestore', () => {
  const store = {};
  const listeners = {};

  const getDocVal = (path) => {
    const parts = path.split('/');
    if (parts[0] === 'players') {
      const uname = parts[1];
      const localKey = `focused_hertz_${uname}_game_state`;
      if (typeof window !== 'undefined' && window.localStorage) {
        const saved = window.localStorage.getItem(localKey);
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            store[path] = { ...store[path], ...parsed }; // Merge with memory store
          } catch {
            // Ignore JSON parse errors
          }
        }
      }
    }
    return store[path] || null;
  };

  const setDocVal = (path, data) => {
    store[path] = data;
    if (listeners[path]) {
      listeners[path].forEach(cb => cb({
        exists: () => true,
        data: () => data
      }));
    }
  };

  return {
    getFirestore: vi.fn(() => ({})),
    collection: vi.fn((db, coll) => ({ path: coll })),
    getDocs: vi.fn(async (colRef) => {
      const pathPrefix = `${colRef.path}/`;
      const docs = [];
      for (const [key, val] of Object.entries(store)) {
        if (key.startsWith(pathPrefix)) {
          const docId = key.substring(pathPrefix.length);
          docs.push({
            id: docId,
            data: () => val
          });
        }
      }
      return {
        forEach: (callback) => docs.forEach(callback)
      };
    }),
    doc: vi.fn((db, coll, path) => ({ path: `${coll}/${path}` })),
    serverTimestamp: vi.fn(() => new Date().toISOString()),
    Timestamp: {
      now: vi.fn(() => ({ toMillis: () => Date.now() })),
      fromDate: vi.fn((d) => ({ toMillis: () => d.getTime() }))
    },
    setDoc: vi.fn(async (docRef, data) => {
      setDocVal(docRef.path, data);
    }),
    getDoc: vi.fn(async (docRef) => {
      const data = getDocVal(docRef.path);
      return {
        exists: () => !!data,
        data: () => data
      };
    }),
    onSnapshot: vi.fn((docRef, callback) => {
      const path = docRef.path;
      if (!listeners[path]) listeners[path] = [];
      listeners[path].push(callback);

      const data = getDocVal(path);
      callback({
        exists: () => !!data,
        data: () => data
      });

      return () => {
        listeners[path] = listeners[path].filter(cb => cb !== callback);
      };
    }),
    runTransaction: vi.fn(async (db, callback) => {
      const transaction = {
        get: async (docRef) => {
          const data = getDocVal(docRef.path);
          return {
            exists: () => !!data,
            data: () => data
          };
        },
        set: (docRef, data) => {
          setDocVal(docRef.path, data);
        },
        update: (docRef, data) => {
          const existing = getDocVal(docRef.path) || {};
          const updated = { ...existing, ...data };
          setDocVal(docRef.path, updated);
        }
      };
      return await callback(transaction);
    })
  };
});

vi.mock('../config/firebase', () => ({
  db: {},
  auth: {}
}));

import { render, act } from '@testing-library/react';
import { GameProvider, useGame, PROPERTY_TYPES } from './GameContext';

// Robust in-memory localStorage mock for testing environment isolation
const localStorageMock = (() => {
  let store = {};
  return {
    getItem: vi.fn((key) => store[key] || null),
    setItem: vi.fn((key, value) => { store[key] = String(value); }),
    clear: vi.fn(() => { store = {}; }),
    removeItem: vi.fn((key) => { delete store[key]; }),
    key: vi.fn((index) => Object.keys(store)[index] || null),
    get length() { return Object.keys(store).length; }
  };
})();

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock,
  writable: true
});


// Helper component to extract GameContext values for testing

function GameTester({ consumer }) {
  const game = useGame();
  return <div data-testid="test-consumer">{consumer(game)}</div>;
}

describe('GameContext Onboarding Tutorial & Story 3 Integration', () => {
  beforeEach(() => {
    // Restore default PROPERTY_TYPES to prevent cross-test module contamination
    for (const key of Object.keys(PROPERTY_TYPES)) {
      delete PROPERTY_TYPES[key];
    }
    PROPERTY_TYPES.LAUNDROMAT = { name: 'Laundromat Front', cost: 8000, passiveIncome: 200, heatGeneration: 0, baseDefense: 10, icon: 'Wash' };
    PROPERTY_TYPES.DRUGLAB = { name: 'Chemical Chemistry Lab', cost: 15000, passiveIncome: 650, heatGeneration: 3, baseDefense: 5, icon: 'Flask' };
    PROPERTY_TYPES.SAFEHOUSE = { name: 'Syndicate Safehouse HQ', cost: 30000, passiveIncome: 0, heatGeneration: -2, baseDefense: 25, icon: 'Shield' };

    // Clear localStorage before each test to guarantee data isolation
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('should initialize with tutorial inactive or active, and reset correctly when starting tutorial', async () => {
    let contextValues = null;
    render(
      <GameProvider>
        <GameTester consumer={(val) => { contextValues = val; return null; }} />
      </GameProvider>
    );

    // Initial state should have default street thug name and isTutorialActive
    expect(contextValues.username).toBe('StreetThug_77');
    
    // Explicitly start the tutorial
    act(() => {
      contextValues.startTutorial();
    });

    expect(contextValues.isTutorialActive).toBe(true);
    expect(contextValues.tutorialStep).toBe('welcome_boot');
    expect(contextValues.money).toBe(12000);
    expect(contextValues.turns).toBe(50);
    expect(contextValues.heat).toBe(0);
    expect(contextValues.activeDistrict).toBe('slums');
    expect(contextValues.districtJuice.slums).toBe(20);
    expect(contextValues.districtJuice.docks).toBe(0);
  });

  it('should advance from welcome_boot to map_navigation', async () => {
    let contextValues = null;
    render(
      <GameProvider>
        <GameTester consumer={(val) => { contextValues = val; return null; }} />
      </GameProvider>
    );

    act(() => {
      contextValues.startTutorial();
    });

    expect(contextValues.tutorialStep).toBe('welcome_boot');

    // Advance the step to map_navigation
    act(() => {
      contextValues.setTutorialStep('map_navigation');
    });

    expect(contextValues.tutorialStep).toBe('map_navigation');
  });

  it('should block navigation to other districts during map_navigation step', async () => {
    let contextValues = null;
    render(
      <GameProvider>
        <GameTester consumer={(val) => { contextValues = val; return null; }} />
      </GameProvider>
    );

    act(() => {
      contextValues.startTutorial();
      contextValues.setTutorialStep('map_navigation');
    });

    expect(contextValues.activeDistrict).toBe('slums');
    expect(contextValues.turns).toBe(50);

    // Try moving to redlight (which is restricted during the tutorial step)
    let moveSuccess = false;
    await act(async () => {
      moveSuccess  = await contextValues.movePlayer('redlight', 30);
    });

    expect(moveSuccess).toBe(false);
    expect(contextValues.activeDistrict).toBe('slums'); // remains in slums
    expect(contextValues.turns).toBe(50); // no turns deducted
    expect(contextValues.tutorialStep).toBe('map_navigation'); // remains on step
    expect(contextValues.logs[0]).toContain('Travel restricted. Route coordinates are locked to Docks');
  });

  it('should successfully advance to smuggling_arbitrage and deduct 1 turn when travelling to docks', async () => {
    let contextValues = null;
    render(
      <GameProvider>
        <GameTester consumer={(val) => { contextValues = val; return null; }} />
      </GameProvider>
    );

    act(() => {
      contextValues.startTutorial();
      contextValues.setTutorialStep('map_navigation');
    });

    expect(contextValues.activeDistrict).toBe('slums');
    expect(contextValues.turns).toBe(50);

    // Travel to Docks
    let moveSuccess = false;
    await act(async () => {
      moveSuccess  = await contextValues.movePlayer('docks', 15);
    });

    expect(moveSuccess).toBe(true);
    expect(contextValues.activeDistrict).toBe('docks'); // traveled!
    expect(contextValues.turns).toBe(49); // exactly 1 turn spent
    expect(contextValues.tutorialStep).toBe('smuggling_arbitrage'); // advanced to Step 3!
    expect(contextValues.logs[0]).toContain('Traveled: Entered the DOCKS District.');
    expect(contextValues.logs[1]).toContain('A.I.D.A.: Safe arrival at Docks. Smuggling channels are ready.');
  });

  it('should isolate state correctly when switching between an existing profile (completed tutorial) and a fresh profile', async () => {
    let contextValues = null;
    render(
      <GameProvider>
        <GameTester consumer={(val) => { contextValues = val; return null; }} />
      </GameProvider>
    );

    // Profile A (StreetThug_77 is loaded by default)
    act(() => {
      contextValues.completeTutorial();
    });
    expect(contextValues.hasCompletedTutorial).toBe(true);
    expect(contextValues.isTutorialActive).toBe(false);

    // Switch to Profile B (fresh user)
    act(() => {
      contextValues.setUsername('NewFreshUser_12');
    });

    // Profile B state loader triggers. Since Profile B does not have saved state,
    // they should start with tutorial active at Step 1 (welcome_boot).
    expect(contextValues.username).toBe('NewFreshUser_12');
    expect(contextValues.hasCompletedTutorial).toBe(false);
    expect(contextValues.isTutorialActive).toBe(true);
    expect(contextValues.tutorialStep).toBe('welcome_boot');

    // Switch back to Profile A (has completed tutorial)
    act(() => {
      contextValues.setUsername('StreetThug_77');
    });

    expect(contextValues.username).toBe('StreetThug_77');
    expect(contextValues.hasCompletedTutorial).toBe(true);
    expect(contextValues.isTutorialActive).toBe(false);
  });

  it('should auto-trigger onboarding Step 1 for a fresh account with no saved state in localStorage on mount', async () => {
    let contextValues = null;
    render(
      <GameProvider>
        <GameTester consumer={(val) => { contextValues = val; return null; }} />
      </GameProvider>
    );

    expect(contextValues.username).toBe('StreetThug_77');
    expect(contextValues.isTutorialActive).toBe(true);
    expect(contextValues.tutorialStep).toBe('welcome_boot');
    expect(contextValues.hasCompletedTutorial).toBe(false);
  });

  it('should bypass onboarding on mount if the profile has completed tutorial (saved in localStorage)', async () => {
    const key = 'focused_hertz_StreetThug_77_game_state';
    const savedState = {
      username: 'StreetThug_77',
      isPremium: false,
      characterAvatar: '👤',
      money: 25000,
      heat: 15,
      turns: 80,
      turnCount: 5,
      secondsUntilNextTurn: 120,
      activeDistrict: 'slums',
      shieldTurnsLeft: 0,
      hasCompletedTutorial: true,
      isTutorialActive: false,
      tutorialStep: 'welcome_boot',
      districtJuice: { slums: 25, docks: 0, redlight: 0, industrial: 0, downtown: 0, marina: 0 },
      cargo: { precursors: 0, stims: 0, weapons: 0, counterfeit: 0 },
      affiliates: [],
      properties: [],
      factions: {},
      rivals: [],
      logs: []
    };
    window.localStorage.setItem(key, JSON.stringify(savedState));

    let contextValues = null;
    render(
      <GameProvider>
        <GameTester consumer={(val) => { contextValues = val; return null; }} />
      </GameProvider>
    );

    expect(contextValues.hasCompletedTutorial).toBe(true);
    expect(contextValues.isTutorialActive).toBe(false);
    expect(contextValues.money).toBe(25000);
    expect(contextValues.heat).toBe(15);
    expect(contextValues.turns).toBe(80);
  });

  it('should reset resources to exactly default starter assets and start Step 1 when resetToDefaultState is invoked', async () => {
    let contextValues = null;
    render(
      <GameProvider>
        <GameTester consumer={(val) => { contextValues = val; return null; }} />
      </GameProvider>
    );

    act(() => {
      contextValues.setMoney(5000);
      contextValues.setTurns(10);
      contextValues.setHeat(45);
      contextValues.setDistrictJuice({ slums: 40, docks: 15, redlight: 0, industrial: 0, downtown: 0, marina: 0 });
      contextValues.setHasCompletedTutorial(true);
      contextValues.setIsTutorialActive(false);
    });

    expect(contextValues.money).toBe(5000);
    expect(contextValues.turns).toBe(10);
    expect(contextValues.heat).toBe(45);
    expect(contextValues.hasCompletedTutorial).toBe(true);
    expect(contextValues.isTutorialActive).toBe(false);

    act(() => {
      contextValues.resetToDefaultState();
    });

    expect(contextValues.money).toBe(12000);
    expect(contextValues.turns).toBe(50);
    expect(contextValues.heat).toBe(0);
    expect(contextValues.hasCompletedTutorial).toBe(false);
    expect(contextValues.isTutorialActive).toBe(true);
    expect(contextValues.tutorialStep).toBe('welcome_boot');
    expect(contextValues.activeDistrict).toBe('slums');
    expect(contextValues.districtJuice.slums).toBe(20);
    expect(contextValues.districtJuice.docks).toBe(0);
  });

  it('should serialize states to distinct localStorage keys and prevent any profile cross-contamination', async () => {
    let contextValues = null;
    render(
      <GameProvider>
        <GameTester consumer={(val) => { contextValues = val; return null; }} />
      </GameProvider>
    );

    act(() => {
      contextValues.setUsername('Profile_A');
    });
    act(() => {
      contextValues.setMoney(77000);
      contextValues.setTurns(33);
      contextValues.setHeat(55);
      contextValues.completeTutorial();
    });

    act(() => {
      contextValues.setUsername('Profile_B');
    });

    expect(contextValues.username).toBe('Profile_B');
    expect(contextValues.money).toBe(12000);
    expect(contextValues.turns).toBe(50);
    expect(contextValues.heat).toBe(0);
    expect(contextValues.hasCompletedTutorial).toBe(false);
    expect(contextValues.isTutorialActive).toBe(true);

    act(() => {
      contextValues.setMoney(88000);
      contextValues.setTurns(22);
      contextValues.setHeat(10);
      contextValues.skipTutorial();
    });

    act(() => {
      contextValues.setUsername('Profile_A');
    });

    expect(contextValues.username).toBe('Profile_A');
    expect(contextValues.money).toBe(77000);
    expect(contextValues.turns).toBe(33);
    expect(contextValues.heat).toBe(55);
    expect(contextValues.hasCompletedTutorial).toBe(true);
    expect(contextValues.isTutorialActive).toBe(false);

    act(() => {
      contextValues.setUsername('Profile_B');
    });

    expect(contextValues.username).toBe('Profile_B');
    expect(contextValues.money).toBe(88000);
    expect(contextValues.turns).toBe(22);
    expect(contextValues.heat).toBe(10);
    expect(contextValues.hasCompletedTutorial).toBe(true);
    expect(contextValues.isTutorialActive).toBe(false);

    expect(window.localStorage.getItem('focused_hertz_Profile_A_game_state')).not.toBeNull();
    expect(window.localStorage.getItem('focused_hertz_Profile_B_game_state')).not.toBeNull();
    
    const savedA = JSON.parse(window.localStorage.getItem('focused_hertz_Profile_A_game_state'));
    const savedB = JSON.parse(window.localStorage.getItem('focused_hertz_Profile_B_game_state'));
    
    expect(savedA.money).toBe(77000);
    expect(savedB.money).toBe(88000);
  });

  it('should decrement secondsUntilNextTurn second-by-second using fake timers', async () => {
    vi.useFakeTimers();
    let contextValues = null;
    render(
      <GameProvider>
        <GameTester consumer={(val) => { contextValues = val; return null; }} />
      </GameProvider>
    );

    act(() => {
      contextValues.startTutorial();
      contextValues.setTurns(50);
      contextValues.setSecondsUntilNextTurn(10);
    });

    expect(contextValues.secondsUntilNextTurn).toBe(10);

    // Advance 1 second
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(contextValues.secondsUntilNextTurn).toBe(9);

    vi.useRealTimers();
  });

  it('should regenerate turn, trigger passive yields, and reset secondsUntilNextTurn when timer reaches 0', async () => {
    vi.useFakeTimers();
    let contextValues = null;
    render(
      <GameProvider>
        <GameTester consumer={(val) => { contextValues = val; return null; }} />
      </GameProvider>
    );

    act(() => {
      contextValues.setIsPremium(false);
      contextValues.setTurns(90);
      contextValues.setSecondsUntilNextTurn(1);
      // Let's add a chemistry lab property to verify passive yields
      contextValues.setProperties([
        {
          id: 'prop_druglab_test',
          name: 'Chemistry Lab Test',
          districtId: 'slums',
          type: 'DRUGLAB',
          defenseRating: 5,
          upgrades: { guards: 0, reinforcedDoors: false, cctv: false },
          accumulatedCash: 1000,
          activeGuardAffiliateId: null
        }
      ]);
    });

    expect(contextValues.turns).toBe(90);
    expect(contextValues.properties[0].accumulatedCash).toBe(1000);
    expect(contextValues.heat).toBe(0);

    // Advance 1 second to trigger regeneration
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(contextValues.turns).toBe(91); // turn incremented
    expect(contextValues.secondsUntilNextTurn).toBe(360); // reset to 360
    expect(contextValues.properties[0].accumulatedCash).toBe(1650); // income added (1000 + 650)
    expect(contextValues.heat).toBe(2); // lab generates +3 heat, -1 decay = net +2

    vi.useRealTimers();
  });

  it('should lock secondsUntilNextTurn at 360 and not increment turns if already at free tier cap of 100 turns', async () => {
    vi.useFakeTimers();
    let contextValues = null;
    render(
      <GameProvider>
        <GameTester consumer={(val) => { contextValues = val; return null; }} />
      </GameProvider>
    );

    act(() => {
      contextValues.setIsPremium(false);
      contextValues.setTurns(100);
      contextValues.setSecondsUntilNextTurn(360);
    });

    // Advance 1 second - should lock at 360
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(contextValues.secondsUntilNextTurn).toBe(360);
    expect(contextValues.turns).toBe(100);

    vi.useRealTimers();
  });

  it('should allow Premium Tier players to bypass the 100 turns cap', async () => {
    vi.useFakeTimers();
    let contextValues = null;
    render(
      <GameProvider>
        <GameTester consumer={(val) => { contextValues = val; return null; }} />
      </GameProvider>
    );

    act(() => {
      contextValues.setIsPremium(true);
      contextValues.setTurns(100);
      contextValues.setSecondsUntilNextTurn(1);
    });

    expect(contextValues.turns).toBe(100);

    // Advance 1 second to trigger regeneration
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    // Should successfully increment past the 100 cap for premium players
    expect(contextValues.turns).toBe(101);
    expect(contextValues.secondsUntilNextTurn).toBe(360);

    vi.useRealTimers();
  });

  it('should verify that Laundromats accumulate zero-heat passive income capped at $2,500', async () => {
    vi.useFakeTimers();
    let contextValues = null;
    render(
      <GameProvider>
        <GameTester consumer={(val) => { contextValues = val; return null; }} />
      </GameProvider>
    );

    act(() => {
      contextValues.setIsPremium(false);
      contextValues.setTurns(50);
      contextValues.setSecondsUntilNextTurn(1);
      contextValues.setHeat(10);
      contextValues.setProperties([
        {
          id: 'prop_laundromat_test',
          name: 'Laundromat Test',
          districtId: 'slums',
          type: 'LAUNDROMAT',
          defenseRating: 10,
          upgrades: { guards: 0, reinforcedDoors: false, cctv: false },
          accumulatedCash: 2400,
          activeGuardAffiliateId: null
        }
      ]);
    });

    expect(contextValues.properties[0].accumulatedCash).toBe(2400);

    // Advance 1 second (1 turn tick) - passiveIncome is $200 per tick
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    // Laundromat adds $200 but is capped at $2,500
    expect(contextValues.properties[0].accumulatedCash).toBe(2500);
    // Heat should decrease by 1 due to heat decay (since Laundromat generates 0 heat)
    expect(contextValues.heat).toBe(9);

    vi.useRealTimers();
  });

  it('should support dynamic property spec catalogs, custom blueprint modifiers, passive juice, and custom cash caps in tickGameLocal', async () => {
    vi.useFakeTimers();
    let contextValues = null;
    render(
      <GameProvider>
        <GameTester consumer={(val) => { contextValues = val; return null; }} />
      </GameProvider>
    );

    // Set up a custom spec "ICECREAMTRUCK" with cost 5000, income 150, heat 1, defense 10, juice 2, maxAccumulatedCash 3000
    const customSpec = {
      id: 'ICECREAMTRUCK',
      name: 'Ice Cream Truck Front',
      cost: 5000,
      passiveIncome: 150,
      heatGeneration: 1,
      baseDefense: 10,
      icon: 'Truck',
      juiceGeneration: 2,
      maxAccumulatedCash: 3000
    };

    // Update / Register specification in context (which updates the database and in-place PROPERTY_TYPES)
    await act(async () => {
      await contextValues.updatePropertySpecification(customSpec);
    });

    // Verify it added to our state and exported PROPERTY_TYPES in-place
    expect(PROPERTY_TYPES.ICECREAMTRUCK).toBeDefined();
    expect(PROPERTY_TYPES.ICECREAMTRUCK.name).toBe('Ice Cream Truck Front');
    expect(PROPERTY_TYPES.ICECREAMTRUCK.juiceGeneration).toBe(2);
    expect(PROPERTY_TYPES.ICECREAMTRUCK.maxAccumulatedCash).toBe(3000);

    // Place an ice cream truck property and configure starting state
    act(() => {
      contextValues.setIsPremium(false);
      contextValues.setTurns(50);
      contextValues.setSecondsUntilNextTurn(1);
      contextValues.setDistrictJuice({ slums: 10, docks: 0, redlight: 0, industrial: 0, downtown: 0, marina: 0 });
      contextValues.setHeat(10);
      contextValues.setProperties([
        {
          id: 'prop_icecream_test',
          name: 'Ice Cream Truck Test',
          districtId: 'slums',
          type: 'ICECREAMTRUCK',
          defenseRating: 10,
          upgrades: { guards: 0, reinforcedDoors: false, cctv: false },
          accumulatedCash: 2900,
          activeGuardAffiliateId: null
        }
      ]);
    });

    // Advance 1 second (1 turn tick) - passiveIncome is $150 per tick, capped at $3000
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    // 1. Check custom cash cap of $3,000 (accumulatedCash was 2900, income was 150, so capped at 3000)
    expect(contextValues.properties[0].accumulatedCash).toBe(3000);

    // 2. Check passive juice generation of +2/T (slums was 10, should become 12)
    expect(contextValues.districtJuice.slums).toBe(12);

    // 3. Heat should decay by -1 and gain +1 from ICECREAMTRUCK, net change of 0 (heat was 10, should stay 10)
    expect(contextValues.heat).toBe(10);

    vi.useRealTimers();
  });

  describe('Command Validation & Transactions (Task 13.1)', () => {
    it('should validate travel (movePlayer) requirement of turns and respect juice', async () => {
      let contextValues = null;
      render(
        <GameProvider>
          <GameTester consumer={(val) => { contextValues = val; return null; }} />
        </GameProvider>
      );

      // Complete tutorial to unlock sandbox travel validation
      act(() => {
        contextValues.completeTutorial();
        contextValues.setTurns(5);
        contextValues.setDistrictJuice({ slums: 20, docks: 0, redlight: 0, industrial: 0, downtown: 0, marina: 0 });
      });

      // Total Juice is 20. Target district 'redlight' requires 30 juice.
      let moveResult = null;
      await act(async () => {
      moveResult  = await contextValues.movePlayer('redlight', 30);
    });
      expect(moveResult).toBe(false);
      expect(contextValues.activeDistrict).toBe('slums'); // remains in slums
      expect(contextValues.turns).toBe(5); // no turns deducted

      // Set juice to cover requirements (e.g. docks requires 15 juice, slums respect is 20, so total is 20)
      await act(async () => {
      moveResult  = await contextValues.movePlayer('docks', 15);
    });
      expect(moveResult).toBe(true);
      expect(contextValues.activeDistrict).toBe('docks');
      expect(contextValues.turns).toBe(4); // 1 turn deducted

      // Now set turns to 0 to test exhaustion
      act(() => {
        contextValues.setTurns(0);
      });
      await act(async () => {
      moveResult  = await contextValues.movePlayer('slums', 0);
    });
      expect(moveResult).toBe(false);
      expect(contextValues.activeDistrict).toBe('docks'); // unchanged
    });

    it('should validate recruitAffiliate requirement of sufficient funds', async () => {
      let contextValues = null;
      render(
        <GameProvider>
          <GameTester consumer={(val) => { contextValues = val; return null; }} />
        </GameProvider>
      );

      act(() => {
        contextValues.completeTutorial();
        contextValues.setMoney(1000);
        contextValues.setAffiliates([]);
      });

      const expensiveTemplate = {
        id: 'ins_1',
        name: 'Officer Miller',
        specialty: 'Inside Man',
        cost: 8000,
        upkeep: 400
      };

      let recruitResult = null;
      await act(async () => {
      recruitResult  = await contextValues.recruitAffiliate(expensiveTemplate);
    });
      expect(recruitResult).toBe(false);
      expect(contextValues.affiliates.length).toBe(0);
      expect(contextValues.money).toBe(1000);

      // Give enough money
      act(() => {
        contextValues.setMoney(10000);
      });
      await act(async () => {
      recruitResult  = await contextValues.recruitAffiliate(expensiveTemplate);
    });
      expect(recruitResult).toBe(true);
      expect(contextValues.affiliates.length).toBe(1);
      expect(contextValues.money).toBe(2000); // 10000 - 8000
    });

    it('should validate buyCargo constraints on budget and cargo hold capacity limits', async () => {
      let contextValues = null;
      render(
        <GameProvider>
          <GameTester consumer={(val) => { contextValues = val; return null; }} />
        </GameProvider>
      );

      act(() => {
        contextValues.completeTutorial();
        contextValues.setMoney(500);
        contextValues.setCargo({ precursors: 0, stims: 0, weapons: 0, counterfeit: 0 });
      });

      // 1. Budget constraint check
      // Try purchasing 2 units of precursors at $300 each (Total: $600) when money is $500
      let purchaseResult = null;
      await act(async () => {
      purchaseResult  = await contextValues.buyCargo('precursors', 2, 300);
    });
      expect(purchaseResult).toBe(false);
      expect(contextValues.cargo.precursors).toBe(0);
      expect(contextValues.money).toBe(500);

      // 2. Capacity constraint check
      act(() => {
        contextValues.setMoney(10000);
        // Fill cargo to 19 units (Limit is 20)
        contextValues.setCargo({ precursors: 19, stims: 0, weapons: 0, counterfeit: 0 });
      });

      // Try purchasing 2 units (would exceed 20 units limit)
      await act(async () => {
      purchaseResult  = await contextValues.buyCargo('precursors', 2, 100);
    });
      expect(purchaseResult).toBe(false);
      expect(contextValues.cargo.precursors).toBe(19);

      // Purchase 1 unit (allowed)
      await act(async () => {
      purchaseResult  = await contextValues.buyCargo('precursors', 1, 100);
    });
      expect(purchaseResult).toBe(true);
      expect(contextValues.cargo.precursors).toBe(20);
      expect(contextValues.money).toBe(9900); // 10000 - 100
    });

    it('should fall back to safe default parameters gracefully when Firestore transaction reads a document missing optional arrays/objects', async () => {
      // Mock player document having absolutely minimal data (missing logs, districtJuice, cargo, properties, affiliates, rivals, etc.)
      const mockPlayerDoc = {
        isPremium: false,
        isTutorialActive: false,
        money: 5000,
        turns: 10,
        heat: 0,
        activeDistrict: 'slums'
      };

      const key = 'focused_hertz_FreshMockUser_99_game_state';
      window.localStorage.setItem(key, JSON.stringify(mockPlayerDoc));

      let contextValues = null;
      render(
        <GameProvider>
          <GameTester consumer={(val) => { contextValues = val; return null; }} />
        </GameProvider>
      );

      // Switch to the fresh username to prevent reading cached mock firestore data
      act(() => {
        contextValues.setUsername('FreshMockUser_99');
      });

      // Overwrite mock firestore with the minimal player document
      await setDoc(doc({}, 'players', 'FreshMockUser_99'), mockPlayerDoc);

      // 1. Try traveling (which needs districtJuice and logs)
      let travelResult = null;
      await act(async () => {
        travelResult = await contextValues.movePlayer('docks');
      });
      // isTutorialActive=false, default districtJuice has slums:20 (total 20 >= 15 for docks) → travel succeeds
      expect(travelResult).toBe(true);

      // 2. Try buying cargo (which needs cargo and logs)
      let buyCargoResult = null;
      await act(async () => {
        buyCargoResult = await contextValues.buyCargo('precursors', 1, 100);
      });
      // Should successfully buy since we have $5000 and cargo defaults to {}, and empty logs will fallback safely
      expect(buyCargoResult).toBe(true);

      // 3. Try claimPropertyCashFirestore (which needs properties, logs)
      let claimResult = null;
      await act(async () => {
        claimResult = await contextValues.claimPropertyCash('prop_hq');
      });
      // Should not crash and should return false cleanly because prop_hq is missing from properties array
      expect(claimResult).toBe(false);

      // Clean up localStorage
      window.localStorage.removeItem(key);
    });
  });

  describe('Onboarding Tutorial Step Transitions (A.I.D.A.)', () => {
    it('should advance from smuggling_arbitrage to contract_deck when purchasing 2 precursors', async () => {
      let contextValues = null;
      render(
        <GameProvider>
          <GameTester consumer={(val) => { contextValues = val; return null; }} />
        </GameProvider>
      );

      act(() => {
        contextValues.startTutorial();
        contextValues.setTutorialStep('smuggling_arbitrage');
      });

      expect(contextValues.tutorialStep).toBe('smuggling_arbitrage');

      // Attempt to buy a restricted commodity under smuggling_arbitrage (e.g. stims)
      let buySuccess = false;
      await act(async () => {
      buySuccess  = await contextValues.buyCargo('stims', 2, 100);
    });
      expect(buySuccess).toBe(false);
      expect(contextValues.tutorialStep).toBe('smuggling_arbitrage');

      // Successfully buy precursors (qty: 2)
      await act(async () => {
      buySuccess  = await contextValues.buyCargo('precursors', 2, 100);
    });
      expect(buySuccess).toBe(true);
      expect(contextValues.tutorialStep).toBe('contract_deck');
      expect(contextValues.cargo.precursors).toBe(2);
    });

    it('should advance from contract_deck to established_fronts when executing a job', async () => {
      let contextValues = null;
      render(
        <GameProvider>
          <GameTester consumer={(val) => { contextValues = val; return null; }} />
        </GameProvider>
      );

      act(() => {
        contextValues.startTutorial();
        contextValues.setTutorialStep('contract_deck');
      });

      expect(contextValues.tutorialStep).toBe('contract_deck');

      // Execute a job successfully
      let jobSuccess = false;
      await act(async () => {
      jobSuccess  = await contextValues.runJob({
          title: 'Starter Heist',
          turnsCost: 3,
          rewards: { money: 1500, juice: 10, heat: 5 }
        });
    });

      expect(jobSuccess).toBe(true);
      expect(contextValues.tutorialStep).toBe('established_fronts');
      expect(contextValues.money).toBe(13500); // Starter 12000 + 1500
      expect(contextValues.turns).toBe(47); // 50 - 3
      expect(contextValues.properties.find(p => p.id === 'prop_hq').accumulatedCash).toBe(1500);
    });

    it('should advance from established_fronts to heat_mitigation when claiming cash from HQ', async () => {
      let contextValues = null;
      render(
        <GameProvider>
          <GameTester consumer={(val) => { contextValues = val; return null; }} />
        </GameProvider>
      );

      act(() => {
        contextValues.startTutorial();
        contextValues.setTutorialStep('established_fronts');
        // Manually mock prop_hq having cash accumulated from previous steps
        contextValues.setProperties([
          {
            id: 'prop_hq',
            name: 'Starter Safehouse HQ',
            districtId: 'slums',
            type: 'SAFEHOUSE',
            defenseRating: 25,
            upgrades: { guards: 0, reinforcedDoors: false, cctv: false },
            accumulatedCash: 1500,
            activeGuardAffiliateId: null
          }
        ]);
      });

      expect(contextValues.tutorialStep).toBe('established_fronts');

      // Claim cash from a non-hq property should be restricted or do nothing
      await act(async () => {
      await contextValues.claimPropertyCash('prop_other');
    });
      expect(contextValues.tutorialStep).toBe('established_fronts');

      // Claim cash from Safehouse HQ
      await act(async () => {
      await contextValues.claimPropertyCash('prop_hq');
    });

      expect(contextValues.tutorialStep).toBe('heat_mitigation');
      expect(contextValues.money).toBe(13500); // 12000 + 1500
      expect(contextValues.properties.find(p => p.id === 'prop_hq').accumulatedCash).toBe(0);
    });

    it('should advance from heat_mitigation to master_freedom when paying bribe', async () => {
      let contextValues = null;
      render(
        <GameProvider>
          <GameTester consumer={(val) => { contextValues = val; return null; }} />
        </GameProvider>
      );

      act(() => {
        contextValues.startTutorial();
        contextValues.setTutorialStep('heat_mitigation');
        contextValues.setHeat(40);
        contextValues.setMoney(10000);
      });

      expect(contextValues.tutorialStep).toBe('heat_mitigation');

      // Bribe cops
      let bribeSuccess = false;
      await act(async () => {
      bribeSuccess  = await contextValues.bribeCops(800);
    });

      expect(bribeSuccess).toBe(true);
      expect(contextValues.tutorialStep).toBe('master_freedom');
      expect(contextValues.money).toBe(9200);
      expect(contextValues.heat).toBe(30); // 40 - (800 / 80)
    });
  });

  describe('Story 4: Dynamic Property Specs & High-Tech Admin Management View', () => {
    beforeEach(() => {
      window.localStorage.clear();
      vi.restoreAllMocks();
    });

    it('should fall back gracefully to default specifications when the database is empty', async () => {
      let contextValues = null;
      render(
        <GameProvider>
          <GameTester consumer={(val) => { contextValues = val; return null; }} />
        </GameProvider>
      );

      // Verify that propertySpecsCatalog is initialized with the default types on mount
      expect(contextValues.propertySpecsCatalog.LAUNDROMAT).toBeDefined();
      expect(contextValues.propertySpecsCatalog.LAUNDROMAT.passiveIncome).toBe(200);
      expect(contextValues.propertySpecsCatalog.DRUGLAB.passiveIncome).toBe(650);
    });

    it('should successfully update and execute custom property specifications and ticks', async () => {
      let contextValues = null;
      render(
        <GameProvider>
          <GameTester consumer={(val) => { contextValues = val; return null; }} />
        </GameProvider>
      );

      // 1. Update the Laundromat spec to increase passive income from 200 to 300
      await act(async () => {
        await contextValues.updatePropertySpecification({
          id: 'LAUNDROMAT',
          name: 'Laundromat Front',
          cost: 8000,
          passiveIncome: 300,
          heatGeneration: 0,
          baseDefense: 10,
          icon: 'Wash',
          juiceGeneration: 0,
          maxAccumulatedCash: 2500
        });
      });

      // Assert specification is synced in catalog
      expect(contextValues.propertySpecsCatalog.LAUNDROMAT.passiveIncome).toBe(300);

      // 2. Setup a player with a Laundromat front in the Slums and skip tutorial
      act(() => {
        contextValues.startTutorial();
        contextValues.skipTutorial();
        contextValues.setRivals([]); // Disable rival raids!
        contextValues.setProperties([
          {
            id: 'prop_laundromat_test',
            name: 'Slums Clean Wash',
            districtId: 'slums',
            type: 'LAUNDROMAT',
            defenseRating: 10,
            upgrades: { guards: 0, reinforcedDoors: false, cctv: false },
            accumulatedCash: 0,
            activeGuardAffiliateId: null
          }
        ]);
      });

      // Verify passiveIncome was 0 initially
      expect(contextValues.properties[0].accumulatedCash).toBe(0);

      // 3. Tick turns and verify that Laundromat yields $300 per turn ticked
      // Mock Math.random to guarantee job success
      const originalRandom = Math.random;
      Math.random = () => 0;

      await act(async () => {
      await contextValues.runJob({
          title: 'Quick Deal',
          turnsCost: 1,
          baseSuccess: 100,
          rewards: { money: 100, juice: 0, heat: 0 }
        });
    });

      Math.random = originalRandom;

      // Assert accumulatedCash has yield of $300 for 1 turn
      const laundromat = contextValues.properties.find(p => p.id === 'prop_laundromat_test');
      expect(laundromat.accumulatedCash).toBe(300);
    });

    it('should support registering a brand-new specification, yielding custom respect juice and respecting custom cash caps', async () => {
      let contextValues = null;
      render(
        <GameProvider>
          <GameTester consumer={(val) => { contextValues = val; return null; }} />
        </GameProvider>
      );

      // 1. Register a custom Property Specification: "Ice Cream Truck"
      await act(async () => {
        await contextValues.updatePropertySpecification({
          id: 'ICECREAM_TRUCK',
          name: 'Ice Cream Truck',
          cost: 5000,
          passiveIncome: 150,
          heatGeneration: 1,
          baseDefense: 5,
          icon: 'Truck',
          juiceGeneration: 2,
          maxAccumulatedCash: 3000
        });
      });

      // Assert custom spec is defined in catalog
      expect(contextValues.propertySpecsCatalog.ICECREAM_TRUCK).toBeDefined();
      expect(contextValues.propertySpecsCatalog.ICECREAM_TRUCK.juiceGeneration).toBe(2);
      expect(contextValues.propertySpecsCatalog.ICECREAM_TRUCK.maxAccumulatedCash).toBe(3000);

      // 2. Establish an Ice Cream Truck front in the Slums and skip tutorial
      act(() => {
        contextValues.startTutorial();
        contextValues.skipTutorial();
        contextValues.setRivals([]); // Disable rival raids!
        contextValues.setDistrictJuice({ slums: 20, docks: 0, redlight: 0, industrial: 0, downtown: 0, marina: 0 });
        contextValues.setProperties([
          {
            id: 'prop_icecream_test',
            name: 'Slums Ice Cream',
            districtId: 'slums',
            type: 'ICECREAM_TRUCK',
            defenseRating: 5,
            upgrades: { guards: 0, reinforcedDoors: false, cctv: false },
            accumulatedCash: 2800,
            activeGuardAffiliateId: null
          }
        ]);
      });

      expect(contextValues.districtJuice.slums).toBe(20);

      // 3. Tick turns (e.g. running a job of 2 turns)
      // Mock Math.random to guarantee job success
      const originalRandom = Math.random;
      Math.random = () => 0;

      await act(async () => {
      await contextValues.runJob({
          title: 'Medium Deal',
          turnsCost: 2,
          baseSuccess: 100,
          rewards: { money: 100, juice: 0, heat: 0 }
        });
    });

      Math.random = originalRandom;

      // Assert Slums districtJuice incremented by 2 per turn ticked (2 turns * 2 juice/turn = +4 juice)
      // Initial was 20, so 20 + 4 = 24
      expect(contextValues.districtJuice.slums).toBe(24);

      // Assert accumulatedCash generated is capped strictly at $3000 (Initial 2800 + 150 * 2 = 3100 -> capped at 3000)
      const truck = contextValues.properties.find(p => p.id === 'prop_icecream_test');
      expect(truck.accumulatedCash).toBe(3000);
    });
  });
});

