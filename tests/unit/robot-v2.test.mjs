import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '../..');
const E = require(path.join(root, 'robot-EFC/engine.js'));
const DATA = require(path.join(root, 'robot-EFC/data.js'));
const Rnd = require(path.join(root, 'platform/kit/random.js'));

// Robot v2 (UC-GH-305 .. 318): while and wall sensor, code view, PRIMM tasks, hints, shared mazes.
const F = { t: 'fwd' }, L = { t: 'left' }, R = { t: 'right' }, CALL = { t: 'call' };
const rep = (n, body) => ({ t: 'repeat', n, body });
const wh = (c, body) => ({ t: 'while', c, body });
const iff = (c, a, b = []) => ({ t: 'if', c, then: a, else: b });
const ALLOW = ['fwd', 'left', 'right', 'repeat', 'if', 'sense', 'while', 'call'];
const lvl = (rows, allow = ALLOW, extra = {}) => E.parseLevel({ id: 't', band: 'b1112', rows, allow, ...extra });
const SHIPPED = DATA.LEVELS.map(d => E.parseLevel(d));
const pool = band => SHIPPED.filter(l => l.band === band);

test('UC-GH-314 should_walk_while_the_way_is_clear_and_stop_at_the_wall', () => {
  const l = lvl(['>....G']);
  const r = E.run(l, { main: [wh('f', [F])] });
  assert.equal(r.status, 'won'); assert.equal(r.x, 5);
  assert.equal(r.trace[0].t, 'while'); assert.equal(r.trace[0].cond, true);
  assert.deepEqual(r.trace.map(e => e.path).slice(0, 3), ['main.0', 'main.0.body.0', 'main.0.body.0']);
});

test('UC-GH-314 should_skip_a_while_whose_test_is_false_and_report_it', () => {
  const l = lvl(['#>G']);       // wall behind... robot faces east and goal is next to it
  const r = E.run(l, { main: [wh('n', [F]), wh('f', [F])] });
  assert.equal(r.status, 'won');
  const wall = lvl(['.>#', '..G'].map((x, i) => (i ? x : '.>#')), ALLOW, {});
  const r2 = E.run(wall, { main: [wh('f', [F]), F] });
  assert.equal(r2.status, 'crash');
  const skip = E.run(lvl(['>#G']), { main: [wh('f', [F])] });
  assert.equal(skip.trace[0].cond, false); assert.equal(skip.steps, 1);
});

test('UC-GH-314 should_run_until_the_goal_with_n_and_overshoot_only_when_told', () => {
  const l = lvl(['>..G..']);
  assert.equal(E.run(l, { main: [wh('n', [F])] }).status, 'won');
  assert.equal(E.run(l, { main: [wh('f', [F])] }).status, 'lost');
});

test('UC-GH-294 should_stop_a_while_that_never_ends', () => {
  const l = lvl(['>....G']);
  assert.equal(E.run(l, { main: [wh('f', [])] }).status, 'limit');
  assert.equal(E.run(l, { main: [wh('f', [L, R])] }).status, 'limit');
  assert.equal(E.run(l, { main: [wh('n', [L])] }).status, 'limit');
  assert.equal(E.run(l, { main: [wh('f', [wh('f', [F]), L, F, L, R])] }, { maxSteps: 50 }).status === 'won', false);
});

test('UC-GH-314 should_test_for_a_wall_ahead_with_if_w', () => {
  const l = lvl(['>.#', '#.G'], ALLOW);
  const p = { main: [F, iff('w', [R]), F, L, F] };
  const r = E.run(l, p);
  assert.equal(r.status, 'won');
  assert.equal(r.trace[1].cond, true);
  const r2 = E.run(lvl(['>.G']), { main: [iff('w', [R], [F]), iff('w', [R], [F])] });
  assert.equal(r2.status, 'won'); assert.equal(r2.trace[0].cond, false);
  // the edge of the map counts as a wall
  assert.equal(E.run(lvl(['>G']), { main: [F, iff('w', [L], [R])] }).d, 0);
});

test('UC-GH-314 should_validate_shape_of_while_and_sensor', () => {
  assert.equal(E.shapeError({ main: [{ t: 'while', c: 'x', body: [] }] }), 'shape');
  assert.equal(E.shapeError({ main: [{ t: 'while', c: 'f' }] }), 'shape');
  assert.equal(E.shapeError({ main: [{ t: 'if', c: 'q', then: [], else: [] }] }), 'shape');
  assert.equal(E.shapeError({ main: [wh('f', [F]), iff('w', [], [])] }), null);
  const l = lvl(['>.G'], ['fwd', 'while', 'if']);               // no 'sense': the wall test is not offered
  assert.deepEqual(l.allow.colors, []);
  assert.deepEqual(E.validate(l, { main: [iff('w', [F])] }).errors, ['not_allowed']);
  assert.ok(E.validate(l, { main: [wh('f', [F])] }).ok);
  assert.deepEqual(E.validate(lvl(['>.G'], ['fwd']), { main: [wh('f', [F])] }).errors, ['not_allowed']);
  assert.equal(E.cost({ main: [wh('f', [F, F])] }), 3);
});

test('UC-GH-314 should_solve_with_while_and_prove_the_minimum', () => {
  const s = E.solve(lvl(['>.....G'], ['fwd', 'left', 'right', 'while']));
  assert.equal(s.status, 'solved'); assert.equal(s.min, 2);
  assert.ok(E.usesBlock(s.program, 'while'));
  const t = E.solve(lvl(['>..G..'], ['fwd', 'while']));
  assert.equal(t.min, 2); assert.equal(t.program.main[0].c, 'n');
  // no while block offered: the program is longer
  assert.ok(E.solve(lvl(['>..G'], ['fwd'])).min === 3);
  // wall sensor in a corridor
  const c = E.solve(lvl(['>....', '####.', '####G'], ['fwd', 'left', 'right', 'if', 'sense', 'repeat']));
  assert.equal(c.status, 'solved');
  assert.equal(E.run(lvl(['>....', '####.', '####G'], ['fwd', 'left', 'right', 'if', 'sense', 'repeat']), c.program).status, 'won');
});

test('UC-GH-295 should_hint_inside_while_bodies', () => {
  const sol = { main: [wh('f', [F, F])] };
  assert.deepEqual(E.hint({ main: [wh('f', [F])] }, sol), { kind: 'add', list: 'main.0.body', block: F });
  assert.equal(E.hint(sol, sol), null);
});

test('UC-GH-312 should_write_the_program_as_python_like_text_with_paths', () => {
  const p = { main: [F, rep(3, [F, iff('r', [R], [L])]), wh('f', [F]), wh('n', [CALL]), iff('w', [])], fn: [F, L] };
  const lines = E.toCode(p);
  assert.deepEqual(lines.map(l => l.text), [
    'def f():', '    forward()', '    turn_left()',
    'forward()', 'repeat 3 times:', '    forward()', '    if on_red:', '        turn_right()', '    else:', '        turn_left()',
    'while path_clear:', '    forward()', 'until on_goal:', '    f()', 'if wall_ahead:', '    pass',
  ]);
  assert.deepEqual(lines.map(l => l.path), [null, 'fn.0', 'fn.1', 'main.0', 'main.1', 'main.1.body.0', 'main.1.body.1', 'main.1.body.1.then.0', null, 'main.1.body.1.else.0', 'main.2', 'main.2.body.0', 'main.3', 'main.3.body.0', 'main.4', null]);
  // translated keywords, empty and function-less programs
  assert.equal(E.toCode({ main: [rep(2, [F])] }, { repeat: 'repetir {n} veces:', fwd: 'avanzar()' }).map(l => l.text).join('|'), 'repetir 2 veces:|    avanzar()');
  assert.deepEqual(E.toCode({ main: [] }), []);
  assert.deepEqual(E.toCode({ main: [F] }, { fwd: 'x' }).map(l => l.text), ['x']);
  for (const c of ['b', 'y']) assert.ok(E.toCode({ main: [iff(c, [F])] })[0].text.includes('on_'));
});

test('UC-GH-313 should_pick_an_idea_before_the_exact_block', () => {
  const l = lvl(['>...G']);
  const sol = { main: [rep(4, [F])] };
  assert.equal(E.idea(l, { main: [] }, sol), 'idea_look');
  assert.equal(E.idea(l, { main: [F, F] }, sol), 'idea_repeat');
  assert.equal(E.idea(l, { main: [F, F] }, { main: [wh('f', [F])] }), 'idea_repeat');
  assert.equal(E.idea(l, { main: [rep(2, [F])] }, { main: [rep(2, [F]), iff('r', [R])] }), 'idea_if');
  assert.equal(E.idea(l, { main: [F] }, { main: [CALL], fn: [F] }), 'idea_fn');
  assert.equal(E.idea(l, { main: [F] }, { main: [F] }, { atGoal: true, collected: 0, total: 2 }), 'idea_stars');
  assert.equal(E.idea(l, { main: [F] }, { main: [F] }, { status: 'crash' }), 'idea_wall');
  assert.equal(E.idea(l, { main: [F] }, { main: [F] }), 'idea_turn');
  assert.equal(E.idea(l, { main: [F] }, undefined), 'idea_turn');
});

test('UC-GH-308 should_break_a_program_with_exactly_one_bug_that_stops_it_winning', () => {
  const l = E.generate('b78', Rnd.seeded(11), { id: 'x' });
  for (let seed = 1; seed <= 25; seed++) {
    const bug = E.mutate(l, l.sol, Rnd.seeded(seed));
    if (!bug) continue;
    assert.notDeepEqual(bug, l.sol);
    assert.notEqual(E.run(l, bug).status, 'won');
    assert.ok(['lost', 'crash'].includes(E.run(l, bug).status));
    assert.ok(E.cost(bug) <= l.budget && E.cost(bug) >= 1);
  }
  assert.equal(E.mutate(l, { main: [] }, Rnd.seeded(1)), null);
});

test('UC-GH-308 should_make_fix_tasks_that_the_solution_repairs', () => {
  for (const band of ['b56', 'b78', 'b910']) {
    const rnd = Rnd.seeded(21);
    for (let i = 0; i < 6; i++) {
      const t = E.bugTask(band, rnd, { pool: pool(band) });
      assert.ok(t, band);
      assert.notEqual(E.run(t.level, t.program).status, 'won');
      assert.equal(E.run(t.level, t.sol).status, 'won');
      assert.ok(E.validate(t.level, t.program).ok);
    }
  }
});

test('UC-GH-309 should_make_complete_tasks_with_blocks_missing', () => {
  for (const band of ['b56', 'b78', 'b910']) {
    const rnd = Rnd.seeded(33);
    for (let i = 0; i < 6; i++) {
      const t = E.completeTask(band, rnd, { pool: pool(band) });
      assert.ok(t, band);
      assert.ok(t.missing >= 1 && t.missing <= 3);
      assert.equal(E.cost(t.program), E.cost(t.sol) - t.missing);
      assert.notEqual(E.run(t.level, t.program).status, 'won');
      assert.equal(E.run(t.level, t.sol).status, 'won');
    }
  }
});

test('UC-GH-307 should_make_predict_tasks_with_the_true_answer', () => {
  const kinds = new Set();
  for (const band of ['b56', 'b78', 'b910']) {
    const rnd = Rnd.seeded(44);
    for (let i = 0; i < 10; i++) {
      const t = E.predictTask(band, rnd, { pool: pool(band) });
      assert.ok(t, band);
      const r = E.run(t.level, t.program);
      assert.deepEqual(t.answer, { x: r.x, y: r.y, d: r.d });
      assert.equal(t.status, r.status);
      assert.ok(['won', 'lost', 'crash'].includes(t.status));
      assert.ok(r.trace.length >= 3);
      kinds.add(t.status);
    }
  }
  assert.ok(kinds.size >= 2, [...kinds].join());
});

test('UC-GH-315 should_never_repeat_a_task_inside_a_session_and_be_seeded', () => {
  for (const kind of ['predict', 'fix', 'complete']) {
    const a = E.createTaskSession(kind, 'b78', 5, pool('b78')), b = E.createTaskSession(kind, 'b78', 5, pool('b78'));
    const keys = new Set();
    for (let i = 0; i < 8; i++) {
      const t = a.next(), u = b.next();
      assert.deepEqual(t.program, u.program); assert.equal(E.levelKey(t.level), E.levelKey(u.level));
      const k = E.levelKey(t.level) + JSON.stringify(t.program);
      assert.ok(!keys.has(k), kind); keys.add(k);
    }
    assert.equal(a.seen.size, 8);
  }
  assert.throws(() => E.createTaskSession('dance', 'b78', 1), /unknown task/);
});

test('UC-GH-315 should_fall_back_to_shipped_levels_or_null_when_generation_fails', () => {
  const rnd = Rnd.seeded(2);
  assert.equal(E.bugTask('b910', rnd, { maxNodes: 3 }), null);
  assert.equal(E.predictTask('b910', rnd, { maxNodes: 3 }), null);
  assert.equal(E.completeTask('b910', rnd, { maxNodes: 3 }), null);
  const t = E.bugTask('b910', Rnd.seeded(2), { maxNodes: 3, pool: pool('b910') });
  assert.ok(t && t.level.id.startsWith('b910-'));
});

test('UC-GH-314 should_generate_corridor_levels_that_need_while', () => {
  const l = E.generate('b1112', Rnd.seeded(3), { id: 'c1' });
  assert.ok(l, 'corridor');
  assert.equal(l.band, 'b1112'); assert.equal(l.concept, 'while');
  assert.ok(E.usesBlock(l.sol, 'while'));
  assert.equal(E.run(l, l.sol).status, 'won');
  assert.ok(l.w <= 8 && l.h <= 8);
  assert.equal(E.generate('b1112', Rnd.seeded(3), { tries: 0 }), null);
  const again = E.generate('b1112', Rnd.seeded(3), { id: 'c1', seen: new Set([E.levelKey(l)]), tries: 1 });
  assert.ok(again === null || E.levelKey(again) !== E.levelKey(l));
  const s = E.createSession('b1112', 9, pool('b1112'));
  assert.ok(s.next()); 
  assert.equal(E.bugTask('b1112', Rnd.seeded(4), { pool: pool('b1112') }) !== undefined, true);
});

test('UC-GH-315 should_turn_stairs_into_loop_levels', () => {
  const rnd = Rnd.seeded(6), concepts = new Set();
  for (let i = 0; i < 40; i++) { const l = E.generate('b78', rnd); concepts.add(l.concept); }
  assert.ok(concepts.has('stairs'));
});

test('UC-GH-310 should_encode_and_decode_a_maze_code', () => {
  const def = { band: 'b78', rows: ['>.#', '.*G'] };
  const code = E.encodeLevel(def);
  assert.equal(code, 'b78:>.#/.*G');
  const d = E.decodeLevel(code);
  assert.ok(d.ok); assert.deepEqual(d.def.rows, def.rows); assert.equal(d.def.band, 'b78');
  assert.deepEqual(d.def.allow, E.BAND_ALLOW.b78);
  assert.equal(E.decodeLevel('b56:>.G').def.maxRepeat, 2);
});

test('UC-GH-310 should_refuse_hostile_or_malformed_codes', () => {
  const bad = ['', 'b9:>G', 'b78:', 'b78:>.G/', '<script>', 'b78:>.G/..', 'b78:>.G;rm', 'b78:>XG', 'b78:G.', 'b78:>.', 'b78:>>G', 'b78:>.GG', 'b78:' + '.'.repeat(300), 'b56:' + '>' + '.'.repeat(8) + 'G', 'b56:' + Array(7).fill('.G').join('/'), 'B78:>.G', 'b78:>G\n', 42, null, undefined, {}];
  const errors = bad.map(c => E.decodeLevel(c));
  errors.forEach((r, i) => assert.equal(r.ok, false, String(bad[i])));
  assert.equal(E.decodeLevel('b78:G.').error, 'start');
  assert.equal(E.decodeLevel('b78:>.').error, 'goal');
  assert.equal(E.decodeLevel('b78:>>G').error, 'shape');
  assert.equal(E.decodeLevel('b78:>.G/..').error, 'size');
  assert.equal(E.decodeLevel('b78:>').error, 'size');
  assert.equal(E.decodeLevel('b56:>.....G').error, 'size');
});

test('UC-GH-310 should_prove_a_drawn_maze_can_be_solved', () => {
  const ok = E.checkCustom('b78:>..G');
  assert.ok(ok.ok); assert.equal(ok.level.min, 2); assert.equal(E.run(ok.level, ok.level.sol).status, 'won');
  assert.equal(ok.level.budget, E.BAND_CAP.b78);
  const walled = E.checkCustom('b56:>#G');
  assert.deepEqual(walled, { ok: false, error: 'unsolvable' });
  assert.equal(E.checkCustom('b56:>').error, 'size');
  assert.equal(E.checkCustom('b56:>....G/#####.'.replace('/#####.', '')).error, 'size');   // wider than the band grid
  assert.equal(E.checkCustom('b56:>..../.####/.####/.####/....G').error, 'hard');   // open path, too many blocks for age 5-6
  assert.equal(E.checkCustom('b56:>.###/#..##/##..#/###../####G').error, 'hard');
  assert.equal(E.checkCustom('nope').error, 'code');
  // needs more blocks than the band allows
  assert.equal(E.checkCustom('b56:>#G/.#./.#.').error, 'unsolvable');   // goal cut off from the robot
  assert.equal(E.checkCustom('b910:>#*/..G').error, undefined);
  assert.equal(E.checkCustom('b910:>.#/##G').error, 'unsolvable');
  assert.equal(E.checkCustom('b910:>.G/#*#').ok, true);
  assert.equal(E.checkCustom('b910:>G#/###/#*#').error, 'unsolvable');   // star cut off
  const stars = E.checkCustom('b910:>*.*G');
  assert.ok(stars.ok);
  const colours = E.checkCustom('b910:>r.G');
  assert.ok(colours.ok && colours.level.allow.colors.includes('r'));
  const sense = E.checkCustom('b1112:>..../####./####G');
  assert.ok(sense.ok && sense.level.allow.colors.includes('w'));
});

// Review 2026-12-26: a valid-looking code with many stars made the solver run for minutes or throw.
test('should_refuse_a_shared_maze_with_too_many_stars_before_the_solver_runs', () => {
  const t0 = Date.now();
  const many = 'b1112:>.*.*.*./.*.*.*../......../.......G';
  assert.deepEqual(E.decodeLevel(many), { ok: false, error: 'stars' });
  assert.deepEqual(E.checkCustom(many), { ok: false, error: 'stars' });
  assert.equal(E.decodeLevel('b56:>*.*./.*.*./*...G').error, 'stars'); // 5 stars in b56
  assert.ok(Date.now() - t0 < 200, 'refused without searching');
});

test('should_accept_up_to_the_star_limit_of_the_band', () => {
  assert.equal(E.decodeLevel('b78:>*.*/.*.*/...G').ok, true);   // 4 stars in b78
  assert.equal(E.decodeLevel('b1112:>*.*/.*../...G').ok, true); // 3 stars in b1112
});
