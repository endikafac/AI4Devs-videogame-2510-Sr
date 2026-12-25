/**
 * GiraEncajaEngine - pure logic of the spatial skills (no DOM, no globals except the UMD export). This file: geometry, the turning
 * skills (rot2, rot3, mirror, hands), the registry the other skills plug into (skills.js), mastery, spaced review and the session.
 * A figure is a list of integer cells [x, y, z] (flat figures have z = 0, y grows downwards). Turning is a proper rotation (4 for flat
 * figures, 24 for cubes); a mirror image is NOT a turned copy. Every random decision goes through a seeded rng, so a seed reproduces a
 * session. A session never repeats a question. The checkers (solve, check) never read the stored answer: they recompute from the cells.
 *
 * Question: { skill, kind: 'choice' | 'turn', id, sub, level, band, stem: [picture], options: [picture], answer, tipTopic, sig, ... }
 * Picture: { t: 'flat' | 'iso' | 'num' | 'board' | 'holes' | 'fold' | 'net', ... } (drawn by draw.js).
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(require('../platform/kit/random.js'), require('../platform/kit/iso.js'));
    else root.GiraEncajaEngine = factory(root.Random, root.Iso);
}(typeof self !== 'undefined' ? self : this, function (Rnd, Iso) {
    'use strict';

    const MAX_SUB = 3;
    const STREAK_UP = 3, STREAK_DOWN = 2;

    // ---- turns: signed permutations of the axes ----

    const PERMS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
    const parity = p => { let inv = 0; for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) if (p[i] > p[j]) inv++; return inv % 2 ? -1 : 1; };
    const ALL = [];
    PERMS.forEach(p => { for (let m = 0; m < 8; m++) { const s = [m & 1 ? -1 : 1, m & 2 ? -1 : 1, m & 4 ? -1 : 1]; ALL.push({ p, s, det: parity(p) * s[0] * s[1] * s[2] }); } });
    const flat = m => m.p[2] === 2 && m.s[2] === 1;
    /** Proper rotations: 4 for flat figures (turns on the page), 24 for cubes. */
    const ROT = { 2: ALL.filter(m => m.det === 1 && flat(m)), 3: ALL.filter(m => m.det === 1) };
    /** Rotations followed by a mirror (improper). */
    const REF = { 2: ALL.filter(m => m.det === -1 && flat(m)), 3: ALL.filter(m => m.det === -1) };
    /** One quarter turn: z = on the page (clockwise), x and y = the two other axes of a cube. */
    const TURN = { z: { p: [1, 0, 2], s: [-1, 1, 1] }, x: { p: [0, 2, 1], s: [1, -1, 1] }, y: { p: [2, 1, 0], s: [1, 1, -1] } };
    const IDENTITY = { p: [0, 1, 2], s: [1, 1, 1] };

    const applyMat = (cells, m) => cells.map(c => [m.s[0] * c[m.p[0]], m.s[1] * c[m.p[1]], m.s[2] * c[m.p[2]]]);

    /** Moves the figure to the corner (smallest x, y, z = 0) and sorts the cells. */
    function normalize(cells) {
        const min = [0, 1, 2].map(i => Math.min(...cells.map(c => c[i])));
        return cells.map(c => [c[0] - min[0], c[1] - min[1], c[2] - min[2]]).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
    }
    /** Corner-normalised sorted cell codes of the figure seen through matrix m (faster than normalize: this runs thousands of times). */
    function codeKey(cells, m) {
        const n = cells.length, t = new Array(n);
        let m0 = Infinity, m1 = Infinity, m2 = Infinity;
        for (let i = 0; i < n; i++) {
            const c = cells[i], a = m.s[0] * c[m.p[0]], b = m.s[1] * c[m.p[1]], d = m.s[2] * c[m.p[2]];
            t[i] = [a, b, d];
            if (a < m0) m0 = a; if (b < m1) m1 = b; if (d < m2) m2 = d;
        }
        const codes = new Array(n);
        for (let i = 0; i < n; i++) codes[i] = (t[i][0] - m0) * 256 + (t[i][1] - m1) * 16 + (t[i][2] - m2);
        return codes.sort((x, y) => x - y).join(',');
    }
    const keyOf = cells => codeKey(cells, IDENTITY);
    const mirror = cells => cells.map(c => [-c[0], c[1], c[2]]);

    /** Same string for every turned copy (and, with `withMirror`, every mirrored copy) of a figure. */
    function canon(cells, dim, withMirror) {
        const ms = withMirror ? ROT[dim].concat(REF[dim]) : ROT[dim];
        let best = null;
        ms.forEach(m => { const k = codeKey(cells, m); if (best === null || k < best) best = k; });
        return best;
    }
    const congruent = (a, b, dim, withMirror) => a.length === b.length && canon(a, dim, withMirror) === canon(b, dim, withMirror);
    const isChiral = (cells, dim) => canon(cells, dim, false) !== canon(mirror(cells), dim, false);

    /** One quarter turn of a figure about an axis ('z' on the page; 'x', 'y' for cubes). */
    const turn = (cells, axis) => normalize(applyMat(cells, TURN[axis]));
    /** Same quarter turn but the cells keep their order (cell i stays cell i), so a marked cell can be followed while the figure turns. */
    function turnKeep(cells, axis) {
        const t = applyMat(cells, TURN[axis]), min = [0, 1, 2].map(i => Math.min(...t.map(c => c[i])));
        return t.map(c => [c[0] - min[0], c[1] - min[1], c[2] - min[2]]);
    }
    const turnTimes = (cells, axis, n) => { let c = normalize(cells); for (let i = 0; i < n; i++) c = turn(c, axis); return c; };

    /** Shortest list of quarter turns that takes figure a to figure b (null when b is not a turned copy of a). */
    function turnsBetween(a, b, dim) {
        const goal = keyOf(b), axes = dim === 2 ? ['z'] : ['x', 'y', 'z'];
        const seen = new Set([keyOf(a)]);
        let frontier = [{ cells: normalize(a), path: [] }];
        if (keyOf(a) === goal) return [];
        while (frontier.length) {
            const nextF = [];
            for (const st of frontier) {
                for (const ax of axes) {
                    const c = turn(st.cells, ax), k = keyOf(c);
                    if (seen.has(k)) continue;
                    seen.add(k);
                    const path = st.path.concat([ax]);
                    if (k === goal) return path;
                    nextF.push({ cells: c, path });
                }
            }
            frontier = nextF;
        }
        return null;
    }

    // ---- shapes ----

    const DIRS = { 2: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]], 3: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] };
    const extent = cells => [0, 1, 2].map(i => Math.max(...cells.map(c => c[i])) - Math.min(...cells.map(c => c[i])) + 1);
    const within = (cells, bound) => extent(cells).every((e, i) => e <= bound[i]);
    /** A figure worth looking at: at least two cells wide along every axis it lives in. */
    const spans = (cells, dim) => extent(cells).slice(0, dim).every(e => e >= 2);

    function connected(cells, dim) {
        if (!cells.length) return false;
        const keys = new Set(cells.map(c => c.join(',')));
        const seen = new Set([cells[0].join(',')]), stack = [cells[0]];
        while (stack.length) {
            const c = stack.pop();
            DIRS[dim].forEach(d => { const n = [c[0] + d[0], c[1] + d[1], c[2] + d[2]], k = n.join(','); if (keys.has(k) && !seen.has(k)) { seen.add(k); stack.push(n); } });
        }
        return seen.size === cells.length;
    }

    /** A random connected figure of n cells inside the bound (or null). */
    function grow(dim, n, bound, rnd) {
        let cells = [[0, 0, 0]];
        for (let guard = 0; guard < 200 && cells.length < n; guard++) {
            const from = Rnd.pick(cells, rnd), d = Rnd.pick(DIRS[dim], rnd);
            const c = [from[0] + d[0], from[1] + d[1], from[2] + d[2]];
            if (cells.some(o => o[0] === c[0] && o[1] === c[1] && o[2] === c[2])) continue;
            const next = cells.concat([c]);
            if (within(next, bound)) cells = next;
        }
        return cells.length === n ? normalize(cells) : null;
    }

    /** The figure with one cell moved to another place (still connected, inside the bound, not a copy of it even mirrored). */
    function modify(cells, dim, bound, rnd) {
        const own = canon(cells, dim, true);
        for (let tries = 0; tries < 80; tries++) {
            const i = Math.floor(rnd() * cells.length), rest = cells.filter((c, j) => j !== i);
            if (!connected(rest, dim)) continue;
            const from = Rnd.pick(rest, rnd), d = Rnd.pick(DIRS[dim], rnd);
            const c = [from[0] + d[0], from[1] + d[1], from[2] + d[2]];
            if (rest.some(o => o[0] === c[0] && o[1] === c[1] && o[2] === c[2]) || (c[0] === cells[i][0] && c[1] === cells[i][1] && c[2] === cells[i][2])) continue;
            const next = normalize(rest.concat([c]));
            if (within(next, bound) && spans(next, dim) && canon(next, dim, true) !== own) return next;
        }
        return null;
    }

    const randomTurn = (cells, dim, rnd) => normalize(applyMat(cells, Rnd.pick(ROT[dim], rnd)));
    /** The picture of a figure as a string (for 3D the isometric picture, so two figures drawn alike are detected). */
    const pictureOf = (cells, dim) => dim === 2 ? keyOf(cells) : Iso.signature(cells);


    // ---- skills registry (turning skills here, the others in skills.js) ----

    const REG = {};
    /** A skill is { make(L, sub, rnd, band) -> question|null, solve(q) -> [right option indexes], check(q, i), explain(q), sig(q), hint(q, step, crossed) }. */
    const register = (id, def) => { REG[id] = def; };
    const clampSub = s => Math.min(MAX_SUB, Math.max(1, s | 0 || 1));
    const picOf = (cells, dim, extra) => Object.assign({ t: dim === 2 ? 'flat' : 'iso', cells }, extra || {});

    /** Cells of the longest straight row of the figure: { len, idx } (idx are cell indexes). */
    function longestLine(cells) {
        const at = new Map(cells.map((c, i) => [c.join(','), i]));
        let best = { len: 1, idx: [0] };
        cells.forEach((c, i) => {
            [[1, 0, 0], [0, 1, 0], [0, 0, 1]].forEach(d => {
                if (at.has([c[0] - d[0], c[1] - d[1], c[2] - d[2]].join(','))) return;
                const idx = [i];
                for (let k = 1; at.has([c[0] + d[0] * k, c[1] + d[1] * k, c[2] + d[2] * k].join(',')); k++) idx.push(at.get([c[0] + d[0] * k, c[1] + d[1] * k, c[2] + d[2] * k].join(',')));
                if (idx.length > best.len) best = { len: idx.length, idx };
            });
        });
        return best;
    }

    /** Is the flat figure told apart from its own three turns (no turning symmetry)? */
    const noTurnSymmetry = cells => new Set([0, 1, 2, 3].map(k => keyOf(turnTimes(cells, 'z', k)))).size === 4;

    /**
     * Rotation and mirror questions. mode 'same': pick the turned copy (a mirror image is a trap when L.mirror).
     * mode 'mirror': pick the mirror image (the turned copy is the trap). Null when nothing fits in 300 tries (never in practice).
     */
    function makeTurn(L, sub, rnd, mode, skill) {
        const dim = L.dim, n = L.cells[clampSub(sub) - 1];
        for (let tries = 0; tries < 150; tries++) {
            const target = grow(dim, n, L.bound, rnd);
            if (!target || !spans(target, dim)) continue;
            const chiral = isChiral(target, dim);
            if (mode === 'mirror' && !chiral) continue;
            const wantMirror = mode === 'same' && L.mirror && chiral;
            if (mode === 'same' && L.mirror && !chiral && tries < 250) continue;
            const turned = base => dim === 2 ? turnTimes(base, 'z', Rnd.pick(L.rots, rnd)) : randomTurn(base, dim, rnd);
            const answerCells = mode === 'mirror' ? turned(normalize(mirror(target))) : turned(target);
            const pics = [pictureOf(target, dim)];
            const first = pictureOf(answerCells, dim);
            if (pics.includes(first)) continue;
            pics.push(first);
            const opts = [{ cells: answerCells, mirror: mode === 'mirror', right: true }];
            const seenShapes = new Set([canon(target, dim, true)]);
            let ok = true;
            for (let k = opts.length; k < L.options && ok; k++) {
                let cand = null, isMirror = false;
                if (wantMirror && k === 1) { cand = randomTurn(mirror(target), dim, rnd); isMirror = true; }
                else if (mode === 'mirror' && k === 1) { cand = turned(target); }
                else {
                    for (let t = 0; t < 25 && !cand; t++) {
                        const m = modify(target, dim, L.bound, rnd);
                        if (!m) continue;
                        const sh = canon(m, dim, true);
                        if (seenShapes.has(sh)) continue;
                        cand = randomTurn(m, dim, rnd); seenShapes.add(sh);
                    }
                }
                const pic = cand && pictureOf(cand, dim);
                if (!cand || pics.includes(pic)) { ok = false; break; }
                pics.push(pic); opts.push({ cells: cand, mirror: isMirror, right: false });
            }
            if (!ok) continue;
            const order = Rnd.shuffled(opts, rnd);
            return {
                skill, mode, kind: 'choice', sub: clampSub(sub), dim, target, stem: [picOf(target, dim)],
                options: order.map(o => picOf(o.cells, dim, { mirror: o.mirror })), answer: order.findIndex(o => o.right),
                focus: longestLine(target).idx, tipTopic: skill,
            };
        }
        return null;
    }

    /** Same picture set (the figure and the options as drawn) means the same question: a turned figure is a new one. */
    const turnSig = q => keyOf(q.target) + '|' + q.options.map(o => keyOf(o.cells)).join('|');

    /** Indexes of the options that are right (recomputed from the cells, never read from the stored answer). */
    function solveTurn(q) {
        return q.options.map((o, i) => {
            const turned = congruent(q.target, o.cells, q.dim, false);
            return (q.mode === 'mirror' ? !turned && congruent(q.target, o.cells, q.dim, true) : turned) ? i : -1;
        }).filter(i => i >= 0);
    }
    /** why of a wrong choice: same mode 'mirror' | 'different'; mirror mode 'turned' (only turned, not flipped) | 'different'. */
    function checkTurn(q, index) {
        const right = solveTurn(q), o = q.options[index];
        if (!o) return { ok: false, invalid: true, answer: right[0], why: null };
        const ok = right.includes(index);
        let why = null;
        if (!ok) {
            if (q.mode === 'mirror') why = congruent(q.target, o.cells, q.dim, false) ? 'turned' : 'different';
            else why = congruent(q.target, o.cells, q.dim, true) ? 'mirror' : 'different';
        }
        return { ok, invalid: false, answer: right[0], why };
    }
    /** Pictures of the shortest turns from a to b: { turns, states: [cells after each turn] } (a is the first picture, not in states). */
    function pathStates(a, b, dim) {
        const turns = turnsBetween(a, b, dim) || [], states = []; let c = normalize(a);
        turns.forEach(ax => { c = turn(c, ax); states.push(c); });
        return { turns, states };
    }
    function explainTurn(q) {
        const right = solveTurn(q)[0], goal = q.options[right].cells;
        if (q.mode === 'mirror') {
            const flipped = normalize(mirror(q.target)), p = pathStates(flipped, goal, q.dim);
            return { turns: p.turns, states: [flipped].concat(p.states), flip: true, answer: right };
        }
        const p = pathStates(q.target, goal, q.dim);
        return { turns: p.turns, states: p.states, flip: false, answer: right };
    }
    /**
     * Hints in steps. 1 = the longest straight row of the target (look for it in the options), never the answer.
     * 2 = one wrong option is crossed out (the first one that is not the right one and not yet crossed out).
     */
    function hintChoice(q, step, crossed) {
        if (step <= 1 && q.target) { const l = longestLine(q.target); return { kind: 'line', len: l.len, idx: l.idx }; }
        const gone = crossed || [], right = (REG[q.skill] ? REG[q.skill].solve(q) : [q.answer]), i = q.options.findIndex((o, j) => !right.includes(j) && !gone.includes(j));
        return i < 0 ? { kind: 'none' } : { kind: 'cross', index: i };
    }

    register('rot2', { make: (L, sub, rnd) => makeTurn(L, sub, rnd, 'same', 'rot2'), solve: solveTurn, check: checkTurn, explain: explainTurn, sig: q => 'rot2:' + turnSig(q), hint: hintChoice });
    register('rot3', { make: (L, sub, rnd) => makeTurn(L, sub, rnd, 'same', 'rot3'), solve: solveTurn, check: checkTurn, explain: explainTurn, sig: q => 'rot3:' + turnSig(q), hint: hintChoice });
    register('mirror', { make: (L, sub, rnd) => makeTurn(L, sub, rnd, 'mirror', 'mirror'), solve: solveTurn, check: checkTurn, explain: explainTurn, sig: q => 'mirror:' + turnSig(q), hint: hintChoice });

    // ---- hands-on turning (manipulate first, then predict) ----

    /**
     * The child turns the figure with taps (kind 'turn') until it looks like the model. Flat figures turn clockwise on the page; cubes turn
     * about three axes. Level 1 asks for 1 turn, 2 for 2, 3 for 3. Flat figures at level 3 ask the child to say how many quarter turns it
     * takes BEFORE turning (kind 'choice', numbers 1 to 3): the mental step. Aids fade: a counter of turns at level 1, only the model at level 2.
     */
    function makeHands(L, sub, rnd) {
        const dim = L.dim, s = clampSub(sub), n = L.cells[s - 1], want = L.turns[s - 1];
        for (let tries = 0; tries < 400; tries++) {
            const goal = grow(dim, n, L.bound, rnd);
            if (!goal || !spans(goal, dim)) continue;
            if (dim === 2 && !noTurnSymmetry(goal)) continue;
            let start, need;
            if (dim === 2) { need = s === 3 ? Rnd.randInt(1, 3, rnd) : want; start = turnTimes(goal, 'z', 4 - need); }
            else {
                start = randomTurn(goal, dim, rnd);
                const path = turnsBetween(start, goal, dim);
                if (!path || path.length !== want || keyOf(start) === keyOf(goal) || pictureOf(start, dim) === pictureOf(goal, dim)) continue;
                need = want;
            }
            const base = { skill: 'hands', sub: s, dim, goal, start, need, tipTopic: 'hands', stem: [picOf(goal, dim, { role: 'model' })] };
            if (dim === 2 && s === 3) {
                return Object.assign(base, { kind: 'choice', stem: [picOf(start, dim, { role: 'mine' }), picOf(goal, dim, { role: 'model' })], options: [1, 2, 3].map(k => ({ t: 'num', n: k })), answer: need - 1 });
            }
            return Object.assign(base, { kind: 'turn', start, options: [], answer: -1 });
        }
        return null;
    }
    /** Does a figure show the same pose as the goal (same cells once moved to the corner)? */
    const samePose = (a, b) => keyOf(a) === keyOf(b);
    /** Result of a hands-on question: ok when the child needed at most one turn more than the minimum. */
    function turnResult(q, cells, taps) {
        const solved = samePose(cells, q.goal), min = (turnsBetween(q.start, q.goal, q.dim) || []).length;
        const points = !solved ? 0 : taps <= min ? 1 : taps <= min + 2 ? 0.5 : 0;
        return { solved, min, taps, ok: solved && taps <= min + 1, points };
    }
    function solveHands(q) {
        if (q.kind === 'turn') return [];
        return q.options.map((o, i) => (samePose(turnTimes(q.start, 'z', o.n), q.goal) ? i : -1)).filter(i => i >= 0);
    }
    function checkHands(q, index) {
        const right = solveHands(q), o = q.options[index];
        if (!o) return { ok: false, invalid: true, answer: right[0], why: null };
        const ok = right.includes(index);
        return { ok, invalid: false, answer: right[0], why: ok ? null : 'turns' };
    }
    register('hands', {
        make: makeHands, solve: solveHands, check: checkHands, turnResult,
        explain: q => { const p = pathStates(q.start, q.goal, q.dim); return { turns: p.turns, states: p.states, answer: q.kind === 'choice' ? solveHands(q)[0] : -1 }; },
        sig: q => 'hands:' + canon(q.goal, q.dim, false) + '|' + keyOf(q.start) + '|' + q.kind,
        hint: (q, step, crossed) => {
            if (q.kind === 'turn') return { kind: 'turns', n: (turnsBetween(q.start, q.goal, q.dim) || []).length };
            const gone = crossed || [], right = solveHands(q), i = q.options.findIndex((o, j) => !right.includes(j) && !gone.includes(j));
            return i < 0 ? { kind: 'none' } : { kind: 'cross', index: i };
        },
    });

    // ---- generic API over the registry ----

    function makeQuestion(data, skill, band, sub, rnd) {
        const def = REG[skill], L = data.params(skill, band);
        return def && L ? def.make(L, sub, rnd, band) : null;
    }
    const signature = q => REG[q.skill].sig(q);
    const solve = q => REG[q.skill].solve(q);
    const check = (q, index) => REG[q.skill].check(q, index);
    const explain = q => REG[q.skill].explain(q);
    const hint = (q, step, crossed) => REG[q.skill].hint(q, step, crossed);

    /** Words for a screen reader: flat figures as rows of columns, cubes as layers (bottom first) of rows of columns (all counted from 1). */
    function describe(cells, dim) {
        const c = normalize(cells);
        const rowsOf = list => {
            const rows = new Map();
            list.forEach(p => { if (!rows.has(p[1])) rows.set(p[1], []); rows.get(p[1]).push(p[0] + 1); });
            return [...rows.entries()].sort((a, b) => a[0] - b[0]).map(([r, cols]) => ({ row: r + 1, cols: cols.sort((a, b) => a - b) }));
        };
        if (dim === 2) return { n: c.length, rows: rowsOf(c) };
        const layers = [...new Set(c.map(p => p[2]))].sort((a, b) => a - b).map(z => ({ layer: z + 1, rows: rowsOf(c.filter(p => p[2] === z)) }));
        return { n: c.length, layers };
    }

    /** Points of a question: right on the first try 1, right after a hint 0.5, wrong 0. */
    function points(ok, hints) { return ok ? (hints > 0 ? 0.5 : 1) : 0; }

    /** Stars of a round from the earned points over the number of questions: 90 % three, 70 % two. */
    function stars(score, total) {
        if (!total) return 0;
        const r = score / total;
        return r >= 0.9 ? 3 : r >= 0.7 ? 2 : r > 0 ? 1 : 0;
    }

    /**
     * Adaptive sub level inside the band: three right in a row go up one, two wrong in a row go down one.
     * st = { sub, right, wrong } -> new state plus `moved` (+1, -1 or 0).
     */
    function adapt(st, ok) {
        let { sub, right, wrong } = st, moved = 0;
        if (ok) { right++; wrong = 0; } else { wrong++; right = 0; }
        if (right >= STREAK_UP && sub < MAX_SUB) { sub++; moved = 1; right = 0; }
        else if (right >= STREAK_UP) right = 0;
        if (wrong >= STREAK_DOWN) { if (sub > 1) { sub--; moved = -1; } wrong = 0; }
        return { sub, right, wrong, moved };
    }

    // ---- progress per skill: mastery, spaced review, recommendation (pure; time always comes in) ----

    const DAY = 86400000, REVIEW_DAYS = [1, 3, 7, 14, 30], RECENT = 10;
    const blankSkill = () => ({ sub: 1, right: 0, wrong: 0, answered: 0, correct: 0, recent: [], box: 0, due: 0, last: 0 });
    /** State of a skill after one answer; `moved` says if the level changed. */
    function record(prev, ok, now) {
        const s = Object.assign(blankSkill(), prev || {}), a = adapt(s, ok), done = ok && s.right + 1 >= STREAK_UP;
        const box = ok ? (done ? Math.min(REVIEW_DAYS.length - 1, s.box + 1) : s.box) : 0;
        return {
            sub: a.sub, right: a.right, wrong: a.wrong, moved: a.moved, answered: s.answered + 1, correct: s.correct + (ok ? 1 : 0),
            recent: s.recent.concat([ok ? 1 : 0]).slice(-RECENT), box, last: now, due: ok ? now + REVIEW_DAYS[box] * DAY : now,
        };
    }
    const rateOf = recent => (recent && recent.length ? recent.reduce((x, y) => x + y, 0) / recent.length : 0);
    /** Mastery of a skill: stage 'new' | 'learning' | 'practising' | 'mastered' and pct 0..100 (level and recent accuracy together). */
    function mastery(st) {
        const s = Object.assign(blankSkill(), st || {});
        if (!s.answered) return { stage: 'new', pct: 0, sub: s.sub };
        const last = s.recent.slice(-8), mastered = s.sub === MAX_SUB && last.length >= 8 && last.reduce((x, y) => x + y, 0) >= 7;
        const pct = mastered ? 100 : Math.min(99, Math.round(((s.sub - 1) + rateOf(s.recent)) / MAX_SUB * 100));
        return { stage: mastered ? 'mastered' : s.sub >= 2 ? 'practising' : 'learning', pct, sub: s.sub };
    }
    /** A mastered skill whose review time has come. */
    const reviewDue = (st, now) => mastery(st).stage === 'mastered' && (st.due || 0) <= now;
    /**
     * Which skill to open with. prog = { skill: state }, skills = the ones offered to the band in path order, last = the skill played last.
     * Order: keep going with the last skill while it is not mastered; a skill whose review is due; the first one not mastered yet; the one left
     * unseen longest. Returns { skill, reason: 'continue' | 'review' | 'next' | 'again' }.
     */
    function recommend(prog, skills, now, last) {
        const p = prog || {}, list = skills || [];
        if (!list.length) return null;
        if (last && list.includes(last) && mastery(p[last]).stage !== 'mastered') return { skill: last, reason: 'continue' };
        const due = list.filter(s => reviewDue(p[s] || {}, now)).sort((a, b) => p[a].due - p[b].due)[0];
        if (due) return { skill: due, reason: 'review' };
        const next = list.find(s => mastery(p[s]).stage !== 'mastered');
        if (next) return { skill: next, reason: 'next' };
        return { skill: list.slice().sort((a, b) => ((p[a] || {}).last || 0) - ((p[b] || {}).last || 0))[0], reason: 'again' };
    }

    function createSession(opts) {
        const data = opts.data, band = data.BANDS.includes(opts.band) ? opts.band : 'b78', skill = REG[opts.skill] && data.params(opts.skill, band) ? opts.skill : 'rot2';
        const rnd = Rnd.seeded(opts.seed == null ? Date.now() : opts.seed);
        const seen = new Set();
        let st = { sub: clampSub(opts.sub || 1), right: 0, wrong: 0 }, counter = 0;

        function fresh() {
            let empty = 0;
            for (let i = 0; i < 80 && empty < 3; i++) {
                const q = makeQuestion(data, skill, band, st.sub, rnd);
                if (!q) { empty++; continue; }
                if (!seen.has(signature(q))) { q.sig = signature(q); q.band = band; return q; }
            }
            return null;
        }
        function finish(q) { seen.add(q.sig); q.id = ++counter; q.level = st.sub; return q; }

        return {
            band, skill, dim: (data.params(skill, band) || {}).dim || 0,
            get sub() { return st.sub; },
            /** Next fresh question; when the level has nothing new left it moves up one level; null when nothing new is left at all. */
            next() {
                let q = fresh();
                while (!q && st.sub < MAX_SUB) { st = { sub: st.sub + 1, right: 0, wrong: 0 }; q = fresh(); }
                return q ? finish(q) : null;
            },
            /** Tells the session how the last question went; moves the sub level. Returns +1, -1 or 0. */
            report(ok) { st = adapt(st, ok); return st.moved; },
            /** n lesson examples (they leave the pool, so they never come back as questions). */
            examples(n) { const out = []; for (let i = 0; i < n; i++) { const q = fresh(); if (!q) break; out.push(finish(q)); } return out; },
            reset() { seen.clear(); },
            seenCount: () => seen.size,
        };
    }

    return {
        MAX_SUB, ROT, REF, IDENTITY, DIRS, REG, register, clampSub, picOf, normalize, canon, congruent, isChiral, mirror, turn, turnKeep, turnTimes, turnsBetween, pathStates,
        keyOf, applyMat, extent, within, spans, grow, modify, connected, randomTurn, pictureOf, longestLine, noTurnSymmetry, samePose, turnResult,
        makeTurn, makeQuestion, signature, solve, check, explain, hint, describe, points, stars, adapt, record, mastery, reviewDue, recommend, blankSkill, REVIEW_DAYS, createSession,
    };
}));
