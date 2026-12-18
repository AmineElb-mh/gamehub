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
  await expect(page.getByRole('button', { name: 'On this device' })).toHaveAttribute('aria-pressed', 'true');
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
  await page.getByRole('button', { name: '1 min' }).click();
  await page.getByRole('button', { name: 'Food' }).click();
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
