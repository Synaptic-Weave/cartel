import { test, expect } from '@playwright/test';

test.describe('Cartel Onboarding Tutorial E2E Flow', () => {
  test('should register a new character and complete the entire 7-step guide successfully', async ({ page }) => {
    // Generate a unique, randomized username to prevent collisions in the database
    const timestamp = Date.now();
    const username = `boss_test_${timestamp}`;
    const password = 'DecryptionKey123!';

    // Step 1: Open Login/Signup Page
    console.log('Navigating to gateway page...');
    await page.goto('/');

    // Verify redirect to authentication tab panel
    await expect(page.locator('#panel-login-signup')).toBeVisible();

    // Toggle to SIGNUP tab
    console.log('Toggling to SIGNUP tab...');
    await page.locator('#tab-signup').click();
    await expect(page.locator('#tab-signup')).toHaveClass(/active-signup/);

    // Fill in credentials
    console.log(`Filling credentials for username: ${username}...`);
    await page.locator('#auth-username').fill(username);
    await page.locator('#auth-password').fill(password);

    // Select the first avatar
    console.log('Selecting avatar emoji...');
    const avatar = page.locator('.auth-avatar-item').first();
    await avatar.click();

    // Select a background faction (e.g. Demon Riderz or The People)
    console.log('Selecting starting background faction...');
    const factionCard = page.locator('.auth-faction-card').first();
    await factionCard.click();

    // Submit form (Initialize Ledger)
    console.log('Submitting registration ledger...');
    await page.locator('button[type="submit"]').click();

    // -- Tutorial Step 1: Welcome Boot --
    console.log('Step 1: Verifying A.I.D.A. welcome boot briefing card...');
    // Expect the briefing card and scrim to be visible
    const briefingCard = page.locator('.tutorial-briefing-card');
    await expect(briefingCard).toBeVisible();
    await expect(briefingCard.locator('.typewriter-text')).toContainText('Salutations, Boss. I am A.I.D.A.');

    // Click NEXT SYSTEM to advance
    console.log('Advancing step via "NEXT SYSTEM"...');
    await page.locator('button:has-text("NEXT SYSTEM")').click();

    // -- Tutorial Step 2: Map Navigation --
    console.log('Step 2: Verifying Map coordinate coordinates jump to Docks...');
    await expect(briefingCard.locator('.typewriter-text')).toContainText('travel to the Docks');

    // Click the Docks centroid node on the map
    console.log('Locating and clicking Docks centroid on map...');
    const docksCentroid = page.locator('#map-node-docks');
    await expect(docksCentroid).toBeVisible();
    await docksCentroid.click();

    // -- Tutorial Step 3: Smuggling Arbitrage --
    console.log('Step 3: Verifying Smuggling lane instructions...');
    // Phase 1 of step 3: Navigate to Smuggling tab
    await expect(briefingCard.locator('.typewriter-text')).toContainText('Access the SMUGGLING MARKET tab');
    console.log('Clicking smuggling market tab...');
    await page.locator('#tab-smuggling').click();

    // Phase 2 of step 3: Buy precursors
    console.log('Waiting for cargo-buy-precursor button focus...');
    await expect(briefingCard.locator('.typewriter-text')).toContainText('Buy exactly 2 units of Chemical Precursors');
    const buyPrecursorBtn = page.locator('#cargo-buy-precursor');
    await expect(buyPrecursorBtn).toBeVisible();
    
    // Click twice to buy 2 units of precursors
    console.log('Buying first precursor cargo unit...');
    await buyPrecursorBtn.click();
    // Wait for state sync or slight timeout before next click to ensure transactions settle
    await page.waitForTimeout(1200);
    
    console.log('Buying second precursor cargo unit...');
    await buyPrecursorBtn.click();
    await page.waitForTimeout(1200);

    // -- Tutorial Step 4: Heist Contract Deck --
    console.log('Step 4: Verifying Operations board/Contract deck instructions...');
    // Phase 1 of step 4: Navigate to Operations tab
    await expect(briefingCard.locator('.typewriter-text')).toContainText('return to the Operations Board');
    console.log('Clicking Operations tab...');
    await page.locator('#tab-dashboard').click();

    // Phase 2 of step 4: Run guided contract
    console.log('Waiting for guided Docks heist job card...');
    await expect(briefingCard.locator('.typewriter-text')).toContainText('guided Docks heist');
    const runJobBtn = page.locator('#hud-first-job-card button:has-text("RUN JOB")');
    await expect(runJobBtn).toBeVisible();
    console.log('Executing heist contract...');
    await runJobBtn.click();

    // Wait for resolving overlays or transaction completion (dice rolls take some time)
    console.log('Waiting for heist contract resolution...');
    await page.waitForTimeout(2800);

    // -- Tutorial Step 5: Established Fronts --
    console.log('Step 5: Verifying Fronts database sync instructions...');
    // Phase 1 of step 5: Navigate to Established Fronts tab
    await expect(briefingCard.locator('.typewriter-text')).toContainText('Open the ESTABLISHED FRONTS view');
    console.log('Clicking properties tab...');
    await page.locator('#tab-properties').click();

    // Phase 2 of step 5: Claim safehouse revenue
    console.log('Waiting for safehouse cash claim trigger...');
    await expect(briefingCard.locator('.typewriter-text')).toContainText('laundered $1,500 into its vault');
    const claimCashBtn = page.locator('#prop-hq-claim-btn');
    await expect(claimCashBtn).toBeVisible();
    console.log('Claiming cash...');
    await claimCashBtn.click();
    await page.waitForTimeout(1200);

    // -- Tutorial Step 6: Heat Mitigation --
    console.log('Step 6: Verifying precinct cop bribe instructions...');
    await expect(briefingCard.locator('.typewriter-text')).toContainText('grease the wheels of the law');
    const bribeCopBtn = page.locator('#action-bribe-cop');
    await expect(bribeCopBtn).toBeVisible();
    console.log('Bribing contacts...');
    await bribeCopBtn.click();
    await page.waitForTimeout(1200);

    // -- Tutorial Step 7: Master Freedom --
    console.log('Step 7: Verifying calibration complete and final sandbox unlocking...');
    await expect(briefingCard.locator('.typewriter-text')).toContainText('MAINFRAME CALIBRATION COMPLETE');
    const completeOnboardingBtn = page.locator('button:has-text("INITIALIZE OPERATIONS")');
    await expect(completeOnboardingBtn).toBeVisible();
    console.log('Completing onboarding and unlocking sandbox underworld...');
    await completeOnboardingBtn.click();

    // Final Assertion: Tutorial card and overlay scrim should no longer exist in DOM
    console.log('Running final asset clearance checks...');
    await expect(page.locator('.tutorial-briefing-card')).not.toBeVisible();
    await expect(page.locator('.tutorial-overlay-scrim')).not.toBeVisible();

    console.log('Tutorial onboarding E2E flow completed with 100% success!');
  });
});
