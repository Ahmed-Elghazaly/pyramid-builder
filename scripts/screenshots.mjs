// Takes the README screenshots from a running `vite preview` (port 4173).
// Usage: node scripts/screenshots.mjs [chromium path]
import { chromium } from '@playwright/test';

const executablePath = process.argv[2] || process.env.CHROMIUM_PATH || undefined;
const base = 'http://localhost:4173/';
const browser = await chromium.launch({ executablePath, args: ['--no-sandbox'] });

async function shot(
  name,
  { level, values = [], clicks = [], run = false, wait = 0, viewport = { width: 1280, height: 800 }, before },
) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  await page.goto(`${base}#${level}`);
  await page.waitForSelector('#level-title');
  if (before) await before(page);
  for (const c of clicks) await page.click(`label[for="${c}"]`);
  for (const [id, v] of values) {
    await page.evaluate(
      ([i, x]) => {
        const e = document.getElementById(i);
        e.value = String(x);
        e.dispatchEvent(new Event('input', { bubbles: true }));
      },
      [id, v],
    );
  }
  if (run) {
    await page.click('#run');
    if (wait) await page.waitForTimeout(wait);
    else await page.waitForSelector('.result-card', { timeout: 60000 });
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `docs/images/${name}.jpg`, type: 'jpeg', quality: 86 });
  await page.close();
}

await shot('hero', {
  level: 'up-the-ramp',
  values: [
    ['ramp-length', 20.5],
    ['crew', 36],
  ],
  run: true,
  wait: 2600,
});
await shot('water', {
  level: 'water-pourer',
  values: [
    ['crew', 26],
    ['water', 4.5],
  ],
  run: true,
});
await shot('hatnub', { level: 'hatnub', clicks: ['crew-mode-stairs'], values: [['crew', 39]], run: true, wait: 6000 });
await shot('levers', {
  level: 'herodotus-levers',
  values: [
    ['levers', 3],
    ['lever-length', 3.5],
    ['load-arm', 0.45],
    ['men', 1],
    ['shim', 13],
  ],
  run: true,
  wait: 3300,
});
await shot('granite', {
  level: 'granite-beam',
  clicks: ['surface-timberWet', 'crew-mode-stairs'],
  values: [
    ['ramp-length', 100],
    ['crew', 256],
  ],
  run: true,
  wait: 4000,
});
await shot('stuck', { level: 'breaking-ground', values: [['crew', 50]], run: true });
await shot('phone', {
  level: 'hatnub',
  clicks: ['crew-mode-stairs'],
  values: [['crew', 39]],
  run: true,
  wait: 5000,
  viewport: { width: 390, height: 844 },
});
await browser.close();
