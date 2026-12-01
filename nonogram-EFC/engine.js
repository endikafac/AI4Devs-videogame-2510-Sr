/**
 * Pixel Detective - pure engine (no DOM): clues, line solver, uniqueness check, hints with a reason,
 * the 24-level ladder, picture choice without repeats and the per-profile progress model.
 * Cell states: -1 unknown, 0 marked empty, 1 filled.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.NonogramEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    var SIZES = [5, 8, 10, 12, 15];
    var CURATED_TIERS = 3; // 5x5, 8x8 and 10x10 use the hand drawn pictures, the bigger sizes are generated
    var PER_SIZE = 8;
    var LEVELS = SIZES.length * PER_SIZE;

    // ---- clues ----
    function runsOf(line) {
        var out = [], n = 0;
        for (var i = 0; i < line.length; i++) {
            if (line[i] === 1) n++;
            else if (n) { out.push(n); n = 0; }
        }
        if (n) out.push(n);
        return out;
    }
    function transpose(g) {
        var out = [];
        for (var c = 0; c < g[0].length; c++) { var col = []; for (var r = 0; r < g.length; r++) col.push(g[r][c]); out.push(col); }
        return out;
    }
    /** mask: array of arrays of 0/1. Returns { rows, cols }; an empty line has clue []. */
    function cluesOf(mask) { return { rows: mask.map(runsOf), cols: transpose(mask).map(runsOf) }; }
    function sameArr(a, b) { if (a.length !== b.length) return false; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }
    /** A picture rows array ('.' empty, any other char a colour key) as a 0/1 mask. */
    function maskOf(rows) { return rows.map(function (r) { return r.split('').map(function (ch) { return ch === '.' ? 0 : 1; }); }); }

    // ---- line solver ----
    /** All arrangements of clue in a line compatible with known (-1/0/1). */
    function arrangements(clue, known) {
        var n = known.length, out = [], cur = new Array(n), suffix = [], rest = 0, i;
        for (i = clue.length - 1; i >= 0; i--) { rest += clue[i] + (i < clue.length - 1 ? 1 : 0); suffix[i] = rest; }
        function place(bi, pos) {
            var k;
            if (bi === clue.length) {
                for (k = pos; k < n; k++) { if (known[k] === 1) return; cur[k] = 0; }
                out.push(cur.slice()); return;
            }
            var len = clue[bi];
            for (var s = pos; s + suffix[bi] <= n; s++) {
                var ok = true;
                for (k = pos; k < s; k++) if (known[k] === 1) { ok = false; break; }
                if (!ok) break; // a filled cell was left behind: no later start can fix it
                for (k = s; k < s + len; k++) if (known[k] === 0) { ok = false; break; }
                if (!ok) continue;
                if (s + len < n && known[s + len] === 1) continue;
                for (k = pos; k < s; k++) cur[k] = 0;
                for (k = s; k < s + len; k++) cur[k] = 1;
                var next = s + len;
                if (next < n) { cur[next] = 0; next++; }
                place(bi + 1, next);
            }
        }
        place(0, 0);
        return out;
    }
    /** The cells every arrangement agrees on (others -1), or null when no arrangement fits. */
    function solveLine(clue, known) {
        var arr = arrangements(clue, known);
        if (!arr.length) return null;
        var res = arr[0].slice();
        for (var a = 1; a < arr.length; a++) for (var i = 0; i < res.length; i++) if (res[i] !== arr[a][i]) res[i] = -1;
        return res;
    }

    function blank(n, m) { var g = []; for (var r = 0; r < n; r++) g.push(new Array(m).fill(-1)); return g; }
    function clone(g) { return g.map(function (r) { return r.slice(); }); }

    /** Line logic to a fixpoint. Returns { grid, solved, contradiction }. */
    function propagate(rowC, colC, start) {
        var n = rowC.length, m = colC.length, g = start ? clone(start) : blank(n, m), changed = true, r, c;
        while (changed) {
            changed = false;
            for (r = 0; r < n; r++) {
                var res = solveLine(rowC[r], g[r]);
                if (!res) return { grid: g, solved: false, contradiction: true };
                for (c = 0; c < m; c++) if (g[r][c] !== res[c]) { g[r][c] = res[c]; changed = true; }
            }
            for (c = 0; c < m; c++) {
                var col = []; for (r = 0; r < n; r++) col.push(g[r][c]);
                var rc = solveLine(colC[c], col);
                if (!rc) return { grid: g, solved: false, contradiction: true };
                for (r = 0; r < n; r++) if (g[r][c] !== rc[r]) { g[r][c] = rc[r]; changed = true; }
            }
        }
        var solved = g.every(function (row) { return row.every(function (v) { return v !== -1; }); });
        return { grid: g, solved: solved, contradiction: false };
    }

    /** Counts solutions (stops at limit) with line logic plus guessing. */
    function countSolutions(rowC, colC, limit) {
        limit = limit || 2;
        var found = 0, first = null;
        function go(g) {
            if (found >= limit) return;
            var p = propagate(rowC, colC, g);
            if (p.contradiction) return;
            if (p.solved) { found++; if (!first) first = p.grid; return; }
            var pr = -1, pc = -1;
            for (var r = 0; r < p.grid.length && pr < 0; r++) for (var c = 0; c < p.grid[0].length; c++) if (p.grid[r][c] === -1) { pr = r; pc = c; break; }
            [1, 0].forEach(function (v) { if (found >= limit) return; var h = clone(p.grid); h[pr][pc] = v; go(h); });
        }
        go(null);
        return { count: found, grid: first };
    }
    /** status: 'logic' (line logic alone solves it, so it is unique) | 'unique' | 'multiple' | 'none'. */
    function analyse(mask) {
        var cl = cluesOf(mask), p = propagate(cl.rows, cl.cols);
        if (!p.contradiction && p.solved) return { status: 'logic', clues: cl };
        var cs = countSolutions(cl.rows, cl.cols, 2);
        return { status: cs.count === 0 ? 'none' : cs.count === 1 ? 'unique' : 'multiple', clues: cl };
    }

    // ---- checking the player's grid ----
    function filledRuns(line) { return runsOf(line.map(function (v) { return v === 1 ? 1 : 0; })); }
    /** True when every row and column shows exactly its clue (any picture consistent with the clues wins). */
    function isSolved(state, rowC, colC) {
        var r, c, t = transpose(state);
        for (r = 0; r < rowC.length; r++) if (!sameArr(filledRuns(state[r]), rowC[r])) return false;
        for (c = 0; c < colC.length; c++) if (!sameArr(filledRuns(t[c]), colC[c])) return false;
        return true;
    }
    /** True when the filled cells of a line already read as its clue. */
    function lineDone(line, clue) { return sameArr(filledRuns(line), clue); }
    /** Cells filled by the player that the picture does not have. */
    function wrongCells(state, mask) {
        var out = [];
        for (var r = 0; r < mask.length; r++) for (var c = 0; c < mask[0].length; c++) if (state[r][c] === 1 && !mask[r][c]) out.push([r, c]);
        return out;
    }

    // ---- hints with a reason ----
    function sumGaps(clue) { var s = 0; for (var i = 0; i < clue.length; i++) s += clue[i]; return s + Math.max(0, clue.length - 1); }
    /** Why is cell i of a line forced to value? { kind: zero | full | overlap | complete | logic, ... } */
    function reasonFor(clue, known, i, value) {
        var n = known.length, need = sumGaps(clue);
        if (!clue.length) return { kind: 'zero', n: n };
        if (value === 1 && need === n) return { kind: 'full', clue: clue, n: n };
        if (value === 1) {
            var slack = n - need, pos = 0;
            for (var b = 0; b < clue.length; b++) {
                if (i >= pos + slack && i < pos + clue[b]) return { kind: 'overlap', run: clue[b], n: n, slack: slack, clue: clue };
                pos += clue[b] + 1;
            }
        }
        if (value === 0 && sameArr(filledRuns(known), clue)) return { kind: 'complete', clue: clue, n: n };
        return { kind: 'logic', clue: clue, n: n, value: value };
    }
    var RANK = { zero: 0, full: 1, complete: 2, overlap: 3, logic: 4 };
    /**
     * A cell the player can deduce next. state: current grid; solution: 0/1 mask. Wrong cells of the player are
     * ignored (treated as unknown) so a hint never builds on a mistake.
     * Returns { r, c, v, line: 'row'|'col', idx, reason } or null when nothing is left to find.
     */
    function hint(state, rowC, colC, solution) {
        var n = rowC.length, m = colC.length, best = null, r, c;
        var g = state.map(function (row, rr) { return row.map(function (v, cc) { return v === -1 ? -1 : ((v === 1) === !!solution[rr][cc] ? v : -1); }); });
        var t = transpose(g);
        function consider(line, idx, clue, known) {
            var res = solveLine(clue, known);
            if (!res) return;
            for (var i = 0; i < res.length; i++) {
                if (known[i] === -1 && res[i] !== -1) {
                    var rsn = reasonFor(clue, known, i, res[i]), rank = RANK[rsn.kind];
                    if (!best || rank < best.rank) best = { rank: rank, r: line === 'row' ? idx : i, c: line === 'row' ? i : idx, v: res[i], line: line, idx: idx, reason: rsn };
                    return;
                }
            }
        }
        for (r = 0; r < n; r++) consider('row', r, rowC[r], g[r]);
        for (c = 0; c < m; c++) consider('col', c, colC[c], t[c]);
        if (best) { delete best.rank; return best; }
        for (r = 0; r < n; r++) for (c = 0; c < m; c++) if (solution[r][c] && state[r][c] !== 1) return { r: r, c: c, v: 1, line: 'row', idx: r, reason: { kind: 'reveal' } };
        return null;
    }

    // ---- ladder ----
    function levelInfo(level) {
        var l = Math.max(1, Math.min(LEVELS, level | 0)), k = Math.floor((l - 1) / PER_SIZE);
        var rank = ((l - 1) % PER_SIZE) + 1;
        return { level: l, size: SIZES[k], rank: rank, tier: k, generated: k >= CURATED_TIERS, diff: k >= CURATED_TIERS ? diffForRank(rank) : null };
    }

    // ---- generated pictures (levels of the big sizes and the endless mode) ----
    var DIFF_IDS = ['easy', 'medium', 'hard', 'expert'];
    // density of filled cells, smoothing passes (blobs), mirror symmetry. Expert is noisy: more, shorter runs in each line.
    var DIFFS = { easy: { d: 0.72, s: 2, sym: 1 }, medium: { d: 0.62, s: 1, sym: 1 }, hard: { d: 0.55, s: 0, sym: 1 }, expert: { d: 0.5, s: 0, sym: 0 } };
    function diffForRank(rank) { return rank <= 2 ? 'easy' : rank <= 5 ? 'medium' : rank <= 7 ? 'hard' : 'expert'; }
    /** Small seedable generator (mulberry32). */
    function rng(seed) {
        var a = seed | 0;
        return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }
    function hashStr(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
    function maskSig(mask) { return hashStr(mask.map(function (r) { return r.join(''); }).join('/')); }
    function rawMask(n, diff, r) {
        var c = DIFFS[diff] || DIFFS.medium, g = [], i, j;
        for (i = 0; i < n; i++) { g.push([]); for (j = 0; j < n; j++) g[i].push(0); }
        for (i = 0; i < n; i++) for (j = 0; j < Math.ceil(n / 2); j++) { g[i][j] = r() < c.d ? 1 : 0; g[i][n - 1 - j] = c.sym ? g[i][j] : (r() < c.d ? 1 : 0); }
        for (var p = 0; p < c.s; p++) {
            var h = g.map(function (x) { return x.slice(); });
            for (i = 0; i < n; i++) for (j = 0; j < n; j++) {
                var k = 0;
                for (var a = -1; a <= 1; a++) for (var b = -1; b <= 1; b++) { var y = i + a, x = j + b; if (y >= 0 && x >= 0 && y < n && x < n) k += g[y][x]; }
                h[i][j] = k >= 5 ? 1 : 0;
            }
            g = h;
        }
        return g;
    }
    /**
     * A random picture mask of size n whose clues the line solver finishes alone (so its solution is unique).
     * seen: signatures to avoid. Returns { mask, sig, status: 'logic' | 'unique' | 'valid', repeat }.
     */
    function generate(n, diff, rnd, seen) {
        rnd = rnd || Math.random; seen = seen || [];
        var last = null, i;
        for (i = 0; i < 400; i++) {
            var m = rawMask(n, diff, rnd), cnt = 0;
            m.forEach(function (row) { row.forEach(function (v) { cnt += v; }); });
            var ratio = cnt / (n * n);
            if (ratio < 0.3 || ratio > 0.85) continue;
            var sig = maskSig(m);
            if (seen.indexOf(sig) >= 0) { last = last || { mask: m, sig: sig, status: 'valid', repeat: true }; continue; }
            var cl = cluesOf(m), p = propagate(cl.rows, cl.cols);
            if (!p.contradiction && p.solved) return { mask: m, sig: sig, status: 'logic', repeat: false };
            if (i > 250) { var cs = countSolutions(cl.rows, cl.cols, 2); if (cs.count === 1) return { mask: m, sig: sig, status: 'unique', repeat: false }; }
            last = { mask: m, sig: sig, status: 'valid', repeat: false };
        }
        return last || { mask: rawMask(n, 'easy', rnd), sig: 'x', status: 'valid', repeat: false };
    }
    var GEN_NAME = 'Dibujo sorpresa|Surprise picture|Ustekabeko marrazkia|Debuxo sorpresa|Dibuix sorpresa|Dessin surprise';
    var GEN_COLORS = ['r', 'o', 'y', 'g', 'b', 'l', 'p', 'm', 't'];
    /** A generated picture object shaped like the catalogue ones (rows with colour keys). */
    function generatedPicture(n, diff, rnd, seen) {
        rnd = rnd || Math.random;
        var g = generate(n, diff, rnd, seen), main = GEN_COLORS[Math.floor(rnd() * GEN_COLORS.length)], acc = GEN_COLORS[Math.floor(rnd() * GEN_COLORS.length)];
        var rows = g.mask.map(function (r) { return r.map(function (v) { return v ? (rnd() < 0.15 ? acc : main) : '.'; }).join(''); });
        return { id: 'g' + g.sig, size: n, lv: 0, theme: 'random', n: GEN_NAME, rows: rows, generated: true, diff: diff, status: g.status, sig: g.sig, repeat: g.repeat };
    }
    /**
     * Picture for a level: unseen in the level pool, else unseen of the same size (nearest difficulty), else the
     * least recently seen one. seen: ids, oldest first. Returns { pic, repeat }.
     */
    function pickPicture(pics, level, seen, rnd) {
        rnd = rnd || Math.random; seen = seen || [];
        var info = levelInfo(level);
        var same = pics.filter(function (p) { return p.size === info.size; });
        var pool = same.filter(function (p) { return p.lv === info.rank; });
        var any = function (list) { return list.length ? list[Math.floor(rnd() * list.length)] : null; };
        var unseen = function (list) { return list.filter(function (p) { return seen.indexOf(p.id) < 0; }); };
        var hit = any(unseen(pool));
        if (hit) return { pic: hit, repeat: false };
        var rest = unseen(same).sort(function (a, b) { return Math.abs(a.lv - info.rank) - Math.abs(b.lv - info.rank); });
        if (rest.length) { var d = Math.abs(rest[0].lv - info.rank); return { pic: any(rest.filter(function (p) { return Math.abs(p.lv - info.rank) === d; })), repeat: false }; }
        var cand = pool.length ? pool : same, best = null, bestIdx = Infinity;
        cand.forEach(function (p) { var i = seen.indexOf(p.id); if (i < bestIdx) { bestIdx = i; best = p; } });
        return { pic: best, repeat: true };
    }

    // ---- progress per profile ----
    function blankProgress() { return { levels: {}, seen: [], gseen: [], freeDone: 0, album: {}, learned: false, xp: 0, last: 1 }; }
    function sanitize(p) {
        var b = blankProgress();
        if (!p || typeof p !== 'object') return b;
        if (p.levels && typeof p.levels === 'object') Object.keys(p.levels).forEach(function (k) {
            var n = +k, v = p.levels[k];
            if (n >= 1 && n <= LEVELS && v && v.stars >= 1) b.levels[n] = { stars: Math.min(3, v.stars | 0) };
        });
        if (Array.isArray(p.seen)) b.seen = p.seen.filter(function (x) { return typeof x === 'string'; }).slice(-200);
        if (p.album && typeof p.album === 'object') Object.keys(p.album).forEach(function (k) { b.album[k] = { stars: Math.max(1, Math.min(3, ((p.album[k] && p.album[k].stars) | 0) || 1)) }; });
        if (Array.isArray(p.gseen)) b.gseen = p.gseen.filter(function (x) { return typeof x === 'string'; }).slice(-300);
        b.freeDone = Math.max(0, p.freeDone | 0);
        b.learned = !!p.learned; b.xp = Math.max(0, p.xp | 0); b.last = Math.max(1, Math.min(LEVELS, (p.last | 0) || 1));
        return b;
    }
    /** startIdx: 0-based recommended start (age band, default 0). Open when at or below the start, or when the previous level is done. */
    function isUnlocked(progress, level, startIdx) {
        if (level < 1 || level > LEVELS) return false;
        if (level <= (startIdx | 0) + 1) return true;
        return !!progress.levels[level - 1];
    }
    function highestUnlocked(progress, startIdx) { var h = 1; for (var l = 1; l <= LEVELS; l++) if (isUnlocked(progress, l, startIdx)) h = l; return h; }
    function starsFor(mistakes, hints) { return mistakes <= 1 && hints <= 1 ? 3 : mistakes <= 4 ? 2 : 1; }
    /** Records a finished level (mutates and returns progress). */
    function complete(progress, level, picId, stars) {
        var prev = progress.levels[level], a = picId ? progress.album[picId] : null;
        progress.levels[level] = { stars: Math.max(stars, prev ? prev.stars : 0) };
        if (picId) { // generated pictures (null id) are not part of the album
            progress.album[picId] = { stars: Math.max(stars, a ? a.stars : 0) };
            progress.seen = progress.seen.filter(function (x) { return x !== picId; });
            progress.seen.push(picId);
            if (progress.seen.length > 200) progress.seen.shift();
        }
        progress.xp += 10 + stars * 5; progress.last = Math.min(LEVELS, level + 1);
        return progress;
    }

    return { DIFF_IDS: DIFF_IDS, DIFFS: DIFFS, diffForRank: diffForRank, rng: rng, generate: generate, generatedPicture: generatedPicture, maskSig: maskSig, SIZES: SIZES, PER_SIZE: PER_SIZE, LEVELS: LEVELS, runsOf: runsOf, cluesOf: cluesOf, maskOf: maskOf, transpose: transpose, arrangements: arrangements, solveLine: solveLine,
        propagate: propagate, countSolutions: countSolutions, analyse: analyse, isSolved: isSolved, lineDone: lineDone, wrongCells: wrongCells, hint: hint, reasonFor: reasonFor,
        levelInfo: levelInfo, pickPicture: pickPicture, blankProgress: blankProgress, sanitize: sanitize, isUnlocked: isUnlocked, highestUnlocked: highestUnlocked,
        starsFor: starsFor, complete: complete, sumGaps: sumGaps, blank: blank };
});
