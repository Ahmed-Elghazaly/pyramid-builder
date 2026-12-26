import { expect, test, type Page } from '@playwright/test';

async function setValue(page: Page, id: string, value: number): Promise<void> {
  await page.locator(`#${id}`).evaluate((el, v) => {
    const input = el as HTMLInputElement;
    input.value = String(v);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
}

async function open(page: Page, level: string): Promise<void> {
  await page.goto(`/#${level}`);
  await expect(page.locator('#level-title')).toBeVisible();
}

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('loads cleanly, with nothing fetched from elsewhere', async ({ page }) => {
    const errors: string[] = [];
    const outside: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('request', (r) => {
      if (!r.url().startsWith('http://localhost:4173')) outside.push(r.url());
    });
    await open(page, 'breaking-ground');
    await expect(page).toHaveTitle(/Breaking ground/);
    await expect(page.locator('.level-chip')).toHaveCount(8);
    await expect(page.locator('#scene')).toHaveAttribute('aria-label', /haulers and a sledge/);
    for (const id of ['water-pourer', 'up-the-ramp', 'hatnub', 'herodotus-levers', 'granite-beam', 'sandbox']) {
      await page.goto(`/#${id}`);
      await page.locator('#run').click();
      await expect(page.locator('.result-card')).toBeVisible();
    }
    expect(errors).toEqual([]);
    expect(outside).toEqual([]);
  });

  test('level 1: too few haulers fail with the numbers, the best crew wins three stars, and it is remembered', async ({
    page,
  }) => {
    await open(page, 'breaking-ground');
    await setValue(page, 'crew', 40);
    await page.locator('#run').click();
    const card = page.locator('.result-card');
    await expect(card).toContainText('It won’t budge');
    await expect(card).toContainText('22.9 kN');
    await setValue(page, 'crew', 65);
    await page.locator('#run').click();
    await expect(card).toContainText('It’s there');
    await expect(card.locator('.stars')).toHaveAttribute('aria-label', '3 of 3 stars');
    await expect(page.locator('#chart-wrap')).toBeVisible();
    await page.reload();
    await expect(page.locator('.level-chip').first()).toHaveAttribute('aria-label', /3 of 3 stars/);
    await expect(page.locator('#total-stars')).toHaveText('3 / 21 ★');
  });

  test('level 2: water has a sweet spot', async ({ page }) => {
    await open(page, 'water-pourer');
    await setValue(page, 'crew', 26);
    await page.locator('#run').click();
    await expect(page.locator('.result-card')).toContainText('It won’t budge');
    await setValue(page, 'water', 4.5);
    await expect(page.locator('#facts')).toContainText('0.30 sliding');
    await page.locator('#run').click();
    await expect(page.locator('.result-card .stars')).toHaveAttribute('aria-label', '3 of 3 stars');
  });

  test('level 4: a ramp over the fill budget is not allowed', async ({ page }) => {
    await open(page, 'up-the-ramp');
    await setValue(page, 'ramp-length', 30);
    await expect(page.locator('#ramp-length-note')).toContainText('seked');
    await page.locator('#run').click();
    await expect(page.locator('.result-card')).toContainText('Not allowed');
    await expect(page.locator('.result-card')).toContainText('180 m³');
  });

  test('level 5: choosing where the crew walks', async ({ page }) => {
    await open(page, 'hatnub');
    await page.locator('label[for="crew-mode-redirect"]').click();
    await page.locator('#run').click();
    await expect(page.locator('.result-card')).toContainText('It won’t budge');
    await page.locator('label[for="crew-mode-stairs"]').click();
    await setValue(page, 'crew', 39);
    await page.locator('#run').click();
    await expect(page.locator('.result-card .stars')).toHaveAttribute('aria-label', '3 of 3 stars');
  });

  test('level 6: a lever that snaps, then one that works', async ({ page }) => {
    await open(page, 'herodotus-levers');
    await page.locator('#run').click();
    await expect(page.locator('.result-card')).toContainText('The lever snaps');
    for (const [id, v] of [
      ['levers', 3],
      ['lever-length', 3.5],
      ['load-arm', 0.45],
      ['men', 1],
      ['shim', 13],
    ] as const) {
      await setValue(page, id, v);
    }
    await page.locator('#run').click();
    await expect(page.locator('.result-card')).toContainText('16 strokes');
    await expect(page.locator('.result-card .stars')).toHaveAttribute('aria-label', '3 of 3 stars');
  });

  test('works from the keyboard: type a crew size and press Enter', async ({ page }) => {
    await open(page, 'breaking-ground');
    const box = page.locator('#crew-n');
    await box.fill('70');
    await box.press('Enter');
    await expect(page.locator('.result-card')).toContainText('It’s there');
    await expect(page.locator('#status')).toContainText('It’s there');
  });

  test('a hint appears after two failed tries', async ({ page }) => {
    await open(page, 'up-the-ramp');
    await setValue(page, 'ramp-length', 15);
    await page.locator('#run').click();
    await expect(page.locator('.hint')).toHaveCount(0);
    await page.locator('#run').click();
    await expect(page.locator('.hint')).toContainText('Hint');
  });

  test('help opens and closes', async ({ page }) => {
    await open(page, 'breaking-ground');
    await page.locator('#help-open').click();
    await expect(page.locator('#help')).toBeVisible();
    await page.locator('#help-close').click();
    await expect(page.locator('#help')).toBeHidden();
  });

  test('runs inside a sandboxed frame where storage is blocked', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.setContent(
      '<iframe id="f" sandbox="allow-scripts" src="http://localhost:4173/#breaking-ground" style="width:1200px;height:760px"></iframe>',
    );
    const frame = page.frameLocator('#f');
    await expect(frame.locator('#level-title')).toHaveText('Breaking ground');
    await frame.locator('#crew-n').fill('65');
    await frame.locator('#crew-n').press('Enter');
    await expect(frame.locator('.result-card')).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test('animates a haul and offers a replay', async ({ page }) => {
  await open(page, 'breaking-ground');
  await setValue(page, 'crew', 70);
  await page.locator('#run').click();
  await expect(page.locator('#result')).toContainText('Hauling');
  await expect(page.locator('.result-card')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('#replay')).toBeVisible();
  await page.locator('#replay').click();
  await expect(page.locator('#replay')).toBeHidden();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

  test('fits the screen and plays by touch', async ({ page }) => {
    await open(page, 'up-the-ramp');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    const canvas = await page.locator('#scene').boundingBox();
    expect(canvas!.width).toBeGreaterThan(350);
    expect(canvas!.height).toBeGreaterThan(200);
    await setValue(page, 'ramp-length', 20.5);
    await setValue(page, 'crew', 36);
    await page.locator('#run').tap();
    await expect(page.locator('.result-card .stars')).toHaveAttribute('aria-label', '3 of 3 stars');
  });
});
