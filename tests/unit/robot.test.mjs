import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '../..');
const E = require(path.join(root, 'robot-EFC/engine.js'));
const DATA = require(path.join(root, 'robot-EFC/data.js'));
const Rnd = require(path.join(root, 'platform/kit/random.js'));

const F = { t: 'fwd' }, L = { t: 'left' }, R = { t: 'right' }, CALL = { t: 'call' };
const rep = (n, body) => ({ t: 'repeat', n, body });
const iff = (c, a, b = []) => ({ t: 'if', c, then: a, else: b });
const lvl = (rows, allow = ['fwd', 'left', 'right'], extra = {}) => E.parseLevel({ id: 't', band: 'b78', rows, allow, ...extra });
const prog = (main, fn) => (fn ? { main, fn } : { main });
const RING = ['>...', '###.', '###.', 'G...'];

// ---- levels ----
test('should_parse_rows_when_level_is_valid', () => {
  const l = lvl(['>.*', '#rG']);
  assert.equal(l.w, 3); assert.equal(l.h, 2);
  assert.deepEqual(l.start, { x: 0, y: 0, d: 1 });
  assert.deepEqual(l.goal, { x: 2, y: 1 });
  assert.deepEqual(l.stars, [[2, 0]]);
  assert.deepEqual(l.tiles, ['...', '#rG']);
  assert.deepEqual(l.allow.colors, ['r']);
  assert.equal(l.allow.maxRepeat, 9);
  assert.equal(l.budget, 8);
  assert.equal(lvl(['>.G'], ['fwd'], { budget: 3, maxRepeat: 4, concept: 'x', min: 2 }).budget, 3);
  assert.equal(lvl(['>.G'], ['fwd'], { maxRepeat: 4 }).allow.maxRepeat, 4);
  assert.equal(E.parseLevel({ id: 'a', band: 'b56', rows: ['>.G'] }).budget, 6);
  assert.deepEqual(E.parseLevel({ id: 'a', band: 'b56', rows: ['>.G'] }).allow.blocks, ['fwd', 'left', 'right']);
});

test('should_reject_when_level_is_malformed', () => {
  for (const def of [null, {}, { rows: [] }, { rows: ['>.G', '..'] }, { rows: ['..G'] }, { rows: ['>..'] }, { rows: ['>>G'] }, { rows: ['>GG'] }, { rows: ['>.G?'] }]) {
    assert.throws(() => E.parseLevel(def), Error, JSON.stringify(def));
  }
});

test('should_describe_level_with_one_based_positions', () => {
  const f = E.facts(lvl(['>.*', '#rG']));
  assert.deepEqual(f, { w: 3, h: 2, start: [1, 1], dir: 1, goal: [3, 2], stars: [[3, 1]], walls: [[1, 2]], colors: { r: [[2, 2]], b: [], y: [] } });
});

test('should_give_same_key_only_to_same_level', () => {
  const a = lvl(['>.G']), b = lvl(['>.G']), c = lvl(['>*G']), d = lvl(['<.G']);
  assert.equal(E.levelKey(a), E.levelKey(b));
  assert.notEqual(E.levelKey(a), E.levelKey(c));
  assert.notEqual(E.levelKey(a), E.levelKey(d));
});

test('should_treat_outside_as_wall', () => {
  const l = lvl(['>.G']);
  for (const [x, y] of [[-1, 0], [0, -1], [3, 0], [0, 1]]) assert.equal(E.tileAt(l, x, y), '#');
  assert.equal(E.tileAt(l, 2, 0), 'G'); assert.equal(E.tileAt(l, 0, 0), '.');
});

// ---- interpreter semantics ----
test('should_win_when_program_ends_on_goal', () => {
  const r = E.run(lvl(['>.G']), prog([F, F]));
  assert.equal(r.status, 'won'); assert.equal(r.steps, 2); assert.equal(r.x, 2); assert.equal(r.atGoal, true);
  assert.deepEqual(r.trace.map(e => e.path), ['main.0', 'main.1']);
  assert.deepEqual(r.trace.map(e => e.x), [1, 2]);
  assert.deepEqual(r.trace.map(e => e.step), [1, 2]);
});

test('should_end_lost_when_program_stops_before_goal', () => {
  const r = E.run(lvl(['>.G']), prog([F]));
  assert.equal(r.status, 'lost'); assert.equal(r.atGoal, false); assert.equal(r.x, 1);
  assert.equal(E.run(lvl(['>.G']), prog([])).status, 'lost');
});

test('should_end_lost_when_program_passes_the_goal_and_goes_on', () => {
  assert.equal(E.run(lvl(['>.G.']), prog([F, F, F])).status, 'lost');
});

test('should_turn_left_and_right_through_four_directions', () => {
  const l = lvl(['>.G']);
  assert.equal(E.run(l, prog([R])).d, 2);
  assert.equal(E.run(l, prog([R, R, R])).d, 0);
  assert.equal(E.run(l, prog([L])).d, 0);
  assert.equal(E.run(l, prog([L, L])).d, 3);
  assert.equal(E.run(l, prog([R, R, R, R])).d, 1);
  assert.equal(E.run(l, prog([L, L, L, L])).d, 1);
});

test('should_move_in_each_direction', () => {
  const l = lvl(['G..', '.v.', '...']);
  const go = n => { const r = E.run(l, prog([...Array(n).fill(R), F])); return [r.x, r.y]; };
  assert.deepEqual(go(0), [1, 2]); assert.deepEqual(go(1), [0, 1]); assert.deepEqual(go(2), [1, 0]); assert.deepEqual(go(3), [2, 1]);
});

test('should_crash_when_walking_into_a_wall', () => {
  const r = E.run(lvl(['>#G']), prog([F, F]));
  assert.equal(r.status, 'crash'); assert.equal(r.steps, 1); assert.equal(r.x, 0);
  const last = r.trace[r.trace.length - 1];
  assert.equal(last.ok, false); assert.equal(last.reason, 'wall'); assert.equal(last.path, 'main.0');
});

test('should_crash_when_walking_off_the_grid_on_each_side', () => {
  const edge = (rows, turns) => E.run(lvl(rows), prog([...turns, F]));
  assert.equal(edge(['>G'], []).status, 'won');
  assert.equal(edge(['G>'], []).trace.at(-1).reason, 'edge');
  assert.equal(edge(['>G'], [L]).trace.at(-1).reason, 'edge');
  assert.equal(edge(['>G'], [R]).trace.at(-1).reason, 'edge');
  assert.equal(edge(['>G'], [L, L]).trace.at(-1).reason, 'edge');
  assert.equal(edge(['v', 'G'], []).status, 'won');
  assert.equal(edge(['G', 'v'], []).trace.at(-1).reason, 'edge');
});

test('should_collect_each_star_once_and_need_all_of_them', () => {
  const r = E.run(lvl(['>*.G']), prog([F, F, F]));
  assert.equal(r.status, 'won'); assert.equal(r.collected, 1); assert.equal(r.total, 1);
  assert.deepEqual(r.trace.map(e => e.star), [true, false, false]);
  assert.equal(E.run(lvl(['>*G', '.*.']), prog([F, F])).status, 'lost');
  const back = E.run(lvl(['>*G']), prog([F, L, L, F, L, L, F, F]));
  assert.equal(back.collected, 1); assert.equal(back.trace.filter(e => e.star).length, 1); assert.equal(back.status, 'won');
});

test('should_repeat_body_n_times', () => {
  const r = E.run(lvl(['>....G']), prog([rep(5, [F])]));
  assert.equal(r.status, 'won'); assert.equal(r.x, 5);
  assert.equal(r.trace[0].t, 'repeat'); assert.equal(r.trace[0].path, 'main.0'); assert.equal(r.trace[1].path, 'main.0.body.0');
  assert.equal(E.run(lvl(['>.G']), prog([rep(0, [F])])).x, 0);
  assert.equal(E.run(lvl(['>.G']), prog([rep(1, [F])])).x, 1);
  assert.equal(E.run(lvl(['>...G']), prog([rep(2, [F, F])])).status, 'won');
});

test('should_run_nested_loops', () => {
  const r = E.run(lvl(RING), prog([rep(3, [rep(3, [F]), R])]));
  assert.equal(r.status, 'won'); assert.equal(r.x, 0); assert.equal(r.y, 3);
  assert.equal(r.trace.filter(e => e.t === 'fwd').length, 9);
});

test('should_count_steps_for_every_executed_block_and_loop_pass', () => {
  const r = E.run(lvl(['>...G']), prog([rep(3, [F]), F]));
  // repeat (1) + three F (3) + two extra passes (2) + F (1)
  assert.equal(r.steps, 7); assert.equal(r.status, 'won');
});

test('should_choose_branch_by_tile_colour', () => {
  const l = lvl(['>.r.', '..G.'], ['fwd', 'left', 'right', 'if']);
  const r = E.run(l, prog([F, F, iff('r', [R, F], [F])]));
  assert.equal(r.status, 'won'); assert.deepEqual([r.x, r.y], [2, 1]);
  assert.equal(r.trace[2].cond, true); assert.equal(r.trace[2].path, 'main.2'); assert.equal(r.trace[3].path, 'main.2.then.0');
  const other = E.run(l, prog([F, iff('r', [R, F], [F])]));
  assert.equal(other.trace[1].cond, false); assert.equal(other.trace[2].path, 'main.1.else.0');
  assert.equal(other.x, 2);
  assert.equal(E.run(l, prog([F, F, iff('b', [R, F])])).x, 2);
});

test('should_run_the_function_on_call', () => {
  const l = lvl(['>..G'], ['fwd', 'call']);
  const r = E.run(l, prog([CALL, CALL], [F]));
  assert.equal(r.x, 2); assert.equal(r.trace[0].path, 'main.0'); assert.equal(r.trace[1].path, 'fn.0');
  assert.equal(E.run(l, prog([CALL, CALL, CALL], [F])).status, 'won');
  assert.equal(E.run(l, prog([CALL])).x, 0);
  assert.equal(E.run(l, prog([CALL], [])).status, 'lost');
});

test('should_replay_the_same_trace_for_the_same_program', () => {
  const p = prog([rep(3, [rep(3, [F]), R])]);
  assert.deepEqual(E.run(lvl(RING), p), E.run(lvl(RING), p));
});

test('should_let_generators_override_the_colour_an_if_sees', () => {
  const l = lvl(['>.G'], ['fwd', 'if']);
  const p = prog([iff('r', [F], [F, F])]);
  assert.equal(E.run(l, p, { colorAt: () => 'r' }).x, 1);
  assert.equal(E.run(l, p, { colorAt: () => '.' }).x, 2);
});

// ---- limits: adversarial programs ----
test('should_stop_a_huge_repeat_with_limit', () => {
  const r = E.run(lvl(['>.G']), prog([rep(1e9, [L, R])]));
  assert.equal(r.status, 'limit'); assert.equal(r.steps, E.MAX_STEPS); assert.ok(r.trace.length <= E.MAX_STEPS);
});

test('should_stop_nested_repeats_that_multiply', () => {
  let p = [L];
  for (let i = 0; i < 6; i++) p = [rep(99, p)];
  const t0 = Date.now();
  const r = E.run(lvl(['>.G']), prog(p));
  assert.equal(r.status, 'limit'); assert.ok(Date.now() - t0 < 2000);
});

test('should_stop_an_empty_loop_that_never_moves', () => {
  assert.equal(E.run(lvl(['>.G']), prog([rep(Number.MAX_SAFE_INTEGER, [])])).status, 'limit');
  assert.equal(E.run(lvl(['>.G']), prog([rep(Number.MAX_SAFE_INTEGER, [rep(0, [])])])).status, 'limit');
});

test('should_stop_deep_recursion_with_depth', () => {
  const l = lvl(['>.G'], ['fwd', 'call']);
  const r = E.run(l, prog([CALL], [CALL]));
  assert.equal(r.status, 'depth'); assert.equal(r.trace.at(-1).reason, 'depth'); assert.equal(r.trace.at(-1).ok, false);
  assert.equal(r.steps, E.MAX_DEPTH + 1);
  assert.equal(E.run(l, prog([CALL], [CALL, CALL])).status, 'depth');
  assert.equal(E.run(l, prog([CALL], [CALL]), { maxDepth: 2 }).steps, 3);
});

test('should_free_the_depth_when_a_call_returns', () => {
  const l = lvl(['>.G'], ['fwd', 'call']);
  const many = E.run(l, prog(Array(E.MAX_DEPTH + 5).fill(CALL), [F]), { maxSteps: 1000 });
  assert.equal(many.status, 'crash');
  assert.equal(E.run(l, prog(Array(E.MAX_DEPTH + 5).fill(CALL), [])).status, 'lost');
});

test('should_stop_recursion_that_moves_until_it_crashes', () => {
  const r = E.run(lvl(['>...G'], ['fwd', 'call']), prog([CALL], [F, CALL]));
  assert.equal(r.status, 'crash');
});

test('should_honour_custom_limits', () => {
  assert.equal(E.run(lvl(['>.G']), prog([rep(50, [L])]), { maxSteps: 10 }).status, 'limit');
  assert.equal(E.run(lvl(['>.G']), prog([F, F]), { maxSteps: 2 }).status, 'won');
});

test('should_reject_programs_that_are_not_well_formed', () => {
  const l = lvl(['>.G']);
  const bad = [null, undefined, 5, 'x', {}, { main: 5 }, { main: [], fn: 5 }, { main: [null] }, { main: [5] }, { main: [{}] }, { main: [{ t: 'jump' }] },
    { main: [{ t: 'repeat', n: 2 }] }, { main: [{ t: 'repeat', n: 2.5, body: [] }] }, { main: [{ t: 'repeat', n: -1, body: [] }] }, { main: [{ t: 'repeat', n: '3', body: [] }] },
    { main: [{ t: 'if', c: 'z', then: [], else: [] }] }, { main: [{ t: 'if', c: 'r', then: [] }] }, { main: [{ t: 'if', c: 'r', else: [] }] },
    { main: [{ t: '__proto__' }] }, { main: [{ t: 'toString' }] }];
  for (const p of bad) {
    const r = E.run(l, p);
    assert.equal(r.status, 'invalid', JSON.stringify(p)); assert.equal(r.reason, 'shape'); assert.equal(r.trace.length, 0); assert.equal(r.steps, 0);
    assert.equal(E.validate(l, p).ok, false);
  }
});

test('should_reject_programs_that_are_too_big_or_too_deep', () => {
  const l = lvl(['>.G']);
  assert.equal(E.run(l, prog(Array(E.MAX_NODES + 1).fill(F))).reason, 'too_big');
  assert.equal(E.shapeError(prog(Array(E.MAX_NODES).fill(F))), null);
  let deep = [F];
  for (let i = 0; i < 20; i++) deep = [rep(2, deep)];
  assert.equal(E.run(l, prog(deep)).reason, 'too_deep');
  assert.equal(E.run(l, { main: [], fn: deep }).reason, 'too_deep');
  let ok = [F];
  for (let i = 0; i < 10; i++) ok = [rep(2, ok)];
  assert.equal(E.shapeError(prog(ok)), null);
  assert.equal(E.shapeError(prog([iff('r', Array(E.MAX_NODES).fill(F), [F])])), 'too_big');
  assert.equal(E.shapeError(prog([iff('r', [], Array(E.MAX_NODES).fill(F))])), 'too_big');
});

test('should_never_touch_global_scope_or_eval', () => {
  const l = lvl(['>.G']);
  globalThis.__robotPwned = false;
  for (const b of [{ t: 'eval', code: 'globalThis.__robotPwned = true' }, { t: 'fwd', code: 'globalThis.__robotPwned = true' }, { t: 'constructor' }]) E.run(l, prog([b]));
  assert.equal(globalThis.__robotPwned, false);
  delete globalThis.__robotPwned;
});

// ---- cost and validation ----
test('should_count_every_block_of_main_and_function', () => {
  assert.equal(E.cost(prog([])), 0);
  assert.equal(E.cost(prog([F, F])), 2);
  assert.equal(E.cost(prog([rep(3, [F, R])])), 3);
  assert.equal(E.cost(prog([iff('r', [F], [L, L]), F])), 5);
  assert.equal(E.cost(prog([CALL, CALL], [F, R])), 4);
});

test('should_validate_against_the_level', () => {
  const l = lvl(['>..G'], ['fwd', 'repeat', 'call'], { budget: 4, maxRepeat: 5 });
  const v = p => E.validate(l, p);
  assert.deepEqual(v(prog([rep(3, [F])])), { ok: true, errors: [], cost: 2 });
  assert.deepEqual(v(prog([L])).errors, ['not_allowed']);
  assert.deepEqual(v(prog([F, F, F, F, F])).errors, ['budget']);
  assert.deepEqual(v(prog([rep(1, [F])])).errors, ['repeat_range']);
  assert.deepEqual(v(prog([rep(6, [F])])).errors, ['repeat_range']);
  assert.equal(v(prog([rep(5, [F])])).ok, true); assert.equal(v(prog([rep(2, [F])])).ok, true);
  assert.deepEqual(v(prog([CALL], [CALL])).errors, ['recursion']);
  assert.deepEqual(v(prog([CALL], [F])).errors, []);
  assert.deepEqual(v(prog([iff('r', [F])])).errors, ['not_allowed']);
  assert.deepEqual(v(prog([L, L, L, L, L])).errors, ['not_allowed', 'budget']);
  assert.deepEqual(v({ main: 3 }), { ok: false, errors: ['shape'], cost: 0 });
  assert.deepEqual(v(prog([rep(3, [rep(3, [L])])])).errors, ['not_allowed']);
  const withIf = lvl(['>r.G'], ['fwd', 'if'], { budget: 4 });
  assert.deepEqual(E.validate(withIf, prog([iff('r', [F])])).errors, []);
  assert.deepEqual(E.validate(withIf, prog([iff('b', [F])])).errors, ['not_allowed']);
});

// ---- stars ----
test('should_give_stars_from_the_minimum', () => {
  assert.equal(E.stars(4, 4), 3); assert.equal(E.stars(5, 4), 3); assert.equal(E.stars(3, 4), 3);
  assert.equal(E.stars(6, 4), 2); assert.equal(E.stars(7, 4), 1);
  assert.equal(E.stars(9, 6), 2); assert.equal(E.stars(8, 6), 2); assert.equal(E.stars(7, 6), 3); assert.equal(E.stars(10, 6), 1);
  assert.equal(E.stars(2, 2), 3); assert.equal(E.stars(3, 2), 3); assert.equal(E.stars(4, 2), 1); assert.equal(E.stars(3, 3), 3); assert.equal(E.stars(5, 3), 2);
});

// ---- hints ----
test('should_suggest_the_next_block_of_the_solution', () => {
  const sol = prog([F, rep(3, [F, R]), L]);
  assert.deepEqual(E.hint(prog([]), sol), { kind: 'add', list: 'main', block: F });
  assert.deepEqual(E.hint(prog([F]), sol), { kind: 'add', list: 'main', block: rep(3, [F, R]) });
  assert.deepEqual(E.hint(prog([F, rep(3, [])]), sol), { kind: 'add', list: 'main.1.body', block: F });
  assert.deepEqual(E.hint(prog([F, rep(3, [F])]), sol), { kind: 'add', list: 'main.1.body', block: R });
  assert.deepEqual(E.hint(prog([F, rep(3, [F, R])]), sol), { kind: 'add', list: 'main', block: L });
  assert.equal(E.hint(prog([F, rep(3, [F, R]), L]), sol), null);
  assert.deepEqual(E.hint(prog([R]), sol), { kind: 'remove', list: 'main', index: 0 });
  assert.deepEqual(E.hint(prog([F, rep(2, [F, R])]), sol), { kind: 'times', list: 'main', index: 1, n: 3 });
  assert.deepEqual(E.hint(prog([F, rep(2, [F, L])]), sol), { kind: 'remove', list: 'main.1.body', index: 1 });
  assert.deepEqual(E.hint(prog([F, rep(3, [F, L])]), sol), { kind: 'remove', list: 'main.1.body', index: 1 });
  assert.deepEqual(E.hint(prog([F, rep(3, [F, R]), L, F]), sol), { kind: 'remove', list: 'main', index: 3 });
  assert.deepEqual(E.hint(prog([iff('r', [F])]), prog([iff('b', [F])])), { kind: 'remove', list: 'main', index: 0 });
  assert.deepEqual(E.hint(prog([iff('r', [F], [])]), prog([iff('r', [F], [R])])), { kind: 'add', list: 'main.0.else', block: R });
  assert.deepEqual(E.hint(prog([CALL]), prog([CALL], [F, F])), { kind: 'add', list: 'fn', block: F });
  assert.deepEqual(E.hint(prog([CALL], [F]), prog([CALL], [F, F])), { kind: 'add', list: 'fn', block: F });
  assert.equal(E.hint(prog([CALL], [F, F]), prog([CALL], [F, F])), null);
  assert.deepEqual(E.hint(prog([CALL], [R]), prog([CALL], [F])), { kind: 'remove', list: 'fn', index: 0 });
});

// ---- solver ----
test('should_find_the_minimum_number_of_blocks', () => {
  const cases = [[['>.G'], 2], [['>...G'], 4], [['>.', '#G'], 3], [['G.', '#.', '>.'], 6]];
  for (const [rows, min] of cases) {
    const l = lvl(rows, ['fwd', 'left', 'right'], { budget: 8 });
    const s = E.solve(l);
    assert.equal(s.status, 'solved'); assert.equal(s.min, min, rows.join('/'));
    assert.equal(E.run(l, s.program).status, 'won'); assert.equal(E.cost(s.program), min);
  }
});

test('should_use_loops_when_they_are_cheaper', () => {
  const l = lvl(['>.......G'], ['fwd', 'repeat'], { budget: 6 });
  const s = E.solve(l);
  assert.equal(s.min, 2); assert.deepEqual(s.program.main, [rep(8, [F])]);
  assert.equal(E.solve(lvl(['>.......G'], ['fwd'], { budget: 7 })).status, 'unsolvable');
  assert.equal(E.solve(lvl(['>.......G'], ['fwd'], { budget: 8 })).min, 8);
  assert.equal(E.solve(lvl(['>.......G'], ['fwd', 'repeat'], { budget: 6, maxRepeat: 3 })).min, 4);
});

test('should_use_colour_tests_when_they_are_cheaper', () => {
  const l = lvl(['>.r', '##.', '##.', 'G.r'], ['fwd', 'left', 'right', 'repeat', 'if'], { budget: 8 });
  const s = E.solve(l);
  assert.equal(s.status, 'solved'); assert.equal(s.min, 4);
  assert.ok(JSON.stringify(s.program).includes('"if"'));
  assert.equal(E.run(l, s.program).status, 'won');
});

const STAIRS = ['>.###', '#..##', '##..#', '###..', '####G'];

test('should_use_the_function_when_it_is_cheaper', () => {
  const stairs = lvl(STAIRS, ['fwd', 'left', 'right', 'call'], { budget: 10 });
  const s = E.solve(stairs);
  assert.equal(s.min, 8); assert.equal(s.program.main.length, 4); assert.equal(s.program.fn.length, 4);
  assert.equal(E.run(stairs, s.program).status, 'won');
  assert.ok(E.validate(stairs, s.program).ok);
  assert.notEqual(E.solve(stairs, { fnMax: 2 }).min, 8);
});

test('should_prefer_no_function_when_it_does_not_pay', () => {
  const s = E.solve(lvl(['>.G'], ['fwd', 'call'], { budget: 5 }));
  assert.equal(s.min, 2); assert.deepEqual(s.program.fn, []);
});

test('should_require_every_star_in_the_solution', () => {
  const l = lvl(['G..', '...', '*^.'], ['fwd', 'left', 'right'], { budget: 8 });
  const s = E.solve(l);
  assert.equal(s.min, 5);
  assert.equal(E.run(l, s.program).collected, 1);
});

test('should_report_unsolvable_and_capped', () => {
  assert.equal(E.solve(lvl(['>#G'], ['fwd', 'left', 'right'], { budget: 6 })).status, 'unsolvable');
  const hard = lvl(RING, ['fwd', 'left', 'right', 'repeat'], { budget: 6 });
  const capped = E.solve(hard, { maxNodes: 10 });
  assert.equal(capped.status, 'capped'); assert.ok(capped.nodes > 0);
  const fnHard = lvl(STAIRS, ['fwd', 'left', 'right', 'call'], { budget: 9 });
  assert.equal(E.solve(fnHard, { maxNodes: 300 }).status, 'capped');
  assert.equal(E.solve(fnHard, { maxNodes: 4000 }).status, 'capped');
  assert.equal(E.solve(lvl(['>...G'], ['fwd'], { budget: 3 })).status, 'unsolvable');
  assert.equal(E.solve(lvl(['>...G'], ['fwd'], { budget: 3 }), { maxCost: 4 }).min, 4);
});

test('should_find_the_goal_even_with_stars_and_colours_together', () => {
  assert.equal(E.solve(lvl(['>*r.G'], ['fwd', 'if', 'repeat'], { budget: 5 })).min, 2);
});

const SHIPPED = DATA.LEVELS.map(d => E.parseLevel(d));
const byBand = b => SHIPPED.filter(l => l.band === b);

// ---- generators ----
test('should_generate_the_same_levels_for_the_same_seed', () => {
  for (const band of ['b56', 'b78', 'b910']) {
    const a = E.generate(band, Rnd.seeded(7)), b = E.generate(band, Rnd.seeded(7)), c = E.generate(band, Rnd.seeded(8));
    assert.deepEqual(a, b);
    assert.notEqual(E.levelKey(a), E.levelKey(c));
  }
});

test('should_vary_directions_and_templates', () => {
  const rnd = Rnd.seeded(99);
  const dirs = new Set(), concepts = new Set();
  for (let i = 0; i < 45; i++) { const l = E.generate('b910', rnd); dirs.add(l.start.d); concepts.add(l.concept); }
  assert.equal(dirs.size, 4);
  for (const c of ['nest', 'cond', 'func']) assert.ok(concepts.has(c), c);
  const c78 = new Set();
  for (let i = 0; i < 20; i++) c78.add(E.generate('b78', rnd).concept);
  assert.ok(c78.has('loop') && c78.has('seq'));
  assert.ok(Array.from({ length: 20 }, () => E.generate('b56', rnd)).some(l => l.stars.length > 0));
});

test('should_never_repeat_a_level_inside_a_session', () => {
  for (const band of ['b56', 'b78', 'b910']) {
    const session = E.createSession(band, 42, byBand(band));
    const keys = new Set();
    for (let i = 0; i < 25; i++) {
      const l = session.next();
      assert.ok(l, band + ' ' + i);
      const k = E.levelKey(l);
      assert.ok(!keys.has(k), 'repeat in ' + band);
      keys.add(k);
    }
    assert.equal(session.seen.size, 25);
  }
});

test('should_reproduce_a_session_from_its_seed', () => {
  const run = seed => { const s = E.createSession('b78', seed, []); return Array.from({ length: 5 }, () => E.levelKey(s.next())); };
  assert.deepEqual(run(5), run(5));
  assert.notDeepEqual(run(5), run(6));
  const s = E.createSession('b78', 5, []);
  assert.equal(s.next().id, 'g-b78-5-1'); assert.equal(s.next().id, 'g-b78-5-2');
});

test('should_reject_unknown_bands_and_give_up_after_the_tries', () => {
  assert.throws(() => E.generate('b13', Rnd.seeded(1)), /unknown band/);
  assert.equal(E.generate('b56', Rnd.seeded(1), { tries: 0 }), null);
  assert.ok(E.createSession('b56', 1, null).next());
});

test('should_skip_levels_that_were_already_seen_when_generating', () => {
  const first = E.generate('b56', Rnd.seeded(3));
  const again = E.generate('b56', Rnd.seeded(3), { seen: new Set([E.levelKey(first)]) });
  assert.ok(again === null || E.levelKey(again) !== E.levelKey(first));
});

test('should_return_null_when_the_solver_gives_up_on_a_candidate', () => {
  assert.equal(E.generate('b910', Rnd.seeded(5), { maxNodes: 5, tries: 5 }), null);
});
