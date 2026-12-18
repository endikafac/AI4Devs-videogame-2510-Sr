/**
 * GiraEncajaEngine - pure logic of the mental rotation game (no DOM, no globals except the UMD export).
 * A figure is a list of integer cells [x, y, z] (flat figures have z = 0, y grows downwards). The child sees a target figure and
 * picks the option that is the same figure turned. Turning is a proper rotation (4 for flat figures, 24 for cubes); a mirror image is
 * NOT a turned copy, so it is a legal wrong option only from b910 (before that, flipping is the lesson, not a trap).
 * Every random decision goes through a seeded rng (Random.seeded), so a seed reproduces a session.
 * A session never repeats a question: asked ones and lesson examples leave the pool until reset().
 *
 * The checker (solve, check) never reads the stored answer: it recomputes congruence from the cells, so it is independent of the generator.
 *
 * Question: { id, band, sub, dim, target: cells, options: [{ cells, mirror }], answer, focus: [cell indexes of the longest straight line
 *   of the target, the same indexes mean the same cells in options[answer]], sig, tipTopic, level }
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

    // ---- generation ----

    const levelOf = (data, band) => data.LEVELS[band] || data.LEVELS.b78;
    const clampSub = s => Math.min(MAX_SUB, Math.max(1, s | 0 || 1));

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

    /** One question or null (never in practice: 300 tries). `used` is the list of pictures already in the question. */
    function makeQuestion(data, band, sub, rnd) {
        const L = levelOf(data, band), dim = L.dim, n = L.cells[clampSub(sub) - 1];
        for (let tries = 0; tries < 300; tries++) {
            const target = grow(dim, n, L.bound, rnd);
            if (!target || !spans(target, dim)) continue;
            const wantMirror = L.mirror && isChiral(target, dim);
            if (L.mirror && !wantMirror && tries < 250) continue;
            // the turned copy
            const answerCells = dim === 2 ? turnTimes(target, 'z', Rnd.pick(L.rots, rnd)) : randomTurn(target, dim, rnd);
            const pics = [pictureOf(target, dim)];
            const first = pictureOf(answerCells, dim);
            if (pics.includes(first)) continue;
            pics.push(first);
            const opts = [{ cells: answerCells, mirror: false, right: true }];
            const seenShapes = new Set([canon(target, dim, true)]);
            let ok = true;
            for (let k = opts.length; k < L.options && ok; k++) {
                let cand = null, isMirror = false;
                if (wantMirror && k === 1) { cand = randomTurn(mirror(target), dim, rnd); isMirror = true; }
                else {
                    for (let t = 0; t < 40 && !cand; t++) {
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
            const answer = order.findIndex(o => o.right);
            return {
                band, sub: clampSub(sub), dim, target, options: order.map(o => ({ cells: o.cells, mirror: o.mirror })), answer,
                focus: longestLine(target).idx, tipTopic: dim === 2 ? 'turn2d' : 'turn3d',
            };
        }
        return null;
    }

    /** A string that is the same for the same question (used so nothing repeats in a session). */
    function signature(q) {
        const wrong = q.options.filter((o, i) => i !== q.answer).map(o => canon(o.cells, q.dim, false)).sort();
        return canon(q.target, q.dim, false) + '|' + wrong.join('|');
    }

    // ---- checking (independent of the stored answer) ----

    /** Indexes of the options that are a turned copy of the target. A valid question has exactly one. */
    function solve(q) { return q.options.map((o, i) => (congruent(q.target, o.cells, q.dim, false) ? i : -1)).filter(i => i >= 0); }

    /** Right or wrong. `why` of a wrong choice: 'mirror' (a mirror image, turning cannot make it) or 'different' (another figure). */
    function check(q, index) {
        const right = solve(q), o = q.options[index];
        if (!o) return { ok: false, invalid: true, answer: right[0], why: null };
        const ok = right.includes(index);
        const why = ok ? null : congruent(q.target, o.cells, q.dim, true) ? 'mirror' : 'different';
        return { ok, invalid: false, answer: right[0], why };
    }

    /** The turns that take the target to the right option: { turns: ['z', ...], states: [cells after each turn] }. */
    function explain(q) {
        const right = solve(q)[0], turns = turnsBetween(q.target, q.options[right].cells, q.dim) || [];
        const states = []; let c = normalize(q.target);
        turns.forEach(ax => { c = turn(c, ax); states.push(c); });
        return { turns, states, answer: right };
    }

    /**
     * Hints in steps. 1 = the longest straight row of the target (look for it in the options), never the answer.
     * 2 = one wrong option is crossed out (the first one that is not the right one and not yet crossed out).
     */
    function hint(q, step, crossed) {
        if (step <= 1) { const l = longestLine(q.target); return { kind: 'line', len: l.len, idx: l.idx }; }
        const gone = crossed || [], i = q.options.findIndex((o, j) => j !== q.answer && !gone.includes(j));
        return i < 0 ? { kind: 'none' } : { kind: 'cross', index: i };
    }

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

    function createSession(opts) {
        const data = opts.data, band = data.BANDS.includes(opts.band) ? opts.band : 'b78';
        const rnd = Rnd.seeded(opts.seed == null ? Date.now() : opts.seed);
        const seen = new Set();
        let st = { sub: clampSub(opts.sub || 1), right: 0, wrong: 0 }, counter = 0;

        function fresh() {
            for (let i = 0; i < 80; i++) {
                const q = makeQuestion(data, band, st.sub, rnd);
                if (q && !seen.has(signature(q))) { q.sig = signature(q); return q; }
            }
            return null;
        }
        function finish(q) { seen.add(q.sig); q.id = ++counter; q.level = st.sub; return q; }

        return {
            band, dim: levelOf(data, band).dim,
            get sub() { return st.sub; },
            /** Next fresh question, or null when nothing new is left at this level. */
            next() { const q = fresh(); return q ? finish(q) : null; },
            /** Tells the session how the last question went; moves the sub level. Returns +1, -1 or 0. */
            report(ok) { st = adapt(st, ok); return st.moved; },
            /** n lesson examples (they leave the pool, so they never come back as questions). */
            examples(n) { const out = []; for (let i = 0; i < n; i++) { const q = fresh(); if (!q) break; out.push(finish(q)); } return out; },
            reset() { seen.clear(); },
            seenCount: () => seen.size,
        };
    }

    return { MAX_SUB, ROT, normalize, canon, congruent, isChiral, mirror, turn, turnKeep, turnTimes, turnsBetween, grow, modify, connected, longestLine, makeQuestion, signature, solve, check, explain, hint, describe, points, stars, adapt, createSession, IDENTITY };
}));
