import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  // Seed settings once per test (not on every reload).
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('gamehub.settings.v1', JSON.stringify({ name: 'Sam', haptics: false, sounds: false, motion: 'reduced' }));
    }
  });
});

test('home shows the three games and opens one', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'What are we playing today?' })).toBeVisible();
  for (const id of ['connect-four', 'checkers', 'imposter']) await expect(page.getByTestId(`card-${id}`)).toBeVisible();
  await page.getByTestId('card-checkers').click();
  await expect(page.getByRole('heading', { name: 'Checkers' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'On this device' })).toHaveAttribute('aria-checked', 'true');
});

test('Connect Four on one device: play to a win, then rematch', async ({ page }) => {
  await page.goto('/#/game/connect-four');
  await page.getByLabel('Player 2 name').fill('Lea');
  await page.getByTestId('start-local').click();
  await expect(page.getByTestId('c4-status')).toHaveText('Sam’s turn');
  for (const c of [0, 1, 0, 1, 0, 1]) await page.getByTestId(`c4-col-${c}`).click();
  await expect(page.getByTestId('c4-status')).toHaveText('Sam’s turn');
  await page.getByTestId('c4-col-0').click();
  await expect(page.getByTestId('c4-status')).toHaveText('Sam wins!');
  await expect(page.getByText('1 win', { exact: true })).toBeVisible();
  await page.getByTestId('rematch').click();
  await expect(page.getByTestId('c4-status')).toHaveText('Lea’s turn');
  // The game survives a reload.
  await page.getByTestId('c4-col-3').click();
  await page.reload();
  await expect(page.getByTestId('c4-status')).toHaveText('Sam’s turn');
});

test('Checkers on one device: select, move, forced capture', async ({ page }) => {
  await page.goto('/#/game/checkers');
  await page.getByTestId('start-local').click();
  await expect(page.getByTestId('ck-hint')).toContainText('Sam’s turn');
  // Sam (violet, bottom) moves 5,2 -> 4,3
  await page.getByTestId('sq-5-2').click();
  await expect(page.getByTestId('sq-4-3').locator('.ck-dot')).toBeVisible();
  await page.getByTestId('sq-4-3').click();
  await expect(page.getByTestId('ck-hint')).toContainText('Player 2’s turn');
  // Player 2 offers a piece: 2,5 -> 3,4. Sam must capture 4,3 x 3,4 -> 2,5.
  await page.getByTestId('sq-2-5').click();
  await page.getByTestId('sq-3-4').click();
  await expect(page.getByTestId('ck-hint')).toContainText('capture');
  await page.getByTestId('sq-6-1').click();
  await expect(page.getByTestId('ck-hint')).toContainText('must capture');
  await page.getByTestId('sq-4-3').click();
  await page.getByTestId('sq-2-5').click();
  await expect(page.getByTestId('sq-3-4').locator('.ck-pc')).toHaveCount(0);
  await expect(page.getByText('11 pieces')).toBeVisible();
});

test('Imposter on one device: pass the phone, discuss, accuse, reveal', async ({ page }) => {
  await page.goto('/#/game/imposter');
  await expect(page.getByText('3 of 8 · min 3')).toBeVisible();
  await page.getByRole('button', { name: 'Add player' }).click();
  await page.getByLabel('Player 4 name').fill('Noah');
  await page.getByRole('radio', { name: '1 min' }).click();
  await page.getByRole('radio', { name: 'Food' }).click();
  await page.getByTestId('start-local').click();

  let imposter = '';
  for (let i = 0; i < 4; i++) {
    const who = (await page.getByTestId('reveal-name').innerText()).replace('Pass the phone to ', '');
    await expect(page.getByTestId('pass')).toBeDisabled();
    await page.getByTestId('reveal').click();
    const role = await page.getByTestId('role').innerText();
    if (role.includes('Imposter')) imposter = who;
    else expect(role).toContain('Food');
    await page.getByTestId('pass').click();
  }
  expect(imposter).not.toBe('');
  await expect(page.getByTestId('timer')).toHaveText(/^[01]:\d\d$/);
  await page.getByTestId('vote-now').click();
  await page.getByTestId('accuse-list').getByRole('radio', { name: new RegExp(imposter) }).click();
  await page.getByTestId('accuse').click();
  await expect(page.getByTestId('imposter-name')).toHaveText(imposter);
  await expect(page.getByText('Caught! The crew wins this round.')).toBeVisible();
  await page.getByTestId('next-round').click();
  await expect(page.getByTestId('reveal-name')).toContainText('Pass the phone to');
});

test('settings remember your name', async ({ page }) => {
  await page.goto('/#/settings');
  await page.getByLabel('Your name').fill('Amine');
  await page.getByLabel('Your name').blur();
  await page.getByRole('link', { name: 'Play' }).click();
  await expect(page.getByText(/, Amine$/)).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Profile and settings')).toContainText('A');
});

test('the tab bar stays on screen while the page scrolls', async ({ page }) => {
  await page.goto('/');
  const bar = page.getByTestId('tabbar');
  await expect(bar).toBeVisible();
  const vh = page.viewportSize()!.height;
  for (const y of [0, 400, 100000]) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(100);
    const box = (await bar.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(vh);
    expect(box.y + box.height).toBeGreaterThan(vh - 120);
  }
  await page.getByRole('link', { name: 'Rooms' }).click();
  await expect(page.getByRole('heading', { name: 'Play together, anywhere' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Rooms' })).toHaveAttribute('aria-current', 'page');
});

test('on desktop the header sticks to the top', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 640 } });
  const page = await ctx.newPage();
  await page.goto('/');
  await expect(page.getByTestId('tabbar')).toBeHidden();
  await page.waitForTimeout(700); // let the page-in animation finish
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeGreaterThan(740);
  await page.evaluate(() => window.scrollTo(0, 100000));
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
  const box = (await page.getByTestId('app-header').boundingBox())!;
  expect(Math.abs(box.y)).toBeLessThan(1);
  await expect(page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Games' })).toBeVisible();
});
