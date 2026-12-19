import { expect, Page, test } from '@playwright/test';

/** Records every sample that starts: its length (tells tick from "Let's go") and how far ahead it was scheduled. */
async function spyOnAudio(page: Page, settings: object) {
  await page.addInitScript((s) => {
    localStorage.setItem('gamehub.settings.v1', JSON.stringify(s));
    const w = window as unknown as { __played: { dur: number; inMs: number }[] };
    w.__played = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (when = 0, ...rest: number[]) {
      const dur = this.buffer?.duration ?? 0;
      if (dur > 0.01) w.__played.push({ dur: Math.round(dur * 1000), inMs: Math.round((when - this.context.currentTime) * 1000) });
      return start.call(this, when, ...rest);
    };
  }, settings);
}
const played = (page: Page) => page.evaluate(() => (window as unknown as { __played: { dur: number; inMs: number }[] }).__played);
const TICK = 518;
const LETSGO = 1434;

test('sound files are served trimmed', async ({ request }) => {
  for (const [f, min, max] of [['tick', 40000, 50000], ['letsgo', 120000, 130000]] as const) {
    const res = await request.get(`/sounds/${f}.wav`);
    expect(res.status()).toBe(200);
    const len = (await res.body()).length;
    expect(len).toBeGreaterThan(min);
    expect(len).toBeLessThan(max);
  }
});

test('Connect Four: "Let\'s go" at the start, a tick on every disc timed to the landing', async ({ page }) => {
  await spyOnAudio(page, { name: 'Sam', haptics: false, sounds: true, motion: 'full' });
  await page.goto('/#/game/connect-four');
  await page.waitForTimeout(500); // samples decode in the background
  await page.getByTestId('start-local').click();
  await expect.poll(() => played(page)).toEqual([{ dur: LETSGO, inMs: 0 }]);

  await page.waitForTimeout(1700); // the start-of-game title card
  await page.getByTestId('c4-col-3').click();
  await expect.poll(async () => (await played(page)).length).toBe(2);
  const tick = (await played(page))[1];
  expect(tick.dur).toBe(TICK);
  // Disc lands 415 ms after the tap, the tick's main click is 142 ms into the file: start ≈ 273 ms after the tap.
  expect(tick.inMs).toBeGreaterThan(240);
  expect(tick.inMs).toBeLessThan(290);

  for (const c of [4, 3, 4, 3, 4]) await page.getByTestId(`c4-col-${c}`).click();
  await page.getByTestId('c4-col-3').click(); // four in a column for red
  await expect(page.getByTestId('c4-status')).toHaveText('Sam wins!');
  await expect.poll(async () => (await played(page)).filter((p) => p.dur === TICK).length).toBe(7);
  await page.getByTestId('rematch').click();
  await expect.poll(async () => (await played(page)).filter((p) => p.dur === LETSGO).length).toBe(2);

  // Reopening a game in progress does not say "Let's go" again.
  await page.getByTestId('c4-col-0').click();
  await page.reload();
  await page.waitForTimeout(600);
  await expect(page.getByTestId('c4-status')).toBeVisible();
  expect((await played(page)).filter((p) => p.dur === LETSGO)).toHaveLength(0);
});

test('with reduced motion the tick plays immediately, and the Sounds switch silences everything', async ({ page }) => {
  await spyOnAudio(page, { name: 'Sam', haptics: false, sounds: true, motion: 'reduced' });
  await page.goto('/#/game/connect-four');
  await page.waitForTimeout(500);
  await page.getByTestId('start-local').click();
  await page.getByTestId('c4-col-2').click();
  await expect.poll(async () => (await played(page)).find((p) => p.dur === TICK)?.inMs).toBe(0);

  await page.goto('/#/settings');
  await page.getByRole('switch', { name: 'Sounds' }).click();
  await page.goto('/#/game/connect-four');
  await page.getByTestId('start-local').click();
  const before = (await played(page)).length;
  await page.getByTestId('c4-col-2').click();
  await page.waitForTimeout(600);
  expect((await played(page)).length).toBe(before);
});
