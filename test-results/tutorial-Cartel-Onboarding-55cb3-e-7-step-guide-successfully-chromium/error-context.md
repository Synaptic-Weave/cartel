# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: tutorial.spec.js >> Cartel Onboarding Tutorial E2E Flow >> should register a new character and complete the entire 7-step guide successfully
- Location: tests/tutorial.spec.js:4:3

# Error details

```
Error: expect(locator).toContainText(expected) failed

Locator: locator('.tutorial-briefing-card').locator('.typewriter-text')
Expected substring: "Access the SMUGGLING MARKET tab"
Received string:    "Salutations, Boss. I am A.I.D.A., your Automated In-game Defense Advisor. Let us review your syndicate's standing. At the top of your interface, you can track your absolute resources: Liquid Money, District Heat, available Actions (Turns), and active Safehouse Shields. When you perform criminal acts, your shields will fracture, exposing your fronts to rival raids."
Timeout: 8000ms

Call log:
  - Expect "toContainText" with timeout 8000ms
  - waiting for locator('.tutorial-briefing-card').locator('.typewriter-text')
    2 × locator resolved to <div class="typewriter-text">…</div>
      - unexpected value "To build our empire, we must expand. Let us travel to the Docks. Other districts are tem█"
    - locator resolved to <div class="typewriter-text">…</div>
    - unexpected value "To build our empire, we must expand. Let us travel to the Docks. Other districts are temporar█"
    - locator resolved to <div class="typewriter-text">…</div>
    - unexpected value "To build our empire, we must expand. Let us travel to the Docks. Other districts are temporarily restric█"
    - locator resolved to <div class="typewriter-text">…</div>
    - unexpected value "To build our empire, we must expand. Let us travel to the Docks. Other districts are temporarily restricted to foc█"
    - locator resolved to <div class="typewriter-text">…</div>
    - unexpected value "Salutations, Boss. I am A.I.D.A., you█"
    - locator resolved to <div class="typewriter-text">…</div>
    - unexpected value "Salutations, Boss. I am A.I.D.A., your Automated In-game Defense Advisor. Let us review█"
    - locator resolved to <div class="typewriter-text">…</div>
    - unexpected value "Salutations, Boss. I am A.I.D.A., your Automated In-game Defense Advisor. Let us review your syndicate's standing. At the top of your inte█"
    - locator resolved to <div class="typewriter-text">…</div>
    - unexpected value "Salutations, Boss. I am A.I.D.A., your Automated In-game Defense Advisor. Let us review your syndicate's standing. At the top of your interface, you can track your absolute resources: Liqu█"
    - locator resolved to <div class="typewriter-text">…</div>
    - unexpected value "Salutations, Boss. I am A.I.D.A., your Automated In-game Defense Advisor. Let us review your syndicate's standing. At the top of your interface, you can track your absolute resources: Liquid Money, District Heat, available Actions (Turns)█"
    - locator resolved to <div class="typewriter-text">…</div>
    - unexpected value "Salutations, Boss. I am A.I.D.A., your Automated In-game Defense Advisor. Let us review your syndicate's standing. At the top of your interface, you can track your absolute resources: Liquid Money, District Heat, available Actions (Turns), and active Safehouse Shields. When you perform c█"
    - locator resolved to <div class="typewriter-text">…</div>
    - unexpected value "Salutations, Boss. I am A.I.D.A., your Automated In-game Defense Advisor. Let us review your syndicate's standing. At the top of your interface, you can track your absolute resources: Liquid Money, District Heat, available Actions (Turns), and active Safehouse Shields. When you perform criminal acts, your shields will fracture, exposing █"
    8 × locator resolved to <div class="typewriter-text">Salutations, Boss. I am A.I.D.A., your Automated …</div>
      - unexpected value "Salutations, Boss. I am A.I.D.A., your Automated In-game Defense Advisor. Let us review your syndicate's standing. At the top of your interface, you can track your absolute resources: Liquid Money, District Heat, available Actions (Turns), and active Safehouse Shields. When you perform criminal acts, your shields will fracture, exposing your fronts to rival raids."

```

```yaml
- text: "Salutations, Boss. I am A.I.D.A., your Automated In-game Defense Advisor. Let us review your syndicate's standing. At the top of your interface, you can track your absolute resources: Liquid Money, District Heat, available Actions (Turns), and active Safehouse Shields. When you perform criminal acts, your shields will fracture, exposing your fronts to rival raids."
```

# Test source

```ts
  1   | import { test, expect } from '@playwright/test';
  2   | 
  3   | test.describe('Cartel Onboarding Tutorial E2E Flow', () => {
  4   |   test('should register a new character and complete the entire 7-step guide successfully', async ({ page }) => {
  5   |     // Generate a unique, randomized username to prevent collisions in the database
  6   |     const timestamp = Date.now();
  7   |     const username = `boss_test_${timestamp}`;
  8   |     const password = 'DecryptionKey123!';
  9   | 
  10  |     // Step 1: Open Login/Signup Page
  11  |     console.log('Navigating to gateway page...');
  12  |     await page.goto('/');
  13  | 
  14  |     // Verify redirect to authentication tab panel
  15  |     await expect(page.locator('#panel-login-signup')).toBeVisible();
  16  | 
  17  |     // Toggle to SIGNUP tab
  18  |     console.log('Toggling to SIGNUP tab...');
  19  |     await page.locator('#tab-signup').click();
  20  |     await expect(page.locator('#tab-signup')).toHaveClass(/active-signup/);
  21  | 
  22  |     // Fill in credentials
  23  |     console.log(`Filling credentials for username: ${username}...`);
  24  |     await page.locator('#auth-username').fill(username);
  25  |     await page.locator('#auth-password').fill(password);
  26  | 
  27  |     // Select the first avatar
  28  |     console.log('Selecting avatar emoji...');
  29  |     const avatar = page.locator('.auth-avatar-item').first();
  30  |     await avatar.click();
  31  | 
  32  |     // Select a background faction (e.g. Demon Riderz or The People)
  33  |     console.log('Selecting starting background faction...');
  34  |     const factionCard = page.locator('.auth-faction-card').first();
  35  |     await factionCard.click();
  36  | 
  37  |     // Submit form (Initialize Ledger)
  38  |     console.log('Submitting registration ledger...');
  39  |     await page.locator('button[type="submit"]').click();
  40  | 
  41  |     // -- Tutorial Step 1: Welcome Boot --
  42  |     console.log('Step 1: Verifying A.I.D.A. welcome boot briefing card...');
  43  |     // Expect the briefing card and scrim to be visible
  44  |     const briefingCard = page.locator('.tutorial-briefing-card');
  45  |     await expect(briefingCard).toBeVisible();
  46  |     await expect(briefingCard.locator('.typewriter-text')).toContainText('Salutations, Boss. I am A.I.D.A.');
  47  | 
  48  |     // Click NEXT SYSTEM to advance
  49  |     console.log('Advancing step via "NEXT SYSTEM"...');
  50  |     await page.locator('button:has-text("NEXT SYSTEM")').click();
  51  | 
  52  |     // -- Tutorial Step 2: Map Navigation --
  53  |     console.log('Step 2: Verifying Map coordinate coordinates jump to Docks...');
  54  |     await expect(briefingCard.locator('.typewriter-text')).toContainText('travel to the Docks');
  55  | 
  56  |     // Click the Docks centroid node on the map
  57  |     console.log('Locating and clicking Docks centroid on map...');
  58  |     const docksCentroid = page.locator('#map-node-docks');
  59  |     await expect(docksCentroid).toBeVisible();
  60  |     await docksCentroid.click();
  61  | 
  62  |     // -- Tutorial Step 3: Smuggling Arbitrage --
  63  |     console.log('Step 3: Verifying Smuggling lane instructions...');
  64  |     // Phase 1 of step 3: Navigate to Smuggling tab
> 65  |     await expect(briefingCard.locator('.typewriter-text')).toContainText('Access the SMUGGLING MARKET tab');
      |                                                            ^ Error: expect(locator).toContainText(expected) failed
  66  |     console.log('Clicking smuggling market tab...');
  67  |     await page.locator('#tab-smuggling').click();
  68  | 
  69  |     // Phase 2 of step 3: Buy precursors
  70  |     console.log('Waiting for cargo-buy-precursor button focus...');
  71  |     await expect(briefingCard.locator('.typewriter-text')).toContainText('Buy exactly 2 units of Chemical Precursors');
  72  |     const buyPrecursorBtn = page.locator('#cargo-buy-precursor');
  73  |     await expect(buyPrecursorBtn).toBeVisible();
  74  |     
  75  |     // Click twice to buy 2 units of precursors
  76  |     console.log('Buying first precursor cargo unit...');
  77  |     await buyPrecursorBtn.click();
  78  |     // Wait for state sync or slight timeout before next click to ensure transactions settle
  79  |     await page.waitForTimeout(1200);
  80  |     
  81  |     console.log('Buying second precursor cargo unit...');
  82  |     await buyPrecursorBtn.click();
  83  |     await page.waitForTimeout(1200);
  84  | 
  85  |     // -- Tutorial Step 4: Heist Contract Deck --
  86  |     console.log('Step 4: Verifying Operations board/Contract deck instructions...');
  87  |     // Phase 1 of step 4: Navigate to Operations tab
  88  |     await expect(briefingCard.locator('.typewriter-text')).toContainText('return to the Operations Board');
  89  |     console.log('Clicking Operations tab...');
  90  |     await page.locator('#tab-dashboard').click();
  91  | 
  92  |     // Phase 2 of step 4: Run guided contract
  93  |     console.log('Waiting for guided Docks heist job card...');
  94  |     await expect(briefingCard.locator('.typewriter-text')).toContainText('guided Docks heist');
  95  |     const runJobBtn = page.locator('#hud-first-job-card button:has-text("RUN JOB")');
  96  |     await expect(runJobBtn).toBeVisible();
  97  |     console.log('Executing heist contract...');
  98  |     await runJobBtn.click();
  99  | 
  100 |     // Wait for resolving overlays or transaction completion (dice rolls take some time)
  101 |     console.log('Waiting for heist contract resolution...');
  102 |     await page.waitForTimeout(2800);
  103 | 
  104 |     // -- Tutorial Step 5: Established Fronts --
  105 |     console.log('Step 5: Verifying Fronts database sync instructions...');
  106 |     // Phase 1 of step 5: Navigate to Established Fronts tab
  107 |     await expect(briefingCard.locator('.typewriter-text')).toContainText('Open the ESTABLISHED FRONTS view');
  108 |     console.log('Clicking properties tab...');
  109 |     await page.locator('#tab-properties').click();
  110 | 
  111 |     // Phase 2 of step 5: Claim safehouse revenue
  112 |     console.log('Waiting for safehouse cash claim trigger...');
  113 |     await expect(briefingCard.locator('.typewriter-text')).toContainText('laundered $1,500 into its vault');
  114 |     const claimCashBtn = page.locator('#prop-hq-claim-btn');
  115 |     await expect(claimCashBtn).toBeVisible();
  116 |     console.log('Claiming cash...');
  117 |     await claimCashBtn.click();
  118 |     await page.waitForTimeout(1200);
  119 | 
  120 |     // -- Tutorial Step 6: Heat Mitigation --
  121 |     console.log('Step 6: Verifying precinct cop bribe instructions...');
  122 |     await expect(briefingCard.locator('.typewriter-text')).toContainText('grease the wheels of the law');
  123 |     const bribeCopBtn = page.locator('#action-bribe-cop');
  124 |     await expect(bribeCopBtn).toBeVisible();
  125 |     console.log('Bribing contacts...');
  126 |     await bribeCopBtn.click();
  127 |     await page.waitForTimeout(1200);
  128 | 
  129 |     // -- Tutorial Step 7: Master Freedom --
  130 |     console.log('Step 7: Verifying calibration complete and final sandbox unlocking...');
  131 |     await expect(briefingCard.locator('.typewriter-text')).toContainText('MAINFRAME CALIBRATION COMPLETE');
  132 |     const completeOnboardingBtn = page.locator('button:has-text("INITIALIZE OPERATIONS")');
  133 |     await expect(completeOnboardingBtn).toBeVisible();
  134 |     console.log('Completing onboarding and unlocking sandbox underworld...');
  135 |     await completeOnboardingBtn.click();
  136 | 
  137 |     // Final Assertion: Tutorial card and overlay scrim should no longer exist in DOM
  138 |     console.log('Running final asset clearance checks...');
  139 |     await expect(page.locator('.tutorial-briefing-card')).not.toBeVisible();
  140 |     await expect(page.locator('.tutorial-overlay-scrim')).not.toBeVisible();
  141 | 
  142 |     console.log('Tutorial onboarding E2E flow completed with 100% success!');
  143 |   });
  144 | });
  145 | 
```