import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '../..');
const E = require(path.join(root, 'arkanoid-CSM/engine.js'));
const I = require(path.join(root, 'arkanoid-CSM/i18n.js'));
const R = require(path.join(root, 'platform/kit/random.js'));
const FAST = !!globalThis.__stryker__;
if (FAST) test.afterEach(t => { if (!t.passed) process.exit(1); });
const SEEDS = Array.from({ length: FAST ? 4 : 25 }, (_, i) => i * 13 + 1);
const LONG_DASH = /[\u2014\u2013]/;

/** Plays `seconds` with a paddle that follows the first ball. */
function play(g, seconds, follow = true) {
  for (let i = 0; i < seconds * 60 && g.phase !== 'over'; i++) {
    if (follow && g.balls.length) g.dragTo(g.balls[0].x + 30 * Math.sin(i / 9));
    g.update(1 / 60);
  }
}
const bricksOf = g => g.bricks.filter(b => !b.dead);
/** Puts the ball just under a brick, going up, and runs one step. */
function shoot(g, br) {
  const b = g.balls[0]; b.x = br.x + br.w / 2; b.y = br.y + br.h + E.BALL_R - 1; b.vx = 0; b.vy = -300;
  const hidden = g.bricks.filter(o => o !== br && !o.dead && Math.abs(o.x + o.w / 2 - b.x) < o.w / 2 + 24 && Math.abs(o.y + o.h / 2 - b.y) < o.h / 2 + 24);
  hidden.forEach(o => { o.dead = true; });
  g.step(E.STEP);
  hidden.forEach(o => { o.dead = false; });
}
const SUPS = { '\u2070': 0, '\u00b9': 1, '\u00b2': 2, '\u00b3': 3, '\u2074': 4, '\u2075': 5, '\u2076': 6, '\u2077': 7, '\u2078': 8, '\u2079': 9 };

// ---- independent reading of a brick label: its value as a number ----
function labelValue(label) {
  if (/^\u25cf+$/.test(label)) return label.length;
  let m;
  if ((m = /^(\d+)\/(\d+)$/.exec(label))) return Number(m[1]) / Number(m[2]);
  if ((m = /^(\d+)%$/.exec(label))) return Number(m[1]) / 100;
  if ((m = /^(\d+)[,.](\d+)$/.exec(label))) return Number(m[1] + '.' + m[2]);
  if ((m = /^(\d+)\u00d7(\d+)$/.exec(label))) return Number(m[1]) * Number(m[2]);
  if ((m = /^(\d+)([\u2070\u00b9\u00b2\u00b3\u2074-\u2079]+)$/.exec(label))) return Math.pow(Number(m[1]), Number([...m[2]].map(c => SUPS[c]).join('')));
  if (/^\d+$/.test(label)) return Number(label);
  throw new Error('unreadable label ' + label);
}
const isPrimeT = n => n > 1 && Array.from({ length: Math.max(0, Math.floor(Math.sqrt(n)) - 1) }, (_, i) => i + 2).every(d => n % d);
/** What a child would decide from the rule and the value alone. */
function oracle(rule, v) {
  const eq = (a, b) => Math.abs(a - b) < 1e-9, tv = rule.p / rule.q;
  switch (rule.kind) {
    case 'even': return Number.isInteger(v) && v % 2 === 0;
    case 'odd': return Number.isInteger(v) && v % 2 !== 0;
    case 'multiple': return Number.isInteger(v) && v % rule.n === 0;
    case 'equal': return eq(v, tv);
    case 'greater': return v > tv + 1e-9;
    case 'less': return v < tv - 1e-9;
    case 'square': return Number.isInteger(v) && Number.isInteger(Math.sqrt(v));
    case 'prime': return Number.isInteger(v) && isPrimeT(v);
    case 'power2': return Number.isInteger(v) && v >= 2 && Number.isInteger(Math.log2(v));
    default: throw new Error('rule ' + rule.kind);
  }
}

// ---- levels ----
test('UC-GH-634 the 15 hand designed levels are well formed, clearable and grow in complexity', () => {
  assert.equal(E.LEVELS.length, 15);
  E.LEVELS.forEach((rows, i) => {
    assert.ok(rows.length >= 3 && rows.length <= 10, 'rows of level ' + (i + 1));
    for (const r of rows) assert.match(r, /^[.123X]{10}$/);
    assert.ok(E.isClearable(rows), 'level ' + (i + 1) + ' clearable');
    assert.ok(E.countBreakable(rows) >= 20);
  });
  assert.ok(!E.LEVELS[0].join('').includes('X'));
  assert.ok(E.LEVELS.slice(4).some(r => r.join('').includes('X')), 'steel bricks appear');
  assert.ok(E.LEVELS.some(r => r.join('').includes('3')), 'three-hit bricks appear');
  const hp = rows => rows.join('').split('').reduce((s, c) => s + (/\d/.test(c) ? Number(c) : 0), 0);
  assert.ok(hp(E.LEVELS[14]) > hp(E.LEVELS[0]) * 2);
});
test('UC-GH-634 floodClearable rejects a brick sealed in by indestructible bricks', () => {
  assert.equal(E.isClearable(['XXXXXXXXXX', 'X1XXXXXXXX', 'XXXXXXXXXX']), false);
  assert.equal(E.isClearable(['XXX.......', 'X1X.......']), true, 'the last row touches the free space');
  assert.equal(E.isClearable(['XXX.......', 'X1X.......', 'X.X.......']), true);
  assert.equal(E.isClearable(['XXXXXXXXXX', '1111111111']), true);
  assert.equal(E.isClearable(['1111111111', 'XXXXXXXXXX']), false);
  assert.equal(E.floodClearable([]), true);
});
test('UC-GH-634 generated levels are always clearable, mirrored and deterministic by seed', () => {
  for (const seed of SEEDS) for (const d of [0, 0.3, 0.7, 1]) {
    const a = E.genLevel(R.seeded(seed), d);
    assert.ok(E.isClearable(a));
    assert.ok(E.countBreakable(a) >= 14);
    for (const r of a) assert.equal(r, r.slice(0, 5) + r.slice(0, 5).split('').reverse().join(''));
  }
  assert.deepEqual(E.genLevel(R.seeded(5), 0.5), E.genLevel(R.seeded(5), 0.5));
  assert.notDeepEqual(E.genLevel(R.seeded(5), 0.5), E.genLevel(R.seeded(6), 0.5));
  assert.ok(E.isClearable(E.genLevel(R.seeded(1))), 'difficulty defaults to 0');
  assert.deepEqual(E.classicRows(3, R.seeded(1)), E.LEVELS[2]);
  assert.ok(E.isClearable(E.classicRows(40, R.seeded(1))));
});
test('UC-GH-634 a generator that can never satisfy its rules falls back to a designed level', () => {
  assert.deepEqual(E.genLevel(() => 0.999, 1), E.LEVELS[2]);
});

// ---- physics ----
test('UC-GH-632 the ball never crosses a wall of bricks, at any speed and angle', () => {
  for (const base of [330, 900, 2400]) for (const seed of SEEDS) {
    const g = E.createGame({ seed, baseSpeed: base });
    g._loadRows(['XXXXXXXXXX']);
    const wallBottom = E.TOP + E.CELL_H, rng = R.seeded(seed);
    const b = g.balls[0]; g.launch();
    const a = (rng() - 0.5) * 2.4, sp = g.speedNow();
    b.x = 40 + rng() * 400; b.y = 300; b.vx = Math.sin(a) * sp; b.vy = -Math.cos(a) * sp;
    g.dragTo(b.x);
    for (let i = 0; i < 1200 && g.phase === 'playing'; i++) {
      g.step(E.STEP);
      for (const ball of g.balls) assert.ok(!(ball.x > E.LEFT + 1 && ball.x < E.W - E.LEFT - 1 && ball.y > E.TOP + 1 && ball.y < wallBottom - 1), 'ball inside the wall');
      if (g.balls[0]) g.dragTo(g.balls[0].x);
    }
  }
});
test('UC-GH-632 the paddle reflects by hit position and the ball keeps a vertical component', () => {
  const g = E.createGame({ seed: 1 });
  g._loadRows(['XXXXXXXXXX']);
  g.launch();
  const p = g.paddle, hit = off => {
    const b = g.balls[0]; b.x = p.x + p.w / 2 + off; b.y = E.PADDLE_Y - E.BALL_R - 2; b.vx = 0; b.vy = 300;
    g.step(E.STEP); g.step(E.STEP); return g.balls[0];
  };
  const mid = hit(0); const mvx = mid.vx, mvy = mid.vy;
  const right = hit(p.w / 2 - 2); const rvx = right.vx, rvy = right.vy;
  const left = hit(-p.w / 2 + 2);
  assert.ok(mvy < 0 && Math.abs(mvx) < 5);
  assert.ok(rvx > 100 && rvy < 0);
  assert.ok(left.vx < -100 && left.vy < 0);
  assert.ok(Math.abs(mvy) > 0.2 * g.speedNow());
  assert.ok(g.drain().some(e => e.t === 'paddle'));
});
test('UC-GH-632 speed rises with the level and the rally, falls with slow, scales with the age', () => {
  const g = E.createGame({ seed: 1 }), s0 = g.speedNow();
  g.level = 8; assert.ok(g.speedNow() > s0);
  g.level = 1; g.hitsSinceServe = 40; assert.ok(g.speedNow() > s0);
  g.hitsSinceServe = 0; g.timers.slow = 5; assert.ok(g.speedNow() < s0);
  assert.ok(E.createGame({ band: 'b56' }).speedNow() < E.createGame({ band: 'adult' }).speedNow());
  g.timers.slow = 0; g.level = 99; assert.ok(g.speedNow() <= E.MAX_SPEED * 1.3);
});
test('UC-GH-648 the same seed and the same inputs give the same game; another seed differs', () => {
  const run = seed => { const g = E.createGame({ seed }); g.launch(); play(g, 20); return JSON.stringify([g.snapshot(), g.balls.map(b => [b.x, b.y])]); };
  assert.equal(run(9), run(9));
  assert.notEqual(run(9), run(10));
});
test('UC-GH-631 the paddle follows keys and drags and stays on the board', () => {
  const g = E.createGame({ seed: 1 });
  g.setDir(-1); for (let i = 0; i < 400; i++) g.step(E.STEP);
  assert.equal(g.paddle.x, 0);
  g.setDir(1); for (let i = 0; i < 800; i++) g.step(E.STEP);
  assert.equal(g.paddle.x, E.W - g.paddle.w);
  g.setDir(0); g.dragTo(240); for (let i = 0; i < 60; i++) g.step(E.STEP);
  assert.ok(Math.abs(g.paddle.x + g.paddle.w / 2 - 240) < 1);
  g.dragBy(-100); for (let i = 0; i < 60; i++) g.step(E.STEP);
  assert.ok(Math.abs(g.paddle.x + g.paddle.w / 2 - 140) < 1);
  g.dragBy(-9999); for (let i = 0; i < 60; i++) g.step(E.STEP);
  assert.equal(g.paddle.x, 0);
  g.setDir(0.5); assert.equal(g.paddle.dir, 1);
  g.setDir(-3); assert.equal(g.paddle.dir, -1);
  g.setDir(0);
});
test('UC-GH-630 a new game waits on the paddle; launch starts it once; pause stops the clock', () => {
  const g = E.createGame({ seed: 3 });
  assert.equal(g.phase, 'ready'); assert.ok(g.balls[0].stuck);
  g.paddle.x = 100; g.step(E.STEP); assert.ok(Math.abs(g.balls[0].x - (g.paddle.x + g.paddle.w / 2)) < 1e-6);
  g.pause(); assert.equal(g.launch(), false); g.resume();
  assert.equal(g.launch(), true); assert.equal(g.phase, 'playing'); assert.ok(g.balls[0].vy < 0);
  assert.equal(g.launch(), false, 'nothing to release or fire');
  g.pause(); const y = g.balls[0].y; g.update(0.05); assert.equal(g.balls[0].y, y);
  g.resume(); g.update(0.05); assert.notEqual(g.balls[0].y, y);
  assert.ok(g.drain().some(e => e.t === 'launch'));
  assert.deepEqual(g.drain(), []);
});
test('UC-GH-630 defaults: unknown mode and band fall back, level at least 1', () => {
  const g = E.createGame({ mode: 'zzz', band: 'zzz', seed: NaN, level: -3 });
  assert.equal(g.mode, 'classic'); assert.equal(g.band, 'b78'); assert.equal(g.level, 1);
  assert.equal(E.createGame().mode, 'classic');
});

// ---- lives, score, levels ----
test('UC-GH-633 losing every ball costs a life and serves again; the last life ends the game', () => {
  const g = E.createGame({ seed: 4 });
  g._loadRows(['XXXXXXXXXX']);
  for (let life = 3; life >= 1; life--) {
    assert.equal(g.lives, life); g.launch();
    g.paddle.x = 0; const b = g.balls[0]; b.x = 400; b.y = E.PADDLE_Y + 40; b.vx = 0; b.vy = 300;
    for (let i = 0; i < 400 && g.phase === 'playing'; i++) g.step(E.STEP);
    if (life > 1) { assert.equal(g.phase, 'ready'); assert.equal(g.lives, life - 1); }
  }
  assert.equal(g.phase, 'over'); assert.equal(g.reason, 'lives'); assert.ok(g.over);
  const ev = g.drain(); assert.ok(ev.some(e => e.t === 'over') && ev.some(e => e.t === 'lost') && ev.some(e => e.t === 'life'));
  g.update(1); assert.equal(g.launch(), false);
});
test('UC-GH-636 multi-hit bricks take hits, steel never breaks, score and combo build up', () => {
  const g = E.createGame({ seed: 4 });
  g._loadRows(['X32.......']);
  g.launch();
  const [steel, three, two] = g.bricks;
  shoot(g, steel); assert.ok(!steel.dead); assert.equal(g.score, 0);
  shoot(g, two); assert.equal(two.hp, 1); assert.equal(g.score, 2);
  shoot(g, two); assert.ok(two.dead); assert.equal(g.score, 2 + 20);
  shoot(g, three); shoot(g, three); assert.equal(three.hp, 1); shoot(g, three); assert.ok(three.dead);
  assert.equal(g.left, 0); assert.equal(g.phase, 'levelclear');
  assert.ok(g.bestCombo >= 5); assert.equal(g.broken, 2);
  const ev = g.drain(); assert.ok(ev.some(e => e.t === 'steel') && ev.some(e => e.t === 'dent') && ev.some(e => e.t === 'brick') && ev.some(e => e.t === 'clear'));
});
test('UC-GH-634 clearing a level gives a bonus and advance() builds the next one', () => {
  const g = E.createGame({ seed: 2 });
  g._loadRows(['1.........']); g.launch();
  shoot(g, g.bricks[0]);
  assert.equal(g.phase, 'levelclear'); assert.equal(g.levelBonus, 100 + 50 * 3);
  assert.equal(g.score, 10 + 250);
  assert.equal(g.advance(), true); assert.equal(g.level, 2); assert.equal(g.phase, 'ready'); assert.ok(g.left > 0);
  assert.equal(g.advance(), false);
});
test('UC-GH-634 classic levels run from the chosen level up to endless generated ones, all clearable', () => {
  for (const level of [1, 7, 15, 16, 30, 80]) {
    const g = E.createGame({ seed: 8, level });
    assert.equal(g.level, level);
    assert.ok(g.left > 0);
    assert.ok(E.isClearable(g.rows));
  }
});
test('UC-GH-634 the first classic level can be played to a clear by a tracking paddle', () => {
  const g = E.createGame({ seed: 11, level: 1, lives: 99 });
  g.launch(); play(g, 400);
  assert.ok(g.level > 1 || g.phase === 'levelclear', 'first level cleared');
});

// ---- power-ups ----
test('UC-GH-635 each capsule has its effect; timers run out', () => {
  const g = E.createGame({ seed: 5, lives: 3 });
  g._loadRows(['XXXXXXXXXX']); g.launch();
  const catchIt = kind => { const c = g.spawnCapsule(kind, g.paddle.x + g.paddle.w / 2, E.PADDLE_Y - 2); assert.ok(c); g.step(E.STEP); g.step(E.STEP); };
  catchIt('wide'); assert.ok(g.timers.wide > 11); for (let i = 0; i < 120; i++) g.step(E.STEP); assert.equal(g.paddle.w, E.WIDE_W);
  catchIt('slow'); assert.ok(g.timers.slow > 9);
  const before = g.balls.length; catchIt('multi'); assert.equal(g.balls.length, before * 3);
  catchIt('multi'); catchIt('multi'); assert.ok(g.balls.length <= 7);
  catchIt('life'); assert.equal(g.lives, 4); g.lives = 6; const s = g.score; catchIt('life'); assert.equal(g.lives, 6); assert.equal(g.score, s + 100);
  catchIt('laser'); assert.ok(g.timers.laser > 9);
  catchIt('catch'); assert.ok(g.timers.catch > 14);
  assert.equal(g.spawnCapsule('nope', 1, 1), null);
  for (const k of Object.keys(g.timers)) g.timers[k] = 0.01;
  for (let i = 0; i < 20; i++) g.step(E.STEP);
  assert.ok(Object.values(g.timers).every(v => v === 0));
  for (let i = 0; i < 400; i++) g.step(E.STEP); assert.equal(g.paddle.w, E.PADDLE_W);
  assert.ok(g.drain().filter(e => e.t === 'capsule').length >= 8);
});
test('UC-GH-635 multi-ball splits a ball waiting on the paddle; a missed capsule is lost', () => {
  const g = E.createGame({ seed: 5 });
  g._loadRows(['XXXXXXXXXX']);
  g.spawnCapsule('multi', 10, 0); g.phase = 'playing';
  g.paddle.x = 300; g.capsules[0].x = 20; g.capsules[0].y = E.H + 30; g.step(E.STEP);
  assert.equal(g.capsules.length, 0); assert.equal(g.balls.length, 1);
  g.spawnCapsule('multi', g.paddle.x + 10, E.PADDLE_Y); g.step(E.STEP);
  assert.equal(g.balls.length, 3);
});
test('UC-GH-635 catch holds the ball until released; laser fires pairs of shots that break bricks', () => {
  const g = E.createGame({ seed: 5 });
  g._loadRows(['1111111111']); g.launch();
  g.timers.catch = 5;
  const b = g.balls[0]; b.x = g.paddle.x + g.paddle.w / 2 + 20; b.y = E.PADDLE_Y - E.BALL_R - 2; b.vx = 0; b.vy = 300; g.step(E.STEP); g.step(E.STEP);
  assert.ok(g.balls[0].stuck); assert.ok(g.drain().some(e => e.t === 'catch'));
  assert.equal(g.launch(), true); assert.ok(!g.balls[0].stuck);
  g.timers.catch = 0; g.timers.laser = 5; g.paddle.x = 180;
  assert.equal(g.launch(), true); assert.equal(g.shots.length, 2); assert.equal(g.launch(), false, 'cooldown');
  const left = g.left; for (let i = 0; i < 160; i++) g.step(E.STEP); assert.ok(g.left < left);
  g.timers.catch = 0.005; const b2 = g.balls[0]; b2.stuck = true; b2.vx = 0; b2.vy = 0; b2.off = 0;
  for (let i = 0; i < 4; i++) g.step(E.STEP); assert.ok(!g.balls[0].stuck, 'expiry releases the ball');
});
test('UC-GH-635 laser shots stop on steel and drops follow the seed', () => {
  const g = E.createGame({ seed: 5 });
  g._loadRows(['XXXXXXXXXX']); g.launch(); g.timers.laser = 5; g.paddle.x = 100; g.launch();
  for (let i = 0; i < 160; i++) g.step(E.STEP);
  assert.equal(g.shots.length, 0); assert.ok(g.bricks.every(b => !b.dead));
  let any = false;
  for (const seed of SEEDS) {
    const h = E.createGame({ seed, level: 3, lives: 99 }); h.launch();
    for (let i = 0; i < 3600 && !any; i++) { if (h.balls[0]) h.dragTo(h.balls[0].x); h.update(1 / 60); if (h.capsules.length) any = true; }
    if (any) break;
  }
  assert.ok(any, 'bricks drop capsules');
});

// ---- number rules ----
test('UC-GH-639 matches() agrees with an independent reading of the label, for every band and many rounds', () => {
  let rounds = 0;
  for (const band of E.BANDS) for (const seed of SEEDS) for (const comma of [true, false]) {
    const g = E.createGame({ mode: 'multiples', band, seed, comma });
    const rule = g.rule, live = bricksOf(g);
    assert.ok(live.filter(b => b.type === 'good').length >= 3, band + ' has right bricks');
    for (const b of live) {
      assert.equal(b.type === 'good', oracle(rule, labelValue(b.label)), `${band} ${JSON.stringify(rule)} ${b.label}`);
      assert.equal(E.matches(rule, b), b.type === 'good');
    }
    const grid = Array.from({ length: 16 }, (_, r) => Array.from({ length: 10 }, (_, c) => { const b = live.find(x => c >= x.c && c < x.c + x.cw && r >= x.r && r < x.r + x.rh); return b ? (b.type === 'good' ? 1 : 2) : 0; }));
    assert.ok(E.floodClearable(grid), 'every right brick can be reached');
    rounds++;
  }
  assert.ok(rounds > 100 || FAST);
});
test('UC-GH-639 rules by band: b56 count and parity, tables, fractions, adult powers and primes', () => {
  const rules = (band, n) => Array.from({ length: n }, (_, i) => E.createGame({ mode: 'multiples', band, seed: i + 1 }).rule);
  const k56 = new Set(rules('b56', 120).map(r => r.kind + (r.dots ? '#dots' : '')));
  assert.ok(k56.has('equal#dots') && k56.has('even') && k56.has('odd') && k56.has('greater') && k56.has('less'));
  assert.ok(rules('b78', 60).some(r => r.kind === 'multiple' && r.table));
  assert.equal(new Set(rules('b910', 150).filter(r => r.kind === 'multiple').map(r => r.table)).size, 2);
  assert.ok(rules('b1112', 80).some(r => r.frac) && rules('b1112', 80).some(r => r.kind === 'multiple' && r.n >= 6));
  const adult = new Set(rules('adult', 150).map(r => r.kind)); assert.ok(adult.has('power2') && adult.has('prime') && adult.has('square'));
  assert.ok(rules('adult', 150).some(r => r.forms));
  for (const r of rules('b56', 80)) if (r.dots) assert.ok(r.p >= 2 && r.p <= 9);
  assert.ok(rules('b13', 120).some(r => r.kind === 'prime') && rules('b13', 120).some(r => r.kind === 'multiple' && r.n >= 11));
  assert.ok(E.pickRule(R.seeded(1), 'zzz'));
});
test('UC-GH-639 matches() covers every rule kind and refuses an unknown one', () => {
  const v = (num, den = 1) => ({ num, den });
  assert.ok(E.matches({ kind: 'even' }, v(4)) && !E.matches({ kind: 'even' }, v(3)) && !E.matches({ kind: 'even' }, v(1, 2)));
  assert.ok(E.matches({ kind: 'odd' }, v(3)) && !E.matches({ kind: 'odd' }, v(4)));
  assert.ok(E.matches({ kind: 'multiple', n: 3 }, v(9)) && !E.matches({ kind: 'multiple', n: 3 }, v(10)) && !E.matches({ kind: 'multiple', n: 3 }, v(0)));
  assert.ok(E.matches({ kind: 'equal', p: 1, q: 2 }, v(2, 4)) && !E.matches({ kind: 'equal', p: 1, q: 2 }, v(1, 3)));
  assert.ok(E.matches({ kind: 'greater', p: 1, q: 2 }, v(3, 4)) && !E.matches({ kind: 'greater', p: 1, q: 2 }, v(1, 2)));
  assert.ok(E.matches({ kind: 'less', p: 1, q: 2 }, v(1, 4)) && !E.matches({ kind: 'less', p: 1, q: 2 }, v(1, 2)));
  assert.ok(E.matches({ kind: 'square' }, v(49)) && !E.matches({ kind: 'square' }, v(50)) && !E.matches({ kind: 'square' }, v(0)));
  assert.ok(E.matches({ kind: 'prime' }, v(13)) && !E.matches({ kind: 'prime' }, v(15)) && !E.matches({ kind: 'prime' }, v(1)));
  assert.ok(E.matches({ kind: 'power2' }, v(64)) && !E.matches({ kind: 'power2' }, v(1)) && !E.matches({ kind: 'power2' }, v(12)));
  assert.equal(E.matches({ kind: 'zzz' }, v(1)), false);
});
test('UC-GH-639 fraction and integer forms are all worth the same', () => {
  for (const [p, q] of [[1, 2], [3, 4], [1, 5], [1, 3]]) for (const f of E.fracForms(p, q, true)) assert.ok(Math.abs(labelValue(f.label) - p / q) < 1e-9, f.label);
  assert.ok(E.fracForms(1, 3, true).every(f => !/[%,]/.test(f.label)));
  assert.ok(E.fracForms(1, 2, true).some(f => f.label === '0,5') && E.fracForms(1, 2, false).some(f => f.label === '0.5') && E.fracForms(1, 2, true).some(f => f.label === '50%'));
  for (const n of [64, 36, 100, 81, 17]) for (const f of E.intForms(n)) assert.equal(labelValue(f.label), n, f.label);
  assert.ok(E.intForms(64).length >= 4); assert.equal(E.intForms(17).length, 1);
  assert.equal(E.sup(12), '\u00b9\u00b2');
});
test('UC-GH-639 a round clear banner, then advance() starts a new round', () => {
  const g = E.createGame({ mode: 'multiples', band: 'b78', seed: 6 });
  g.launch();
  for (const br of bricksOf(g).filter(b => b.type === 'good')) shoot(g, br);
  assert.equal(g.left, 0); assert.equal(g.phase, 'levelclear');
  assert.ok(g.drain().some(e => e.t === 'clear'));
  assert.ok(g.advance()); assert.equal(g.level, 2); assert.equal(g.phase, 'ready'); assert.ok(g.left > 0);
});
test('UC-GH-639 a wrong brick costs 10 points and a mistake; three mistakes cost a life from 9 years, never before', () => {
  for (const [band, strict] of [['b56', false], ['b78', false], ['b910', true], ['adult', true]]) {
    const g = E.createGame({ mode: 'multiples', band, seed: 6 });
    g.launch(); g.score = 100;
    const bad = bricksOf(g).find(b => b.type === 'bad');
    for (let i = 0; i < 3; i++) shoot(g, bad);
    assert.equal(g.mistakes, 3); assert.equal(g.score, 70); assert.equal(g.lives, strict ? 2 : 3); assert.equal(g.streak, 0);
    assert.ok(g.drain().some(e => e.t === 'bad'));
    assert.ok(!bad.dead);
  }
  const g = E.createGame({ mode: 'multiples', band: 'b910', seed: 6, lives: 1 });
  g.launch(); g.strikes = 2; shoot(g, bricksOf(g).find(b => b.type === 'bad'));
  assert.equal(g.phase, 'over'); assert.equal(g.score, 0, 'score never negative');
});
test('UC-GH-639 a right brick scores 20, builds a streak and a multiplier', () => {
  const g = E.createGame({ mode: 'multiples', band: 'b78', seed: 7 });
  g.launch();
  for (const br of bricksOf(g).filter(b => b.type === 'good').slice(0, 4)) shoot(g, br);
  assert.equal(g.right, 4); assert.equal(g.bestStreak, 4); assert.equal(g.score, 20 * 3 + 40);
});

// ---- sums ----
test('UC-GH-640 every sum is right: the stored answer matches an independent evaluation of expr; options are distinct', () => {
  let n = 0;
  for (const band of E.BANDS) for (const sub of [0, 1, 2]) for (const seed of SEEDS) {
    const q = E.makeSum(R.seeded(seed), band, sub);
    const v = Function('"use strict"; return (' + q.expr + ')')();
    assert.ok(Math.abs(v - q.answer) < 1e-9, `${band}/${sub} ${q.expr} = ${v}, stored ${q.answer}`);
    assert.ok(Number.isInteger(q.answer) && q.answer >= 0);
    if (q.kind === 'plain') assert.match(q.text, /\S/); else assert.equal(q.text, null);
    const opts = E.sumOptions(R.seeded(seed + 1), q.answer, 7);
    assert.equal(new Set(opts).size, 7); assert.equal(opts.filter(o => o === q.answer).length, 1);
    assert.ok(opts.every(o => Number.isInteger(o) && o >= 0));
    n++;
  }
  assert.ok(n > 60);
});
test('UC-GH-640 operations by band: add to 20, subtraction, tables, division, percentages, powers', () => {
  const seen = (band, sub) => { const s = new Set(); for (let seed = 1; seed < 120; seed++) { const q = E.makeSum(R.seeded(seed), band, sub); s.add(q.kind === 'plain' ? q.expr.replace(/[0-9]+/g, '#') : q.kind); } return s; };
  assert.ok(seen('b56', 0).has('#+#'));
  assert.ok(seen('b56', 2).has('#-#'));
  assert.ok(seen('b78', 2).has('#*#'));
  assert.ok(seen('b910', 2).has('#/#') && seen('b910', 2).has('(#+#)*#'));
  assert.ok(seen('b1112', 0).has('pct') && seen('b1112', 0).has('frac'));
  assert.ok(seen('b13', 0).has('#**#'));
  assert.ok(seen('adult', 2).has('#**#.#') && seen('adult', 0).has('#**#'));
  for (let seed = 1; seed < 30; seed++) { const [a, b] = E.makeSum(R.seeded(seed), 'b56', 1).expr.split('+').map(Number); assert.ok(a + b <= 20); }
  assert.ok(E.makeSum(R.seeded(1), 'b56', 99).answer >= 0);
  assert.ok(E.makeSum(R.seeded(1), 'zzz', 0));
});
test('UC-GH-640 the sum game: one right brick, a new sum after a hit, a miss shows the answer, nothing repeats', () => {
  const g = E.createGame({ mode: 'sum', band: 'b78', seed: 9 });
  assert.equal(g.asked, 1);
  const rights = () => bricksOf(g).filter(b => b.type === 'good');
  assert.equal(rights().length, 1); assert.equal(rights()[0].num, g.question.answer);
  assert.equal(g.question.options.length, 7); assert.ok(bricksOf(g).length >= 4);
  g.launch();
  const sums = new Set([g.question.expr]);
  for (let i = 0; i < 12; i++) {
    const q = g.question;
    shoot(g, rights()[0]);
    assert.notEqual(g.question, q); sums.add(g.question.expr); assert.equal(rights().length, 1);
  }
  assert.equal(g.right, 12); assert.equal(g.level, 2); assert.equal(sums.size, 13);
  const ev = g.drain(); assert.ok(ev.some(e => e.t === 'sum') && ev.some(e => e.t === 'good'));
  shoot(g, bricksOf(g).find(b => b.type === 'bad'));
  assert.equal(g.drain().find(e => e.t === 'bad').answer, g.question.answer);
});
test('UC-GH-640 the band sets the number of options and the sub level grows with right answers', () => {
  assert.equal(E.createGame({ mode: 'sum', band: 'b56', seed: 1 }).question.options.length, 6);
  assert.equal(E.createGame({ mode: 'sum', band: 'adult', seed: 1 }).question.options.length, 8);
  const g = E.createGame({ mode: 'sum', band: 'b56', seed: 1 }); g.right = 14; g.launch();
  shoot(g, bricksOf(g).find(b => b.type === 'good'));
  assert.equal(g.subLevel, 2);
});

// ---- challenge ----
test('UC-GH-641 the 60 second clock starts at launch, a lost ball costs 3 seconds, zero ends the run', () => {
  const g = E.createGame({ mode: 'challenge', seed: 2 });
  assert.equal(g.timeLeft, 60); assert.equal(g.lives, Infinity);
  for (let i = 0; i < 120; i++) g.step(E.STEP); assert.equal(g.timeLeft, 60, 'not started');
  g.launch(); play(g, 2, false); assert.ok(g.timeLeft < 59 && g.timeLeft > 57);
  const t0 = g.timeLeft; g.paddle.x = 0; const b = g.balls[0]; b.x = 400; b.y = E.PADDLE_Y + 30; b.vx = 0; b.vy = 300;
  for (let i = 0; i < 300 && g.phase === 'playing'; i++) g.step(E.STEP);
  assert.equal(g.phase, 'ready'); assert.ok(g.timeLeft <= t0 - 3 + 0.01);
  g.launch(); g.timeLeft = 0.01; play(g, 1);
  assert.equal(g.phase, 'over'); assert.equal(g.reason, 'time'); assert.equal(g.timeLeft, 0);
});
test('UC-GH-641 losing a ball with under 3 seconds left ends the run; cleared levels roll on without a banner', () => {
  const g = E.createGame({ mode: 'challenge', seed: 2 });
  g.launch(); g.timeLeft = 2; g.paddle.x = 0; const b = g.balls[0]; b.x = 400; b.y = E.PADDLE_Y + 30; b.vx = 0; b.vy = 300;
  for (let i = 0; i < 300 && g.phase === 'playing'; i++) g.step(E.STEP);
  assert.equal(g.reason, 'time');
  const h = E.createGame({ mode: 'challenge', seed: 3 }); h._loadRows(['1.........']); h.launch();
  shoot(h, h.bricks[0]);
  assert.equal(h.phase, 'playing'); assert.equal(h.level, 2); assert.ok(h.left > 0);
});

// ---- misc ----
test('UC-GH-645 events never grow without bound when nobody drains them', () => {
  const g = E.createGame({ seed: 1, lives: 99 }); g.launch(); play(g, 90);
  assert.ok(g.events.length <= 400);
});
test('UC-GH-632 stuck balls cap the paddle offset and update() ignores huge or negative frames', () => {
  const g = E.createGame({ seed: 1 }); g.balls[0].off = 9999; g.step(E.STEP);
  assert.ok(Math.abs(g.balls[0].x - (g.paddle.x + g.paddle.w / 2)) < g.paddle.w / 2);
  g.update(-5); g.update(100); assert.equal(g.phase, 'ready');
});
test('UC-GH-632 a ball that ends up inside a brick is pushed out through the nearest face', () => {
  for (const [dx, dy] of [[0, -3], [0, 3], [-3, 0], [3, 0]]) {
    const g = E.createGame({ seed: 1 }); g._loadRows(['..X.......']); g.launch();
    const br = g.bricks[0], b = g.balls[0]; b.x = br.x + br.w / 2 + dx * 7; b.y = br.y + br.h / 2 + dy; b.vx = 0; b.vy = 200; g.step(E.STEP);
    const inside = b.x > br.x && b.x < br.x + br.w && b.y > br.y && b.y < br.y + br.h;
    assert.ok(!inside, 'ball left the brick for ' + dx + ',' + dy);
  }
});
test('UC-GH-632 a shallow ball is lifted to the minimum vertical share and walls bounce it back', () => {
  const c = E.createGame({ seed: 1 }); c._loadRows(['XXXXXXXXXX']); c.launch(); const d = c.balls[0];
  d.x = 200; d.y = E.TOP + E.CELL_H + E.BALL_R - 1; d.vx = 100; d.vy = -2; c.step(E.STEP);
  assert.ok(Math.abs(d.vy) >= E.MIN_VY * c.speedNow() - 1e-6);
  const e = E.createGame({ seed: 1 }); e._loadRows(['..........']); e.launch(); const f = e.balls[0]; f.x = 200; f.y = 8; f.vx = 50; f.vy = -300; e.step(E.STEP);
  assert.ok(f.vy > 0);
  const h = E.createGame({ seed: 1 }); h._loadRows(['XXXXXXXXXX']); h.launch(); const k = h.balls[0]; k.x = 470; k.y = 300; k.vx = 300; k.vy = 100; h.step(E.STEP); h.step(E.STEP);
  assert.ok(k.vx < 0);
  const l = E.createGame({ seed: 1 }); l._loadRows(['XXXXXXXXXX']); l.launch(); const m = l.balls[0]; m.x = 10; m.y = 300; m.vx = -300; m.vy = 100; l.step(E.STEP); l.step(E.STEP);
  assert.ok(m.vx > 0);
  const n = E.createGame({ seed: 1 }); n._loadRows(['..........']); n.launch(); const o = n.balls[0]; o.x = 472.5; o.y = 300; o.vx = 400; o.vy = 1; n.step(E.STEP);
  assert.ok(Math.abs(o.vy) >= E.MIN_VY * n.speedNow() - 1e-6 && o.vy > 0, 'a shallow downward ball stays downward');
});
test('UC-GH-644 snapshot reports the numbers the stats need', () => {
  const s = E.createGame({ mode: 'sum', band: 'b910', seed: 1 }).snapshot();
  for (const k of ['score', 'level', 'lives', 'phase', 'right', 'broken', 'mistakes', 'bestStreak', 'timeLeft', 'elapsed']) assert.ok(k in s, k);
  assert.equal(s.band, 'b910');
});

// ---- texts ----
test('UC-GH-646 every key exists in es, en and eu; no long dash; placeholders match', () => {
  const keys = Object.keys(I.UI.es);
  const ph = s => (s.match(/\{\w+\}/g) || []).sort().join();
  for (const lang of ['en', 'eu']) {
    assert.deepEqual(Object.keys(I.UI[lang]).sort(), keys.slice().sort(), lang);
    for (const k of keys) assert.equal(ph(I.UI[lang][k]), ph(I.UI.es[k]), lang + ' ' + k);
  }
  for (const lang of Object.keys(I.UI)) for (const [k, v] of Object.entries(I.UI[lang])) { assert.doesNotMatch(v, LONG_DASH, k); assert.ok(v.length > 0); }
  for (const lang of ['es', 'en', 'eu']) assert.equal(I.bandNames(lang).length, 6);
  assert.equal(I.t('fr', 'pause'), I.t('es', 'pause')); assert.equal(I.t('es', 'nope'), 'nope'); assert.equal(I.t(undefined, 'pause'), 'Pausa');
  assert.equal(I.t('en', 'level', { n: 4 }), 'Level 4'); assert.equal(I.t('en', 'level'), 'Level {n}');
  assert.ok(I.languages.includes('eu'));
});
test('UC-GH-639 every rule and every sum has a sentence in every language', () => {
  for (const lang of ['es', 'en', 'eu', 'gl']) {
    for (const band of E.BANDS) for (let seed = 1; seed < 40; seed++) {
      const r = E.pickRule(R.seeded(seed), band), txt = I.rule(lang, r);
      assert.ok(txt.length > 4 && !/[{}]/.test(txt), JSON.stringify(r));
      assert.doesNotMatch(txt, LONG_DASH);
      const s = I.sumText(lang, E.makeSum(R.seeded(seed), band, seed % 3));
      assert.ok(s && !/[{}]/.test(s));
    }
  }
  assert.equal(I.rule('es', { kind: 'zzz' }), '');
  assert.equal(I.rule('es', { kind: 'equal', p: 1, q: 2 }), 'Rompe los que valen 1/2');
  assert.equal(I.rule('es', { kind: 'multiple', n: 7, table: true }), 'Rompe la tabla del 7');
  assert.equal(I.sumText('es', { kind: 'pct', p: 25, n: 80 }), '25 % de 80');
  assert.equal(I.sumText('en', { kind: 'frac', q: 4, n: 80 }), '1/4 of 80');
});
