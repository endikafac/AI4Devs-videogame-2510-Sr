/**
 * RobotEngine - pure logic of "Programa al robot" (no DOM, no globals except the UMD export).
 *
 * A program is a small AST that our own interpreter walks: no eval, no Function, nothing is ever compiled.
 *   program = { main: Block[], fn?: Block[] }
 *   Block   = { t: 'fwd' | 'left' | 'right' }
 *           | { t: 'repeat', n, body: Block[] }
 *           | { t: 'if', c: 'r' | 'b' | 'y', then: Block[], else: Block[] }   (c = colour of the tile the robot stands on)
 *           | { t: 'call' }                                                    (runs program.fn)
 * Hard limits end every program: MAX_STEPS executed blocks, MAX_DEPTH nested calls, MAX_NODES blocks in the source.
 *
 * A level is data (rows of text, see parseLevel). A breadth-first solver (solve) finds the minimum number of blocks;
 * stars come from it. Generators build seeded endless levels from templates and keep only the ones the solver proves.
 * Every random decision goes through a seeded rng (Random.seeded), so a seed reproduces a session.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(require('../platform/kit/random.js'));
    else root.RobotEngine = factory(root.Random);
}(typeof self !== 'undefined' ? self : this, function (Rnd) {
    'use strict';

    const MAX_STEPS = 10000, MAX_DEPTH = 12, MAX_NODES = 400, MAX_NEST = 12;
    const BANDS = ['b56', 'b78', 'b910'];
    /** Largest program (in blocks) each band is designed for. */
    const BAND_CAP = { b56: 6, b78: 8, b910: 12 };
    const BAND_GRID = { b56: 5, b78: 6, b910: 7 };
    const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
    const DIR_CHARS = '^>v<';
    const COLORS = ['r', 'b', 'y'];
    const BLOCKS = ['fwd', 'left', 'right', 'repeat', 'if', 'call'];

    // ---- levels ----

    /**
     * Turns the compact definition of a level into a playable one.
     * rows: '.' floor, '#' wall, 'G' goal, '*' floor with a star, 'r' 'b' 'y' coloured floor, '^' '>' 'v' '<' start and direction.
     * def: { id, band, rows, allow: [block types], maxRepeat?, budget, min?, sol?, concept? }  (sol = one minimal program, for hints)
     */
    function parseLevel(def) {
        const rows = def && def.rows;
        if (!Array.isArray(rows) || !rows.length) throw new Error('level without rows');
        const w = rows[0].length, h = rows.length;
        const tiles = [], stars = [];
        let start = null, goal = null;
        for (let y = 0; y < h; y++) {
            if (rows[y].length !== w) throw new Error('rows of different width');
            let line = '';
            for (let x = 0; x < w; x++) {
                const ch = rows[y][x];
                const d = DIR_CHARS.indexOf(ch);
                if (d >= 0) {
                    if (start) throw new Error('two starts');
                    start = { x, y, d }; line += '.';
                } else if (ch === 'G') {
                    if (goal) throw new Error('two goals');
                    goal = { x, y }; line += 'G';
                } else if (ch === '*') { stars.push([x, y]); line += '.'; }
                else if (ch === '.' || ch === '#' || COLORS.includes(ch)) line += ch;
                else throw new Error('unknown tile ' + ch);
            }
            tiles.push(line);
        }
        if (!start) throw new Error('level without start');
        if (!goal) throw new Error('level without goal');
        const allow = Array.isArray(def.allow) ? def.allow : ['fwd', 'left', 'right'];
        const colors = COLORS.filter(c => tiles.some(r => r.includes(c)));
        return {
            id: def.id, band: def.band, concept: def.concept || null, w, h, tiles, stars, start, goal,
            allow: { blocks: allow.slice(), colors, maxRepeat: def.maxRepeat || 9 },
            budget: def.budget || BAND_CAP[def.band] || 12, min: def.min || null, sol: def.sol || null,
        };
    }

    const tileAt = (level, x, y) => (x < 0 || y < 0 || x >= level.w || y >= level.h) ? '#' : level.tiles[y][x];
    const starIndex = (level, x, y) => level.stars.findIndex(s => s[0] === x && s[1] === y);

    /** The facts a text description is built from: sizes, positions in 1-based columns and rows. */
    function facts(level) {
        const list = ch => { const out = []; for (let y = 0; y < level.h; y++) for (let x = 0; x < level.w; x++) if (level.tiles[y][x] === ch) out.push([x + 1, y + 1]); return out; };
        return {
            w: level.w, h: level.h, start: [level.start.x + 1, level.start.y + 1], dir: level.start.d, goal: [level.goal.x + 1, level.goal.y + 1],
            stars: level.stars.map(s => [s[0] + 1, s[1] + 1]), walls: list('#'), colors: { r: list('r'), b: list('b'), y: list('y') },
        };
    }

    /** Same level, same text: used so a session never repeats a level. */
    const levelKey = level => level.tiles.join('/') + '|' + level.start.x + ',' + level.start.y + ',' + level.start.d + '|' + level.stars.map(s => s.join(',')).join(';');

    // ---- programs: shape, cost, validation ----

    const childLists = b => (b.t === 'repeat' ? [['body', b.body]] : b.t === 'if' ? [['then', b.then], ['else', b.else]] : []);

    /** Error code for a program that is not a well formed AST within the size limits, or null. */
    function shapeError(program) {
        if (!program || typeof program !== 'object' || !Array.isArray(program.main)) return 'shape';
        if (program.fn !== undefined && !Array.isArray(program.fn)) return 'shape';
        let nodes = 0;
        const stack = [[program.main, 1], [program.fn || [], 1]];
        while (stack.length) {
            const [list, depth] = stack.pop();
            if (depth > MAX_NEST) return 'too_deep';
            for (const b of list) {
                if (!b || typeof b !== 'object' || !BLOCKS.includes(b.t)) return 'shape';
                if (++nodes > MAX_NODES) return 'too_big';
                if (b.t === 'repeat') {
                    if (!Number.isInteger(b.n) || b.n < 0 || !Array.isArray(b.body)) return 'shape';
                } else if (b.t === 'if') {
                    if (!COLORS.includes(b.c) || !Array.isArray(b.then) || !Array.isArray(b.else)) return 'shape';
                }
                for (const [, l] of childLists(b)) stack.push([l, depth + 1]);
            }
        }
        return null;
    }

    /** Number of blocks of a program (main and function together). Not meant for malformed programs. */
    function cost(program) {
        let n = 0;
        const stack = [program.main || [], program.fn || []];
        while (stack.length) {
            const list = stack.pop();
            n += list.length;
            for (const b of list) for (const [, l] of childLists(b)) stack.push(l);
        }
        return n;
    }

    /** { ok, errors, cost }: the program fits the level (allowed blocks, repeat range, budget, no recursion). */
    function validate(level, program) {
        const bad = shapeError(program);
        if (bad) return { ok: false, errors: [bad], cost: 0 };
        const errors = [], seen = new Set();
        const add = e => { if (!seen.has(e)) { seen.add(e); errors.push(e); } };
        const stack = [[program.main, false], [program.fn || [], true]];
        while (stack.length) {
            const [list, inFn] = stack.pop();
            for (const b of list) {
                if (!level.allow.blocks.includes(b.t)) add('not_allowed');
                if (b.t === 'repeat' && (b.n < 2 || b.n > level.allow.maxRepeat)) add('repeat_range');
                if (b.t === 'if' && !level.allow.colors.includes(b.c)) add('not_allowed');
                if (b.t === 'call' && inFn) add('recursion');
                for (const [, l] of childLists(b)) stack.push([l, inFn]);
            }
        }
        const c = cost(program);
        if (c > level.budget) add('budget');
        return { ok: !errors.length, errors, cost: c };
    }

    // ---- interpreter ----

    /**
     * Runs a program on a level. Pure and bounded: iterative (own frame stack), at most maxSteps executed blocks and
     * maxDepth nested calls, so loops that never end and runaway recursion finish with a status instead of freezing.
     * status: 'won' | 'lost' (program ended elsewhere) | 'crash' (wall or edge) | 'limit' | 'depth' | 'invalid'
     * trace: one event per executed block { step, path, t, x, y, d, ok, star, cond } (x, y, d AFTER the block).
     * opts: { maxSteps, maxDepth, colorAt(x, y) } colorAt replaces the tile colour an `if` sees (used by generators).
     */
    function run(level, program, opts) {
        const o = opts || {};
        const maxSteps = o.maxSteps || MAX_STEPS, maxDepth = o.maxDepth || MAX_DEPTH;
        const colorAt = o.colorAt || ((x, y) => tileAt(level, x, y));
        const bad = shapeError(program);
        const res = { status: 'invalid', reason: bad, steps: 0, trace: [], x: level.start.x, y: level.start.y, d: level.start.d, collected: 0, total: level.stars.length };
        if (bad) return res;

        const got = new Set();
        let x = level.start.x, y = level.start.y, d = level.start.d, steps = 0, depth = 0, status = null;
        const frames = [{ list: program.main, i: 0, path: 'main', left: 0, call: false }];
        while (frames.length && !status) {
            const f = frames[frames.length - 1];
            if (f.i >= f.list.length) {
                if (f.left > 0) {
                    f.left--; f.i = 0;
                    if (++steps > maxSteps) status = 'limit';
                } else { frames.pop(); if (f.call) depth--; }
                continue;
            }
            const idx = f.i++, b = f.list[idx], path = f.path + '.' + idx;
            if (++steps > maxSteps) { status = 'limit'; break; }
            const ev = { step: steps, path, t: b.t, x, y, d, ok: true, star: false, cond: null };
            if (b.t === 'left') d = (d + 3) % 4;
            else if (b.t === 'right') d = (d + 1) % 4;
            else if (b.t === 'fwd') {
                const nx = x + DX[d], ny = y + DY[d];
                if (tileAt(level, nx, ny) === '#') { ev.ok = false; ev.reason = (nx < 0 || ny < 0 || nx >= level.w || ny >= level.h) ? 'edge' : 'wall'; status = 'crash'; }
                else {
                    x = nx; y = ny;
                    const si = starIndex(level, x, y);
                    if (si >= 0 && !got.has(si)) { got.add(si); ev.star = true; }
                }
            } else if (b.t === 'repeat') {
                if (b.n > 0) frames.push({ list: b.body, i: 0, path: path + '.body', left: b.n - 1, call: false });
            } else if (b.t === 'if') {
                ev.cond = colorAt(x, y) === b.c;
                frames.push({ list: ev.cond ? b.then : b.else, i: 0, path: path + (ev.cond ? '.then' : '.else'), left: 0, call: false });
            } else if (depth >= maxDepth) { ev.ok = false; ev.reason = 'depth'; status = 'depth'; }
            else { depth++; frames.push({ list: program.fn || [], i: 0, path: 'fn', left: 0, call: true }); }
            ev.x = x; ev.y = y; ev.d = d;
            res.trace.push(ev);
        }
        const atGoal = x === level.goal.x && y === level.goal.y;
        Object.assign(res, { status: status || (atGoal && got.size === level.stars.length ? 'won' : 'lost'), reason: null,
            steps: Math.min(steps, maxSteps), x, y, d, collected: got.size, atGoal });
        return res;
    }

    // ---- stars and hints ----

    /** 3 stars at the minimum or one above, 2 within 1.5 times the minimum, 1 otherwise (a solved level). */
    function stars(used, min) {
        if (used <= min + 1) return 3;
        return used <= Math.ceil(min * 1.5) ? 2 : 1;
    }

    /**
     * The next thing to do to reach `solution` from `program`: { kind: 'add', block, list } | { kind: 'remove', list, index } | { kind: 'times', list, index, n } | null when equal.
     * `list` names where it happens: 'main', 'fn' or a path like 'main.1.body'.
     */
    function hint(program, solution) {
        const walk = (cur, sol, name) => {
            for (let i = 0; i < sol.length; i++) {
                if (i >= cur.length) return { kind: 'add', list: name, block: sol[i] };
                const a = cur[i], b = sol[i];
                if (a.t !== b.t || a.c !== b.c) return { kind: 'remove', list: name, index: i };
                for (const [k] of childLists(b)) {
                    const r = walk(a[k], b[k], name + '.' + i + '.' + k);
                    if (r) return r;
                }
                if (a.n !== b.n) return { kind: 'times', list: name, index: i, n: b.n };
            }
            return cur.length > sol.length ? { kind: 'remove', list: name, index: sol.length } : null;
        };
        return walk(program.main, solution.main, 'main') || walk(program.fn || [], solution.fn || [], 'fn');
    }

    // ---- solver: breadth-first search by program size over behaviours ----

    /**
     * Minimum number of blocks that wins the level, with one such program.
     * Programs are built bottom-up by size (blocks, then lists of blocks) and two lists that behave the same from every
     * state of the robot (cell, direction, stars taken) are the same for the search: only the cheapest is kept.
     * Because the first win found is met in size order, its size is the minimum. The vocabulary is level.allow.blocks, repeat
     * counts 2..maxRepeat and the colours on the grid; functions are searched up to `fnMax` blocks and do not call themselves.
     * opts: { maxCost (default budget), maxNodes (work cap), fnMax (default 4) }
     * -> { status: 'solved', min, program, nodes } | { status: 'unsolvable', nodes } | { status: 'capped', nodes }
     */
    function solve(level, opts) {
        const o = opts || {};
        const maxCost = o.maxCost || level.budget, maxNodes = o.maxNodes || 600000, fnMax = o.fnMax || 4;
        const m = buildModel(level);
        const work = { nodes: 0, max: maxNodes };
        const base = synth(m, level, work, { maxCost, call: null, goal: true });
        if (base.capped) return { status: 'capped', nodes: work.nodes };
        let best = base.found ? { cost: base.found.cost, program: { main: listOf(base.found), fn: [] } } : null;
        if (level.allow.blocks.includes('call')) {
            const pool = synth(m, level, work, { maxCost: Math.min(fnMax, maxCost - 1), call: null, goal: false });
            if (pool.capped) return { status: 'capped', nodes: work.nodes };
            for (let f = 1; f < pool.lists.length; f++) {
                for (const fe of pool.lists[f]) {
                    const limit = (best ? best.cost - 1 : maxCost) - f;
                    if (limit < 1) continue;
                    const r = synth(m, level, work, { maxCost: limit, call: fe.beh, goal: true });
                    if (r.capped) return { status: 'capped', nodes: work.nodes };
                    if (r.found) best = { cost: f + r.found.cost, program: { main: listOf(r.found), fn: listOf(fe) } };
                }
            }
        }
        if (!best) return { status: 'unsolvable', nodes: work.nodes };
        return { status: 'solved', min: best.cost, program: best.program, nodes: work.nodes };
    }

    /** Dense state numbering and the behaviour of the three basic actions as arrays state -> state (-1 = crash). */
    function buildModel(level) {
        const cells = [], cellOf = new Map();
        for (let y = 0; y < level.h; y++) for (let x = 0; x < level.w; x++) if (level.tiles[y][x] !== '#') { cellOf.set(y * level.w + x, cells.length); cells.push([x, y]); }
        const ns = level.stars.length, masks = 1 << ns, full = masks - 1;
        const N = cells.length * 4 * masks;
        const id = (cell, d, mask) => ((cell * 4 + d) * masks) + mask;
        const fwd = new Int32Array(N), left = new Int32Array(N), right = new Int32Array(N), colour = new Array(N);
        for (let c = 0; c < cells.length; c++) {
            const [x, y] = cells[c];
            for (let d = 0; d < 4; d++) {
                const nx = x + DX[d], ny = y + DY[d];
                const nc = tileAt(level, nx, ny) === '#' ? -1 : cellOf.get(ny * level.w + nx);
                const si = nc < 0 ? -1 : starIndex(level, nx, ny);
                for (let k = 0; k < masks; k++) {
                    const s = id(c, d, k);
                    fwd[s] = nc < 0 ? -1 : id(nc, d, si >= 0 ? k | (1 << si) : k);
                    left[s] = id(c, (d + 3) % 4, k); right[s] = id(c, (d + 1) % 4, k);
                    colour[s] = level.tiles[y][x];
                }
            }
        }
        const goalCell = cellOf.get(level.goal.y * level.w + level.goal.x);
        const goals = new Uint8Array(N);
        for (let d = 0; d < 4; d++) goals[id(goalCell, d, full)] = 1;
        return { N, fwd, left, right, colour, goals, start: id(cellOf.get(level.start.y * level.w + level.start.x), level.start.d, 0) };
    }

    const identity = N => { const a = new Int32Array(N); for (let i = 0; i < N; i++) a[i] = i; return a; };
    const concat = (a, b) => { const r = new Int32Array(a.length); for (let i = 0; i < a.length; i++) r[i] = a[i] < 0 ? -1 : b[a[i]]; return r; };
    function repeatBeh(a, n) {
        const r = new Int32Array(a.length);
        for (let i = 0; i < a.length; i++) { let s = i; for (let k = 0; k < n && s >= 0; k++) s = a[s]; r[i] = s; }
        return r;
    }
    const ifBeh = (m, c, a, b) => { const r = new Int32Array(a.length); for (let i = 0; i < a.length; i++) r[i] = m.colour[i] === c ? a[i] : b[i]; return r; };
    function keyOf(a) {
        let h1 = 0x811c9dc5, h2 = 5381, alive = false;
        for (let i = 0; i < a.length; i++) {
            const v = a[i] + 1;
            if (v) alive = true;
            h1 = Math.imul(h1 ^ v, 16777619); h2 = (Math.imul(h2, 33) + v) | 0;
        }
        return alive ? h1 + ':' + h2 : null;
    }

    /**
     * One search by size. goal=true stops at the first list that wins (returns it in `found`); goal=false collects every distinct
     * list up to maxCost in `lists[cost]`. `call` is the behaviour of the function block or null.
     */
    function synth(m, level, work, o) {
        const blocks = level.allow.blocks, R = level.allow.maxRepeat, colors = level.allow.colors;
        const ident = identity(m.N);
        const lists = [[{ beh: ident, cost: 0, head: null, tail: null }]];
        const blocksBy = [[]];
        const seenList = new Set([keyOf(ident)]), seenBlock = new Set();
        const tick = () => ++work.nodes > work.max;
        const addBlock = (c, beh, extra) => {
            const k = keyOf(beh);
            if (k === null || seenBlock.has(k)) return;
            seenBlock.add(k); blocksBy[c].push(Object.assign({ beh, cost: c }, extra));
        };
        for (let c = 1; c <= o.maxCost; c++) {
            blocksBy[c] = []; lists[c] = [];
            if (c === 1) {
                if (blocks.includes('fwd')) addBlock(1, m.fwd, { kind: 'fwd' });
                if (blocks.includes('left')) addBlock(1, m.left, { kind: 'left' });
                if (blocks.includes('right')) addBlock(1, m.right, { kind: 'right' });
                if (o.call && blocks.includes('call')) addBlock(1, o.call, { kind: 'call' });
            }
            if (blocks.includes('repeat') && c >= 2) {
                for (const body of lists[c - 1]) for (let n = 2; n <= R; n++) {
                    if (tick()) return { capped: true };
                    addBlock(c, repeatBeh(body.beh, n), { kind: 'repeat', n, body });
                }
            }
            if (blocks.includes('if') && c >= 2) {
                for (const col of colors) for (let a = 0; a <= c - 1; a++) {
                    for (const ea of lists[a]) for (const eb of lists[c - 1 - a]) {
                        if (!ea.head && !eb.head) continue;
                        if (tick()) return { capped: true };
                        addBlock(c, ifBeh(m, col, ea.beh, eb.beh), { kind: 'if', c: col, then: ea, else: eb });
                    }
                }
            }
            for (let k = 1; k <= c; k++) {
                for (const b of blocksBy[k]) for (const r of lists[c - k]) {
                    if (tick()) return { capped: true };
                    const beh = concat(b.beh, r.beh), key = keyOf(beh);
                    if (key === null || seenList.has(key)) continue;
                    seenList.add(key);
                    const e = { beh, cost: c, head: b, tail: r };
                    lists[c].push(e);
                    if (o.goal && beh[m.start] >= 0 && m.goals[beh[m.start]]) return { found: e, lists };
                }
            }
        }
        return { found: null, lists };
    }

    function listOf(e) {
        const out = [];
        for (let cur = e; cur && cur.head; cur = cur.tail) out.push(blockOf(cur.head));
        return out;
    }
    function blockOf(b) {
        if (b.kind === 'repeat') return { t: 'repeat', n: b.n, body: listOf(b.body) };
        if (b.kind === 'if') return { t: 'if', c: b.c, then: listOf(b.then), else: listOf(b.else) };
        return { t: b.kind };
    }

    // ---- generators (endless levels) ----

    const F = { t: 'fwd' }, L = { t: 'left' }, Rt = { t: 'right' }, CALL = { t: 'call' };
    const rep = (n, body) => ({ t: 'repeat', n, body });
    const cond = (c, a, b) => ({ t: 'if', c, then: a, else: b });
    const turn = rnd => (rnd() < 0.5 ? L : Rt);

    /** Random program of a template, with the blocks the level will allow. */
    const TEMPLATES = {
        seq: (rnd) => {
            const main = [];
            const len = Rnd.randInt(3, 6, rnd);
            for (let i = 0; i < len; i++) main.push(i === 0 || rnd() < 0.55 ? F : turn(rnd));
            return { program: { main }, allow: ['fwd', 'left', 'right'], maxRepeat: 2 };
        },
        loop: (rnd) => {
            const body = [F];
            if (rnd() < 0.6) body.push(turn(rnd));
            if (rnd() < 0.5) body.push(F);
            const main = [];
            if (rnd() < 0.4) main.push(F);
            main.push(rep(Rnd.randInt(2, 4, rnd), body));
            if (rnd() < 0.5) main.push(turn(rnd), F);
            return { program: { main }, allow: ['fwd', 'left', 'right', 'repeat'], maxRepeat: 5 };
        },
        nest: (rnd) => {
            const inner = rep(Rnd.randInt(2, 3, rnd), [F]);
            const main = [rep(Rnd.randInt(2, 3, rnd), [inner, turn(rnd)])];
            return { program: { main }, allow: ['fwd', 'left', 'right', 'repeat'], maxRepeat: 4 };
        },
        cond: (rnd) => {
            const side = () => { const r = rnd(); return r < 0.4 ? [L] : r < 0.8 ? [Rt] : [F]; };
            const c = Rnd.pick(COLORS.slice(0, 2), rnd);
            const a = side(); let b = side();
            if (b[0] === a[0]) b = [];
            const main = [rep(Rnd.randInt(3, 5, rnd), [F, cond(c, a, b)])];
            return { program: { main }, allow: ['fwd', 'left', 'right', 'repeat', 'if'], maxRepeat: 5 };
        },
        func: (rnd) => {
            const fn = [F, F];
            if (rnd() < 0.7) fn.push(turn(rnd));
            const main = [];
            const times = Rnd.randInt(2, 3, rnd);
            for (let i = 0; i < times; i++) { main.push(CALL); if (i < times - 1 || rnd() < 0.5) main.push(turn(rnd)); }
            return { program: { main, fn }, allow: ['fwd', 'left', 'right', 'call'], maxRepeat: 2 };
        },
    };
    const BAND_TEMPLATES = { b56: ['seq'], b78: ['loop', 'seq', 'loop'], b910: ['nest', 'cond', 'func', 'cond'] };

    /**
     * Builds a level around a random program: walks it on a large empty plane, crops the visited cells, puts walls where the
     * robot never went, the goal where it ended and stars on the way. Colours are decided when an `if` first looks at a cell.
     * Returns { def, program } or null when the walk does not fit the grid of the band.
     */
    function sketch(band, template, rnd) {
        const t = TEMPLATES[template](rnd);
        const SIZE = 41, mid = 20;
        const plane = { w: SIZE, h: SIZE, tiles: Array.from({ length: SIZE }, () => '.'.repeat(SIZE)), stars: [], start: { x: mid, y: mid, d: 0 }, goal: { x: -1, y: -1 } };
        const painted = new Map();
        const colorAt = (x, y) => {
            const k = y * SIZE + x;
            if (!painted.has(k)) painted.set(k, rnd() < 0.5 ? '.' : Rnd.pick(COLORS.slice(0, 2), rnd));
            return painted.get(k);
        };
        const r = run(plane, t.program, { colorAt });
        if (r.status !== 'lost') return null;
        const cellsSeen = new Map([[mid * SIZE + mid, [mid, mid]]]);
        for (const e of r.trace) cellsSeen.set(e.y * SIZE + e.x, [e.x, e.y]);
        const pts = [...cellsSeen.values()];
        const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
        const cap = BAND_GRID[band];
        const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
        const w = x1 - x0 + 1, h = y1 - y0 + 1;
        if (w > cap || h > cap || (w < 2 && h < 2)) return null;
        const goal = [r.x, r.y];
        if (goal[0] === mid && goal[1] === mid) return null;
        if ((painted.get(goal[1] * SIZE + goal[0]) || '.') !== '.') return null;
        const rows = [];
        const nStars = band === 'b56' ? Rnd.randInt(0, 1, rnd) : band === 'b78' ? Rnd.randInt(0, 2, rnd) : Rnd.randInt(0, 2, rnd);
        const starCells = Rnd.shuffled(pts.filter(p => !(p[0] === mid && p[1] === mid) && !(p[0] === goal[0] && p[1] === goal[1])), rnd).slice(0, nStars);
        for (let y = y0; y <= y1; y++) {
            let line = '';
            for (let x = x0; x <= x1; x++) {
                const k = y * SIZE + x, seen = cellsSeen.has(k);
                if (x === mid && y === mid) line += DIR_CHARS[0];
                else if (x === goal[0] && y === goal[1]) line += 'G';
                else if (starCells.some(p => p[0] === x && p[1] === y)) line += '*';
                else if (seen) line += painted.get(k) || '.';
                else line += rnd() < 0.4 ? '#' : '.';
            }
            rows.push(line);
        }
        return { rows: rotate(rows, Rnd.randInt(0, 3, rnd)), program: t.program, allow: t.allow, maxRepeat: t.maxRepeat, template };
    }

    /** Rows turned a quarter turn clockwise `k` times; the start arrow turns with them. */
    function rotate(rows, k) {
        let cur = rows;
        for (let i = 0; i < k; i++) {
            const h = cur.length, w = cur[0].length, out = [];
            for (let x = 0; x < w; x++) { let line = ''; for (let y = h - 1; y >= 0; y--) line += cur[y][x]; out.push(line); }
            cur = out;
        }
        return cur.map(r => r.replace(/\^/, DIR_CHARS[k]));
    }

    /**
     * One endless level for a band: sketches until the solver proves a minimum within the band's program size, then derives the
     * budget. Returns null when `tries` sketches did not give a valid level (the caller falls back to a shipped level).
     */
    function generate(band, rnd, opts) {
        const o = opts || {};
        const cap = BAND_CAP[band], names = BAND_TEMPLATES[band];
        if (!names) throw new Error('unknown band ' + band);
        for (let i = 0; i < (o.tries === undefined ? 30 : o.tries); i++) {
            const sk = sketch(band, Rnd.pick(names, rnd), rnd);
            if (!sk) continue;
            const level = parseLevel({ id: o.id || 'gen', band, rows: sk.rows, allow: sk.allow, maxRepeat: sk.maxRepeat, concept: sk.template, budget: cap });
            if (o.seen && o.seen.has(levelKey(level))) continue;
            // the generating program must win, and the solver must prove the minimum inside the band's size
            if (run(level, sk.program).status !== 'won') continue;
            const s = solve(level, { maxCost: cap, maxNodes: o.maxNodes || 150000 });
            if (s.status !== 'solved' || s.min < 3) continue;
            level.min = s.min; level.sol = s.program;
            level.budget = Math.min(cap, Math.max(s.min, Math.ceil(s.min * 1.5) + 1));
            return level;
        }
        return null;
    }

    /**
     * Endless session: next() gives a new level each time and never repeats one inside the session.
     * `fallback` is a list of shipped (parsed) levels used when generation gives up.
     */
    function createSession(band, seed, fallback) {
        const rnd = Rnd.seeded(seed), seen = new Set();
        let n = 0;
        return {
            seen,
            next() {
                n++;
                const id = 'g-' + band + '-' + seed + '-' + n;
                let level = generate(band, rnd, { id, seen });
                if (!level) {
                    const left = (fallback || []).filter(l => !seen.has(levelKey(l)));
                    if (!left.length) return null;
                    level = Rnd.pick(left, rnd);
                }
                seen.add(levelKey(level));
                return level;
            },
        };
    }

    return {
        MAX_STEPS, MAX_DEPTH, MAX_NODES, BANDS, BAND_CAP, BAND_GRID, BLOCKS, COLORS,
        parseLevel, facts, levelKey, tileAt, shapeError, cost, validate, run, stars, hint, solve, generate, createSession,
    };
}));
