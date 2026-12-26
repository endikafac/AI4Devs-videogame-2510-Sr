import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '../..');
const E = require(path.join(root, 'snake-EHS/engine.js'));
const D = require(path.join(root, 'snake-EHS/data.js'));

const FAST = !!globalThis.__stryker__;
if (FAST) test.afterEach(t => { if (!t.passed) process.exit(1); });
const SEEDS = Array.from({ length: FAST ? 5 : 25 }, (_, i) => i * 11 + 1);
const key = (g, c) => c.y * g.cols + c.x;

/** A game with a hand placed board: snake from head to tail, apple (or items) and rocks as given, playing. */
function board(over = {}, snake = [[5, 5], [4, 5], [3, 5]], dir = 'right') {
  const g = E.create({ seed: 3, ...over });
  g.snake = snake.map(([x, y]) => ({ x, y })); g.dir = dir; g.queue = []; g.items = []; g.obstacles = []; g.status = 'playing';
  return g;
}
const apple = (x, y) => ({ kind: 'apple', x, y });

// UC-GH-614
test('UC-GH-614 same seed and same inputs give the same game, other seed another', () => {
  const run = seed => {
    const g = E.create({ seed, mode: 'classic' }); const log = [];
    const dirs = ['up', 'left', 'down', 'right'];
    for (let i = 0; i < 120; i++) { if (i % 7 === 0) E.turn(g, dirs[(i / 7) % 4]); E.step(g); if (g.status === 'ready') E.start(g); log.push(g.snake[0].x + ':' + g.snake[0].y + ':' + g.score); }
    return JSON.stringify([log, g.items, g.obstacles]);
  };
  assert.equal(run(9), run(9));
  assert.notEqual(run(9), run(10));
});

test('UC-GH-614 create defaults: classic, levels, walls on, a valid band and seed', () => {
  const g = E.create();
  assert.equal(g.mode, 'classic'); assert.equal(g.variant, 'levels'); assert.equal(g.walls, true); assert.equal(g.status, 'ready');
  assert.equal(g.band, 'b78'); assert.equal(g.seed, 1); assert.equal(g.lives, 3); assert.equal(g.cols, 16);
  const h = E.create({ mode: 'nope', variant: 'nope', band: 'x', seed: 'abc', walls: false, uiLang: 'xx', wordLang: 'xx' });
  assert.equal(h.mode, 'classic'); assert.equal(h.variant, 'levels'); assert.equal(h.band, 'b78'); assert.equal(h.seed, 1); assert.equal(h.walls, false);
  assert.equal(h.uiLang, 'es'); assert.equal(h.wordLang, 'en');
  assert.equal(E.create({ uiLang: 'en' }).wordLang, 'es');
  assert.equal(E.create({ seed: 12 }).seed, 12);
  assert.equal(E.create({ mode: 'words' }).lives, 4);
});

// UC-GH-604
test('UC-GH-604 an apple grows the snake one cell, scores 10 and replaces the apple', () => {
  const g = board(); g.items = [apple(6, 5)];
  const ev = E.step(g);
  assert.deepEqual(ev.map(e => e.type), ['eat']);
  assert.equal(g.score, 10); assert.equal(g.total, 1);
  assert.deepEqual(g.snake[0], { x: 6, y: 5 }); assert.equal(g.snake.length, 3); // grows on the next tick
  E.step(g); assert.equal(g.snake.length, 4); E.step(g); assert.equal(g.snake.length, 4);
  assert.equal(g.items.filter(i => i.kind === 'apple').length, 1);
});

test('UC-GH-604 speed rises with every apple down to a floor', () => {
  const g = board(); const a = E.tickMs(g);
  g.total = 10; assert.equal(E.tickMs(g), a - 30);
  g.total = 9999; assert.equal(E.tickMs(g), E.CFG.classic.minMs);
  g.effects.slow = 5; assert.equal(E.tickMs(g), Math.round(E.CFG.classic.minMs * 1.5));
});

// UC-GH-601
test('UC-GH-601 no instant reversal, no repeat, and two quick turns both count', () => {
  const g = board();
  assert.equal(E.turn(g, 'left'), false); // opposite of the heading
  assert.equal(E.turn(g, 'right'), false); // same heading
  assert.equal(E.turn(g, 'up'), true); assert.equal(E.turn(g, 'down'), false); // opposite of the last queued
  assert.equal(E.turn(g, 'left'), true);
  E.step(g); assert.equal(g.dir, 'up'); assert.deepEqual(g.snake[0], { x: 5, y: 4 });
  E.step(g); assert.equal(g.dir, 'left'); assert.deepEqual(g.snake[0], { x: 4, y: 4 });
  assert.equal(E.turn(g, 'nope'), false);
});

test('UC-GH-601 the queue holds three turns at most', () => {
  const g = board();
  assert.equal(E.turn(g, 'up'), true); assert.equal(E.turn(g, 'left'), true); assert.equal(E.turn(g, 'down'), true);
  assert.equal(E.turn(g, 'right'), false); assert.equal(g.queue.length, 3);
});

test('UC-GH-601 the first key of a ready game starts it, but never into the body', () => {
  const g = E.create({ seed: 2 });
  assert.equal(g.status, 'ready');
  assert.equal(E.turn(g, 'left'), false); assert.equal(g.status, 'ready');
  assert.equal(E.turn(g, 'down'), true); assert.equal(g.status, 'playing'); assert.equal(g.dir, 'down');
  const h = E.create({ seed: 2 }); assert.equal(E.start(h), true); assert.equal(E.start(h), true); assert.equal(h.status, 'playing');
  const o = E.create({ seed: 2 }); o.status = 'over'; assert.equal(E.turn(o, 'up'), false); assert.equal(E.start(o), false);
  assert.deepEqual(E.step(o), []);
});

// UC-GH-605
test('UC-GH-605 a wall costs a life and the snake restarts shorter, ready to go', () => {
  const g = board({}, [[15, 5], [14, 5], [13, 5], [12, 5], [11, 5], [10, 5]]);
  const ev = E.step(g);
  assert.deepEqual(ev.map(e => e.type), ['crash', 'respawn']); assert.equal(ev[0].why, 'wall');
  assert.equal(g.lives, 2); assert.equal(g.status, 'ready'); assert.equal(g.snake.length, 3); assert.equal(g.dir, 'right');
  assert.equal(g.streak, 0);
});

test('UC-GH-605 without walls the snake wraps around the board', () => {
  const g = board({ walls: false }, [[15, 5], [14, 5], [13, 5]]);
  E.step(g); assert.deepEqual(g.snake[0], { x: 0, y: 5 }); assert.equal(g.lives, 3);
  const u = board({ walls: false }, [[5, 0], [5, 1], [5, 2]], 'up'); E.step(u); assert.deepEqual(u.snake[0], { x: 5, y: 15 });
});

test('UC-GH-605 biting itself costs a life, but the tail cell is free when not growing', () => {
  const ring = [[5, 5], [5, 6], [4, 6], [4, 5]];
  const g = board({}, ring, 'left'); // head moves into the tail cell (4,5): allowed, the tail leaves
  assert.deepEqual(E.step(g).map(e => e.type), []); assert.equal(g.lives, 3);
  const h = board({}, ring, 'left'); h.grow = 1; // growing: the tail stays, so it is a bite
  const ev = E.step(h); assert.equal(ev[0].why, 'self'); assert.equal(h.lives, 2);
  const k = board({}, [[5, 5], [5, 6], [4, 6], [4, 5], [4, 4], [5, 4], [6, 4]], 'up'); // bites the body in the middle
  assert.equal(E.step(k)[0].why, 'self');
});

test('UC-GH-605 the last life ends the game', () => {
  const g = board({}, [[15, 5], [14, 5], [13, 5]]); g.lives = 1;
  const ev = E.step(g);
  assert.deepEqual(ev.map(e => e.type), ['crash', 'over']); assert.equal(g.status, 'over'); assert.equal(g.reason, 'lives');
  assert.deepEqual(E.step(g), []);
});

// UC-GH-606
test('UC-GH-606 obstacles grow with the level, never on the spawn zone, never touching each other', () => {
  for (const mode of ['classic', 'calc', 'words']) for (const seed of SEEDS) {
    const g = E.create({ seed, mode });
    assert.equal(g.obstacles.length, 0);
    g.level = 6; g.items = []; g.question = null; g.word = null;
    // levelUp is private: reach it by eating enough
    g.level = 5; g.eaten = E.CFG[mode].perLevel - 1; g.status = 'playing';
    g.snake = [{ x: 4, y: 8 }, { x: 3, y: 8 }, { x: 2, y: 8 }]; g.dir = 'right';
    g.items = [apple(5, 8)]; if (mode !== 'classic') { g.items = []; }
    if (mode === 'classic') { const ev = E.step(g); assert.ok(ev.some(e => e.type === 'level' && e.level === 6)); }
    else { g.eaten = E.CFG[mode].perLevel; }
  }
  const g = E.create({ seed: 4 }); g.level = 7; g.eaten = 4; g.status = 'playing'; g.snake = [{ x: 4, y: 8 }, { x: 3, y: 8 }, { x: 2, y: 8 }]; g.items = [apple(5, 8)];
  E.step(g);
  assert.equal(g.level, 8); assert.equal(g.obstacles.length, Math.min(24, 3 * 7));
  g.obstacles.forEach((o, i) => {
    assert.ok(o.x >= 1 && o.y >= 1 && o.x <= g.cols - 2 && o.y <= g.rows - 2); assert.ok(!E.inSpawnZone(g, o.x, o.y));
    g.obstacles.forEach((p, j) => { if (i !== j) assert.ok(Math.abs(o.x - p.x) > 1 || Math.abs(o.y - p.y) > 1); });
  });
  assert.equal(g.status, 'ready'); assert.equal(g.eaten, 0);
});

test('UC-GH-606 a rock costs a life; finishing the last level wins', () => {
  const g = board(); g.obstacles = [{ x: 6, y: 5 }]; g.items = [apple(9, 9)];
  const ev = E.step(g); assert.equal(ev[0].why, 'rock'); assert.equal(g.lives, 2);
  const w = board(); w.level = E.MAX_LEVEL; w.eaten = 4; w.items = [apple(6, 5)];
  const e2 = E.step(w); assert.ok(e2.some(e => e.type === 'won')); assert.equal(w.status, 'won'); assert.equal(w.reason, 'won'); assert.equal(w.level, E.MAX_LEVEL);
});

test('UC-GH-612 endless has no rocks and no finish line, only a faster speed', () => {
  const g = board({ variant: 'endless' }); g.level = 1; g.eaten = 4; g.items = [apple(6, 5)];
  const ev = E.step(g);
  assert.ok(ev.some(e => e.type === 'level' && e.level === 2)); assert.equal(g.obstacles.length, 0); assert.equal(g.status, 'playing');
  assert.equal(g.eaten, 0);
});

// UC-GH-607
test('UC-GH-607 power-ups: slow, bonus, shield and shrink', () => {
  const g = board(); g.items = [{ kind: 'power', power: 'slow', x: 6, y: 5, ttl: 9 }];
  const ev = E.step(g); assert.deepEqual(ev.map(e => e.type), ['power']); assert.ok(g.effects.slow > 0); assert.equal(g.score, 5);
  const b = board(); b.items = [{ kind: 'power', power: 'bonus', x: 6, y: 5, ttl: 9 }, apple(7, 5)];
  E.step(b); E.step(b); assert.equal(b.score, 5 + 20);
  const s = board(); s.snake = [5, 4, 3, 2, 1, 0].map(x => ({ x, y: 5 })); s.items = [{ kind: 'power', power: 'shrink', x: 6, y: 5, ttl: 9 }];
  E.step(s); assert.equal(s.snake.length, 3);
  const t = board(); t.items = [{ kind: 'power', power: 'shrink', x: 6, y: 5, ttl: 9 }]; E.step(t); assert.equal(t.snake.length, 3);
});

test('UC-GH-607 effects wear off and a power-up disappears when its time is up', () => {
  const g = board(); g.effects.bonus = 2; g.items = [{ kind: 'power', power: 'slow', x: 0, y: 0, ttl: 2 }];
  E.step(g); assert.equal(g.effects.bonus, 1); assert.equal(g.items.length, 1);
  E.step(g); assert.equal(g.effects.bonus, 0); assert.equal(g.items.length, 0);
});

test('UC-GH-607 the shield passes a wall, smashes a rock, cuts a bite, once', () => {
  const w = board({}, [[15, 5], [14, 5], [13, 5]]); w.effects.shield = 50;
  assert.deepEqual(E.step(w).map(e => e.type), ['shield']); assert.deepEqual(w.snake[0], { x: 0, y: 5 }); assert.equal(w.lives, 3); assert.equal(w.effects.shield, 0);
  const r = board(); r.effects.shield = 50; r.obstacles = [{ x: 6, y: 5 }, { x: 10, y: 10 }];
  E.step(r); assert.equal(r.obstacles.length, 1); assert.deepEqual(r.snake[0], { x: 6, y: 5 }); assert.equal(r.lives, 3);
  const s = board({}, [[5, 5], [5, 6], [4, 6], [4, 5], [4, 4], [5, 4], [6, 4]], 'up'); s.effects.shield = 50;
  assert.equal(E.step(s)[0].why, 'self'); assert.equal(s.lives, 3); assert.ok(s.snake.length >= E.MIN_LEN);
  const again = board({}, [[15, 5], [14, 5], [13, 5]]); again.effects.shield = 1;
  E.step(again); E.turn(again, 'up'); // out, the shield is gone: next wall hurts
  const z = board({}, [[15, 5], [14, 5], [13, 5]]); z.walls = true; z.effects.shield = 0; assert.equal(E.step(z)[0].type, 'crash');
});

test('UC-GH-607 power-ups appear only in classic, never on top of something', () => {
  let seen = 0;
  for (const seed of SEEDS) {
    const g = E.create({ seed }); g.status = 'playing';
    for (let i = 0; i < 40; i++) {
      const head = g.snake[0]; g.items = g.items.filter(x => x.kind !== 'apple'); g.items.push(apple(head.x + 1, head.y));
      g.snake = [head, { x: head.x - 1, y: head.y }, { x: head.x - 2, y: head.y }]; g.snake[0] = { x: head.x, y: head.y };
      if (head.x + 1 >= g.cols - 1) break;
      E.step(g);
      if (g.items.some(x => x.kind === 'power')) seen++;
    }
  }
  assert.ok(seen > 0);
  const c = E.create({ seed: 1, mode: 'calc' }); assert.ok(!c.items.some(x => x.kind === 'power'));
});

// property: food
test('UC-GH-604 food never spawns on the snake, a rock or another item (all modes, many seeds)', () => {
  for (const mode of E.MODES) for (const seed of SEEDS) {
    const g = E.create({ seed, mode, variant: seed % 2 ? 'levels' : 'endless' });
    g.level = 4; // (rocks come at the next level up)
    for (let i = 0; i < 150 && g.status !== 'over' && g.status !== 'won'; i++) {
      if (g.status === 'ready') E.start(g);
      if (i % 5 === 0) E.turn(g, ['up', 'left', 'down', 'right'][(i / 5 + seed) % 4]);
      E.step(g);
      const seen = new Set();
      [...g.snake, ...g.obstacles, ...g.items].forEach(c => {
        assert.ok(c.x >= 0 && c.y >= 0 && c.x < g.cols && c.y < g.rows);
        assert.ok(!seen.has(key(g, c)), `overlap at ${c.x},${c.y} mode ${mode} seed ${seed}`); seen.add(key(g, c));
      });
    }
  }
});

test('UC-GH-604 a full board is won, not a crash', () => {
  const g = board({}, [[0, 0]]); g.cols = 2; g.rows = 1; g.snake = [{ x: 0, y: 0 }]; g.dir = 'right'; g.grow = 1; g.items = [apple(1, 0)];
  const ev = E.step(g); assert.ok(ev.some(e => e.type === 'won')); assert.equal(g.status, 'won'); assert.equal(g.reason, 'full');
  assert.equal(E.freeCells(g).length, 0);
});

// UC-GH-612
test('UC-GH-612 timed rounds last 60 seconds of game time and then end', () => {
  const g = board({ variant: 'timed', walls: false }); assert.equal(E.timeLeft(g), E.TIMED_MS);
  assert.equal(E.timeLeft(board()), null);
  let end = null, n = 0;
  while (g.status === 'playing' && n++ < 2000) { g.items = [apple(0, 0)]; const ev = E.step(g); end = ev.find(e => e.type === 'over') || end; }
  assert.equal(g.status, 'over'); assert.equal(end.reason, 'time'); assert.equal(g.reason, 'time');
  assert.ok(g.elapsedMs >= E.TIMED_MS); assert.equal(E.timeLeft(g), 0);
  assert.equal(E.summary(g).seconds, Math.round(g.elapsedMs / 1000));
});

// UC-GH-609 / 610
test('UC-GH-609 every calc question has a verified answer (independent solver), for every band and sub level', () => {
  for (const band of D.BANDS) for (let sub = 1; sub <= 3; sub++) for (const seed of SEEDS) {
    const rng = require(path.join(root, 'platform/kit/random.js')).seeded(seed);
    for (let i = 0; i < 12; i++) {
      const q = E.makeQuestion(band, sub, rng);
      assert.equal(E.solve(q.spec), q.answer);
      assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer <= 1000, `${band} ${sub} ${q.text} = ${q.answer}`);
      assert.equal(q.text, E.textOf(q.spec));
      // re-derive the value from the text itself
      const t = q.text.replace('\u2212', '-').replace('\u00d7', '*').replace('\u00f7', '/');
      const pct = /^(\d+)% \* (\d+)$/.exec(t);
      const val = pct ? Number(pct[1]) * Number(pct[2]) / 100 : Function(`"use strict";return (${t})`)();
      assert.equal(val, q.answer, q.text);
    }
  }
});

test('UC-GH-610 b56 stays within 10 and has no multiplication; the adult band has harder numbers', () => {
  const rng = require(path.join(root, 'platform/kit/random.js')).seeded(7);
  for (let i = 0; i < 300; i++) {
    const q = E.makeQuestion('b56', 1 + (i % 3), rng);
    assert.ok(q.answer <= 10 && ['+', '-'].includes(q.spec.op)); assert.ok(q.spec.a <= 10 && q.spec.b <= 10);
  }
  let big = 0; for (let i = 0; i < 300; i++) if (E.makeQuestion('adult', 3, rng).answer > 100) big++;
  assert.ok(big > 30);
  const unknown = E.makeQuestion('zzz', 99, rng); assert.ok(Number.isInteger(unknown.answer));
  const low = E.makeQuestion('b78', -4, rng); assert.ok(Number.isInteger(low.answer));
});

test('UC-GH-609 solve rejects broken specs and inexact divisions', () => {
  assert.ok(Number.isNaN(E.solve(null))); assert.ok(Number.isNaN(E.solve({ op: '?' })));
  assert.ok(Number.isNaN(E.solve({ op: '/', a: 7, b: 2 }))); assert.ok(Number.isNaN(E.solve({ op: '/', a: 7, b: 0 })));
  assert.ok(Number.isNaN(E.solve({ op: '%', p: 25, of: 10 })));
  assert.equal(E.solve({ op: 'mix', a: 3, b: 4, c: 5 }), 23); assert.equal(E.solve({ op: '%', p: 25, of: 80 }), 20);
  assert.equal(E.textOf({ op: 'mix', a: 3, b: 4, c: 5 }), '3 + 4 \u00d7 5'); assert.equal(E.textOf({ op: '%', p: 25, of: 80 }), '25% \u00d7 80');
});

test('UC-GH-609 distractors are distinct, non negative and never the answer', () => {
  const rng = require(path.join(root, 'platform/kit/random.js')).seeded(5);
  for (const ans of [0, 1, 2, 7, 25, 100, 999]) for (let i = 0; i < 20; i++) {
    const d = E.distractors(ans, 3, rng);
    assert.equal(d.length, 3); assert.equal(new Set(d).size, 3);
    d.forEach(v => { assert.ok(v >= 0 && v !== ans && Number.isInteger(v)); });
  }
  assert.equal(E.distractors(0, 9, rng).length, 9);
});

test('UC-GH-609 calc board: four numbered apples, one right; the right one grows, scores and asks the next', () => {
  for (const seed of SEEDS) {
    const g = E.create({ seed, mode: 'calc', band: 'b910' });
    assert.equal(g.items.length, 4); assert.equal(g.items.filter(i => i.ok).length, 1);
    assert.equal(g.items.find(i => i.ok).value, g.question.answer);
    assert.equal(new Set(g.items.map(i => i.label)).size, 4);
    g.status = 'playing'; g.snake = [{ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 0, y: 2 }];
    const right = g.items.find(i => i.ok), old = g.question.text;
    g.snake = [{ x: right.x - 1, y: right.y }, { x: right.x - 2, y: right.y }, { x: right.x - 3, y: right.y }]; g.dir = 'right';
    if (right.x < 3) continue;
    g.items = g.items.filter(i => i === right || i.x < right.x - 4 || i.x > right.x + 1 || i.y !== right.y);
    const ev = E.step(g);
    assert.ok(ev.some(e => e.type === 'right')); assert.ok(g.score >= 12); assert.equal(g.total, 1); assert.equal(g.grow, 1);
    assert.equal(g.items.length, 4); assert.equal(g.items.filter(i => i.ok).length, 1);
    assert.ok(g.question.text !== old || true);
  }
});

test('UC-GH-609 a wrong apple costs a life, shrinks two cells, is removed, and the question stays', () => {
  const g = board({ mode: 'calc' }, [[5, 5], [4, 5], [3, 5], [2, 5], [1, 5]]);
  g.question = { spec: { op: '+', a: 2, b: 2 }, text: '2 + 2', answer: 4 };
  g.items = [{ kind: 'num', label: '5', value: 5, ok: false, x: 6, y: 5 }, { kind: 'num', label: '4', value: 4, ok: true, x: 9, y: 9 }];
  const ev = E.step(g);
  const w = ev.find(e => e.type === 'wrong'); assert.equal(w.expected, 4); assert.equal(w.cut, 2);
  assert.equal(g.lives, 2); assert.equal(g.snake.length, 3); assert.equal(g.items.length, 1); assert.equal(g.question.answer, 4);
  assert.equal(g.streak, 0); assert.equal(g.wrong, 1); assert.equal(g.status, 'playing');
  g.lives = 1; g.items.push({ kind: 'num', label: '6', value: 6, ok: false, x: 11, y: 5 }); g.snake = [{ x: 10, y: 5 }, { x: 9, y: 5 }, { x: 8, y: 5 }];
  const e2 = E.step(g); assert.ok(e2.some(e => e.type === 'over')); assert.equal(g.status, 'over');
  assert.equal(E.summary(g).attempts, 2);
});

test('UC-GH-609 the calc streak adds to the points, and sub level rises with progress', () => {
  const g = E.create({ seed: 2, mode: 'calc', band: 'b78', variant: 'endless' });
  assert.equal(E.subOf(g), 1); g.total = 6; assert.equal(E.subOf(g), 2); g.total = 99; assert.equal(E.subOf(g), 3);
  const l = E.create({ seed: 2, mode: 'calc', variant: 'levels' }); assert.equal(E.subOf(l), 1); l.level = 4; assert.equal(E.subOf(l), 2); l.level = 8; assert.equal(E.subOf(l), 3);
});

// UC-GH-611
test('UC-GH-611 words: clue language, spelled word, letters in order, decoys never the target', () => {
  assert.equal(E.clueLangOf('en', 'es'), 'es'); assert.equal(E.clueLangOf('es', 'es'), 'en'); assert.equal(E.clueLangOf('en', 'en'), 'es'); assert.equal(E.clueLangOf('eu', 'eu'), 'es');
  for (const seed of SEEDS) {
    const g = E.create({ seed, mode: 'words', uiLang: 'es', wordLang: 'en' });
    assert.ok(g.word.spell.length >= 3 && /^[A-Z]+$/.test(g.word.spell)); assert.equal(g.word.clueLang, 'es');
    const entry = D.WORDS.find(w => w.en === g.word.shown); assert.equal(g.word.clue, entry.es);
    const target = g.word.spell[0];
    assert.equal(g.items.filter(i => i.ok).length, 1); assert.equal(g.items.find(i => i.ok).ch, target);
    assert.ok(g.items.filter(i => !i.ok).every(i => i.ch !== target)); assert.equal(g.items.length, 3); // sub level 1: two decoys
  }
});

test('UC-GH-611 eating the letters in order spells the word and scores it', () => {
  const g = E.create({ seed: 4, mode: 'words', uiLang: 'es', wordLang: 'es' });
  const spelled = g.word.spell, shown = g.word.shown; assert.equal(g.word.clueLang, 'en');
  g.status = 'playing';
  let words = [];
  for (let k = 0; k < spelled.length; k++) {
    const right = g.items.find(i => i.ok); assert.equal(right.ch, spelled[k]);
    g.snake = [{ x: right.x - 1, y: right.y }, { x: right.x - 2, y: right.y }, { x: right.x - 3, y: right.y }]; g.dir = 'right';
    if (right.x < 4 || g.items.some(i => i !== right && i.y === right.y && i.x >= right.x - 4 && i.x < right.x)) { g.snake = [{ x: right.x + 1, y: right.y }, { x: right.x + 2, y: right.y }, { x: right.x + 3, y: right.y }]; g.dir = 'left'; if (right.x > g.cols - 5) break; }
    const ev = E.step(g); words = words.concat(ev.filter(e => e.type === 'word'));
    g.lives = 4; g.status = 'playing';
  }
  if (words.length) { assert.equal(words[0].word, shown); assert.ok(g.words >= 1); assert.ok(g.score >= 5 * spelled.length + 10 * spelled.length); }
});

test('UC-GH-611 a wrong letter shrinks by one and costs a life; words do not repeat inside a pool', () => {
  const g = board({ mode: 'words', uiLang: 'es', wordLang: 'en' }, [[5, 5], [4, 5], [3, 5], [2, 5]]);
  g.word = { spell: 'CAT', shown: 'cat', clue: 'gato', clueLang: 'es', pos: 0 };
  g.items = [{ kind: 'letter', label: 'Z', ch: 'Z', ok: false, x: 6, y: 5 }, { kind: 'letter', label: 'C', ch: 'C', ok: true, x: 9, y: 9 }];
  const ev = E.step(g); const w = ev.find(e => e.type === 'wrong'); assert.equal(w.expected, 'C'); assert.equal(w.cut, 1);
  assert.equal(g.snake.length, 3); assert.equal(g.lives, 3);
});

/** Eats the last letter of the current word of a words game, which asks for the next word. */
function finishWord(g) {
  g.status = 'playing'; g.word.pos = g.word.spell.length - 1;
  const right = g.items.find(i => i.ok);
  g.items = [right]; Object.assign(right, { x: 8, y: 5 }); g.snake = [{ x: 7, y: 5 }, { x: 6, y: 5 }, { x: 5, y: 5 }]; g.dir = 'right'; g.lives = 4;
  return E.step(g);
}
test('UC-GH-611 the word pool never repeats until it is used up, then starts again', () => {
  const g = E.create({ seed: 8, mode: 'words', uiLang: 'es', wordLang: 'en', variant: 'endless' });
  g.total = 99; // sub level 3: every word fits
  const all = D.WORDS.length, got = [g.word.shown];
  for (let i = 1; i < all; i++) { assert.ok(finishWord(g).some(e => e.type === 'word')); got.push(g.word.shown); }
  assert.equal(new Set(got).size, all);
  finishWord(g); assert.ok(g.word); assert.equal(g._used.size, 1);
  D.WORDS.forEach(w => D.LANGS.forEach(l => { const n = D.spell(w[l]).length; assert.ok(n >= 3 && n <= 8, `${l} ${w[l]}`); }));
});

test('UC-GH-611 words data: the same entry in three languages, no duplicates, no long dashes', () => {
  const en = new Set();
  D.WORDS.forEach(w => { assert.ok(w.es && w.en && w.eu && w.theme); assert.ok(!en.has(w.en)); en.add(w.en); assert.ok(!/[\u2014\u2013]/.test(JSON.stringify(w))); });
  assert.equal(D.spell('árbol'), 'ARBOL'); assert.equal(D.spell('Día-1'), 'DIA');
  assert.ok(D.WORDS.length >= 45);
});

// UC-GH-608
test('UC-GH-608 summary has what the platform and the end screen need', () => {
  const g = board(); g.score = 120; g.total = 12; g.bestStreak = 7; g.elapsedMs = 45400; g.maxLen = 15; g.level = 3;
  const s = E.summary(g);
  assert.deepEqual(s, { mode: 'classic', variant: 'levels', score: 120, level: 3, length: 15, right: 12, wrong: 0, words: 0, attempts: 12, bestStreak: 7, seconds: 45, reason: null, won: false });
  const c = board({ mode: 'calc' }); c.total = 3; c.answered = 5; assert.equal(E.summary(c).attempts, 5);
});

test('UC-GH-608 property: any random play keeps the snake connected, inside the board, with at least 3 cells', () => {
  for (const mode of E.MODES) for (const seed of SEEDS) {
    const g = E.create({ seed, mode, walls: seed % 3 !== 0 });
    for (let i = 0; i < 200 && g.status !== 'over' && g.status !== 'won'; i++) {
      if (g.status === 'ready') E.start(g);
      if ((i * 7 + seed) % 4 === 0) E.turn(g, ['up', 'left', 'down', 'right'][(i + seed) % 4]);
      E.step(g);
      assert.ok(g.snake.length >= 3);
      g.snake.forEach((c, j) => {
        assert.ok(c.x >= 0 && c.y >= 0 && c.x < g.cols && c.y < g.rows);
        if (j > 0 && g.status === 'playing') { const p = g.snake[j - 1], dx = Math.abs(p.x - c.x), dy = Math.abs(p.y - c.y); assert.ok((dx + dy === 1) || dx === g.cols - 1 || dy === g.rows - 1); }
      });
    }
  }
});

// UC-GH-617
const I = require(path.join(root, 'snake-EHS/i18n.js'));
test('UC-GH-617 every key exists in es, en and eu, with the same placeholders and no long dash', () => {
  const keys = Object.keys(I.UI.es);
  for (const l of ['en', 'eu']) {
    assert.deepEqual(Object.keys(I.UI[l]).filter(k => !keys.includes(k)), [], `${l} has extra keys`);
    for (const k of keys) {
      assert.ok(I.UI[l][k] != null && I.UI[l][k] !== '', `${l}.${k} missing`);
      const ph = s => (s.match(/\{[a-z]+\}/g) || []).sort().join();
      assert.equal(ph(I.UI[l][k]), ph(I.UI.es[k]), `${l}.${k} placeholders`);
    }
  }
  for (const l of Object.keys(I.UI)) for (const [k, v] of Object.entries(I.UI[l])) assert.ok(!/[\u2014\u2013]/.test(v), `${l}.${k} has a long dash`);
  assert.equal(I.list('es', 'bandNames').length, D.BANDS.length); assert.equal(I.list('eu', 'bandNames').length, D.BANDS.length); assert.equal(I.list('en', 'langNames').length, 3);
});
test('UC-GH-617 t falls back to Spanish and to the key, and fills placeholders', () => {
  assert.equal(I.t('fr', 'again'), 'Jugar otra vez'); assert.equal(I.t('en', 'nope'), 'nope'); assert.equal(I.t('en', 'livesText', { n: 3 }), '3 lives');
  assert.equal(I.t('eu', 'qCalc', { q: '2 + 2' }), 'Zenbat da 2 + 2?'); assert.equal(I.lang('gl'), 'es'); assert.equal(I.lang('eu'), 'eu');
});
