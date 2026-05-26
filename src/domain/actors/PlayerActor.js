import { getFunctions, httpsCallable } from "firebase/functions";
import { app } from "../../config/firebase.js";

/**
 * Coad Archetype: Thing / Role
 * Holds the private state of a Player aggregate root and processes all actions
 * sequentially through a FIFO promise-wrapped mailbox queue to ensure transaction safety
 * and prevent race conditions.
 * 
 * Uses a switchless messageHandlers lookup map to route events to execution handlers.
 */
export class PlayerActor {
  /**
   * @param {string} username
   * @param {object} arg2
   * @param {object} arg3
   * @param {object} arg4
   */
  constructor(username, arg2, arg3) {
    if (!username) {
      throw new Error("[PlayerActor] Scoping isolation key (username) is required.");
    }

    let repo;
    let msgBus = null;

    const isRepo = (obj) => obj && (
      typeof obj.load === 'function' || 
      typeof obj.save === 'function' || 
      typeof obj.fetchPlayerDoc === 'function' ||
      typeof obj.loadPlayerState === 'function'
    );

    if (isRepo(arg2)) {
      repo = arg2;
    } else if (isRepo(arg3)) {
      msgBus = arg2;
      repo = arg3;
    } else {
      repo = arg3 || arg2;
    }

    if (!repo) {
      throw new Error("[PlayerActor] Scoped PlayerRepository dependency is required.");
    }

    this.username = username;
    this.messageBus = msgBus;
    this.playerRepository = repo;

    // Get Cloud Functions instance
    this.functions = getFunctions(app);
    this.executeAction = httpsCallable(this.functions, 'executeAction');

    // Internal state encapsulation
    this._player = null;
    this._isInitialized = false;

    // FIFO queue management
    this._queue = [];
    this._isProcessing = false;

    // Pub/Sub pattern subscribers
    this._subscribers = new Set();

    // SWITCHLESS ROUTING MAP
    this.messageHandlers = {
      'INITIALIZE_STATE': (msg) => this._handleInitializeState(msg),
      'TICK_TURN': (msg) => this._handleTickTurn(msg),
      'TRAVEL_DISTRICT': (msg) => this._handleTravelDistrict(msg),
      'BUY_CARGO': (msg) => this._handleBuyCargo(msg),
      'SELL_CARGO': (msg) => this._handleSellCargo(msg),
      'EXECUTE_JOB': (msg) => this._handleExecuteJob(msg),
      'EXECUTE_RAID': (msg) => this._handleExecuteRaid(msg),
      'PURCHASE_PROPERTY': (msg) => this._handlePurchaseProperty(msg),
      'UPGRADE_PROPERTY': (msg) => this._handleUpgradeProperty(msg),
      'CLAIM_PROPERTY_CASH': (msg) => this._handleClaimPropertyCash(msg),
      'ASSIGN_CREW_GUARD': (msg) => this._handleAssignCrewGuard(msg),
      'RECRUIT_AFFILIATE': (msg) => this._handleRecruitAffiliate(msg),
      'RELEASE_AFFILIATE': (msg) => this._handleReleaseAffiliate(msg),
      'CURE_AFFILIATE': (msg) => this._handleCureAffiliate(msg),
      'BRIBE_COPS': (msg) => this._handleBribeCops(msg),
      'RESET_STATE': (msg) => this._handleResetState(msg),
      'UPDATE_TUTORIAL_STEP': (msg) => this._handleUpdateTutorialStep(msg),
      'START_TUTORIAL': (msg) => this._handleStartTutorial(msg),
      'SKIP_TUTORIAL': (msg) => this._handleSkipTutorial(msg),
      'COMPLETE_TUTORIAL': (msg) => this._handleCompleteTutorial(msg),
      'GET_STATE': (msg) => this._handleGetState(msg)
    };
  }

  /**
   * Exposes active player aggregate state.
   * @type {Player|null}
   */
  get state() {
    return this._player;
  }

  /**
   * Dispatches a message/command to the sequential FIFO queue.
   * Returns a promise resolving or rejecting once this specific command executes.
   * @param {object} message - { type: string, payload: any }
   * @returns {Promise<any>} Response output of the message execution
   */
  send(message) {
    if (!message || typeof message.type !== 'string') {
      return Promise.reject(new Error("[PlayerActor] Invalid message format. Type string is required."));
    }

    return new Promise((resolve, reject) => {
      this._queue.push({ message, resolve, reject });
      this._processNext();
    });
  }

  // Compatibility alias
  dispatch(message) {
    return this.send(message);
  }

  /**
   * Subscribes a listener to receive clean state updates upon mutations.
   * Returns a function to unsubscribe/teardown.
   * @param {function} callback 
   * @returns {function} Unsubscribe teardown
   */
  subscribe(callback) {
    if (typeof callback !== 'function') {
      throw new Error("[PlayerActor] Subscriber callback must be a function.");
    }
    this._subscribers.add(callback);
    // Initial subscription notifies immediately if state is active
    if (this._player) {
      try {
        callback(this._player);
      } catch (error) {
        console.error("[PlayerActor] Subscriber notification error:", error);
      }
    }
    return () => {
      this._subscribers.delete(callback);
    };
  }

  /**
   * Triggers the sequential processing of messages queued in the FIFO pipeline.
   * Ensures async transactions (database saves, network delays) run sequentially.
   * NOTE: Absolutely NO switch or case keywords allowed inside this processing loop!
   * @private
   */
  async _processNext() {
    if (this._isProcessing) return;
    this._isProcessing = true;

    while (this._queue.length > 0) {
      const { message, resolve, reject } = this._queue[0];
      try {
        // Safe check: Ensure state is loaded from repository before executing operational requests
        if (message.type !== 'INITIALIZE_STATE' && !this._isInitialized) {
          await this._lazyLoadState();
        }

        const handler = this.messageHandlers[message.type];
        if (!handler) {
          throw new Error(`[PlayerActor] Unhandled message type: '${message.type}'`);
        }

        const result = await handler(message);

        // We do NOT auto-save mutations to the database anymore,
        // because the backend Cloud Function handles authoritative writes.
        if (this._player && message.type === 'INITIALIZE_STATE') {
          this._notifySubscribers();
        }

        resolve(result);
      } catch (error) {
        reject(error);
      } finally {
        this._queue.shift(); // Always dequeue the processed task
      }
    }

    this._isProcessing = false;
  }

  /**
   * Lazy load the player state if a command is triggered before explicit INITIALIZE_STATE.
   * @private
   */
  async _lazyLoadState() {
    let loadedPlayer = await this.playerRepository.load(this.username);
    if (!loadedPlayer) {
      // Create new player entity if none exists
      const { Player } = await import('../models/Player.js');
      loadedPlayer = new Player(this.username);
      await this.playerRepository.save(loadedPlayer);
    }
    this._player = loadedPlayer;
    this._isInitialized = true;
  }

  /**
   * Notifies all active subscribers with the current Player instance.
   * @private
   */
  _notifySubscribers() {
    if (!this._player) return;
    for (const callback of this._subscribers) {
      try {
        callback(this._player);
      } catch (error) {
        console.error("[PlayerActor] Error notifying subscriber:", error);
      }
    }
  }

  /**
   * Universal HTTP Callable dispatcher for domain mutations
   */
  async _dispatchRemoteAction(type, payload) {
    try {
      const response = await this.executeAction({ type, payload });
      
      // After a successful backend mutation, reload the state from the repository
      // to ensure the client is perfectly in sync with the authoritative server state.
      await this._lazyLoadState();
      this._notifySubscribers();
      
      return response.data;
    } catch (error) {
      console.error(`[PlayerActor] Remote action ${type} failed:`, error);
      throw error;
    }
  }

  // ==========================================
  // MESSAGE HANDLER IMPLEMENTATIONS
  // ==========================================

  async _handleInitializeState(msg) {
    if (this._isInitialized) {
      return this._player;
    }
    const defaultData = msg.payload || {};
    let loadedPlayer = await this.playerRepository.load(this.username);
    if (!loadedPlayer) {
      const { Player } = await import('../models/Player.js');
      loadedPlayer = new Player(this.username, defaultData);
      await this.playerRepository.save(loadedPlayer);
    }
    this._player = loadedPlayer;
    this._isInitialized = true;
    this._notifySubscribers();
    return this._player;
  }

  async _handleTickTurn(msg) {
    return this._dispatchRemoteAction('TICK_TURN', msg.payload);
  }

  async _handleTravelDistrict(msg) {
    return this._dispatchRemoteAction('TRAVEL_DISTRICT', msg.payload);
  }

  async _handleBuyCargo(msg) {
    return this._dispatchRemoteAction('BUY_CARGO', msg.payload);
  }

  async _handleSellCargo(msg) {
    return this._dispatchRemoteAction('SELL_CARGO', msg.payload);
  }

  async _handleExecuteJob(msg) {
    return this._dispatchRemoteAction('EXECUTE_JOB', msg.payload);
  }

  async _handleExecuteRaid(msg) {
    return this._dispatchRemoteAction('EXECUTE_RAID', msg.payload);
  }

  async _handlePurchaseProperty(msg) {
    return this._dispatchRemoteAction('PURCHASE_PROPERTY', msg.payload);
  }

  async _handleUpgradeProperty(msg) {
    return this._dispatchRemoteAction('UPGRADE_PROPERTY', msg.payload);
  }

  async _handleClaimPropertyCash(msg) {
    return this._dispatchRemoteAction('CLAIM_PROPERTY_CASH', msg.payload);
  }

  async _handleAssignCrewGuard(msg) {
    return this._dispatchRemoteAction('ASSIGN_CREW_GUARD', msg.payload);
  }

  async _handleRecruitAffiliate(msg) {
    return this._dispatchRemoteAction('RECRUIT_AFFILIATE', msg.payload);
  }

  async _handleReleaseAffiliate(msg) {
    return this._dispatchRemoteAction('RELEASE_AFFILIATE', msg.payload);
  }

  async _handleCureAffiliate(msg) {
    return this._dispatchRemoteAction('CURE_AFFILIATE', msg.payload);
  }

  async _handleBribeCops(msg) {
    return this._dispatchRemoteAction('BRIBE_COPS', msg.payload);
  }

  async _handleResetState(msg) {
    const defaultData = msg.payload || {};
    const { Player } = await import('../models/Player.js');
    this._player = new Player(this.username, defaultData);
    this._isInitialized = true;
    return this._player;
  }

  async _handleGetState() {
    return this._player ? this._player.serialize() : null;
  }

  async _handleUpdateTutorialStep(msg) {
    const { step } = msg.payload;
    this._player.tutorialStep = step;
    return { success: true, player: this._player };
  }

  async _handleStartTutorial() {
    const { Player } = await import('../models/Player.js');
    
    const newPlayer = new Player(this.username, {
      isTutorialActive: true,
      tutorialStep: 'welcome_boot',
      hasCompletedTutorial: false,
      money: 12000,
      turns: 50,
      heat: 0,
      cargo: { precursors: 0, stims: 0, weapons: 0, counterfeit: 0 },
      districtJuice: { slums: 20, docks: 0, redlight: 0, industrial: 0, downtown: 0, marina: 0 }
    });
    
    newPlayer.addLog('A.I.D.A. Onboarding sequence initialized.');
    newPlayer.addLog('A.I.D.A.: Guidance system initialized. Safety resources deployed.');
    
    this._player = newPlayer;
    this._isInitialized = true;
    return { success: true, player: this._player };
  }

  async _handleSkipTutorial() {
    this._player.hasCompletedTutorial = true;
    this._player.isTutorialActive = false;
    this._player.addLog('A.I.D.A.: Guidance bypassed. Welcome to the sandbox, Boss.');
    return { success: true, player: this._player };
  }

  async _handleCompleteTutorial() {
    this._player.hasCompletedTutorial = true;
    this._player.isTutorialActive = false;
    this._player.addLog('A.I.D.A.: Systems calibration complete. Mainframe unlocked. Operations active.');
    return { success: true, player: this._player };
  }
}
export default PlayerActor;
