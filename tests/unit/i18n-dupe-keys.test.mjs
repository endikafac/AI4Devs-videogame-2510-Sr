import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as espree from 'espree';

const root = path.resolve(import.meta.dirname, '../..');
const files = fs.readdirSync(root, { withFileTypes: true })
  .filter(d => d.isDirectory() && fs.existsSync(path.join(root, d.name, 'i18n.js')))
  .map(d => path.join(d.name, 'i18n.js'));

/** Returns "file:line key" for every object literal that repeats a key. */
function dupes(code) {
  const ast = espree.parse(code, { ecmaVersion: 'latest', loc: true });
  const found = [];
  (function walk(node) {
    if (!node || typeof node.type !== 'string') return;
    if (node.type === 'ObjectExpression') {
      const seen = new Set();
      for (const p of node.properties) {
        if (p.type !== 'Property' || p.computed) continue;
        const k = p.key.type === 'Identifier' ? p.key.name : String(p.key.value);
        if (seen.has(k)) found.push(`line ${p.loc.start.line} key ${k}`);
        seen.add(k);
      }
    }
    for (const v of Object.values(node)) {
      if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') walk(v);
    }
  })(ast);
  return found;
}

test('should_find_i18n_files_when_scanning_game_folders', () => {
  assert.ok(files.length >= 1);
});

for (const f of files) {
  test(`should_have_no_duplicate_keys_when_loading_${f.replace(/[\\/.-]/g, '_')}`, () => {
    assert.deepEqual(dupes(fs.readFileSync(path.join(root, f), 'utf8')), []);
  });
}

test('should_detect_duplicates_when_a_key_repeats', () => {
  assert.equal(dupes('const a = { x: 1, y: { z: 1, z: 2 }, x: 3 };').length, 2);
});
