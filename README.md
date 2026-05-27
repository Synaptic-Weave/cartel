# 🕶️ Focused Hertz — Underground Syndicate Game

A browser-based, turn-driven crime syndicate management game built with **React 19**, **Firebase**, and **Vite**. Players build a criminal empire across six city districts — laundering money, smuggling contraband, bribing cops, raiding rivals, and managing a crew of specialists — all within a glassmorphism neon UI.

---

## 🎮 Gameplay Overview

You start as a small-time operator in the **Slums** with $12,000, a Starter Safehouse, and 50 turns. Each turn you take advances the city simulation. The goal: grow your syndicate's wealth, influence, and faction standing before rivals or the law shut you down.

### Core Game Systems

| System | Description |
|---|---|
| **City Operations Board** | Select a district, pick contracts (jobs), and execute heists. Success chance is calculated from base rates, heat level, and assigned crew modifiers. |
| **Established Fronts** | Buy and upgrade properties (Laundromat, Chemistry Lab, Safehouse HQ) that generate passive income and defense ratings. Properties accumulate cash between collection runs. |
| **Smuggling Market** | Buy low and sell high across six districts. Commodity prices (Precursors, Stims, Weapons, Counterfeit Banknotes) fluctuate dynamically with a sine-wave market model per turn. |
| **Syndicate Crew** | Hire specialists from a recruiting board: Muscle, Wheelmen, Hackers, and Inside Men. Each provides unique job bonuses and passive effects. |
| **Faction Standing** | Manage relationships with four factions: Demon Riderz, The People, The Firm, and The Thin Blue Line. Faction rank unlocks jobs and modifies how the city responds to you. |
| **Heat & Bribes** | Heat (0–100%) accumulates from crimes and raids. High heat increases raid risk and drops job success rates. Bribe precinct contacts (from patrol officers up to the Commissioner) to reduce it. |
| **Rival Syndicates** | PvP-style rival threats exist in each district. Spend turns raiding rival properties. Combat is resolved via a rating differential roll engine. |
| **Turn-Regen System** | Turns regenerate over time (every 6 minutes). Free-tier players are capped at 100 turns; Premium is uncapped. |

### Districts

| District | Security | Profile |
|---|---|---|
| Slums | Null-Sec | Cheapest precursors & stims; starter territory |
| Docks | Low-Sec | Major smuggling inlet; cheap weapons imports |
| Red Light | Low-Sec | High stim & counterfeit demand |
| Industrial | Low-Sec | Chemical production; discounted precursors |
| Downtown | High-Sec | Maximum market premiums; heavy police presence |
| Marina | High-Sec | Elite consumer port; top-tier prices across all commodities |

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 19, Vite 8, Vanilla CSS (glassmorphism / neon box-shadow) |
| **Backend** | Firebase (Auth, Firestore) + Firebase Cloud Functions (v2) |
| **State Management** | React Context (`GameContext`) with Firestore real-time sync |
| **Icons** | Lucide React |
| **Testing** | Vitest (unit), Playwright (E2E), `@testing-library/react` |
| **Linting** | ESLint 10, MegaLinter (CI) |
| **CI/CD** | GitHub Actions — build, lint, 80% coverage gate, MegaLinter on PRs |

---

## 📁 Project Structure

```
focused-hertz/
├── functions/                  # Firebase Cloud Functions (server-side game logic)
│   └── src/
│       ├── domain/
│       │   ├── models/         # Player, Property domain models
│       │   └── services/       # TurnEngine, HeistEngine, MarketEngine, RaidEngine
│       └── actors/
├── src/
│   ├── application/
│   │   ├── GameActionService.js    # Client-side action dispatcher
│   │   └── TutorialService.js      # Tutorial state machine
│   ├── components/
│   │   ├── JobCard.jsx             # District job cards with success chance display
│   │   ├── Map.jsx                 # Interactive city district map
│   │   ├── MarketTerminal.jsx      # Smuggling buy/sell terminal UI
│   │   ├── Navigation.jsx          # Top HUD: money, heat, turns, avatar
│   │   └── TutorialBriefingCard.jsx # Onboarding step-by-step briefing overlay
│   ├── config/
│   │   └── firebase.js             # Firebase app initialization
│   ├── context/
│   │   └── GameContext.jsx         # Global game state (Firestore-backed)
│   ├── hooks/
│   │   └── useTutorialOverlay.js   # Tutorial highlight/focus hook
│   ├── utils/
│   │   └── gameMath.js             # Job success rolls, raid resolution, market pricing
│   ├── views/
│   │   ├── CrewView.jsx            # Crew recruitment & management
│   │   ├── Dashboard.jsx           # City map + jobs + faction + rivals
│   │   ├── LoginView.jsx           # Auth (sign up / sign in) + faction selection
│   │   ├── ManagementView.jsx      # System admin: profile, premium, data controls
│   │   └── PropertiesHUD.jsx       # Property portfolio + upgrades + cash collection
│   ├── App.jsx                     # Root layout, tab routing, bribe panel
│   └── main.jsx                    # React entry point
├── scripts/
│   └── generate_env.js             # Generates .env from template for local dev
├── tests/
│   └── tutorial.spec.js            # Playwright E2E tutorial flow tests
└── .github/workflows/
    ├── ci.yml                      # Build + lint + test coverage gate
    └── megalinter.yml              # PR code quality analysis
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** 20+
- **npm**
- A **Firebase** project with Firestore and Authentication enabled

### 1. Clone & Install

```bash
git clone <repo-url>
cd focused-hertz
npm install
```

### 2. Configure Environment Variables

```bash
npm run env:gen
```

This generates a `.env` file from the template. Fill in your Firebase project credentials:

```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

### 3. Run Development Server

```bash
npm run dev
```

App runs at `http://localhost:5173` by default.

---

## 🧪 Testing

### Unit Tests (Vitest)

```bash
npm run test
```

### Unit Tests with Coverage Report

```bash
npm run test:coverage
```

> Coverage thresholds: **80% statements, branches, functions, and lines** are enforced in CI.

### End-to-End Tests (Playwright)

```bash
npm run test:e2e
```

Playwright tests cover the full tutorial onboarding flow.

---

## 🏗️ Build & Preview

```bash
# Production build
npm run build

# Preview production build locally
npm run preview
```

The build output is split into `firebase` and `vendor` chunks for optimal caching.

---

## 🔥 Firebase Cloud Functions

Server-side game logic lives in `/functions` and is deployed separately. The `executeAction` callable function handles all authoritative game state mutations:

- `TICK_TURN` — Advance turns, trigger rival threat checks
- `TRAVEL_DISTRICT` — Move player to a new district
- `EXECUTE_HEIST` — Run a job with server-authoritative success resolution
- `BUY_COMMODITY` / `SELL_COMMODITY` — Smuggling market transactions
- `RAID_RIVAL` — Initiate a PvP raid with `RaidEngine` resolution

---

## 🔐 Auth & Tiers

Authentication uses **Firebase Email/Password Auth**. On sign-up, players choose:
- A **username** (stored as the Firestore document ID)
- A **starting faction** (Demon Riderz, The People, or The Firm) — grants +10 standing with that faction
- A **character avatar** from a preset emoji palette

| Tier | Turn Cap |
|---|---|
| Free | 100 turns |
| Premium | Uncapped |

---

## 🤝 Contributing

Pull requests are welcome. The CI pipeline runs on all branches except `main`:

1. Fork and create a feature branch
2. Run `npm run lint` and `npm run test` locally before pushing
3. All PRs against `main` are gated by MegaLinter and the 80% coverage threshold
