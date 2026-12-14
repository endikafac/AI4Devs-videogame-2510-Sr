import fs from 'node:fs';
import path from 'node:path';
import { test as base, expect } from '@playwright/test';

export { expect };
export const ROOT = path.resolve(import.meta.dirname, '../..');

// Console noise that is not a defect of the app: the sandbox has no Firebase, no analytics backend and no favicon.
const IGNORE = /favicon|Missing or insufficient permissions|unauthorized-domain|net::ERR|Failed to load resource|firestore\.googleapis|identitytoolkit|WebChannel|gstatic|firebase/i;

export const VIEWPORTS = [
  { name: 'mobile', width: 320, height: 640 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1280, height: 800 },
];

/** Folders that hold a game, discovered from disk so a new game is never forgotten. */
export function gameDirs() {
  return fs.readdirSync(ROOT, { withFileTypes: true })
    .filter(d => d.isDirectory() && /-(EFC|EHS|CSM)$/.test(d.name) && fs.existsSync(path.join(ROOT, d.name, 'index.html')))
    .map(d => d.name).sort();
}

/**
 * `page` with Firebase blocked (anonymous play needs no backend), Do Not Track on (no analytics) and a
 * list of console errors / uncaught exceptions in `page.errors`.
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.errors = errors;
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error' && !IGNORE.test(m.text())) errors.push(m.text()); });
    await page.route('https://www.gstatic.com/**', r => r.abort());
    await page.route('https://apis.google.com/**', r => r.abort());
    await page.addInitScript(() => Object.defineProperty(navigator, 'doNotTrack', { get: () => '1' }));
    await use(page);
  },
});

/** Opens a path and waits until the platform header is injected (when the page has one). */
export async function open(page, url, { header = true } = {}) {
  await page.goto('/' + url.replace(/^\//, ''), { waitUntil: 'load' });
  if (header) await page.locator('#platform-header').waitFor({ state: 'attached', timeout: 10_000 });
}

export const hScroll = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
