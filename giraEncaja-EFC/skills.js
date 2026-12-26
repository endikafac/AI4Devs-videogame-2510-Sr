/**
 * GiraEncajaSkills - the skills of Gira y encaja that are not plain turning (those are in engine.js): views of a cube stack, counting cubes
 * with hidden ones, cuts of a stack, paper folding with a punch, nets of a cube and fitting a piece into a hole. Pure logic, no DOM.
 * Every skill registers { make, solve, check, explain, sig, hint } in GiraEncajaEngine. The solvers recompute the answer from the cells
 * (projection, counting, folding by simulation, rolling a cube over a net, congruence), never from the stored answer, so the tests can
 * prove that exactly one option is right and that the distractors are wrong.
 *
 * Conventions (viewer at the corner +x, +y, +z, as drawn by platform/kit/iso.js): Front = the face on the LEFT of the drawing (the +y face,
 * x grows to the right, z up). Right = the face on the RIGHT of the drawing (the +x face, -y grows to the right). Top = seen from above with
 * the front at the bottom (x to the right, y downwards).
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'), require('../platform/kit/random.js'));
    else root.GiraEncajaSkills = factory(root.GiraEncajaEngine, root.Random);
}(typeof self !== 'undefined' ? self : this, function (E, Rnd) {
    'use strict';

    const { clampSub, picOf, normalize, grow, modify, connected, keyOf, canon, congruent, mirror, turnTimes, turnsBetween, pathStates, randomTurn, pictureOf } = E;
    const at = (cells, x, y, z) => cells.some(c => c[0] === x && c[1] === y && c[2] === z);
    const dedupe = list => { const seen = new Set(); return list.filter(c => { const k = c.join(','); if (seen.has(k)) return false; seen.add(k); return true; }); };
    /** Exact positions of a set of cells (no moving to a corner): the picture of a board or a punched sheet. */
    const exact = cells => cells.map(c => c.join(',')).sort().join(';');
    const cross = (q, crossed, right) => { const gone = crossed || [], i = q.options.findIndex((o, j) => !right.includes(j) && !gone.includes(j)); return i < 0 ? { kind: 'none' } : { kind: 'cross', index: i }; };
    const checkWith = (solve, why) => (q, index) => {
        const right = solve(q), o = q.options[index];
        if (!o) return { ok: false, invalid: true, answer: right[0], why: null };
        const ok = right.includes(index);
        return { ok, invalid: false, answer: right[0], why: ok ? null : (why ? why(q, o) : 'different') };
    };
    /** Draws up to n different items from a list of candidate factories until `count` distinct keys are collected (keys already taken are skipped). */
    function collect(count, taken, candidates, keyFn) {
        const out = [], seen = new Set(taken);
        for (const c of candidates) {
            if (out.length >= count) break;
            const v = typeof c === 'function' ? c() : c;
            if (!v) continue;
            const k = keyFn(v);
            if (seen.has(k)) continue;
            seen.add(k); out.push(v);
        }
        return out;
    }

    // ---- stacks of cubes (columns standing on the floor) ----

    /** A random stack: heights per column on a w x d floor with n cubes in all, the columns joined, normalised to the corner. Null if none fits. */
    function makeStack(grid, hmax, n, rnd) {
        const [w, d] = grid;
        if (n > w * d * hmax) return null;
        for (let tries = 0; tries < 200; tries++) {
            const h = new Array(w * d).fill(0), cap = n;
            h[Rnd.randInt(0, w * d - 1, rnd)] = 1;
            let total = 1;
            for (let guard = 0; guard < 400 && total < cap; guard++) {
                const i = Rnd.randInt(0, w * d - 1, rnd), x = i % w, y = (i - x) / w;
                if (h[i] >= hmax) continue;
                const near = h[i] > 0 || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => x + dx >= 0 && x + dx < w && y + dy >= 0 && y + dy < d && h[(y + dy) * w + x + dx] > 0);
                if (!near) continue;
                h[i]++; total++;
            }
            if (total !== cap) continue;
            const cells = [];
            for (let y = 0; y < d; y++) for (let x = 0; x < w; x++) for (let z = 0; z < h[y * w + x]; z++) cells.push([x, y, z]);
            const c = normalize(cells), ex = E.extent(c);
            if (ex[0] >= 2 && ex[1] >= 2) return c;
        }
        return null;
    }
    /** Cubes completely covered in the drawing: the three faces you could see (+x, +y, +z) are each covered by a neighbour, or one cube sits right in front. */
    const hiddenCells = cells => cells.map((c, i) => (at(cells, c[0] + 1, c[1], c[2]) && at(cells, c[0], c[1] + 1, c[2]) && at(cells, c[0], c[1], c[2] + 1)) || at(cells, c[0] + 1, c[1] + 1, c[2] + 1) ? i : -1).filter(i => i >= 0);
    const layerCounts = cells => { const m = Math.max(...cells.map(c => c[2])); return Array.from({ length: m + 1 }, (_, z) => cells.filter(c => c[2] === z).length); };
    /** Projection of a stack as flat cells: top (x, y), front (x, z up), right (-y, z up). */
    function project(cells, which) {
        const c = normalize(cells), my = Math.max(...c.map(p => p[1])), mz = Math.max(...c.map(p => p[2]));
        const pts = c.map(p => (which === 'top' ? [p[0], p[1], 0] : which === 'front' ? [p[0], mz - p[2], 0] : [my - p[1], mz - p[2], 0]));
        return normalize(dedupe(pts));
    }
    const viewsOf = cells => ({ top: project(cells, 'top'), front: project(cells, 'front'), right: project(cells, 'right') });
    const sameViews = (cells, v) => ['top', 'front', 'right'].every(k => keyOf(project(cells, k)) === keyOf(v[k]));
    const heightsOf = cells => { const m = new Map(); cells.forEach(c => m.set(c[0] + ',' + c[1], (m.get(c[0] + ',' + c[1]) || 0) + 1)); return m; };
    const fromHeights = m => { const out = []; m.forEach((h, k) => { const [x, y] = k.split(',').map(Number); for (let z = 0; z < h; z++) out.push([x, y, z]); }); return out; };
    /** The stack with one cube taken from a column and put on another (still standing on the floor, columns still joined), or null. */
    function moveCube(cells, grid, hmax, rnd) {
        for (let t = 0; t < 60; t++) {
            const m = heightsOf(cells), keys = [...m.keys()];
            const from = Rnd.pick(keys, rnd), to = Rnd.randInt(0, grid[0] - 1, rnd) + ',' + Rnd.randInt(0, grid[1] - 1, rnd);
            if (from === to || (m.get(to) || 0) >= hmax) continue;
            m.set(from, m.get(from) - 1); if (!m.get(from)) m.delete(from);
            m.set(to, (m.get(to) || 0) + 1);
            const out = fromHeights(m);
            const foot = [...m.keys()].map(k => [...k.split(',').map(Number), 0]);
            if (connected(foot, 2) && E.spans(out, 2)) return normalize(out);
        }
        return null;
    }

    // ---- views ----

    function makeViews(L, sub, rnd) {
        const s = clampSub(sub), mode = L.modes[s - 1];
        for (let tries = 0; tries < 300; tries++) {
            const stack = makeStack(L.grid, L.hmax, L.n[s - 1], rnd);
            if (!stack) continue;
            const v = viewsOf(stack);
            if (mode === 'view') {
                const which = Rnd.pick(['front', 'top', 'right'], rnd), right = v[which], others = ['front', 'top', 'right'].filter(k => k !== which);
                const flipped = normalize(mirror(right));
                const tweak = () => modify(right, 2, [8, 8, 1], rnd);
                const cands = Rnd.shuffled(others.map(k => v[k]).concat([flipped]), rnd).concat([tweak, tweak, tweak]);
                const wrong = collect(L.options - 1, [keyOf(right)], cands, c => keyOf(c));
                if (wrong.length < L.options - 1) continue;
                const opts = Rnd.shuffled([{ cells: right, right: true }].concat(wrong.map(cells => ({ cells, right: false }))), rnd);
                return { skill: 'views', kind: 'choice', mode, which, sub: s, dim: 3, stack, stem: [picOf(stack, 3)], options: opts.map(o => ({ t: 'flat', cells: o.cells })), answer: opts.findIndex(o => o.right), tipTopic: 'views' };
            }
            const cands = [() => moveCube(stack, L.grid, L.hmax, rnd), () => moveCube(stack, L.grid, L.hmax, rnd), () => moveCube(stack, L.grid, L.hmax, rnd), () => moveCube(stack, L.grid, L.hmax, rnd), () => moveCube(stack, L.grid, L.hmax, rnd), () => moveCube(stack, L.grid, L.hmax, rnd)];
            const wrong = collect(L.options - 1, [pictureOf(stack, 3)], cands.map(f => () => { const m = f(); return m && !sameViews(m, v) ? m : null; }), c => pictureOf(c, 3));
            if (wrong.length < L.options - 1) continue;
            const opts = Rnd.shuffled([{ cells: stack, right: true }].concat(wrong.map(cells => ({ cells, right: false }))), rnd);
            return {
                skill: 'views', kind: 'choice', mode, sub: s, dim: 3, stack, views: v,
                stem: [picOf(v.top, 2, { role: 'top' }), picOf(v.front, 2, { role: 'front' }), picOf(v.right, 2, { role: 'right' })],
                options: opts.map(o => picOf(o.cells, 3)), answer: opts.findIndex(o => o.right), tipTopic: 'views',
            };
        }
        return null;
    }
    function solveViews(q) {
        if (q.mode === 'view') { const goal = keyOf(project(q.stack, q.which)); return q.options.map((o, i) => (keyOf(o.cells) === goal ? i : -1)).filter(i => i >= 0); }
        return q.options.map((o, i) => (sameViews(o.cells, q.views) ? i : -1)).filter(i => i >= 0);
    }
    const viewsWhy = (q, o) => {
        if (q.mode === 'view') return ['front', 'top', 'right'].some(k => k !== q.which && keyOf(project(q.stack, k)) === keyOf(o.cells)) ? 'otherSide' : keyOf(o.cells) === keyOf(normalize(mirror(project(q.stack, q.which)))) ? 'swapped' : 'different';
        return 'differs';
    };
    E.register('views', {
        make: makeViews, solve: solveViews, check: checkWith(solveViews, viewsWhy),
        explain: q => {
            const right = solveViews(q)[0], v = q.mode === 'view' ? { [q.which]: project(q.stack, q.which) } : q.views;
            return { answer: right, stack: q.stack, views: viewsOf(q.stack), shown: v };
        },
        sig: q => 'views:' + q.mode + ':' + keyOf(q.stack) + '|' + (q.which || '') + '|' + q.options.map(o => keyOf(o.cells)).join('|'),
        hint: (q, step, crossed) => (step <= 1 ? { kind: 'tip', key: q.mode === 'view' ? 'hintViewsView' : 'hintViewsFigure' } : cross(q, crossed, solveViews(q))),
    });

    // ---- counting cubes ----

    function makeCount(L, sub, rnd) {
        const s = clampSub(sub), [hmin, hmaxHid] = L.hid[s - 1];
        for (let tries = 0; tries < 400; tries++) {
            const stack = makeStack(L.grid, L.hmax, L.n[s - 1], rnd);
            if (!stack) continue;
            const hidden = hiddenCells(stack).length;
            if (hidden < hmin || hidden > hmaxHid) continue;
            const total = stack.length, seeing = total - hidden;
            const near = [total - 1, total + 1, total - 2, total + 2, total + 3, total - 3].filter(v => v >= 1);
            const wrong = collect(L.options - 1, [total], (hidden > 0 ? [seeing] : []).concat(Rnd.shuffled(near, rnd)).filter(v => v >= 1), v => v);
            if (wrong.length < L.options - 1) continue;
            const values = wrong.concat([total]).sort((a, b) => a - b);
            return { skill: 'count', kind: 'choice', sub: s, dim: 3, stack, stem: [picOf(stack, 3)], options: values.map(n => ({ t: 'num', n })), answer: values.indexOf(total), hidden, tipTopic: 'count' };
        }
        return null;
    }
    const solveCount = q => q.options.map((o, i) => (o.n === q.stack.length ? i : -1)).filter(i => i >= 0);
    E.register('count', {
        make: makeCount, solve: solveCount,
        check: checkWith(solveCount, (q, o) => (o.n === q.stack.length - hiddenCells(q.stack).length && hiddenCells(q.stack).length ? 'visible' : o.n < q.stack.length ? 'less' : 'more')),
        explain: q => ({ answer: solveCount(q)[0], layers: layerCounts(q.stack), hiddenIdx: hiddenCells(q.stack), total: q.stack.length, stack: q.stack }),
        sig: q => 'count:' + keyOf(q.stack) + '|' + q.options.map(o => o.n).join(','),
        hint: (q, step, crossed) => (step <= 1 ? { kind: 'layers', bottom: layerCounts(q.stack)[0] } : cross(q, crossed, solveCount(q))),
    });

    // ---- cuts: what shape is the cut face? ----

    const board = (cells, w, h, extra) => Object.assign({ t: 'board', w, h, cells }, extra || {});
    const layerFoot = (stack, z) => stack.filter(c => c[2] === z).map(c => [c[0], c[1], 0]);
    function makeSection(L, sub, rnd) {
        const s = clampSub(sub);
        for (let tries = 0; tries < 400; tries++) {
            const stack = makeStack(L.grid, L.hmax, L.n[s - 1], rnd);
            if (!stack) continue;
            const ex = E.extent(stack), w = ex[0], d = ex[1], top = ex[2] - 1;
            if (top < 1) continue;
            const k = Rnd.randInt(1, top, rnd), foot = layerFoot(stack, k);
            const part = stack.filter(c => c[2] <= k), hi = part.map((c, i) => (c[2] === k ? i : -1)).filter(i => i >= 0);
            const flipped = foot.map(c => [w - 1 - c[0], c[1], 0]);
            const cands = [layerFoot(stack, 0), layerFoot(stack, top), project(stack, 'top').map(c => c.slice()), flipped].concat(Array.from({ length: top + 1 }, (_, z) => layerFoot(stack, z)));
            const cand = cands.filter(c => c.length && exact(c) !== exact(foot));
            const wrong = collect(L.options - 1, [exact(foot)], Rnd.shuffled(cand, rnd).concat([() => { const m = modify(foot, 2, [w, d, 1], rnd); return m ? m.map(c => [c[0], c[1], 0]) : null; }]), exact);
            if (wrong.length < L.options - 1) continue;
            const opts = Rnd.shuffled([{ cells: foot, right: true }].concat(wrong.map(cells => ({ cells, right: false }))), rnd);
            return {
                skill: 'section', kind: 'choice', sub: s, dim: 3, stack, cut: k, grid: [w, d],
                stem: [picOf(stack, 3, { role: 'whole' }), picOf(part, 3, { role: 'cut', hi })],
                options: opts.map(o => board(o.cells, w, d)), answer: opts.findIndex(o => o.right), tipTopic: 'section',
            };
        }
        return null;
    }
    const solveSection = q => { const goal = exact(layerFoot(q.stack, q.cut)); return q.options.map((o, i) => (exact(o.cells) === goal ? i : -1)).filter(i => i >= 0); };
    E.register('section', {
        make: makeSection, solve: solveSection,
        check: checkWith(solveSection, (q, o) => (exact(o.cells) === exact(project(q.stack, 'top')) ? 'silhouette' : 'different')),
        explain: q => ({ answer: solveSection(q)[0], cut: q.cut, grid: q.grid, foot: layerFoot(q.stack, q.cut), stack: q.stack }),
        sig: q => 'section:' + keyOf(q.stack) + '|' + q.cut + '|' + q.options.map(o => exact(o.cells)).join('|'),
        hint: (q, step, crossed) => (step <= 1 ? { kind: 'tip', key: 'hintSection' } : cross(q, crossed, solveSection(q))),
    });

    // ---- paper folding and punching ----

    /** One fold: axis 'V' (vertical crease) or 'H', side = the half that is folded over ('R', 'L', 'B', 'T'), rect = the paper before the fold. */
    function foldSeq(n, count, rnd) {
        const ops = []; let r = { x0: 0, y0: 0, x1: n, y1: n };
        for (let i = 0; i < count; i++) {
            const w = r.x1 - r.x0, h = r.y1 - r.y0, axes = [].concat(w >= 2 ? ['V'] : [], h >= 2 ? ['H'] : []);
            if (!axes.length) break;
            const axis = Rnd.pick(axes, rnd), side = Rnd.pick(axis === 'V' ? ['R', 'L'] : ['B', 'T'], rnd);
            ops.push({ axis, side, rect: r });
            r = axis === 'V' ? (side === 'R' ? { x0: r.x0, y0: r.y0, x1: r.x0 + w / 2, y1: r.y1 } : { x0: r.x0 + w / 2, y0: r.y0, x1: r.x1, y1: r.y1 })
                : (side === 'B' ? { x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y0 + h / 2 } : { x0: r.x0, y0: r.y0 + h / 2, x1: r.x1, y1: r.y1 });
        }
        return ops;
    }
    const rectAfter = op => { const r = op.rect, w = r.x1 - r.x0, h = r.y1 - r.y0; return op.axis === 'V' ? (op.side === 'R' ? { x0: r.x0, y0: r.y0, x1: r.x0 + w / 2, y1: r.y1 } : { x0: r.x0 + w / 2, y0: r.y0, x1: r.x1, y1: r.y1 }) : (op.side === 'B' ? { x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y0 + h / 2 } : { x0: r.x0, y0: r.y0 + h / 2, x1: r.x1, y1: r.y1 }); };
    /** Where a square of the paper ends up after one fold (the half that is folded over lands on the other half). */
    function foldCell(op, c) {
        const r = op.rect, [x, y] = c;
        if (op.axis === 'V') { const mid = (r.x0 + r.x1) / 2; return op.side === 'R' ? [x >= mid ? 2 * mid - 1 - x : x, y] : [x < mid ? 2 * mid - 1 - x : x, y]; }
        const mid = (r.y0 + r.y1) / 2;
        return op.side === 'B' ? [x, y >= mid ? 2 * mid - 1 - y : y] : [x, y < mid ? 2 * mid - 1 - y : y];
    }
    const foldAll = (ops, c) => ops.reduce((p, op) => foldCell(op, p), c);
    /** Squares of the whole sheet that sit under the punches once folded (forward simulation: every square is folded and looked up). */
    function holesFor(n, ops, punches) {
        const want = new Set(punches.map(p => p.join(',')));
        const out = [];
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (want.has(foldAll(ops, [x, y]).join(','))) out.push([x, y]);
        return out;
    }
    const inRect = (r, c) => c[0] >= r.x0 && c[0] < r.x1 && c[1] >= r.y0 && c[1] < r.y1;
    const holesPic = (n, holes) => ({ t: 'holes', n, holes });
    /** The sheet at each fold step (with its crease) and the folded sheet with the punch. */
    function foldStem(n, ops, punches) {
        const stem = ops.map((op, i) => ({ t: 'fold', n, rect: op.rect, crease: { axis: op.axis, side: op.side }, holes: [], role: 'step' + (i + 1) }));
        const fin = ops.length ? rectAfter(ops[ops.length - 1]) : { x0: 0, y0: 0, x1: n, y1: n };
        stem.push({ t: 'fold', n, rect: fin, crease: null, holes: punches, role: 'punch' });
        return stem;
    }
    function makeFold(L, sub, rnd) {
        const s = clampSub(sub), n = L.size;
        for (let tries = 0; tries < 300; tries++) {
            const ops = foldSeq(n, L.folds[s - 1], rnd);
            if (ops.length !== L.folds[s - 1]) continue;
            const fin = rectAfter(ops[ops.length - 1]), cellsIn = [];
            for (let y = fin.y0; y < fin.y1; y++) for (let x = fin.x0; x < fin.x1; x++) cellsIn.push([x, y]);
            const p = Math.min(L.punches[s - 1], cellsIn.length), punches = Rnd.shuffled(cellsIn, rnd).slice(0, p);
            const right = holesFor(n, ops, punches);
            const alt = () => { const q = Rnd.shuffled(cellsIn, rnd).slice(0, p); return holesFor(n, ops, q); };
            const noUnfold = () => punches.slice();
            const drop = () => { const k = Rnd.randInt(0, right.length - 1, rnd); return right.filter((c, i) => i !== k); };
            const shift = () => right.filter((o, i) => i !== Rnd.randInt(0, right.length - 1, rnd)).concat([[Rnd.randInt(0, n - 1, rnd), Rnd.randInt(0, n - 1, rnd)]]);
            const otherOps = () => { const o2 = foldSeq(n, ops.length, rnd), f2 = rectAfter(o2[o2.length - 1]); return holesFor(n, o2, punches.filter(c => inRect(f2, c)).length ? punches.filter(c => inRect(f2, c)) : [[f2.x0, f2.y0]]); };
            const cands = [alt, shift, drop, otherOps, noUnfold, alt, shift, drop, alt, shift, otherOps, alt];
            const wrong = collect(L.options - 1, [exact(right)], cands, h => exact(dedupe(h)));
            if (wrong.length < L.options - 1) continue;
            const opts = Rnd.shuffled([{ holes: right, right: true }].concat(wrong.map(h => ({ holes: dedupe(h), right: false }))), rnd);
            return { skill: 'fold', kind: 'choice', sub: s, dim: 2, n, ops, punches, stem: foldStem(n, ops, punches), options: opts.map(o => holesPic(n, o.holes)), answer: opts.findIndex(o => o.right), tipTopic: 'fold' };
        }
        return null;
    }
    const solveFold = q => { const goal = exact(holesFor(q.n, q.ops, q.punches)); return q.options.map((o, i) => (exact(o.holes) === goal ? i : -1)).filter(i => i >= 0); };
    /** The sheet as it is unfolded step by step: holes after undoing the last fold, then the one before, up to the whole sheet. */
    function unfoldSteps(q) {
        const out = []; let S = q.punches.map(p => p.slice());
        out.push({ t: 'fold', n: q.n, rect: rectAfter(q.ops[q.ops.length - 1]), crease: null, holes: S, role: 'folded' });
        for (let k = q.ops.length - 1; k >= 0; k--) {
            const op = q.ops[k], want = new Set(S.map(c => c.join(',')));
            const next = [];
            for (let y = op.rect.y0; y < op.rect.y1; y++) for (let x = op.rect.x0; x < op.rect.x1; x++) if (want.has(foldCell(op, [x, y]).join(','))) next.push([x, y]);
            S = next;
            out.push(k === 0 ? holesPic(q.n, S) : { t: 'fold', n: q.n, rect: op.rect, crease: null, holes: S, role: 'unfold' + (k + 1) });
        }
        return out;
    }
    E.register('fold', {
        make: makeFold, solve: solveFold, check: checkWith(solveFold, (q, o) => (exact(o.holes) === exact(q.punches) ? 'unfolded' : o.holes.length === holesFor(q.n, q.ops, q.punches).length ? 'place' : 'count')),
        explain: q => ({ answer: solveFold(q)[0], steps: unfoldSteps(q), holes: holesFor(q.n, q.ops, q.punches) }),
        sig: q => 'fold:' + q.ops.map(o => o.axis + o.side).join('') + '|' + exact(q.punches) + '|' + q.options.map(o => exact(o.holes)).join('|'),
        hint: (q, step, crossed) => (step <= 1 ? { kind: 'tip', key: 'hintFold' } : cross(q, crossed, solveFold(q))),
    });

    // ---- nets of a cube ----

    const FACE_NO = { T: 1, B: 6, N: 2, S: 5, E: 3, W: 4 };
    const ROLL = {
        E: s => ({ T: s.W, E: s.T, B: s.E, W: s.B, N: s.N, S: s.S }), W: s => ({ W: s.T, B: s.W, E: s.B, T: s.E, N: s.N, S: s.S }),
        N: s => ({ N: s.T, B: s.N, S: s.B, T: s.S, E: s.E, W: s.W }), S: s => ({ S: s.T, B: s.S, N: s.B, T: s.N, E: s.E, W: s.W }),
    };
    const stateKey = st => 'TBNSEW'.split('').map(k => st[k]).join('');
    const STEPS = [['E', 1, 0], ['W', -1, 0], ['N', 0, -1], ['S', 0, 1]];
    /**
     * Folds a net into a cube by rolling a cube over it: the face of the cube under each square is its label (1 to 6, opposite faces add to 7).
     * { ok, labels (per cell), dup (cells whose face is taken twice), cycle (a closed loop of squares cannot fold) }.
     */
    function foldNet(cells) {
        const key = c => c[0] + ',' + c[1], idx = new Map(cells.map((c, i) => [key(c), i]));
        const state = new Map([[0, Object.assign({}, FACE_NO)]]), queue = [0];
        let cycle = false;
        while (queue.length) {
            const i = queue.shift(), c = cells[i];
            STEPS.forEach(([dir, dx, dy]) => {
                const j = idx.get((c[0] + dx) + ',' + (c[1] + dy));
                if (j === undefined) return;
                const next = ROLL[dir](state.get(i));
                if (!state.has(j)) { state.set(j, next); queue.push(j); }
                else if (stateKey(state.get(j)) !== stateKey(next)) cycle = true;
            });
        }
        const labels = cells.map((c, i) => (state.has(i) ? state.get(i).B : 0));
        const seen = new Map(), dup = [];
        labels.forEach((l, i) => { if (seen.has(l)) { dup.push(i); if (!dup.includes(seen.get(l))) dup.push(seen.get(l)); } else seen.set(l, i); });
        return { ok: cells.length === 6 && !cycle && !dup.length && state.size === 6, labels, dup, cycle };
    }
    let NET_CACHE = null;
    /** All hexominoes by shape: the 11 nets of a cube and the others (with a measure of how wrong they are). */
    function netBank() {
        if (NET_CACHE) return NET_CACHE;
        let level = new Map([['0,0,0', [[0, 0, 0]]]]);
        for (let n = 1; n < 6; n++) {
            const next = new Map();
            level.forEach(cells => cells.forEach(c => [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
                const nc = [c[0] + dx, c[1] + dy, 0];
                if (cells.some(o => o[0] === nc[0] && o[1] === nc[1])) return;
                const f = normalize(cells.concat([nc]));
                next.set(keyOf(f), f);
            })));
            level = next;
        }
        const free = new Map();
        level.forEach(cells => { const k = canon(cells, 2, true); if (!free.has(k)) free.set(k, cells); });
        const nets = [], others = [];
        free.forEach(cells => {
            const r = foldNet(cells);
            if (r.ok) nets.push(cells); else others.push({ cells, dup: r.dup.length / 2, cycle: r.cycle });
        });
        NET_CACHE = { nets, others };
        return NET_CACHE;
    }
    const anyTurn = (cells, rnd) => { const all = E.ROT[2].concat(E.REF[2]); return normalize(E.applyMat(cells, Rnd.pick(all, rnd))); };
    function makeNets(L, sub, rnd) {
        const s = clampSub(sub), bank = netBank();
        for (let tries = 0; tries < 300; tries++) {
            const right = anyTurn(Rnd.pick(bank.nets, rnd), rnd);
            const pool = bank.others.filter(o => (s === 1 ? o.cycle || o.dup >= 2 : s === 3 ? !o.cycle && o.dup <= 1 : true));
            const pick = Rnd.shuffled(pool.length >= L.options - 1 ? pool : bank.others, rnd);
            const wrong = collect(L.options - 1, [], pick.map(o => () => anyTurn(o.cells, rnd)), c => canon(c, 2, true));
            if (wrong.length < L.options - 1) continue;
            const opts = Rnd.shuffled([{ cells: right, right: true }].concat(wrong.map(cells => ({ cells, right: false }))), rnd);
            return { skill: 'nets', kind: 'choice', sub: s, dim: 2, stem: [], options: opts.map(o => picOf(o.cells, 2)), answer: opts.findIndex(o => o.right), tipTopic: 'nets' };
        }
        return null;
    }
    const solveNets = q => q.options.map((o, i) => (foldNet(o.cells).ok ? i : -1)).filter(i => i >= 0);
    E.register('nets', {
        make: makeNets, solve: solveNets,
        check: checkWith(solveNets, (q, o) => { const r = foldNet(o.cells); return r.cycle ? 'block' : 'overlap'; }),
        explain: q => {
            const right = solveNets(q)[0];
            return { answer: right, folded: q.options.map((o, i) => { const r = foldNet(o.cells); return { t: 'net', cells: o.cells, labels: r.labels, dup: r.dup, cycle: r.cycle, ok: r.ok, index: i }; }) };
        },
        sig: q => 'nets:' + q.options.map(o => keyOf(o.cells)).join('|'),
        hint: (q, step, crossed) => (step <= 1 ? { kind: 'tip', key: 'hintNets' } : cross(q, crossed, solveNets(q))),
    });

    // ---- fitting a piece into a hole ----

    /** Splits a figure into the placed part and the hole (both joined), or null. */
    function carve(figure, m, rnd) {
        for (let t = 0; t < 60; t++) {
            let hole = [Rnd.pick(figure, rnd)];
            for (let g = 0; g < 100 && hole.length < m; g++) {
                const from = Rnd.pick(hole, rnd), d = Rnd.pick(E.DIRS[2], rnd), c = [from[0] + d[0], from[1] + d[1], 0];
                if (at(figure, c[0], c[1], 0) && !at(hole, c[0], c[1], 0)) hole = hole.concat([c]);
            }
            const rest = figure.filter(c => !at(hole, c[0], c[1], 0));
            if (hole.length === m && rest.length && connected(rest, 2) && connected(hole, 2)) return { hole, rest };
        }
        return null;
    }
    function makeFit(L, sub, rnd, band) {
        const s = clampSub(sub), m = L.hole[s - 1], total = m + L.rest[s - 1], trapMirror = ['b910', 'b1112', 'b13', 'adult'].includes(band);
        for (let tries = 0; tries < 300; tries++) {
            const fig = grow(2, total, L.bound, rnd);
            if (!fig || !E.spans(fig, 2)) continue;
            const part = carve(fig, m, rnd);
            if (!part) continue;
            const shape = normalize(part.hole), ex = E.extent(fig), turned = base => turnTimes(base, 'z', s === 1 ? Rnd.randInt(0, 3, rnd) : Rnd.randInt(1, 3, rnd));
            const right = turned(shape);
            const cands = [];
            if (trapMirror && E.isChiral(shape, 2)) cands.push(() => turned(normalize(mirror(shape))));
            const own = canon(shape, 2, true);
            for (let k = 0; k < 8; k++) cands.push(() => { const o = k % 2 ? modify(shape, 2, L.bound, rnd) : grow(2, m, L.bound, rnd); return o && canon(o, 2, true) !== own ? turned(o) : null; });
            const wrong = collect(L.options - 1, [canon(shape, 2, false)], cands, c => canon(c, 2, false));
            const picKey = c => keyOf(c);
            if (wrong.length < L.options - 1 || wrong.some(c => picKey(c) === picKey(right))) continue;
            const opts = Rnd.shuffled([{ cells: right, right: true }].concat(wrong.map(cells => ({ cells, right: false }))), rnd);
            const x0 = Math.min(...fig.map(c => c[0])), y0 = Math.min(...fig.map(c => c[1]));
            const sh = c => [c[0] - x0, c[1] - y0, 0];
            return {
                skill: 'fit', kind: 'choice', sub: s, dim: 2, hole: part.hole.map(sh), rest: part.rest.map(sh),
                stem: [board(part.rest.map(sh), ex[0], ex[1], { hole: part.hole.map(sh) })], options: opts.map(o => picOf(o.cells, 2)), answer: opts.findIndex(o => o.right), tipTopic: 'fit',
            };
        }
        return null;
    }
    const solveFit = q => q.options.map((o, i) => (congruent(q.hole, o.cells, 2, false) ? i : -1)).filter(i => i >= 0);
    E.register('fit', {
        make: makeFit, solve: solveFit,
        check: checkWith(solveFit, (q, o) => (congruent(q.hole, o.cells, 2, true) ? 'mirror' : 'different')),
        explain: q => {
            const right = solveFit(q)[0], p = pathStates(q.options[right].cells, q.hole, 2), ex = q.stem[0];
            return { answer: right, turns: p.turns, states: p.states, final: board(q.rest.concat(q.hole), ex.w, ex.h, { piece: q.hole }) };
        },
        sig: q => 'fit:' + exact(q.rest) + '|' + exact(q.hole) + '|' + q.options.map(o => keyOf(o.cells)).join('|'),
        hint: (q, step, crossed) => (step <= 1 ? { kind: 'tip', key: 'hintFit', n: q.hole.length } : cross(q, crossed, solveFit(q))),
    });

    return { makeStack, hiddenCells, layerCounts, project, viewsOf, sameViews, moveCube, foldSeq, foldCell, foldAll, holesFor, unfoldSteps, rectAfter, foldNet, netBank, carve, layerFoot, exact, randomTurn, turnsBetween };
}));
