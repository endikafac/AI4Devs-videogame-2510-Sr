import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const root = path.resolve(import.meta.dirname, '../..');
const FILE = path.join(root, 'platform/kit/mastery.js');
const M = createRequire(import.meta.url)(FILE);
const DAY = 86400000;
const R = { min: 2, max: 4 };
const run = (results, range = R, t0 = 1000) => {
  let s = null;
  results.forEach((result, i) => { s = M.step(s, { result, at: t0 + i * DAY }, range); });
  return s;
};

test('U-MASTERY: loads as a browser global when module is undefined', () => {
  const code = fs.readFileSync(FILE, 'utf8');
  const self = {};
  const api = new Function('self', 'module', code + '\nreturn self.Mastery;')(self, undefined);
  assert.deepEqual(Object.keys(api).sort(), ['BAND_RANGES', 'RULES', 'fromAttempts', 'initial', 'missed', 'range', 'rangeForBand', 'step']);
});

test('U-MASTERY-RANGE: ranges are clamped to 1..12, swapped when reversed, defaulted when not numbers', () => {
  assert.deepEqual(M.range(), { min: 1, max: 5 });
  assert.deepEqual(M.range(0, 99), { min: 1, max: 12 });
  assert.deepEqual(M.range(6, 3), { min: 3, max: 6 });
  assert.deepEqual(M.range('x', undefined), { min: 1, max: 5 });
  assert.deepEqual(M.range(2.6, 4.2), { min: 3, max: 4 });
  assert.deepEqual(M.rangeForBand('b78'), { min: 2, max: 4 });
  assert.deepEqual(M.rangeForBand('adult'), { min: 8, max: 12 });
  assert.deepEqual(M.rangeForBand('nope'), { min: 1, max: 5 });
  assert.deepEqual(M.rangeForBand(undefined), { min: 1, max: 5 });
});

test('U-MASTERY-RANGE: every age band of AgeLevel has a range, in order and inside 1..12', () => {
  const A = createRequire(import.meta.url)(path.join(root, 'platform/agelevel.js'));
  let prev = 0;
  for (const b of A.BANDS) {
    const r = M.rangeForBand(b);
    assert.ok(M.BAND_RANGES[b], b);
    assert.ok(r.min >= 1 && r.max <= 12 && r.min <= r.max);
    assert.ok(r.max >= prev, 'bands do not go down');
    prev = r.max;
  }
});

test('UC-GH-375 initial state starts at the bottom of the range, never seen', () => {
  assert.deepEqual(M.initial(R, 50), { level: 2, streak: 0, wrongs: 0, box: 0, attempts: 0, lastSeen: 50, nextDue: 50 });
  assert.deepEqual(M.initial(), { level: 1, streak: 0, wrongs: 0, box: 0, attempts: 0, lastSeen: 0, nextDue: 0 });
  assert.equal(M.initial({ min: 3, max: 4 }).level, 3);
});

test('UC-GH-376 level goes up after 3 correct in a row, the streak restarts, never above the range', () => {
  assert.equal(run(['correct', 'correct']).level, 2);
  assert.equal(run(['correct', 'correct']).streak, 2);
  const up = run(['correct', 'completed', 'correct']);
  assert.equal(up.level, 3); assert.equal(up.streak, 0);
  assert.equal(run(Array(6).fill('correct')).level, 4);
  assert.equal(run(Array(30).fill('correct')).level, 4, 'capped at max');
  assert.equal(run(['correct', 'wrong', 'correct', 'correct']).level, 2, 'a wrong breaks the streak');
  assert.equal(run(['correct', 'partial', 'correct', 'correct']).level, 2, 'a partial breaks the streak too');
});

test('UC-GH-377 level goes down after 3 wrong in a row, never below the range', () => {
  const s = run(['correct', 'correct', 'correct', 'wrong', 'wrong']);
  assert.equal(s.level, 3); assert.equal(s.wrongs, 2);
  const down = run(['correct', 'correct', 'correct', 'wrong', 'wrong', 'wrong']);
  assert.equal(down.level, 2); assert.equal(down.wrongs, 0);
  assert.equal(run(Array(20).fill('wrong')).level, 2, 'floored at min');
  assert.equal(run(['wrong', 'wrong', 'correct', 'wrong']).wrongs, 1, 'a correct resets the run of errors');
  assert.equal(run(['wrong', 'wrong', 'partial', 'wrong']).level, 2, 'a partial does not count as an error');
  assert.equal(run(['wrong', 'wrong', 'partial', 'wrong']).wrongs, 0, 'third error after a partial restarts the count at level 2 floor');
});

test('UC-GH-375 the level is pulled back into a range that changed (a child moved band)', () => {
  const s = run(['correct', 'correct', 'correct', 'correct', 'correct', 'correct']);   // level 4 in 2..4
  assert.equal(M.step(s, { result: 'partial', at: 9 }, { min: 1, max: 2 }).level, 2);
  assert.equal(M.step(s, { result: 'partial', at: 9 }, { min: 6, max: 8 }).level, 6);
});

test('UC-GH-375 next due follows the box: 1, 2, 4, 8, 16, 32 days, capped; wrong goes back to one day', () => {
  let s = null; const due = [];
  for (let i = 0; i < 7; i++) { s = M.step(s, { result: 'correct', at: 0 }, R); due.push(s.nextDue / DAY); }
  assert.deepEqual(due, [2, 4, 8, 16, 32, 32, 32]);
  assert.equal(s.box, 5);
  const w = M.step(s, { result: 'wrong', at: 5 * DAY }, R);
  assert.equal(w.box, 0); assert.equal(w.nextDue, 6 * DAY);
  const p = M.step(s, { result: 'partial', at: 0 }, R);
  assert.equal(p.box, 4); assert.equal(p.nextDue, 16 * DAY);
  assert.equal(M.step(M.initial(R), { result: 'partial', at: 0 }, R).box, 0, 'box never below 0');
});

test('U-MASTERY-STEP: counts attempts, keeps the latest lastSeen, does not mutate the input, tolerates junk', () => {
  const a = M.step(null, { result: 'correct', at: 500 }, R);
  assert.equal(a.attempts, 1); assert.equal(a.lastSeen, 500);
  const frozen = Object.freeze({ ...a });
  const b = M.step(frozen, { result: 'wrong', at: 100 }, R);
  assert.equal(b.attempts, 2); assert.equal(b.lastSeen, 500, 'an older attempt does not move lastSeen back');
  assert.equal(frozen.attempts, 1);
  const c = M.step(null, { result: 'banana' }, R);
  assert.equal(c.wrongs, 1, 'an unknown result counts as wrong');
  assert.equal(c.lastSeen, 0);
  assert.equal(M.step(null, null, R).attempts, 1);
  assert.equal(M.step(null, { result: 'correct', at: 1 }).level, 1, 'default range');
});

test('UC-GH-375 fromAttempts groups by skill, sorts by time (stable), takes a range per skill or one for all', () => {
  const list = [
    { skill: 'sum', result: 'correct', at: 3 }, { skill: 'sum', result: 'correct', at: 1 }, { skill: 'sum', result: 'correct', at: 2 },
    { skill: 'sub', result: 'wrong', at: 5 }, { skill: 'sub', result: 'wrong', at: 5 }, { skill: 'sub', result: 'wrong', at: 5 },
  ];
  const copy = JSON.parse(JSON.stringify(list));
  const s = M.fromAttempts(list, R);
  assert.deepEqual(list, copy, 'input untouched');
  assert.equal(s.sum.level, 3); assert.equal(s.sum.lastSeen, 3);
  assert.equal(s.sub.level, 2); assert.equal(s.sub.attempts, 3);
  const per = M.fromAttempts(list, { sum: { min: 5, max: 6 }, sub: { min: 1, max: 1 } });
  assert.equal(per.sum.level, 6); assert.equal(per.sub.level, 1);
  assert.deepEqual(M.fromAttempts([], R), {});
  assert.deepEqual(M.fromAttempts(null, R), {});
  assert.equal(M.fromAttempts([{ skill: 'x', result: 'correct', at: 1 }]).x.level, 1, 'no ranges: default');
  assert.equal(M.fromAttempts([{ skill: 'x', result: 'correct', at: 1 }], { y: { min: 3, max: 4 } }).x.level, 1, 'skill without own range uses the default');
});

test('UC-GH-375 missed: errors first, then due or never succeeded; healthy skills are left out', () => {
  const now = 10 * DAY;
  const states = {
    ok: { wrongs: 0, box: 3, nextDue: now + DAY },
    errs: { wrongs: 2, box: 0, nextDue: now + DAY },
    due: { wrongs: 0, box: 2, nextDue: now - 1 },
    fresh: { wrongs: 0, box: 0, nextDue: now + DAY },
    zdue: { wrongs: 0, box: 2, nextDue: now },
  };
  const m = M.missed(states, now);
  assert.deepEqual(m.map(x => x.skill), ['errs', 'due', 'fresh', 'zdue']);
  assert.equal(m[0].skill, 'errs'); assert.equal(m[0].weight, 1 + 4 + 1);
  assert.ok(!m.some(x => x.skill === 'ok'));
  assert.equal(m.find(x => x.skill === 'due').weight, 2);
  assert.equal(m.find(x => x.skill === 'fresh').weight, 2);
  assert.equal(m.findIndex(x => x.skill === 'due') < m.findIndex(x => x.skill === 'zdue'), true, 'ties are alphabetical');
  assert.deepEqual(M.missed(null, now), []);
});
