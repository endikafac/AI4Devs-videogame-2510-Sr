// Converts PNG files to WebP next to the originals using the headless Chromium that Playwright
// already ships in tests/node_modules (canvas.toBlob), so no new dependency is installed.
// Usage: node scripts/png-to-webp.mjs <dir> [quality 0-1, default 0.82]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(path.resolve(import.meta.dirname, '../tests/package.json'));
const { chromium } = require('@playwright/test');

const dir = path.resolve(process.argv[2] || '.');
const quality = Number(process.argv[3]) || 0.82;
const files = fs.readdirSync(dir).filter(f => f.toLowerCase().endsWith('.png'));
const browser = await chromium.launch();
const page = await browser.newPage();
for (const f of files) {
  const b64 = fs.readFileSync(path.join(dir, f)).toString('base64');
  const out = await page.evaluate(async ({ b64, quality }) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b64;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    c.getContext('2d').drawImage(img, 0, 0);
    const blob = await new Promise(r => c.toBlob(r, 'image/webp', quality));
    const buf = new Uint8Array(await blob.arrayBuffer());
    let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return { data: btoa(s), w: c.width, h: c.height };
  }, { b64, quality });
  const target = path.join(dir, f.replace(/\.png$/i, '.webp'));
  fs.writeFileSync(target, Buffer.from(out.data, 'base64'));
  console.log(f, out.w + 'x' + out.h, fs.statSync(path.join(dir, f)).size, '->', fs.statSync(target).size);
}
await browser.close();
