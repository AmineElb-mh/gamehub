import { Browser, expect, Page, test } from '@playwright/test';

async function player(browser: Browser, name: string): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.addInitScript((n) => localStorage.setItem('gamehub.settings.v1', JSON.stringify({ name: n, haptics: false, sounds: false, motion: 'reduced' })), name);
  return page;
}

async function host(page: Page, game: string) {
  await page.goto(`/#/game/${game}`);
  await page.getByRole('button', { name: 'Online' }).click();
  await page.getByTestId('create-room').click();
  const code = (await page.getByTestId('room-code').innerText()).replace('-', '');
  expect(code).toMatch(/^[A-Z0-9]{6}$/);
  return code;
}

async function join(page: Page, code: string) {
  await page.goto(`/#/join/${code}`);
  await page.getByTestId('join-room').click();
  await expect(page.getByTestId('members')).toBeVisible();
}

test('Connect Four online: two phones, host enforces turns, both see the win', async ({ browser }) => {
  const a = await player(browser, 'Amine');
  const b = await player(browser, 'Lea');
  const code = await host(a, 'connect-four');
  await expect(a.getByTestId('start-online')).toHaveText(/Waiting for 1 more player/);
  await join(b, code);
  await expect(a.getByTestId('members')).toContainText('Lea');
  await expect(b.getByTestId('members')).toContainText('Amine');
  await a.getByTestId('start-online').click();

  await expect(a.getByTestId('c4-status')).toHaveText('Your turn');
  await expect(b.getByTestId('c4-status')).toHaveText('Amine’s turn');
  await expect(b.getByTestId('c4-col-0')).toBeDisabled();
  for (let i = 0; i < 3; i++) {
    await a.getByTestId('c4-col-0').click();
    await expect(b.getByTestId('c4-status')).toHaveText('Your turn');
    await b.getByTestId('c4-col-1').click();
    await expect(a.getByTestId('c4-status')).toHaveText('Your turn');
  }
  await a.getByTestId('c4-col-0').click();
  await expect(a.getByTestId('c4-status')).toHaveText('You win!');
  await expect(b.getByTestId('c4-status')).toHaveText('Amine wins');
  await b.getByTestId('rematch').click();
  await expect(b.getByTestId('c4-status')).toHaveText('Your turn');
  await expect(a.getByTestId('c4-status')).toHaveText('Lea’s turn');

  // Host closes the room: the guest is told.
  await a.getByRole('button', { name: 'Leave game' }).click();
  await a.getByRole('button', { name: 'Leave', exact: true }).click();
  await expect(b.getByText('The host closed the room.')).toBeVisible();
});

test('Checkers online: the guest sees the board from their side', async ({ browser }) => {
  const a = await player(browser, 'Amine');
  const b = await player(browser, 'Noah');
  const code = await host(a, 'checkers');
  await join(b, code);
  await a.getByTestId('start-online').click();
  await expect(a.getByTestId('ck-hint')).toContainText('Your turn');
  await a.getByTestId('sq-5-2').click();
  await a.getByTestId('sq-4-3').click();
  await expect(b.getByTestId('ck-hint')).toContainText('Your turn');
  // Guest's own (ivory) pieces are drawn at the bottom: the first square row on screen is board row 7.
  const firstSquare = b.locator('.ck-sq').first();
  await expect(firstSquare).toHaveAttribute('data-testid', 'sq-7-7');
  await b.getByTestId('sq-2-5').click();
  await b.getByTestId('sq-3-4').click();
  await expect(a.getByTestId('ck-hint')).toContainText('capture');
});

test('Imposter online: four phones, private roles, secret votes, reveal', async ({ browser }) => {
  const names = ['Amine', 'Maya', 'Lea', 'Noah'];
  const pages = await Promise.all(names.map((n) => player(browser, n)));
  const code = await host(pages[0], 'imposter');
  for (const p of pages.slice(1)) await join(p, code);
  await expect(pages[0].getByTestId('members').locator('li')).toHaveCount(4);
  await pages[0].getByRole('button', { name: 'Animals' }).click();
  await pages[0].getByTestId('start-online').click();

  const roles: string[] = [];
  for (const p of pages) {
    await p.getByTestId('reveal').click();
    roles.push(await p.getByTestId('role').innerText());
    await p.getByTestId('ready').click();
  }
  const impIdx = roles.findIndex((r) => r.includes('Imposter'));
  expect(impIdx).toBeGreaterThanOrEqual(0);
  expect(roles.filter((r) => r.includes('Imposter'))).toHaveLength(1);
  const words = new Set(roles.filter((_, i) => i !== impIdx).map((r) => r.split('\n')[1]));
  expect(words.size).toBe(1);

  for (const p of pages) await expect(p.getByTestId('timer')).toBeVisible();
  await pages[2].getByTestId('vote-now').click();
  for (const [i, p] of pages.entries()) {
    const target = i === impIdx ? names[(impIdx + 1) % 4] : names[impIdx];
    await p.getByTestId('vote-list').getByRole('radio', { name: new RegExp(target) }).click();
    await p.getByTestId('lock-vote').click();
  }
  for (const p of pages) await expect(p.getByTestId('imposter-name')).toHaveText(names[impIdx]);
  await expect(pages[1].getByText('Caught! The crew wins this round.')).toBeVisible();
  await expect(pages[1].getByText('Waiting for the host to start the next round…')).toBeVisible();
  await pages[0].getByTestId('next-round').click();
  for (const p of pages) await expect(p.getByTestId('reveal')).toBeVisible();
});

test('lobby: kicking a player and a wrong code', async ({ browser }) => {
  const a = await player(browser, 'Amine');
  const b = await player(browser, 'Maya');
  const code = await host(a, 'imposter');
  await join(b, code);
  await a.getByRole('button', { name: 'Remove Maya' }).click();
  await expect(b.getByText('The host removed you from this room.')).toBeVisible();
  await expect(a.getByTestId('members').locator('li.person:not([style*="dashed"])')).toHaveCount(1);

  const c = await player(browser, 'Lea');
  await c.goto('/#/rooms');
  await c.getByLabel('Room code').fill('ZZZZZZ');
  await c.getByTestId('rooms-join').click();
  await expect(c.getByRole('alert')).toContainText('No room with that code');
});

test('a guest who reloads mid-game gets their seat back', async ({ browser }) => {
  const a = await player(browser, 'Amine');
  const b = await player(browser, 'Lea');
  const code = await host(a, 'connect-four');
  await join(b, code);
  await a.getByTestId('start-online').click();
  await a.getByTestId('c4-col-3').click();
  await expect(b.getByTestId('c4-status')).toHaveText('Your turn');
  await b.reload();
  await b.getByTestId('join-room').click();
  await expect(b.getByTestId('c4-status')).toHaveText('Your turn');
  await b.getByTestId('c4-col-3').click();
  await expect(a.getByTestId('c4-status')).toHaveText('Your turn');
  await expect(a.locator('.c4-disc')).toHaveCount(2);
});
