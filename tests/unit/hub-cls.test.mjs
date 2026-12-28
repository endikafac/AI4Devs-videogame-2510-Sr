// The hub fills title, "today" and profile from index.init.js; hiding it until the first render keeps the filters from shifting (CLS).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '../..');
const read = f => readFileSync(path.join(root, f), 'utf8');

test('should_hide_the_hub_until_ready_and_show_it_by_itself_when_scripts_fail', () => {
  const css = read('styles.css');
  assert.match(css, /main\.hub:not\(\[data-ready\]\),main\.hub:not\(\[data-ready\]\) ~ \.hub-footer\s*\{[^}]*visibility:\s*hidden/);
  assert.match(css, /animation:\s*hub-failsafe\s+0s\s+linear\s+3s\s+forwards/);
  assert.match(css, /@keyframes hub-failsafe\s*\{\s*to\s*\{\s*visibility:\s*visible/);
});
test('should_mark_the_hub_ready_after_the_first_render', () => {
  const js = read('index.init.js'), i = js.lastIndexOf('renderAll();');
  assert.ok(i > 0 && js.indexOf("dataset.ready = '1'", i) > i, 'data-ready is set after the last renderAll()');
  assert.match(read('index.html'), /<main id="main-content" class="hub"/);
});
