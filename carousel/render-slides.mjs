import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const html = pathToFileURL(path.join(dir, 'slides.html')).href;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 1400 }, deviceScaleFactor: 1 });
await page.goto(html, { waitUntil: 'networkidle' });

for (let i = 1; i <= 7; i++) {
  const el = page.locator(`#slide-${i}`);
  await el.screenshot({
    path: path.join(dir, `slide-${i}.png`),
    type: 'png',
  });
  console.log(`wrote slide-${i}.png`);
}

await browser.close();
