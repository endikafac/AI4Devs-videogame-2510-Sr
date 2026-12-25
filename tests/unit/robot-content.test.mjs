import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '../..');
const E = require(path.join(root, 'robot-EFC/engine.js'));
const DATA = require(path.join(root, 'robot-EFC/data.js'));
const Rnd = require(path.join(root, 'platform/kit/random.js'));

// Content proofs: every shipped and generated level is solved by the solver (slow, kept apart from the engine unit tests).

const SHIPPED = DATA.LEVELS.map(d => E.parseLevel(d));
const byBand = b => SHIPPED.filter(l => l.band === b);

test('should_ship_about_fifty_levels_in_four_bands', () => {
  assert.ok(SHIPPED.length >= 50, 'levels: ' + SHIPPED.length);
  for (const b of E.BANDS) assert.ok(byBand(b).length >= 12, b);
  assert.deepEqual(E.BANDS, ['b56', 'b78', 'b910', 'b1112']);
  assert.equal(new Set(SHIPPED.map(l => l.id)).size, SHIPPED.length);
  assert.equal(new Set(SHIPPED.map(E.levelKey)).size, SHIPPED.length);
  for (const l of SHIPPED) assert.match(l.id, /^b(56|78|910|1112)-\d\d$/);
});

for (const l of SHIPPED) {
  test(`should_solve_shipped_level_${l.id}_within_budget_and_in_the_band_size`, () => {
    const s = E.solve(l, { maxNodes: 2000000 });
    assert.equal(s.status, 'solved', l.id);
    assert.equal(s.min, l.min, 'stored min of ' + l.id);
    assert.ok(l.min >= 1 && l.min <= l.budget && l.budget <= E.BAND_CAP[l.band], `${l.id}: ${l.min} <= ${l.budget} <= ${E.BAND_CAP[l.band]}`);
    assert.ok(l.w <= 9 && l.h <= 9);
    assert.equal(E.run(l, s.program).status, 'won', l.id);
    assert.equal(E.run(l, l.sol).status, 'won', 'stored hint program of ' + l.id);
    assert.equal(E.cost(l.sol), l.min);
    assert.ok(E.validate(l, l.sol).ok);
    assert.deepEqual(E.validate(l, s.program), { ok: true, errors: [], cost: l.min });
    // the minimal program really needs the concept the level teaches
    const text = JSON.stringify(s.program);
    if (l.concept === 'repeat') assert.ok(text.includes('"repeat"'), l.id + ' needs repeat');
    if (l.concept === 'if') assert.ok(text.includes('"if"'), l.id + ' needs if');
    if (l.concept === 'fn') assert.ok(s.program.fn.length > 0, l.id + ' needs a function');
    if (l.concept === 'while') assert.ok(E.usesBlock(s.program, 'while'), l.id + ' needs while');
    if (l.concept === 'sense') assert.ok(E.usesBlock(s.program, 'if'), l.id + ' needs the wall test');
    if (l.concept === 'nest') assert.ok(/"repeat"[^]*"repeat"/.test(text), l.id + ' needs nested repeat');
    assert.equal(E.run(l, { main: [] }).status, 'lost');
    assert.ok(l.start.x !== l.goal.x || l.start.y !== l.goal.y);
  });
}

test('should_only_offer_blocks_each_band_teaches', () => {
  for (const l of byBand('b56')) assert.deepEqual(l.allow.blocks, ['fwd', 'left', 'right']);
  for (const l of byBand('b78')) assert.ok(!l.allow.blocks.includes('if') && !l.allow.blocks.includes('call'));
  for (const l of byBand('b910')) assert.ok(!l.allow.blocks.includes('while'));
  for (const l of SHIPPED.filter(x => x.concept === 'if')) assert.ok(l.allow.colors.length > 0);
});


for (const band of E.BANDS) {
  test(`should_generate_endless_levels_for_${band}_that_the_solver_proves`, () => {
    const rnd = Rnd.seeded(1234);
    const seen = new Set();
    let made = 0;
    const N = band === 'b1112' ? 6 : 30;
    for (let i = 0; i < N; i++) {
      const l = E.generate(band, rnd, { id: 'g' + i, seen });
      if (!l) continue;
      made++;
      seen.add(E.levelKey(l));
      assert.equal(l.band, band); assert.equal(l.id, 'g' + i);
      assert.ok(l.w <= E.BAND_GRID[band] && l.h <= E.BAND_GRID[band], `${l.w}x${l.h}`);
      assert.ok(l.min >= 3 && l.min <= E.BAND_CAP[band]);
      assert.ok(l.budget >= l.min && l.budget <= E.BAND_CAP[band]);
      const s = E.solve(l, { maxNodes: 400000 });
      assert.equal(s.status, 'solved'); assert.equal(s.min, l.min);
      assert.equal(E.run(l, s.program).status, 'won');
      assert.equal(E.run(l, l.sol).status, 'won'); assert.equal(E.cost(l.sol), l.min);
      assert.ok(E.validate(l, s.program).ok);
      if (band === 'b1112') assert.ok(E.usesBlock(l.sol, 'while'));
    }
    assert.ok(made >= N - 5 + (band === 'b1112' ? 1 : 0), `${band} made ${made}/${N}`);
  });
}

