/**
 * Sudoku Infantil - a learn-first path from 4x4 (emojis) to 6x6 and 9x9.
 * The engine (generator, solver, hints, ladder) is pure and exported for unit tests;
 * puzzles are generated in the browser with a seeded backtracking search that guarantees a unique solution
 * and that can be solved with simple logic (naked and hidden singles), so a hint can always explain itself.
 */
const SudokuKids = (() => {
    'use strict';

    // ---------------------------------------------------------------- level ladder (40 levels) and endless presets
    // size: board side; given: target number of clues; tech: highest technique the player may need
    // (0 naked singles, 1 + hidden singles, 2 + naked pairs, 3 + pointing pairs); need: the puzzle REQUIRES that technique (0 = none); sym: emoji or num
    const LEVELS = [];
    [[12, 0], [11, 0], [10, 0], [9, 1], [9, 1], [8, 1], [7, 1], [7, 1]].forEach(([g, t]) => LEVELS.push({ size: 4, given: g, tech: t, need: 0, sym: 'emoji' }));
    [[28, 0], [26, 0], [24, 0], [23, 1], [22, 1], [21, 1], [20, 1], [19, 1], [18, 2], [17, 2], [16, 2], [15, 2]]
        .forEach(([g, t], i) => LEVELS.push({ size: 6, given: g, tech: t, need: 0, sym: i < 4 ? 'emoji' : 'num' }));
    [[52, 0, 0], [50, 0, 0], [46, 1, 0], [43, 1, 0], [40, 1, 0], [38, 1, 0], [36, 1, 0], [34, 1, 0], [32, 1, 0], [31, 1, 0],
        [32, 2, 2], [31, 2, 2], [30, 2, 2], [29, 2, 2], [28, 2, 2], [30, 3, 3], [29, 3, 3], [28, 3, 3], [27, 3, 3], [26, 3, 3]]
        .forEach(([g, t, n]) => LEVELS.push({ size: 9, given: g, tech: t, need: n, sym: 'num' }));
    LEVELS.forEach(L => { L.hidden = L.tech >= 1; });
    const EMOJIS = ['🐶', '🐱', '🐸', '🦊', '🐼', '🐵', '🐰', '🐯', '🐻'];
    const DIFFS = ['facil', 'medio', 'dificil', 'experto'];
    const SIZES = [4, 6, 9];
    const FREE = {
        4: { facil: [11, 0, 0], medio: [9, 1, 0], dificil: [8, 1, 0], experto: [6, 1, 0] },
        6: { facil: [26, 0, 0], medio: [21, 1, 0], dificil: [18, 2, 0], experto: [15, 3, 0] },
        9: { facil: [50, 0, 0], medio: [38, 1, 0], dificil: [30, 2, 2], experto: [27, 3, 3] }
    };
    const cfgFree = (size, diff, sym) => { const f = (FREE[size] || FREE[4])[diff] || FREE[size || 4].facil; return { size, given: f[0], tech: f[1], need: f[2], hidden: f[1] >= 1, sym: sym || (size === 9 ? 'num' : 'emoji'), diff }; };

    const dimsOf = n => (n === 4 ? [2, 2] : n === 6 ? [2, 3] : [3, 3]);
    const _topo = {};
    function topo(n) {
        if (_topo[n]) return _topo[n];
        const [bh, bw] = dimsOf(n), units = [], peers = [], box = [];
        for (let r = 0; r < n; r++) { const u = []; for (let c = 0; c < n; c++) u.push(r * n + c); units.push({ t: 'row', cells: u }); }
        for (let c = 0; c < n; c++) { const u = []; for (let r = 0; r < n; r++) u.push(r * n + c); units.push({ t: 'col', cells: u }); }
        for (let br = 0; br < n / bh; br++) for (let bc = 0; bc < n / bw; bc++) {
            const u = []; for (let r = 0; r < bh; r++) for (let c = 0; c < bw; c++) u.push((br * bh + r) * n + bc * bw + c);
            units.push({ t: 'box', cells: u });
        }
        for (let i = 0; i < n * n; i++) {
            const r = Math.floor(i / n), c = i % n;
            box[i] = Math.floor(r / bh) * (n / bw) + Math.floor(c / bw);
            const p = new Set();
            units.forEach(u => { if (u.cells.indexOf(i) >= 0) u.cells.forEach(x => { if (x !== i) p.add(x); }); });
            peers[i] = Array.from(p);
        }
        return (_topo[n] = { n, bh, bw, units, peers, box });
    }

    // ---------------------------------------------------------------- random, search, logic
    function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    function shuffle(arr, rng) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    const bitCount = m => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
    const digitsOf = m => { const o = []; for (let d = 1; m >> (d - 1); d++) if (m & (1 << (d - 1))) o.push(d); return o; };
    /** Short stable hash of a puzzle string (cyrb53, base 36): what a profile remembers to never repeat a puzzle. */
    function hashSig(s) {
        let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
        for (let i = 0; i < s.length; i++) { const ch = s.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
        h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
        h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
        return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
    }

    /** Candidate bitmask (bit d-1 = digit d) of every cell of a grid (0 = empty). Filled cells get 0. */
    function candidates(grid, n) {
        const T = topo(n), full = (1 << n) - 1, out = new Array(n * n).fill(0);
        for (let i = 0; i < n * n; i++) {
            if (grid[i]) continue;
            let used = 0; T.peers[i].forEach(p => { if (grid[p]) used |= 1 << (grid[p] - 1); });
            out[i] = full & ~used;
        }
        return out;
    }
    /** Duplicates: indices of cells whose value repeats in a row, column or box. */
    function conflicts(val, n) {
        const T = topo(n), bad = new Set();
        T.units.forEach(u => { const seen = {}; u.cells.forEach(c => { const v = val[c]; if (v) (seen[v] = seen[v] || []).push(c); }); Object.keys(seen).forEach(v => { if (seen[v].length > 1) seen[v].forEach(c => bad.add(c)); }); });
        return bad;
    }
    /** Backtracking search with the most constrained cell first. Counts solutions up to limit; rng randomizes the digit order. */
    function search(grid, n, limit, rng) {
        const g = grid.slice(), res = { count: 0, sol: null };
        if (conflicts(g, n).size) return res;
        (function rec() {
            if (res.count >= limit) return;
            const cand = candidates(g, n);
            let best = -1, bc = 99;
            for (let i = 0; i < g.length; i++) if (!g[i]) { const k = bitCount(cand[i]); if (k < bc) { bc = k; best = i; if (k <= 1) break; } }
            if (best < 0) { res.count++; if (!res.sol) res.sol = g.slice(); return; }
            if (bc === 0) return;
            let ds = []; for (let d = 1; d <= n; d++) if (cand[best] & (1 << (d - 1))) ds.push(d);
            if (rng) ds = shuffle(ds, rng);
            for (const d of ds) { g[best] = d; rec(); if (res.count >= limit) break; }
            g[best] = 0;
        })();
        return res;
    }
    const countSolutions = (grid, n, limit = 2) => search(grid, n, limit).count;
    const solve = (grid, n) => search(grid, n, 1).sol;

    /** First hidden single of a candidate table: { cell, digit, unit } or null. */
    function hiddenSingle(g, cand, n) {
        const T = topo(n);
        for (const u of T.units) for (let d = 1; d <= n; d++) {
            if (u.cells.some(c => g[c] === d)) continue;
            const spots = u.cells.filter(c => !g[c] && (cand[c] & (1 << (d - 1))));
            if (spots.length === 1) return { cell: spots[0], digit: d, unit: u.t };
        }
        return null;
    }
    /**
     * First useful elimination (one that really removes a candidate): a naked pair, or (tech 3) a pointing pair.
     * Returns { kind: 'pair'|'pointing', unit, line, digit, mask, cells, elim: [[cell, mask], ...] } or null.
     */
    function findElim(cand, g, n, tech) {
        const T = topo(n);
        for (const u of T.units) {
            const cs = u.cells.filter(c => !g[c] && bitCount(cand[c]) === 2);
            for (let a = 0; a < cs.length; a++) for (let b = a + 1; b < cs.length; b++) {
                if (cand[cs[a]] !== cand[cs[b]]) continue;
                const m = cand[cs[a]], el = u.cells.filter(c => !g[c] && c !== cs[a] && c !== cs[b] && (cand[c] & m));
                if (el.length) return { kind: 'pair', unit: u.t, mask: m, cells: [cs[a], cs[b]], elim: el.map(c => [c, cand[c] & m]) };
            }
        }
        if (tech >= 3) {
            for (const u of T.units) {
                if (u.t !== 'box') continue;
                for (let d = 1; d <= n; d++) {
                    const bit = 1 << (d - 1), cs = u.cells.filter(c => !g[c] && (cand[c] & bit));
                    if (cs.length < 2) continue;
                    const r = Math.floor(cs[0] / n), c0 = cs[0] % n;
                    for (const line of ['row', 'col']) {
                        if (!(line === 'row' ? cs.every(c => Math.floor(c / n) === r) : cs.every(c => c % n === c0))) continue;
                        const lc = T.units[line === 'row' ? r : n + c0].cells;
                        const el = lc.filter(c => !g[c] && u.cells.indexOf(c) < 0 && (cand[c] & bit));
                        if (el.length) return { kind: 'pointing', unit: 'box', line, digit: d, mask: bit, cells: cs, elim: el.map(c => [c, bit]) };
                    }
                }
            }
        }
        return null;
    }
    const applyElim = (cand, e) => { e.elim.forEach(([c, m]) => { cand[c] &= ~m; }); };

    /**
     * Solve with human techniques. tech: 0 naked singles, 1 + hidden singles, 2 + naked pairs, 3 + pointing pairs
     * (true = 1, false = 0 for older callers). Returns { solved, usedHidden, used } where used is the highest technique applied.
     */
    function logicSolve(grid, n, tech) {
        const t = tech === true ? 1 : !tech ? 0 : tech, T = topo(n), g = grid.slice(), cand = candidates(g, n); let used = 0;
        const put = (i, d) => { g[i] = d; cand[i] = 0; const b = ~(1 << (d - 1)); T.peers[i].forEach(p => { cand[p] &= b; }); };
        for (;;) {
            let placed = false;
            for (let i = 0; i < g.length; i++) if (!g[i] && bitCount(cand[i]) === 1) { put(i, Math.log2(cand[i]) + 1); placed = true; }
            if (!placed && t >= 1) { const h = hiddenSingle(g, cand, n); if (h) { put(h.cell, h.digit); placed = true; used = Math.max(used, 1); } }
            if (!placed && t >= 2) { const e = findElim(cand, g, n, t); if (e) { applyElim(cand, e); placed = true; used = Math.max(used, e.kind === 'pair' ? 2 : 3); } }
            if (!placed) break;
        }
        return { solved: g.every(v => v > 0), usedHidden: used >= 1, used };
    }

    const seedFor = (level, k) => ((level + 1) * 1000003 + k * 7919 + 12345) >>> 0;
    function build(cfg, seed) {
        const n = cfg.size, rng = mulberry32(seed), tech = cfg.tech || 0, need = cfg.need || 0;
        const sol = search(new Array(n * n).fill(0), n, 1, rng).sol;
        const puzzle = sol.slice(); let givens = n * n;
        for (const i of shuffle(Array.from({ length: n * n }, (_, k) => k), rng)) {
            if (givens <= cfg.given && (!need || !logicSolve(puzzle, n, need - 1).solved)) break;
            const old = puzzle[i]; puzzle[i] = 0;
            if (countSolutions(puzzle, n, 2) === 1 && logicSolve(puzzle, n, tech).solved) givens--; else puzzle[i] = old;
        }
        return { size: n, puzzle, solution: sol, givens, seed, sig: hashSig(puzzle.join('')) };
    }
    /** Generates one puzzle for a level config and a numeric seed (deterministic). Unique solution guaranteed; honours cfg.need when it can. */
    function generateCfg(cfg, seed) {
        let p = null;
        for (let a = 0; a < 40; a++) {
            p = build(cfg, (seed + a * 104729) >>> 0);
            if (!cfg.need || !logicSolve(p.puzzle, cfg.size, cfg.need - 1).solved) break;
        }
        return p;
    }
    /** Level of the ladder + seed -> puzzle. */
    function generate(level, seed) { const p = generateCfg(LEVELS[level], seed); p.level = level; return p; }
    /** Next puzzle of a level that is not in `seen` (array of signatures). Starts looking at index `from`. */
    function nextPuzzle(level, seen, from) {
        const set = new Set(seen || []);
        for (let k = from || 0; k < (from || 0) + 500; k++) {
            const p = generate(level, seedFor(level, k));
            if (!set.has(p.sig)) { p.idx = k; return p; }
        }
        throw new Error('no fresh puzzle');
    }
    /** Endless mode: a fresh random puzzle of a size and difficulty, not in `seen` when possible. rng defaults to Math.random. */
    function nextFree(size, diff, seen, rng, sym) {
        const r = rng || Math.random, set = new Set(seen || []), cfg = cfgFree(size, diff, sym);
        let p = null;
        for (let k = 0; k < 60; k++) { p = generateCfg(cfg, (r() * 4294967296) >>> 0); if (!set.has(p.sig)) break; }
        p.cfg = cfg; return p;
    }

    // ---------------------------------------------------------------- hints, stars
    /**
     * Next hint: kind 'wrong' | 'naked' | 'hidden' | 'pair' | 'pointing' | 'after' | 'try' (+cell, digit, unit...), or null when complete.
     * tech: what the puzzle may use. skip: Set of keys of pair/pointing hints already shown, so the next hint gives the resulting cell.
     */
    function findHint(val, sol, n, given, tech, skip) {
        const T = topo(n), t = tech == null ? 1 : tech;
        for (let i = 0; i < val.length; i++) if (val[i] && !(given && given[i]) && val[i] !== sol[i]) return { kind: 'wrong', cell: i, digit: sol[i] };
        const cand = candidates(val, n);
        for (let i = 0; i < val.length; i++) if (!val[i] && bitCount(cand[i]) === 1) return { kind: 'naked', cell: i, digit: Math.log2(cand[i]) + 1 };
        const hs = hiddenSingle(val, cand, n); if (hs) return { kind: 'hidden', cell: hs.cell, digit: hs.digit, unit: hs.unit };
        if (t >= 2) {
            const c2 = cand.slice();
            for (let guard = 0; guard < 60; guard++) {
                const e = findElim(c2, val, n, t); if (!e) break;
                const key = e.kind + ':' + e.cells.join(',') + ':' + e.mask;
                if (!skip || !skip.has(key)) return { kind: e.kind, cell: e.cells[0], cells: e.cells, key, unit: e.unit, line: e.line, digit: e.digit, digits: digitsOf(e.mask), elimCells: e.elim.map(x => x[0]) };
                applyElim(c2, e);
            }
            for (let i = 0; i < val.length; i++) if (!val[i] && bitCount(c2[i]) === 1) return { kind: 'after', cell: i, digit: Math.log2(c2[i]) + 1 };
            const h2 = hiddenSingle(val, c2, n); if (h2) return { kind: 'after', cell: h2.cell, digit: h2.digit };
        }
        void T;
        const e = val.findIndex(v => !v);
        return e < 0 ? null : { kind: 'try', cell: e, digit: sol[e] };
    }
    /** 3 stars: no hints and a calm pace; 2 stars: up to 2 hints; 1 star always (never punish). */
    function stars(hints, secs, empties) {
        const par = Math.max(60, empties * 12);
        if (hints === 0 && secs <= par) return 3;
        if (hints <= 2 || secs <= par * 2) return 2;
        return 1;
    }
    const isUnlocked = (level, prog, start) => level <= Math.max(prog && prog.max || 0, start || 0) && level < LEVELS.length;
    const levelsDone = prog => LEVELS.every((_, i) => prog && prog.levels && prog.levels[i] && prog.levels[i].stars);
    const currentLevel = (prog, start) => {
        const d = (prog && prog.levels) || {}, s = Math.min(start || 0, LEVELS.length - 1);
        for (let i = s; i < LEVELS.length; i++) if (!d[i] || !d[i].stars) return i;
        for (let i = 0; i < LEVELS.length; i++) if (!d[i] || !d[i].stars) return i;
        return LEVELS.length - 1;
    };
    /** Endless mode counters: { n: solved puzzles, stars } per size and difficulty. */
    const freeKey = (size, diff) => size + ':' + diff;
    function recordFree(free, size, diff, st) {
        const k = freeKey(size, diff), s = free.stats[k] || { n: 0, stars: 0 };
        free.stats[k] = { n: s.n + 1, stars: s.stars + st }; return free.stats[k];
    }

    // ---------------------------------------------------------------- texts (es en eu gl ca fr)
    const UI = {
        es: { title: 'Sudoku Infantil', sub: 'Pon cada símbolo una sola vez en cada fila, columna y caja. ¡Tú puedes!', level: 'Nivel', of: 'de', locked: 'Termina el nivel anterior', rec: 'Para ti',
              learn: 'Aprender', skip: 'Saltar', quit: 'Salir', hint: 'Ayuda', undo: 'Deshacer', notes: 'Notas', erase: 'Borrar', errors: 'Mostrar errores', board: 'Tablero', pick: 'Elige un símbolo',
              time: 'Tiempo', hints: 'Ayudas', next: 'Siguiente nivel', again: 'Otro sudoku', back: 'Volver al camino', age: 'Tu edad', change: 'Cambiar', filled: 'Rellenas',
              done: '¡Sudoku resuelto!', doneText: 'Lo has conseguido. Cada sudoku nuevo es distinto.', almost: 'Casi lo tienes. Revisa las casillas marcadas.', tapCell: 'Toca una casilla y luego un símbolo.',
              lessonTitle: 'Aprende a jugar', lNext: 'Siguiente', lDone: '¡Listo, a jugar!', lOk: '¡Muy bien! Ese es el símbolo que faltaba.', lNo: 'Casi. Mira qué símbolos ya están en la fila.',
              l1: 'Regla 1: en cada fila (la franja azul) van todos los símbolos, sin repetir.', l2: 'Regla 2: en cada columna también van todos, sin repetir.', l3: 'Regla 3: en cada caja (el cuadro grueso) igual, sin repetir.',
              l4: 'Ahora tú: toca la casilla vacía y elige el símbolo que falta en su fila.',
              hWrong: 'Esta casilla no está bien. Prueba con otro símbolo o bórrala.', hNaked: 'Mira esta casilla: en su fila, columna y caja ya están los demás, solo cabe {s}.',
              hRow: 'En esta fila, {s} solo puede ir en esta casilla.', hCol: 'En esta columna, {s} solo puede ir en esta casilla.', hBox: 'En esta caja, {s} solo puede ir en esta casilla.',
              hTry: 'Prueba con {s} aquí: los otros símbolos ya se repiten en su fila, columna o caja.', empty: 'vacía',
              free: "Modo libre", freeSub: "Sudokus nuevos sin fin. Elige el tamaño y la dificultad.", size: "Tamaño", diff: "Dificultad", facil: "Fácil", medio: "Medio", dificil: "Difícil", experto: "Experto", syms: "Símbolos", sEmoji: "Emojis", sNum: "Números", play: "Jugar", solvedN: "Resueltos", gotit: "Entendido", newTech: "Nueva pista", cPairT: "Las parejas", cPairB: "Si dos casillas de una misma fila, columna o caja solo admiten los mismos dos símbolos, esos dos símbolos ya tienen dueño: no pueden ir en ninguna otra casilla de esa fila, columna o caja. Úsalo para ir descartando.", cPointT: "Apuntar", cPointB: "A veces, dentro de una caja, un símbolo solo cabe en casillas de la misma fila (o columna). Entonces ese símbolo no puede ir en el resto de esa fila (o columna) fuera de la caja.", uRow: "esta fila", uCol: "esta columna", uBox: "esta caja", lRow: "fila", lCol: "columna", hPair: "Mira estas dos casillas: solo admiten {a} y {b}. Así que {a} y {b} no pueden ir en el resto de {u}.", hPoint: "En esta caja, {s} solo cabe en estas casillas, que están en la misma {l}. Así que {s} no puede ir en el resto de esa {l}.", hAfter: "Con eso, en esta casilla solo cabe {s}.", freeNext: "♾️ Sigue en el modo libre", freeMode: "Modo libre" },
        en: { title: 'Kids Sudoku', sub: 'Put each symbol once in every row, column and box. You can do it!', level: 'Level', of: 'of', locked: 'Finish the previous level', rec: 'For you',
              learn: 'Learn', skip: 'Skip', quit: 'Quit', hint: 'Help', undo: 'Undo', notes: 'Notes', erase: 'Erase', errors: 'Show mistakes', board: 'Board', pick: 'Pick a symbol',
              time: 'Time', hints: 'Hints', next: 'Next level', again: 'Another sudoku', back: 'Back to the path', age: 'Your age', change: 'Change', filled: 'Filled',
              done: 'Sudoku solved!', doneText: 'You did it. Every new sudoku is different.', almost: 'Almost there. Check the marked cells.', tapCell: 'Tap a cell, then tap a symbol.',
              lessonTitle: 'Learn to play', lNext: 'Next', lDone: 'Ready, let us play!', lOk: 'Well done! That was the missing symbol.', lNo: 'Almost. Look at which symbols are already in the row.',
              l1: 'Rule 1: every row (the blue strip) holds all the symbols, with no repeats.', l2: 'Rule 2: every column also holds all of them, with no repeats.', l3: 'Rule 3: every box (the thick square) too, with no repeats.',
              l4: 'Now you: tap the empty cell and choose the symbol missing from its row.',
              hWrong: 'This cell is not right. Try another symbol or erase it.', hNaked: 'Look at this cell: the others are already in its row, column and box, so only {s} fits.',
              hRow: 'In this row, {s} can only go in this cell.', hCol: 'In this column, {s} can only go in this cell.', hBox: 'In this box, {s} can only go in this cell.',
              hTry: 'Try {s} here: the other symbols already repeat in its row, column or box.', empty: 'empty',
              free: "Free play", freeSub: "Endless new sudokus. Pick the size and the difficulty.", size: "Size", diff: "Difficulty", facil: "Easy", medio: "Medium", dificil: "Hard", experto: "Expert", syms: "Symbols", sEmoji: "Emojis", sNum: "Numbers", play: "Play", solvedN: "Solved", gotit: "Got it", newTech: "New trick", cPairT: "Pairs", cPairB: "If two cells of the same row, column or box accept only the same two symbols, those two symbols already belong there: they cannot go in any other cell of that row, column or box. Use it to cross out options.", cPointT: "Pointing", cPointB: "Sometimes, inside a box, a symbol only fits in cells of the same row (or column). Then that symbol cannot go in the rest of that row (or column) outside the box.", uRow: "this row", uCol: "this column", uBox: "this box", lRow: "row", lCol: "column", hPair: "Look at these two cells: they only accept {a} and {b}. So {a} and {b} cannot go anywhere else in {u}.", hPoint: "In this box, {s} only fits in these cells, which are in the same {l}. So {s} cannot go in the rest of that {l}.", hAfter: "With that, only {s} fits in this cell.", freeNext: "♾️ Keep going in free play", freeMode: "Free play" },
        eu: { title: 'Haurren Sudokua', sub: 'Jarri sinbolo bakoitza behin errenkada, zutabe eta kaxa bakoitzean. Zu gai zara!', level: 'Maila', of: '/', locked: 'Amaitu aurreko maila', rec: 'Zuretzat',
              learn: 'Ikasi', skip: 'Saltatu', quit: 'Irten', hint: 'Laguntza', undo: 'Desegin', notes: 'Oharrak', erase: 'Ezabatu', errors: 'Erakutsi akatsak', board: 'Taula', pick: 'Aukeratu sinbolo bat',
              time: 'Denbora', hints: 'Laguntzak', next: 'Hurrengo maila', again: 'Beste sudoku bat', back: 'Itzuli bidera', age: 'Zure adina', change: 'Aldatu', filled: 'Beteta',
              done: 'Sudokua ebatzi duzu!', doneText: 'Lortu duzu. Sudoku berri bakoitza desberdina da.', almost: 'Ia lortu duzu. Begiratu markatutako laukiak.', tapCell: 'Ukitu lauki bat eta gero sinbolo bat.',
              lessonTitle: 'Ikasi jolasten', lNext: 'Hurrengoa', lDone: 'Prest, jolastera!', lOk: 'Oso ondo! Hori zen falta zen sinboloa.', lNo: 'Ia. Begiratu zein sinbolo dauden errenkadan.',
              l1: '1. araua: errenkada bakoitzean sinbolo guztiak doaz, errepikatu gabe.', l2: '2. araua: zutabe bakoitzean ere guztiak doaz, errepikatu gabe.', l3: '3. araua: kaxa bakoitzean ere (koadro lodia), errepikatu gabe.',
              l4: 'Orain zu: ukitu lauki hutsa eta aukeratu bere errenkadan falta den sinboloa.',
              hWrong: 'Lauki hau ez dago ondo. Probatu beste sinbolo bat edo ezabatu.', hNaked: 'Begiratu lauki hau: besteak errenkadan, zutabean eta kaxan daude, {s} bakarrik sartzen da.',
              hRow: 'Errenkada honetan, {s} lauki honetan bakarrik joan daiteke.', hCol: 'Zutabe honetan, {s} lauki honetan bakarrik joan daiteke.', hBox: 'Kaxa honetan, {s} lauki honetan bakarrik joan daiteke.',
              hTry: 'Probatu {s} hemen: beste sinboloak errenkadan, zutabean edo kaxan errepikatzen dira.', empty: 'hutsik',
              free: "Joko librea", freeSub: "Sudoku berriak amaierarik gabe. Aukeratu tamaina eta zailtasuna.", size: "Tamaina", diff: "Zailtasuna", facil: "Erraza", medio: "Ertaina", dificil: "Zaila", experto: "Aditua", syms: "Sinboloak", sEmoji: "Emojiak", sNum: "Zenbakiak", play: "Jolastu", solvedN: "Ebatziak", gotit: "Ulertuta", newTech: "Pista berria", cPairT: "Bikoteak", cPairB: "Errenkada, zutabe edo kaxa bereko bi laukik bi sinbolo berdinak bakarrik onartzen badituzte, bi sinbolo horiek jabea dute: ezin dira errenkada, zutabe edo kaxa horretako beste laukietan joan. Erabili aukerak baztertzeko.", cPointT: "Seinalatzea", cPointB: "Batzuetan, kaxa baten barruan, sinbolo bat errenkada (edo zutabe) bereko laukietan bakarrik sartzen da. Orduan sinbolo hori ezin da kaxatik kanpoko errenkada (edo zutabe) horretako gainerakoetan joan.", uRow: "errenkada honetako", uCol: "zutabe honetako", uBox: "kaxa honetako", lRow: "errenkada", lCol: "zutabe", hPair: "Begiratu bi lauki hauei: {a} eta {b} bakarrik onartzen dituzte. Beraz, {a} eta {b} ezin dira {u} beste laukietan joan.", hPoint: "Kaxa honetan, {s} lauki hauetan bakarrik sartzen da, eta {l} berean daude. Beraz, {s} ezin da {l} horretako beste laukietan joan.", hAfter: "Horrekin, lauki honetan {s} bakarrik sartzen da.", freeNext: "♾️ Jarraitu joko librean", freeMode: "Joko librea" },
        gl: { title: 'Sudoku Infantil', sub: 'Pon cada símbolo unha soa vez en cada fila, columna e caixa. Ti podes!', level: 'Nivel', of: 'de', locked: 'Remata o nivel anterior', rec: 'Para ti',
              learn: 'Aprender', skip: 'Saltar', quit: 'Saír', hint: 'Axuda', undo: 'Desfacer', notes: 'Notas', erase: 'Borrar', errors: 'Amosar erros', board: 'Taboleiro', pick: 'Escolle un símbolo',
              time: 'Tempo', hints: 'Axudas', next: 'Seguinte nivel', again: 'Outro sudoku', back: 'Volver ao camiño', age: 'A túa idade', change: 'Cambiar', filled: 'Cubertas',
              done: 'Sudoku resolto!', doneText: 'Conseguícheo. Cada sudoku novo é distinto.', almost: 'Case o tes. Revisa as casas marcadas.', tapCell: 'Toca unha casa e despois un símbolo.',
              lessonTitle: 'Aprende a xogar', lNext: 'Seguinte', lDone: 'Listo, a xogar!', lOk: 'Moi ben! Ese era o símbolo que faltaba.', lNo: 'Case. Mira que símbolos xa están na fila.',
              l1: 'Regra 1: en cada fila (a franxa azul) van todos os símbolos, sen repetir.', l2: 'Regra 2: en cada columna tamén van todos, sen repetir.', l3: 'Regra 3: en cada caixa (o cadro groso) igual, sen repetir.',
              l4: 'Agora ti: toca a casa baleira e elixe o símbolo que falta na súa fila.',
              hWrong: 'Esta casa non está ben. Proba outro símbolo ou bórrao.', hNaked: 'Mira esta casa: na súa fila, columna e caixa xa están os demais, só cabe {s}.',
              hRow: 'Nesta fila, {s} só pode ir nesta casa.', hCol: 'Nesta columna, {s} só pode ir nesta casa.', hBox: 'Nesta caixa, {s} só pode ir nesta casa.',
              hTry: 'Proba {s} aquí: os outros símbolos xa se repiten na súa fila, columna ou caixa.', empty: 'baleira',
              free: "Modo libre", freeSub: "Sudokus novos sen fin. Escolle o tamaño e a dificultade.", size: "Tamaño", diff: "Dificultade", facil: "Fácil", medio: "Medio", dificil: "Difícil", experto: "Experto", syms: "Símbolos", sEmoji: "Emojis", sNum: "Números", play: "Xogar", solvedN: "Resoltos", gotit: "Entendido", newTech: "Nova pista", cPairT: "As parellas", cPairB: "Se dúas casas dunha mesma fila, columna ou caixa só admiten os mesmos dous símbolos, eses dous símbolos xa teñen dono: non poden ir en ningunha outra casa desa fila, columna ou caixa. Úsao para ir descartando.", cPointT: "Apuntar", cPointB: "Ás veces, dentro dunha caixa, un símbolo só cabe en casas da mesma fila (ou columna). Entón ese símbolo non pode ir no resto desa fila (ou columna) fóra da caixa.", uRow: "esta fila", uCol: "esta columna", uBox: "esta caixa", lRow: "fila", lCol: "columna", hPair: "Mira estas dúas casas: só admiten {a} e {b}. Así que {a} e {b} non poden ir no resto de {u}.", hPoint: "Nesta caixa, {s} só cabe nestas casas, que están na mesma {l}. Así que {s} non pode ir no resto desa {l}.", hAfter: "Con iso, nesta casa só cabe {s}.", freeNext: "♾️ Segue no modo libre", freeMode: "Modo libre" },
        ca: { title: 'Sudoku Infantil', sub: 'Posa cada símbol una sola vegada a cada fila, columna i caixa. Tu pots!', level: 'Nivell', of: 'de', locked: 'Acaba el nivell anterior', rec: 'Per a tu',
              learn: 'Aprendre', skip: 'Saltar', quit: 'Sortir', hint: 'Ajuda', undo: 'Desfer', notes: 'Notes', erase: 'Esborrar', errors: 'Mostrar errors', board: 'Tauler', pick: 'Tria un símbol',
              time: 'Temps', hints: 'Ajudes', next: 'Següent nivell', again: 'Un altre sudoku', back: 'Tornar al camí', age: 'La teva edat', change: 'Canviar', filled: 'Omplertes',
              done: 'Sudoku resolt!', doneText: 'Ho has aconseguit. Cada sudoku nou és diferent.', almost: 'Gairebé el tens. Revisa les caselles marcades.', tapCell: 'Toca una casella i després un símbol.',
              lessonTitle: 'Aprèn a jugar', lNext: 'Següent', lDone: 'A punt, a jugar!', lOk: 'Molt bé! Aquest era el símbol que faltava.', lNo: 'Gairebé. Mira quins símbols ja són a la fila.',
              l1: 'Regla 1: a cada fila (la franja blava) van tots els símbols, sense repetir.', l2: 'Regla 2: a cada columna també van tots, sense repetir.', l3: 'Regla 3: a cada caixa (el quadre gruixut) igual, sense repetir.',
              l4: 'Ara tu: toca la casella buida i tria el símbol que falta a la seva fila.',
              hWrong: 'Aquesta casella no està bé. Prova un altre símbol o esborra-la.', hNaked: 'Mira aquesta casella: a la seva fila, columna i caixa ja hi són els altres, només hi cap {s}.',
              hRow: 'En aquesta fila, {s} només pot anar en aquesta casella.', hCol: 'En aquesta columna, {s} només pot anar en aquesta casella.', hBox: 'En aquesta caixa, {s} només pot anar en aquesta casella.',
              hTry: 'Prova {s} aquí: els altres símbols ja es repeteixen a la seva fila, columna o caixa.', empty: 'buida',
              free: "Mode lliure", freeSub: "Sudokus nous sense fi. Tria la mida i la dificultat.", size: "Mida", diff: "Dificultat", facil: "Fàcil", medio: "Mitjà", dificil: "Difícil", experto: "Expert", syms: "Símbols", sEmoji: "Emojis", sNum: "Números", play: "Jugar", solvedN: "Resolts", gotit: "Entès", newTech: "Nova pista", cPairT: "Les parelles", cPairB: "Si dues caselles d’una mateixa fila, columna o caixa només admeten els mateixos dos símbols, aquests dos símbols ja tenen amo: no poden anar a cap altra casella d’aquesta fila, columna o caixa. Fes-ho servir per anar descartant.", cPointT: "Apuntar", cPointB: "De vegades, dins d’una caixa, un símbol només cap a caselles de la mateixa fila (o columna). Llavors aquest símbol no pot anar a la resta d’aquesta fila (o columna) fora de la caixa.", uRow: "aquesta fila", uCol: "aquesta columna", uBox: "aquesta caixa", lRow: "fila", lCol: "columna", hPair: "Mira aquestes dues caselles: només admeten {a} i {b}. Així que {a} i {b} no poden anar a la resta de {u}.", hPoint: "En aquesta caixa, {s} només cap en aquestes caselles, que són a la mateixa {l}. Així que {s} no pot anar a la resta d’aquesta {l}.", hAfter: "Amb això, en aquesta casella només hi cap {s}.", freeNext: "♾️ Continua en el mode lliure", freeMode: "Mode lliure" },
        fr: { title: 'Sudoku Enfants', sub: 'Mets chaque symbole une seule fois par ligne, colonne et bloc. Tu peux le faire !', level: 'Niveau', of: 'sur', locked: 'Termine le niveau précédent', rec: 'Pour toi',
              learn: 'Apprendre', skip: 'Passer', quit: 'Quitter', hint: 'Aide', undo: 'Annuler', notes: 'Notes', erase: 'Effacer', errors: 'Montrer les erreurs', board: 'Grille', pick: 'Choisis un symbole',
              time: 'Temps', hints: 'Aides', next: 'Niveau suivant', again: 'Un autre sudoku', back: 'Retour au chemin', age: 'Ton âge', change: 'Changer', filled: 'Remplies',
              done: 'Sudoku résolu !', doneText: 'Bravo, tu as réussi. Chaque nouveau sudoku est différent.', almost: 'Presque. Regarde les cases marquées.', tapCell: 'Touche une case, puis un symbole.',
              lessonTitle: 'Apprends à jouer', lNext: 'Suivant', lDone: 'Prêt, on joue !', lOk: 'Bravo ! C’était le symbole manquant.', lNo: 'Presque. Regarde quels symboles sont déjà dans la ligne.',
              l1: 'Règle 1 : chaque ligne (la bande bleue) contient tous les symboles, sans répétition.', l2: 'Règle 2 : chaque colonne aussi, sans répétition.', l3: 'Règle 3 : chaque bloc (le carré épais) aussi, sans répétition.',
              l4: 'À toi : touche la case vide et choisis le symbole qui manque dans sa ligne.',
              hWrong: 'Cette case n’est pas bonne. Essaie un autre symbole ou efface-la.', hNaked: 'Regarde cette case : les autres sont déjà dans sa ligne, colonne et bloc, seul {s} convient.',
              hRow: 'Dans cette ligne, {s} ne peut aller que dans cette case.', hCol: 'Dans cette colonne, {s} ne peut aller que dans cette case.', hBox: 'Dans ce bloc, {s} ne peut aller que dans cette case.',
              hTry: 'Essaie {s} ici : les autres symboles se répètent déjà dans sa ligne, colonne ou bloc.', empty: 'vide',
              free: "Mode libre", freeSub: "Des sudokus nouveaux sans fin. Choisis la taille et la difficulté.", size: "Taille", diff: "Difficulté", facil: "Facile", medio: "Moyen", dificil: "Difficile", experto: "Expert", syms: "Symboles", sEmoji: "Emojis", sNum: "Chiffres", play: "Jouer", solvedN: "Résolus", gotit: "Compris", newTech: "Nouvelle astuce", cPairT: "Les paires", cPairB: "Si deux cases d’une même ligne, colonne ou bloc n’acceptent que les deux mêmes symboles, ces deux symboles ont déjà leur place : ils ne peuvent aller dans aucune autre case de cette ligne, colonne ou bloc. Sers-t’en pour éliminer.", cPointT: "Pointer", cPointB: "Parfois, dans un bloc, un symbole ne tient que dans des cases d’une même ligne (ou colonne). Alors ce symbole ne peut pas aller dans le reste de cette ligne (ou colonne) hors du bloc.", uRow: "cette ligne", uCol: "cette colonne", uBox: "ce bloc", lRow: "ligne", lCol: "colonne", hPair: "Regarde ces deux cases : elles n’acceptent que {a} et {b}. Donc {a} et {b} ne peuvent aller nulle part ailleurs dans {u}.", hPoint: "Dans ce bloc, {s} ne tient que dans ces cases, qui sont dans la même {l}. Donc {s} ne peut pas aller dans le reste de cette {l}.", hAfter: "Avec ça, seul {s} convient dans cette case.", freeNext: "♾️ Continue en mode libre", freeMode: "Mode libre" }
    };
    const LANGS = Object.keys(UI);

    // ---------------------------------------------------------------- state and storage
    const LESSON = { n: 4, sol: [1, 2, 3, 4, 3, 4, 1, 2, 2, 1, 4, 3, 4, 3, 2, 1], hole: 2 };
    const S = { user: null, prog: null, g: null, lesson: null, sel: 0, notesOn: false, errorsOn: true, hist: [], hints: 0, secs: 0, timer: null, hint: null, streak: 0, best: 0, t0: 0, over: false, start: 0 };
    const $ = id => document.getElementById(id);
    const uiLang = () => { const l = ((typeof PlatformI18n !== 'undefined' && PlatformI18n.currentLanguage) || 'es').slice(0, 2); return UI[l] ? l : 'es'; };
    const T = () => UI[uiLang()];
    function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
    function owner() {
        const u = S.user; if (!u) return 'guest';
        let pid = null; try { pid = PlatformFirestore._pid(u.uid); } catch (e) { /* no player */ }
        return u.uid + (pid ? '_' + pid : '');
    }
    const key = () => 'sudoku_prog_' + owner();
    const blank = () => ({ max: 0, levels: {}, played: {}, seen: {}, lessonDone: false });
    function load() {
        try { S.prog = Object.assign(blank(), JSON.parse(localStorage.getItem(key()))); } catch (e) { S.prog = blank(); }
        ['levels', 'played', 'seen'].forEach(k => { if (!S.prog[k] || typeof S.prog[k] !== 'object') S.prog[k] = {}; });
    }
    function save() { try { localStorage.setItem(key(), JSON.stringify(S.prog)); } catch (e) { /* storage blocked */ } }
    const startIdx = () => (typeof AgeLevel !== 'undefined' && AgeLevel.get() ? AgeLevel.startLevel('sudoku') : 0);
    const symOf = (sym, d) => (d ? (sym === 'emoji' ? EMOJIS[d - 1] : String(d)) : '');
    const fmt = (s, o) => s.replace(/\{(\w+)\}/g, (m, k) => (k in o ? o[k] : m));

    function show(id) { ['sk-home', 'sk-learn', 'sk-play', 'sk-end'].forEach(s => { $(s).hidden = s !== id; }); window.scrollTo(0, 0); }
    function stopTimer() { if (S.timer) { clearInterval(S.timer); S.timer = null; } }
    const clock = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

    // ---------------------------------------------------------------- shared board widget
    /** Builds n*n cell buttons inside `host`. Returns the array of buttons. */
    function buildBoard(host, n, onPick) {
        host.textContent = ''; host.style.setProperty('--n', n); host.dataset.n = n;
        const [bh, bw] = dimsOf(n), cells = [];
        for (let i = 0; i < n * n; i++) {
            const r = Math.floor(i / n), c = i % n, b = el('button', 'sk-cell'); b.type = 'button'; b.dataset.i = i;
            if ((c + 1) % bw === 0 && c < n - 1) b.classList.add('rb');
            if ((r + 1) % bh === 0 && r < n - 1) b.classList.add('bb');
            b.addEventListener('click', () => onPick(i));
            host.appendChild(b); cells.push(b);
        }
        return cells;
    }
    function paintCell(b, n, v, sym, given, notes) {
        b.textContent = '';
        if (v) b.appendChild(el('span', 'sk-v', symOf(sym, v)));
        else if (notes) {
            const nt = el('span', 'sk-notes'); nt.style.setProperty('--nc', n === 4 ? 2 : 3);
            for (let d = 1; d <= n; d++) nt.appendChild(el('i', null, notes & (1 << (d - 1)) ? symOf(sym, d) : ''));
            b.appendChild(nt);
        }
        b.classList.toggle('given', !!given); b.classList.toggle('filled', !!v);
    }

    // ---------------------------------------------------------------- home (path)
    function renderHome() {
        const t = T(); show('sk-home');
        $('sk-h1').textContent = t.title; $('sk-sub').textContent = t.sub;
        S.start = startIdx();
        const band = typeof AgeLevel !== 'undefined' ? AgeLevel.get() : null;
        const ab = $('sk-agebtn'); ab.textContent = band ? '🎂 ' + t.age + ': ' + { b56: '5-6', b78: '7-8', b910: '9-10', b1112: '11-12', b13: '13-17', adult: '18+' }[band] + ' · ' + t.change : '🎂 ' + t.age;
        $('sk-learnbtn').textContent = '📖 ' + t.learn;
        const path = $('sk-path'); path.textContent = '';
        const cur = currentLevel(S.prog, S.start);
        let total = 0; Object.keys(S.prog.levels).forEach(k => { total += S.prog.levels[k].stars || 0; });
        $('sk-stats').textContent = '⭐ ' + total;
        LEVELS.forEach((L, i) => {
            const li = el('li', 'sk-node'), open = isUnlocked(i, S.prog, S.start), d = S.prog.levels[i] || {};
            const b = el('button', 'sk-dot' + (d.stars ? ' done' : '') + (!open ? ' locked' : '') + (open && i === cur ? ' current' : '')); b.type = 'button';
            b.dataset.level = i + 1; b.disabled = !open;
            b.textContent = d.stars ? '✓' : (open ? String(i + 1) : '🔒');
            b.setAttribute('aria-label', t.level + ' ' + (i + 1) + (open ? '' : ', ' + t.locked));
            b.addEventListener('click', () => startLevel(i));
            const info = el('div', 'sk-info'); info.appendChild(el('b', null, t.level + ' ' + (i + 1) + '  ' + L.size + 'x' + L.size + ' ' + (L.sym === 'emoji' ? EMOJIS.slice(0, 3).join('') : '123')));
            info.appendChild(el('span', 'sk-stars', d.stars ? '★'.repeat(d.stars) + '☆'.repeat(3 - d.stars) : (open ? (i === cur ? '👉 ' + t.rec : '') : t.locked)));
            li.appendChild(b); li.appendChild(info); path.appendChild(li);
        });
        const c = path.querySelector('.current'); if (c && !S.prog.levels[0]) { /* keep top, nothing to scroll */ }
    }

    // ---------------------------------------------------------------- lesson
    function openLesson(then) {
        S.lesson = { step: 0, then: then == null ? null : then, cells: null, sel: -1, sym: 'emoji' };
        show('sk-learn'); $('sk-l-title').textContent = T().lessonTitle; $('sk-l-skip').textContent = T().skip;
        S.lesson.cells = buildBoard($('sk-l-board'), 4, i => lessonPick(i));
        paintLesson();
    }
    function paintLesson() {
        const t = T(), L = S.lesson, step = L.step, n = 4;
        $('sk-l-text').textContent = [t.l1, t.l2, t.l3, t.l4][step];
        L.cells.forEach((b, i) => {
            const r = Math.floor(i / n), c = i % n, bx = Math.floor(r / 2) * 2 + Math.floor(c / 2);
            const isHole = i === LESSON.hole && step === 3 && !L.solved;
            paintCell(b, n, isHole ? 0 : LESSON.sol[i], 'emoji', true, 0);
            b.classList.toggle('hl', (step === 0 && r === 0) || (step === 1 && c === 0) || (step === 2 && bx === 0));
            b.classList.toggle('sel', step === 3 && i === L.sel);
            b.classList.toggle('target', isHole);
            b.setAttribute('aria-label', (isHole ? t.empty : symOf('emoji', LESSON.sol[i])) + ' ' + (r + 1) + ',' + (c + 1));
        });
        const pal = $('sk-l-pal'); pal.textContent = '';
        if (step === 3) {
            for (let d = 1; d <= n; d++) { const b = el('button', 'sk-sym', symOf('emoji', d)); b.type = 'button'; b.dataset.d = d; b.setAttribute('aria-label', symOf('emoji', d)); b.addEventListener('click', () => lessonSym(d)); pal.appendChild(b); }
        }
        pal.hidden = step !== 3;
        const nx = $('sk-l-next'); nx.hidden = step === 3 && !L.solved; nx.textContent = step === 3 ? t.lDone : t.lNext;
        $('sk-l-dots').textContent = '●'.repeat(step + 1) + '○'.repeat(3 - step);
    }
    function lessonPick(i) { const L = S.lesson; if (L.step === 3 && i === LESSON.hole && !L.solved) { L.sel = i; paintLesson(); } }
    function lessonSym(d) {
        const L = S.lesson, t = T(); if (L.sel !== LESSON.hole || L.solved) { $('sk-l-text').textContent = t.l4; return; }
        if (d === LESSON.sol[LESSON.hole]) {
            L.solved = true; paintLesson(); $('sk-l-text').textContent = t.lOk;
            try { Juice.correct(L.cells[LESSON.hole], { streak: 1 }); } catch (e) { /* no juice */ }
        } else { $('sk-l-text').textContent = t.lNo; try { Juice.wrong(L.cells[LESSON.hole]); } catch (e) { /* no juice */ } }
    }
    function lessonNext() {
        const L = S.lesson;
        if (L.step < 3) { L.step++; paintLesson(); return; }
        S.prog.lessonDone = true; save();
        const then = L.then; S.lesson = null;
        if (then != null) startLevel(then, true); else renderHome();
    }
    function lessonSkip() { S.prog.lessonDone = true; save(); const then = S.lesson && S.lesson.then; S.lesson = null; if (then != null) startLevel(then, true); else renderHome(); }

    // ---------------------------------------------------------------- play
    function startLevel(i, skipLesson) {
        if (!isUnlocked(i, S.prog, S.start)) return;
        if (!S.prog.lessonDone && !skipLesson && i === 0) { openLesson(i); return; }
        const seen = S.prog.seen[i] || [], from = S.prog.played[i] || 0;
        const p = nextPuzzle(i, seen, from);
        S.prog.played[i] = p.idx + 1; S.prog.seen[i] = seen.concat(p.sig).slice(-200); save();
        const L = LEVELS[i], n = L.size;
        S.g = { level: i, n, sym: L.sym, given: p.puzzle.map(v => v > 0), val: p.puzzle.slice(), sol: p.solution, notes: new Array(n * n).fill(0), cells: null, total: p.puzzle.filter(v => !v).length };
        S.sel = Math.max(0, p.puzzle.findIndex(v => !v)); S.hist = []; S.hints = 0; S.secs = 0; S.hint = null; S.streak = 0; S.best = 0; S.over = false; S.notesOn = false; S.t0 = Date.now();
        show('sk-play'); applyStatic();
        S.g.cells = buildBoard($('sk-board'), n, i2 => select(i2));
        buildPalette(); paint(); $('sk-msg').textContent = T().tapCell;
        stopTimer(); S.timer = setInterval(() => { if (!document.hidden && !S.over) { S.secs++; paintHud(); } }, 1000);
        if (!S.g.cells[S.sel]) return; S.g.cells[S.sel].focus({ preventScroll: true });
    }
    function buildPalette() {
        const g = S.g, pal = $('sk-pal'); pal.textContent = ''; pal.style.setProperty('--pn', g.n);
        for (let d = 1; d <= g.n; d++) { const b = el('button', 'sk-sym', symOf(g.sym, d)); b.type = 'button'; b.dataset.d = d; b.setAttribute('aria-label', symOf(g.sym, d)); b.addEventListener('click', () => place(d)); pal.appendChild(b); }
    }
    function select(i) { S.sel = i; S.hint = S.hint && S.hint.cell === i ? S.hint : null; paint(); }
    function paintHud() {
        const t = T();
        $('sk-time').textContent = '⏱ ' + clock(S.secs); $('sk-time').setAttribute('aria-label', t.time + ' ' + clock(S.secs));
        $('sk-hints').textContent = '💡 ' + S.hints;
        const filled = S.g.val.filter((v, k) => v && !S.g.given[k]).length;
        $('sk-barfill').style.width = Math.round(100 * filled / Math.max(1, S.g.total)) + '%';
        $('sk-bar').setAttribute('aria-valuenow', String(Math.round(100 * filled / Math.max(1, S.g.total))));
    }
    function paint(forceErrors) {
        const g = S.g, n = g.n, T_ = topo(n), bad = (S.errorsOn || forceErrors) ? conflicts(g.val, n) : new Set();
        const sv = g.val[S.sel], peers = new Set(T_.peers[S.sel]);
        g.cells.forEach((b, i) => {
            paintCell(b, n, g.val[i], g.sym, g.given[i], g.notes[i]);
            b.classList.toggle('sel', i === S.sel); b.classList.toggle('peer', i !== S.sel && peers.has(i));
            b.classList.toggle('same', !!sv && g.val[i] === sv && i !== S.sel); b.classList.toggle('bad', bad.has(i) && !g.given[i]);
            b.classList.toggle('conf', bad.has(i) && g.given[i]); b.classList.toggle('hint', !!S.hint && S.hint.cell === i);
            b.tabIndex = i === S.sel ? 0 : -1;
            b.setAttribute('aria-label', (T().board) + ' ' + (Math.floor(i / n) + 1) + ',' + (i % n + 1) + ': ' + (g.val[i] ? symOf(g.sym, g.val[i]) : T().empty));
        });
        document.querySelectorAll('#sk-pal .sk-sym').forEach(b => { b.classList.toggle('on', Number(b.dataset.d) === sv); });
        $('sk-notesbtn').setAttribute('aria-pressed', String(S.notesOn)); $('sk-notesbtn').classList.toggle('on', S.notesOn);
        $('sk-errbtn').setAttribute('aria-pressed', String(S.errorsOn)); $('sk-errbtn').classList.toggle('on', S.errorsOn);
        $('sk-undobtn').disabled = !S.hist.length;
        paintHud();
    }
    function place(d) {
        const g = S.g; if (!g || S.over) return; const i = S.sel;
        if (g.given[i]) { $('sk-msg').textContent = T().tapCell; return; }
        S.hist.push({ i, v: g.val[i], notes: g.notes[i] }); S.hint = null;
        if (S.notesOn) { if (!g.val[i]) g.notes[i] ^= 1 << (d - 1); else S.hist.pop(); paint(); return; }
        if (g.val[i] === d) { g.val[i] = 0; paint(); return; }
        g.val[i] = d; g.notes[i] = 0;
        const ok = d === g.sol[i], conf = conflicts(g.val, g.n).has(i);
        if (ok) {
            S.streak++; S.best = Math.max(S.best, S.streak); topo(g.n).peers[i].forEach(p => { if (g.notes[p]) g.notes[p] &= ~(1 << (d - 1)); });
            try { Juice.correct(g.cells[i], { streak: S.streak }); } catch (e) { /* no juice */ }
        } else {
            S.streak = 0; if (S.errorsOn && conf) try { Juice.wrong(g.cells[i]); } catch (e) { /* no juice */ }
        }
        paint();
        if (g.val.every(v => v)) {
            if (conflicts(g.val, g.n).size === 0) finish(); else { $('sk-msg').textContent = T().almost; paint(true); }
        }
    }
    function erase() { const g = S.g; if (!g || S.over || g.given[S.sel]) return; if (g.val[S.sel] || g.notes[S.sel]) { S.hist.push({ i: S.sel, v: g.val[S.sel], notes: g.notes[S.sel] }); g.val[S.sel] = 0; g.notes[S.sel] = 0; paint(); } }
    function undo() { const g = S.g; if (!g || S.over || !S.hist.length) return; const h = S.hist.pop(); g.val[h.i] = h.v; g.notes[h.i] = h.notes; S.sel = h.i; S.hint = null; paint(); }
    function hint() {
        const g = S.g; if (!g || S.over) return; const t = T();
        const h = findHint(g.val, g.sol, g.n, g.given); if (!h) return;
        S.hints++; S.hint = h; S.sel = h.cell;
        const s = symOf(g.sym, h.digit);
        const msg = h.kind === 'wrong' ? t.hWrong : h.kind === 'naked' ? fmt(t.hNaked, { s }) : h.kind === 'hidden' ? fmt(h.unit === 'row' ? t.hRow : h.unit === 'col' ? t.hCol : t.hBox, { s }) : fmt(t.hTry, { s });
        $('sk-msg').textContent = '💡 ' + msg; paint();
    }
    function finish() {
        const g = S.g; S.over = true; stopTimer();
        const st = stars(S.hints, S.secs, g.total), lv = S.prog.levels[g.level] || {};
        S.prog.levels[g.level] = { stars: Math.max(lv.stars || 0, st), best: lv.best ? Math.min(lv.best, S.secs) : S.secs };
        S.prog.max = Math.max(S.prog.max || 0, Math.min(g.level + 1, LEVELS.length - 1)); save();
        try { Juice.levelUp($('sk-board')); } catch (e) { /* no juice */ }
        if (S.user && typeof PlatformFirestore !== 'undefined') {
            Promise.resolve().then(() => PlatformFirestore.updateGameStats(S.user.uid, 'sudoku', { correctAnswers: g.total, totalQuestions: g.total, totalAttempts: g.total + S.hints,
                bestStreak: S.best, elapsedSeconds: S.secs, level: g.level + 1, operation: g.n + 'x' + g.n })).catch(e => console.warn('[Sudoku] stats not saved', e));
        }
        setTimeout(() => showEnd(st), 900);
    }
    function showEnd(st) {
        const t = T(), g = S.g; show('sk-end');
        $('sk-endtitle').textContent = t.done; $('sk-endtext').textContent = t.doneText + '  ' + clock(S.secs) + ' · 💡 ' + S.hints;
        const row = $('sk-endstars'); row.textContent = '';
        for (let k = 1; k <= 3; k++) { const s = el('span', 'sk-star' + (k <= st ? ' on' : ''), k <= st ? '★' : '☆'); s.style.animationDelay = (k * 0.25) + 's'; row.appendChild(s); }
        const hasNext = g.level + 1 < LEVELS.length;
        $('sk-next').hidden = !hasNext; $('sk-next').textContent = t.next + ' →'; $('sk-again').textContent = t.again; $('sk-back').textContent = t.back;
        try { Juice.burst(window.innerWidth / 2, 160); } catch (e) { /* no juice */ }
    }
    function leave() { stopTimer(); if (S.g) S.over = true; renderHome(); }

    function applyStatic() {
        const t = T(), L = S.g ? LEVELS[S.g.level] : null;
        $('sk-quit').setAttribute('aria-label', t.quit); $('sk-l-quit').setAttribute('aria-label', t.quit);
        $('sk-undobtn').textContent = '↩ ' + t.undo; $('sk-notesbtn').textContent = '✏️ ' + t.notes; $('sk-erasebtn').textContent = '🧽 ' + t.erase;
        $('sk-hintbtn').textContent = '💡 ' + t.hint; $('sk-errbtn').textContent = '👀 ' + t.errors; $('sk-learn2').textContent = '📖 ' + t.learn;
        $('sk-zone-board').textContent = '🧩 ' + t.board; $('sk-zone-pick').textContent = '👇 ' + t.pick;
        if (L && S.g) $('sk-zone-level').textContent = t.level + ' ' + (S.g.level + 1) + ' ' + t.of + ' ' + LEVELS.length + '  ·  ' + L.size + 'x' + L.size;
    }

    function onKey(e) {
        if ($('sk-play').hidden || !S.g || e.ctrlKey || e.metaKey || e.altKey) { if (!$('sk-play').hidden && S.g && (e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); undo(); } return; }
        const n = S.g.n, k = e.key;
        if (/^[1-9]$/.test(k)) { if (Number(k) <= n) { e.preventDefault(); place(Number(k)); } return; }
        const mv = { ArrowUp: -n, ArrowDown: n, ArrowLeft: -1, ArrowRight: 1 }[k];
        if (mv) {
            e.preventDefault(); const r = Math.floor(S.sel / n), c = S.sel % n;
            if ((k === 'ArrowLeft' && c === 0) || (k === 'ArrowRight' && c === n - 1)) return;
            const j = S.sel + mv; if (j < 0 || j >= n * n) return; select(j); S.g.cells[j].focus({ preventScroll: true }); return;
        }
        if (k === 'Backspace' || k === 'Delete' || k === '0') { e.preventDefault(); erase(); }
        else if (k === 'n' || k === 'N') { S.notesOn = !S.notesOn; paint(); }
        else if (k === 'u' || k === 'U') undo();
        else if (k === 'h' || k === 'H') hint();
        else if (k === 'Escape') leave();
    }

    function init() {
        if (typeof window !== 'undefined' && window.PlatformAuth) S.user = window.PlatformAuth.currentUser || null;
        load();
        $('sk-quit').onclick = leave; $('sk-l-quit').onclick = () => { S.lesson = null; renderHome(); };
        $('sk-l-skip').onclick = lessonSkip; $('sk-l-next').onclick = lessonNext;
        $('sk-undobtn').onclick = undo; $('sk-erasebtn').onclick = erase; $('sk-hintbtn').onclick = hint;
        $('sk-notesbtn').onclick = () => { S.notesOn = !S.notesOn; paint(); };
        $('sk-errbtn').onclick = () => { S.errorsOn = !S.errorsOn; paint(); };
        $('sk-learn2').onclick = () => { stopTimer(); S.over = true; openLesson(null); };
        $('sk-learnbtn').onclick = () => openLesson(null);
        $('sk-agebtn').onclick = () => { if (typeof AgeLevel !== 'undefined') AgeLevel.ask(() => renderHome()); };
        $('sk-next').onclick = () => startLevel(Math.min(S.g.level + 1, LEVELS.length - 1)); $('sk-again').onclick = () => startLevel(S.g.level); $('sk-back').onclick = renderHome;
        document.addEventListener('keydown', onKey);
        document.addEventListener('platformLanguageChanged', () => { if (!$('sk-home').hidden) renderHome(); else if (!$('sk-play').hidden && S.g) { applyStatic(); paint(); } else if (S.lesson) { $('sk-l-title').textContent = T().lessonTitle; paintLesson(); } });
        renderHome();
        if (typeof AgeLevel !== 'undefined') AgeLevel.ensure(() => renderHome());
        if (window.PlatformAuth && PlatformAuth.onAuthStateChanged) PlatformAuth.onAuthStateChanged(u => {
            if (((u && u.uid) || '') === ((S.user && S.user.uid) || '')) return;
            S.user = u || null; load(); if (!$('sk-home').hidden) renderHome();
        });
    }

    const api = { init, state: S, LEVELS, EMOJIS, UI, LANGS, LESSON, dimsOf, topo, mulberry32, candidates, search, countSolutions, solve, logicSolve, generate, nextPuzzle, seedFor, conflicts, findHint, stars, isUnlocked, currentLevel, symOf,
        startLevel, solutionOf: () => (S.g ? S.g.sol.slice() : null) };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    return api;
})();
