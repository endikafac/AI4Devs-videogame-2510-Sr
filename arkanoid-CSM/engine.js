/**
 * ArkanoidEngine - pure logic of the Arkanoid game (no DOM, no globals except the UMD export).
 * Board 480 x 640 logical units, a grid of 10 columns of 44 x 22 cells. Fixed timestep (1/120 s); a ball moves in sub-steps of at most 3 units
 * (smaller than its radius and than any brick), so it can never cross a brick or the paddle row at any speed. Every random decision goes through a
 * seeded rng (Random.seeded): the same seed and the same inputs give the same game.
 *
 * Modes: classic (15 hand designed levels then endless generated ones, power-ups, lives), multiples (a rule such as "multiples of 3": right bricks are
 * cleared, wrong bricks cost points), sum (a sum is shown and the brick that holds its result must be hit) and challenge (60 seconds, endless levels).
 * Every level is checked for clearability: a flood fill from below that never crosses an indestructible (or wrong) brick must reach every brick that has
 * to be broken.
 *
 * The checkers never read a stored answer: `matches(rule, value)` recomputes a rule from the value (num/den) of a brick and the tests compare it with an
 * independent parser of the label; a sum carries `expr` (plain arithmetic) and `answer`, and the tests evaluate `expr` on their own.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(require('../platform/kit/random.js'));
    else root.ArkanoidEngine = factory(root.Random);
}(typeof self !== 'undefined' ? self : this, function (Rnd) {
    'use strict';

    // ---- geometry and constants ----
    const W = 480, H = 640, COLS = 10, CELL_W = 44, CELL_H = 22, LEFT = 20, TOP = 44, ROWS_MAX = 16;
    const PADDLE_Y = H - 48, PADDLE_H = 14, PADDLE_W = 84, WIDE_W = 140, BALL_R = 7;
    const STEP = 1 / 120, MAX_FRAME = 0.1, MAX_SUB = 3, PADDLE_SPEED = 520, DRAG_SPEED = 3600;
    const BASE_SPEED = 330, MAX_SPEED = 620, MIN_VY = 0.22, MAX_BALLS = 7;
    const BANDS = ['b56', 'b78', 'b910', 'b1112', 'b13', 'adult'];
    const MODES = ['classic', 'multiples', 'sum', 'challenge'];
    const AGE_SCALE = { b56: 0.78, b78: 0.88, b910: 0.96, b1112: 1, b13: 1, adult: 1.04 };
    const TIMERS = { wide: 12, slow: 10, catch: 15, laser: 10 };
    const CAPSULES = ['wide', 'multi', 'slow', 'catch', 'laser', 'life'];
    const CAPSULE_WEIGHT = { wide: 22, multi: 16, slow: 16, catch: 14, laser: 14, life: 4 };
    const DROP_P = 0.18, PITY = 9, MAX_LIVES = 6, START_LIVES = 3, CHALLENGE_SECONDS = 60, BALL_LOST_COST = 3;
    const ROUND_CLEAR_BONUS = 100, LIFE_BONUS = 50, WRONG_PENALTY = 10;

    const ri = (rng, lo, hi) => Rnd.randInt(lo, hi, rng);
    const pick = (rng, list) => Rnd.pick(list, rng);
    const shuffled = (list, rng) => Rnd.shuffled(list, rng);
    const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
    const SUP = '\u2070\u00b9\u00b2\u00b3\u2074\u2075\u2076\u2077\u2078\u2079';
    const sup = n => String(n).split('').map(d => SUP[Number(d)]).join('');
    const isPrime = n => { if (n < 2) return false; for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true; };
    const isSquare = n => { const s = Math.round(Math.sqrt(n)); return s * s === n; };

    // ---- the 15 hand designed levels: '.' empty, '1' '2' '3' hits to break, 'X' indestructible ----
    const LEVELS = [
        ['1111111111', '1111111111', '1111111111'],
        ['1.1.1.1.1.', '.1.1.1.1.1', '1.1.1.1.1.', '.1.1.1.1.1'],
        ['....11....', '...1111...', '..111111..', '.11111111.', '1111111111'],
        ['2222222222', '1111111111', '1111111111', '2222222222'],
        ['X........X', '1111111111', '1111111111', '2222222222', '1111111111'],
        ['....11....', '...1221...', '..122221..', '.12222221.', '..122221..', '...1221...', '....11....'],
        ['1212121212', '2121212121', '1212121212', '2121212121', '1212121212'],
        ['.111..111.', '1111111111', '1222222221', '.11111111.', '..111111..', '...1111...', '....11....'],
        ['1111111111', '..........', 'XXXX..XXXX', '..........', '2222222222', '1111111111'],
        ['1111111111', '1222222221', '1233333321', '1222222221', '1111111111'],
        ['X.X.XX.X.X', '1111111111', '1XXXXXXXX1', '2222222222', '..........', '3333333333'],
        ['1111......', '.2222.....', '..3333....', '...2222...', '....1111..', '.....2222.', '......3333', 'XX......XX'],
        ['..1....1..', '...1..1...', '..111111..', '.11.11.11.', '1111111111', '1.111111.1', '1.1....1.1', '...11.11..'],
        ['X1X1X1X1X1', '1.1.1.1.1.', '2222222222', '3.3.3.3.3.', '.3.3.3.3.3', 'X.X.X.X.X.'],
        ['XXXXXXXXXX', 'X33333333X', 'X32222223X', 'X32111123X', 'X32111123X', 'X32222223X', 'X33333333X']
    ];

    // ---- level helpers ----
    /** Flood fill on a grid of 0 empty, 1 must be broken, 2 blocker: true when every 1 can be reached from the free space below the grid. */
    function floodClearable(grid) {
        const rows = grid.length;
        if (!rows) return true;
        const seen = grid.map(row => row.map(() => false));
        const stack = [];
        const push = (r, c) => { if (r >= 0 && r < rows && c >= 0 && c < COLS && !seen[r][c] && grid[r][c] !== 2) { seen[r][c] = true; stack.push([r, c]); } };
        for (let c = 0; c < COLS; c++) push(rows - 1, c);
        while (stack.length) {
            const [r, c] = stack.pop();
            push(r + 1, c); push(r - 1, c); push(r, c + 1); push(r, c - 1);
        }
        for (let r = 0; r < rows; r++) for (let c = 0; c < COLS; c++) if (grid[r][c] === 1 && !seen[r][c]) return false;
        return true;
    }
    /** Classic rows of characters to a flood grid. */
    function rowsToGrid(rows) { return rows.map(row => row.split('').map(ch => (ch === '.' ? 0 : ch === 'X' ? 2 : 1))); }
    const countBreakable = rows => rows.join('').replace(/[.X]/g, '').length;
    const isClearable = rows => floodClearable(rowsToGrid(rows));

    /** Endless level from a seeded rng and a difficulty 0..1: mirrored, never unclearable, at least 14 bricks to break. */
    function genLevel(rng, d) {
        d = clamp(d || 0, 0, 1);
        for (let attempt = 0; attempt < 30; attempt++) {
            const nRows = 4 + Math.floor(d * 4) + ri(rng, 0, 1), half = COLS / 2;
            const fill = 0.55 + 0.3 * d + (rng() - 0.5) * 0.1;
            const steelP = 0.02 + 0.1 * d;
            const rows = [];
            for (let r = 0; r < nRows; r++) {
                let left = '';
                for (let c = 0; c < half; c++) {
                    if (rng() > fill) { left += '.'; continue; }
                    if (r > 0 && rng() < steelP) { left += 'X'; continue; }
                    const x = rng();
                    left += x < 0.55 - 0.3 * d ? '1' : x < 0.85 - 0.15 * d ? '2' : '3';
                }
                rows.push(left + left.split('').reverse().join(''));
            }
            let steel = rows.join('').split('X').length - 1;
            let guard = 0;
            while (!isClearable(rows) && steel > 0 && guard++ < 40) {
                const at = rows.findIndex(r => r.includes('X'));
                rows[at] = rows[at].replace('X', '1'); steel--;
            }
            if (isClearable(rows) && countBreakable(rows) >= 14) return rows;
        }
        return LEVELS[2].slice();
    }
    /** Rows of the classic level number `level` (1 based): hand designed up to 15, generated after. */
    function classicRows(level, rng) {
        if (level >= 1 && level <= LEVELS.length) return LEVELS[level - 1].slice();
        return genLevel(rng, Math.min(1, (level - LEVELS.length) / 20));
    }

    // ---- number rules ----
    /** Does a brick value (num / den) satisfy the rule? Rules: even, odd, multiple n, equal p/q, greater p/q, less p/q, square, prime, power2. */
    function matches(rule, v) {
        const whole = v.den === 1;
        switch (rule.kind) {
            case 'even': return whole && v.num % 2 === 0;
            case 'odd': return whole && Math.abs(v.num % 2) === 1;
            case 'multiple': return whole && v.num > 0 && v.num % rule.n === 0;
            case 'equal': return v.num * rule.q === rule.p * v.den;
            case 'greater': return v.num * rule.q > rule.p * v.den;
            case 'less': return v.num * rule.q < rule.p * v.den;
            case 'square': return whole && v.num > 0 && isSquare(v.num);
            case 'prime': return whole && isPrime(v.num);
            case 'power2': return whole && v.num >= 2 && (v.num & (v.num - 1)) === 0;
            default: return false;
        }
    }
    const dots = n => '\u25cf'.repeat(n);
    const intBrick = (n, asDots) => ({ label: asDots ? dots(n) : String(n), num: n, den: 1 });
    const intPool = (lo, hi, asDots) => { const out = []; for (let n = lo; n <= hi; n++) out.push(intBrick(n, asDots)); return out; };
    const dec = (x, comma) => { const s = String(x); return comma ? s.replace('.', ',') : s; };
    /** Forms of the fraction p/q: 1/2, 2/4, 3/6, 0,5 and 50%. */
    function fracForms(p, q, comma) {
        const out = [];
        for (let k = 1; k <= 4; k++) if (q * k <= 40) out.push({ label: (p * k) + '/' + (q * k), num: p * k, den: q * k });
        if (100 % q === 0) {
            const pct = (p * 100) / q;
            out.push({ label: dec(p / q, comma), num: p, den: q }, { label: pct + '%', num: p, den: q });
        }
        return out;
    }
    const FRAC_VALUES = [[1, 2], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [1, 10], [3, 10], [7, 10], [1, 3], [2, 3], [1, 8], [3, 8]];
    function fracPool(comma) {
        const out = [];
        for (const [p, q] of FRAC_VALUES) out.push(...fracForms(p, q, comma));
        return out;
    }
    /** Ways to write the whole number n: itself, products, a power. */
    function intForms(n) {
        const out = [{ label: String(n), num: n, den: 1 }];
        for (let a = 2; a * a <= n; a++) if (n % a === 0) out.push({ label: a + '\u00d7' + (n / a), num: n, den: 1 });
        for (let e = 2; e <= 6; e++) { const a = Math.round(Math.pow(n, 1 / e)); if (a >= 2 && Math.pow(a, e) === n) out.push({ label: a + sup(e), num: n, den: 1 }); }
        return out;
    }
    const FORM_TARGETS = [12, 16, 18, 24, 27, 32, 36, 48, 64, 72, 81, 100, 125, 144];

    /** The rule for a round and the band; `rng` drives the choice. */
    function pickRule(rng, band) {
        const kinds = {
            b56: ['count', 'count', 'even', 'odd', 'greater', 'less'],
            b78: ['even', 'odd', 'multiple', 'multiple', 'greater', 'less'],
            b910: ['multiple', 'multiple', 'multiple', 'even', 'odd'],
            b1112: ['fracEqual', 'fracEqual', 'fracGreater', 'fracLess', 'multiple'],
            b13: ['fracEqual', 'square', 'prime', 'multiple', 'fracGreater'],
            adult: ['formEqual', 'power2', 'prime', 'square', 'fracEqual']
        }[band] || ['even'];
        const k = pick(rng, kinds);
        switch (k) {
            case 'count': return { kind: 'equal', p: ri(rng, 2, 9), q: 1, dots: true };
            case 'greater': return { kind: 'greater', p: band === 'b56' ? ri(rng, 4, 14) : ri(rng, 15, 45), q: 1 };
            case 'less': return { kind: 'less', p: band === 'b56' ? ri(rng, 6, 16) : ri(rng, 20, 50), q: 1 };
            case 'multiple': {
                if (band === 'b78') { const n = pick(rng, [2, 3, 5, 10]); return { kind: 'multiple', n, table: true }; }
                if (band === 'b910') { const n = ri(rng, 3, 9); return { kind: 'multiple', n, table: rng() < 0.6 }; }
                if (band === 'b1112') return { kind: 'multiple', n: ri(rng, 6, 12), table: false };
                return { kind: 'multiple', n: ri(rng, 11, 15), table: false };
            }
            case 'even': return { kind: 'even' };
            case 'odd': return { kind: 'odd' };
            case 'square': return { kind: 'square' };
            case 'prime': return { kind: 'prime' };
            case 'power2': return { kind: 'power2' };
            case 'fracEqual': { const [p, q] = pick(rng, FRAC_VALUES); return { kind: 'equal', p, q, frac: true }; }
            case 'fracGreater': { const [p, q] = pick(rng, [[1, 2], [1, 4], [3, 4]]); return { kind: 'greater', p, q, frac: true }; }
            case 'fracLess': { const [p, q] = pick(rng, [[1, 2], [1, 4], [3, 4]]); return { kind: 'less', p, q, frac: true }; }
            default: return { kind: 'equal', p: pick(rng, FORM_TARGETS), q: 1, forms: true };
        }
    }
    /** Candidate bricks (label, num, den) a rule can be played on. */
    function poolFor(band, rule, comma) {
        if (rule.dots) return intPool(1, 9, true);
        if (rule.frac) return fracPool(comma);
        if (rule.forms) {
            const out = [];
            for (const t of FORM_TARGETS) out.push(...intForms(t));
            for (const d of [-2, -1, 1, 2]) out.push(...intForms(rule.p + d).slice(0, 3));
            return out;
        }
        switch (band) {
            case 'b56': return intPool(1, 20);
            case 'b78': return intPool(1, 60);
            case 'b910': return intPool(2, 100);
            case 'b1112': return intPool(6, 150);
            case 'adult': return intPool(1, 300).concat(intForms(64), intForms(32), intForms(16), intForms(128));
            default: return intPool(1, 200);
        }
    }
    function buildNumberBricks(rng, band, rule, comma, nGood, nBad) {
        const pool = poolFor(band, rule, comma);
        const seen = new Set();
        const uniq = list => list.filter(b => !seen.has(b.label) && seen.add(b.label));
        let good = pool.filter(b => matches(rule, b)), bad = pool.filter(b => !matches(rule, b));
        if (rule.dots) {
            good = Array.from({ length: nGood }, () => good[0]);
        } else {
            good = shuffled(uniq(good), rng).slice(0, nGood);
            seen.clear(); good.forEach(b => seen.add(b.label));
        }
        bad = shuffled(uniq(bad), rng).slice(0, nBad);
        return { good: good.map(b => Object.assign({ good: true }, b)), bad: bad.map(b => Object.assign({ good: false }, b)) };
    }

    // ---- sums ----
    /** A sum for the band and sub-level (0..2): { text, kind, expr, answer }. `text` is language neutral except for pct and frac (the game words them). */
    function makeSum(rng, band, sub) {
        const s = Math.max(0, Math.min(2, sub | 0));
        const mk = (text, expr, answer, extra) => Object.assign({ text, expr, answer, kind: 'plain' }, extra || {});
        const add = (a, b) => mk(a + ' + ' + b, a + '+' + b, a + b);
        const subt = (a, b) => mk(a + ' \u2212 ' + b, a + '-' + b, a - b);
        const mul = (a, b) => mk(a + ' \u00d7 ' + b, a + '*' + b, a * b);
        const div = (a, b) => mk((a * b) + ' \u00f7 ' + a, (a * b) + '/' + a, b);
        switch (band) {
            case 'b56': {
                if (s === 0) { const a = ri(rng, 1, 8), b = ri(rng, 1, 10 - a); return add(a, b); }
                if (s === 1) { const a = ri(rng, 3, 14), b = ri(rng, 2, 20 - a); return add(a, b); }
                if (rng() < 0.5) { const a = ri(rng, 5, 20), b = ri(rng, 1, a - 1); return subt(a, b); }
                const a = ri(rng, 3, 14), b = ri(rng, 2, 20 - a); return add(a, b);
            }
            case 'b78': {
                if (s === 0) { const a = ri(rng, 11, 40), b = ri(rng, 2, 9); return rng() < 0.5 ? add(a, b) : subt(a, b); }
                if (s === 1) { const a = ri(rng, 25, 70), b = ri(rng, 12, 99 - a); return rng() < 0.5 ? add(a, b) : subt(a + b, a); }
                return mul(pick(rng, [2, 3, 4, 5, 10]), ri(rng, 2, 10));
            }
            case 'b910': {
                if (s === 0) return mul(ri(rng, 2, 5), ri(rng, 2, 10));
                if (s === 1) return mul(ri(rng, 2, 10), ri(rng, 2, 10));
                if (rng() < 0.5) return div(ri(rng, 2, 10), ri(rng, 2, 10));
                const a = ri(rng, 2, 9), b = ri(rng, 1, 9), c = ri(rng, 2, 6);
                return mk('(' + a + ' + ' + b + ') \u00d7 ' + c, '(' + a + '+' + b + ')*' + c, (a + b) * c);
            }
            case 'b1112': {
                if (s === 0) {
                    if (rng() < 0.5) { const p = pick(rng, [10, 20, 25, 50]), n = pick(rng, [20, 40, 60, 80, 100, 120, 200]); return mk(null, n + '*' + p + '/100', n * p / 100, { kind: 'pct', p, n }); }
                    const d = pick(rng, [2, 4, 5]), n = d * ri(rng, 3, 20); return mk(null, n + '/' + d, n / d, { kind: 'frac', p: 1, q: d, n });
                }
                if (s === 1) { const a = ri(rng, 2, 9), b = ri(rng, 2, 9), c = ri(rng, 2, 20); return mk(c + ' + ' + a + ' \u00d7 ' + b, c + '+' + a + '*' + b, c + a * b); }
                const p = pick(rng, [5, 15, 25, 75, 30]), n = pick(rng, [40, 80, 120, 200, 240, 400]);
                return mk(null, n + '*' + p + '/100', n * p / 100, { kind: 'pct', p, n });
            }
            case 'b13': {
                if (s === 0) { const a = ri(rng, 3, 15); return mk(a + sup(2), a + '**2', a * a); }
                if (s === 1) { const a = ri(rng, 3, 12), b = ri(rng, 2, 9), c = ri(rng, 2, 6), d = ri(rng, 1, 9); return mk('(' + a + ' + ' + b + ') \u00d7 ' + c + ' \u2212 ' + d, '(' + a + '+' + b + ')*' + c + '-' + d, (a + b) * c - d); }
                const p = pick(rng, [15, 30, 35, 60]), n = pick(rng, [20, 40, 60, 80, 120, 200]); return mk(null, n + '*' + p + '/100', n * p / 100, { kind: 'pct', p, n });
            }
            default: {
                if (s === 0) { const a = ri(rng, 2, 6), e = ri(rng, 2, 4); return mk(a + sup(e), a + '**' + e, Math.pow(a, e)); }
                if (s === 1) { const c = ri(rng, 2, 9), d = ri(rng, 2, 30), a = ri(rng, 4, 20), b = Math.ceil((c * d) / a) + ri(rng, 1, 9); return mk(a + ' \u00d7 ' + b + ' \u2212 ' + c + ' \u00d7 ' + d, a + '*' + b + '-' + c + '*' + d, a * b - c * d); }
                const r = ri(rng, 6, 25); return mk('\u221a' + (r * r), (r * r) + '**0.5', r);
            }
        }
    }
    /** `count` options with the answer among them: near misses first, then random values; all different, none negative. */
    function sumOptions(rng, answer, count) {
        const set = new Set([answer]);
        const deltas = shuffled([1, -1, 2, -2, 10, -10, 5, -5, 3, -3, 11, -11, 20, -20], rng);
        const extra = [answer * 2, Math.floor(answer / 10), answer + 100];
        for (const v of deltas.map(d => answer + d).concat(extra)) if (v >= 0 && set.size < count && !(v === 0 && answer > 9)) set.add(v);
        const span = Math.max(8, Math.round(answer * 0.5));
        let guard = 0;
        while (set.size < count && guard++ < 400) { const v = answer + ri(rng, -span, span); if (v >= 0) set.add(v); }
        for (let v = answer + 1; set.size < count; v++) set.add(v);
        return shuffled(Array.from(set), rng);
    }

    // ---- the game ----
    function mkBrick(id, c, r, cw, rh, type, hp, extra) {
        return Object.assign({ id, c, r, cw, rh, x: LEFT + c * CELL_W, y: TOP + r * CELL_H, w: cw * CELL_W, h: rh * CELL_H, type, hp, maxHp: hp, hits: 0, dead: false }, extra || {});
    }
    const SEED_DEFAULT = 1;

    /**
     * createGame({ mode, band, seed, level, lives, comma, baseSpeed, autoAdvance })
     * state: phase 'ready' | 'playing' | 'levelclear' | 'over'; over has `reason` 'lives' | 'time'.
     * Inputs: setDir(-1|0|1), dragTo(centerX) / dragBy(dx), launch() (release, fire or serve), pause(), resume(), update(seconds), advance().
     * Output: drain() returns the events since the last call: { t: 'wall'|'paddle'|'brick'|'dent'|'steel'|'good'|'bad'|'life'|'lost'|'capsule'|'catch'|'clear'|'over'|'laser'|'round'|'sum'|'launch', ... }.
     */
    function createGame(opts) {
        opts = opts || {};
        const mode = MODES.includes(opts.mode) ? opts.mode : 'classic';
        const band = BANDS.includes(opts.band) ? opts.band : 'b78';
        const seed = Number.isFinite(opts.seed) ? opts.seed : SEED_DEFAULT;
        const rng = Rnd.seeded(seed);
        const g = {
            mode, band, seed, comma: opts.comma !== false,
            phase: 'ready', reason: null, paused: false, over: false,
            score: 0, level: Math.max(1, opts.level | 0 || 1), lives: mode === 'challenge' ? Infinity : (opts.lives || START_LIVES),
            combo: 0, bestCombo: 0, broken: 0, strikes: 0, mistakes: 0, right: 0, asked: 0, bestStreak: 0, streak: 0,
            hitsSinceServe: 0, sincePity: 0, elapsed: 0, timeLeft: CHALLENGE_SECONDS, started: false,
            rule: null, question: null, bricks: [], left: 0, balls: [], capsules: [], shots: [], timers: { wide: 0, slow: 0, catch: 0, laser: 0 },
            paddle: { x: (W - PADDLE_W) / 2, w: PADDLE_W, dir: 0, target: null }, laserCd: 0, levelBonus: 0, nextId: 1, rows: [],
            subLevel: 0, usedSums: new Set(), events: []
        };
        const baseSpeed = opts.baseSpeed || BASE_SPEED;
        const autoAdvance = opts.autoAdvance !== undefined ? !!opts.autoAdvance : (mode === 'challenge' || mode === 'sum');
        const strict = !(band === 'b56' || band === 'b78');
        const cells = new Array(COLS * ROWS_MAX).fill(null);
        let acc = 0;

        const ev = e => { g.events.push(e); if (g.events.length > 400) g.events.shift(); };
        const cellIdx = (c, r) => r * COLS + c;
        function clearCells() { cells.fill(null); g.bricks = []; g.left = 0; }
        function addBrick(b) {
            g.bricks.push(b);
            for (let r = b.r; r < b.r + b.rh; r++) for (let c = b.c; c < b.c + b.cw; c++) if (r < ROWS_MAX && c < COLS) cells[cellIdx(c, r)] = b;
            if (b.type === 'brick' || b.type === 'good') g.left++;
        }
        function removeBrick(b) {
            b.dead = true;
            for (let r = b.r; r < b.r + b.rh; r++) for (let c = b.c; c < b.c + b.cw; c++) if (r < ROWS_MAX && c < COLS && cells[cellIdx(c, r)] === b) cells[cellIdx(c, r)] = null;
            if (b.type === 'brick' || b.type === 'good') g.left--;
        }
        const multiplier = () => 1 + Math.min(3, Math.floor(g.combo / 4));

        // ---- levels ----
        function loadRows(rows) {
            clearCells(); g.rows = rows;
            rows.forEach((row, r) => row.split('').forEach((ch, c) => {
                if (ch === '.') return;
                addBrick(ch === 'X' ? mkBrick(g.nextId++, c, r, 1, 1, 'steel', 1) : mkBrick(g.nextId++, c, r, 1, 1, 'brick', Number(ch)));
            }));
        }
        /** Places number bricks on a 5 x n slot grid, removing wrong bricks until the right ones can be reached. */
        function layoutNumbers(list, minRows) {
            clearCells();
            const slotRows = Math.max(minRows, Math.ceil(list.length / 5));
            const slots = shuffled(Array.from({ length: slotRows * 5 }, (_, i) => i), rng).slice(0, list.length);
            const placed = list.map((def, i) => ({ def, slot: slots[i] }));
            const toGrid = items => {
                const grid = Array.from({ length: slotRows * 2 }, () => new Array(COLS).fill(0));
                for (const it of items) { const r = Math.floor(it.slot / 5) * 2, c = (it.slot % 5) * 2; for (let dr = 0; dr < 2; dr++) for (let dc = 0; dc < 2; dc++) grid[r + dr][c + dc] = it.def.good ? 1 : 2; }
                return grid;
            };
            let items = placed;
            let guard = 0;
            while (!floodClearable(toGrid(items)) && guard++ < 40) {
                const idx = items.findIndex(it => !it.def.good);
                if (idx < 0) break;
                items = items.filter((_, i) => i !== idx);
            }
            for (const it of items) {
                const r = Math.floor(it.slot / 5) * 2, c = (it.slot % 5) * 2;
                addBrick(mkBrick(g.nextId++, c, r, 2, 2, it.def.good ? 'good' : 'bad', 1, { label: it.def.label, num: it.def.num, den: it.def.den }));
            }
        }
        function newRound() {
            const diff = Math.min(1, (g.level - 1) / 12);
            g.rule = pickRule(rng, band);
            const nGood = ri(rng, 5, 6 + Math.round(diff * 2)), nBad = ri(rng, 6, 8 + Math.round(diff * 2));
            const { good, bad } = buildNumberBricks(rng, band, g.rule, g.comma, nGood, nBad);
            layoutNumbers(good.concat(bad), 3);
            ev({ t: 'round', level: g.level });
        }
        function newSum() {
            g.subLevel = Math.min(2, Math.floor(g.right / 6));
            let q = null;
            for (let i = 0; i < 40; i++) {
                q = makeSum(rng, band, g.subLevel);
                if (!g.usedSums.has(q.expr) || i === 39) break;
            }
            g.usedSums.add(q.expr);
            const count = band === 'b56' ? 6 : band === 'b78' ? 7 : 8;
            const opts2 = sumOptions(rng, q.answer, count);
            q.options = opts2;
            g.question = q;
            layoutNumbers(opts2.map(v => ({ good: v === q.answer, label: String(v), num: v, den: 1 })), 3);
            g.asked++;
            ev({ t: 'sum' });
        }
        function buildLevel() {
            g.hitsSinceServe = 0;
            g.capsules = []; g.shots = [];
            if (mode === 'multiples') newRound();
            else if (mode === 'sum') newSum();
            else if (mode === 'challenge') loadRows(genLevel(rng, Math.min(1, 0.2 + 0.06 * (g.level - 1))));
            else loadRows(classicRows(g.level, rng));
        }

        // ---- balls ----
        const speedNow = () => {
            const lvl = 1 + 0.045 * Math.min(g.level - 1, 14);
            const rally = 1 + Math.min(0.18, g.hitsSinceServe * 0.003);
            return Math.min(MAX_SPEED * 1.3, baseSpeed * (AGE_SCALE[band] || 1) * lvl * rally * (g.timers.slow > 0 ? 0.65 : 1));
        };
        const paddleCenter = () => g.paddle.x + g.paddle.w / 2;
        function serve() {
            g.balls = [{ x: paddleCenter(), y: PADDLE_Y - BALL_R - 0.5, vx: 0, vy: 0, stuck: true, off: 0, dead: false }];
            g.phase = 'ready'; g.hitsSinceServe = 0;
            g.combo = 0;
        }
        function launchBall(b) {
            const a = (rng() - 0.5) * 0.5 + g.paddle.dir * 0.2, sp = speedNow();
            b.stuck = false; b.vx = Math.sin(a) * sp; b.vy = -Math.cos(a) * sp;
        }
        function fixAngle(b, sp) {
            const min = MIN_VY * sp;
            if (Math.abs(b.vy) < min) {
                b.vy = (b.vy < 0 || b.vy === 0 ? -1 : 1) * min;
                const vx = Math.sqrt(Math.max(0, sp * sp - min * min));
                b.vx = (b.vx < 0 ? -1 : 1) * vx;
            }
        }
        function loseLife(reasonBall) {
            ev({ t: 'lost' });
            g.timers.wide = g.timers.slow = g.timers.catch = g.timers.laser = 0;
            g.capsules = []; g.shots = [];
            if (mode === 'challenge') {
                g.timeLeft = Math.max(0, g.timeLeft - BALL_LOST_COST);
                if (g.timeLeft <= 0) return finish('time');
                return serve();
            }
            g.lives -= 1;
            ev({ t: 'life', lives: g.lives, why: reasonBall ? 'ball' : 'mistakes' });
            if (g.lives <= 0) return finish('lives');
            serve();
        }
        function finish(reason) {
            g.phase = 'over'; g.over = true; g.reason = reason;
            ev({ t: 'over', reason });
        }

        // ---- damage ----
        function maybeDrop(b) {
            if (mode !== 'classic' && mode !== 'challenge') return;
            g.sincePity++;
            if (rng() < DROP_P || g.sincePity >= PITY) {
                g.sincePity = 0;
                const total = CAPSULES.reduce((s, k) => s + CAPSULE_WEIGHT[k], 0);
                let x = rng() * total, kind = CAPSULES[0];
                for (const k of CAPSULES) { x -= CAPSULE_WEIGHT[k]; if (x < 0) { kind = k; break; } }
                spawnCapsule(kind, b.x + b.w / 2, b.y + b.h / 2);
            }
        }
        function spawnCapsule(kind, x, y) {
            if (!CAPSULES.includes(kind)) return null;
            const c = { kind, x: clamp(x, 20, W - 20), y: y === undefined ? TOP : y, w: 34, h: 16 };
            g.capsules.push(c);
            return c;
        }
        function addScore(n) { g.score = Math.max(0, g.score + n); }
        function hitBrick(b, laser) {
            if (b.dead) return;
            b.hits++;
            if (b.type === 'steel') { if (!laser) ev({ t: 'steel', x: b.x + b.w / 2, y: b.y + b.h / 2 }); return; }
            const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
            if (b.type === 'brick') {
                if (!laser) g.hitsSinceServe++;
                b.hp -= 1;
                g.combo++; g.bestCombo = Math.max(g.bestCombo, g.combo);
                if (b.hp > 0) { addScore(2); ev({ t: 'dent', x: cx, y: cy, hp: b.hp }); return; }
                addScore(10 * b.maxHp * multiplier());
                g.broken++;
                removeBrick(b);
                ev({ t: 'brick', x: cx, y: cy, maxHp: b.maxHp, combo: g.combo });
                maybeDrop(b);
                checkClear();
                return;
            }
            if (b.type === 'good') {
                g.combo++; g.streak++; g.right++; g.bestStreak = Math.max(g.bestStreak, g.streak); g.bestCombo = Math.max(g.bestCombo, g.combo);
                addScore(20 * multiplier());
                g.broken++;
                removeBrick(b);
                ev({ t: 'good', x: cx, y: cy, streak: g.streak });
                if (mode === 'sum') {
                    ev({ t: 'clear', x: cx, y: cy, silent: true });
                    if (g.right % 10 === 0) { g.level++; }
                    clearCells(); buildLevel();
                    return;
                }
                checkClear();
                return;
            }
            // wrong brick
            g.combo = 0; g.streak = 0; g.mistakes++; g.strikes++;
            addScore(-WRONG_PENALTY);
            ev({ t: 'bad', x: cx, y: cy, answer: mode === 'sum' && g.question ? g.question.answer : null });
            if (mode === 'sum' || mode === 'multiples') {
                if (strict && g.strikes % 3 === 0 && g.phase === 'playing') {
                    g.lives -= 1; ev({ t: 'life', lives: g.lives, why: 'mistakes' });
                    if (g.lives <= 0) finish('lives');
                }
            }
        }
        function checkClear() {
            if (g.left > 0 || g.phase === 'over') return;
            g.levelBonus = ROUND_CLEAR_BONUS + (g.lives === Infinity ? 0 : LIFE_BONUS * g.lives);
            addScore(g.levelBonus);
            ev({ t: 'clear', level: g.level, bonus: g.levelBonus });
            if (autoAdvance) { g.level++; clearCells(); buildLevel(); return; }
            g.phase = 'levelclear';
        }
        function advance() {
            if (g.phase !== 'levelclear') return false;
            g.level++;
            buildLevel();
            serve();
            return true;
        }

        // ---- capsules ----
        function applyCapsule(kind) {
            ev({ t: 'capsule', kind });
            if (kind === 'life') { if (g.lives < MAX_LIVES) { g.lives++; ev({ t: 'life', lives: g.lives, why: 'capsule' }); } else addScore(100); return; }
            if (kind === 'multi') {
                const moving = g.balls.filter(b => !b.dead);
                for (const b of moving) {
                    if (g.balls.length >= MAX_BALLS) break;
                    const sp = speedNow(), base = b.stuck ? { vx: 0, vy: -sp } : b;
                    const a0 = Math.atan2(base.vx, -base.vy);
                    for (const d of [-0.4, 0.4]) {
                        if (g.balls.length >= MAX_BALLS) break;
                        g.balls.push({ x: b.x, y: b.y, vx: Math.sin(a0 + d) * sp, vy: -Math.cos(a0 + d) * sp, stuck: false, off: 0, dead: false });
                    }
                }
                return;
            }
            g.timers[kind] = TIMERS[kind];
        }
        function releaseStuck() {
            let any = false;
            for (const b of g.balls) if (b.stuck) { launchBall(b); any = true; }
            return any;
        }

        // ---- ball physics ----
        function collideBricks(b) {
            const c0 = Math.floor((b.x - BALL_R - LEFT) / CELL_W), c1 = Math.floor((b.x + BALL_R - LEFT) / CELL_W);
            const r0 = Math.floor((b.y - BALL_R - TOP) / CELL_H), r1 = Math.floor((b.y + BALL_R - TOP) / CELL_H);
            let best = null, bestD = Infinity;
            for (let r = Math.max(0, r0); r <= Math.min(ROWS_MAX - 1, r1); r++) {
                for (let c = Math.max(0, c0); c <= Math.min(COLS - 1, c1); c++) {
                    const br = cells[cellIdx(c, r)];
                    if (!br || br.dead) continue;
                    const dx = b.x - clamp(b.x, br.x, br.x + br.w), dy = b.y - clamp(b.y, br.y, br.y + br.h), d2 = dx * dx + dy * dy;
                    if (d2 < BALL_R * BALL_R && d2 < bestD) { best = br; bestD = d2; }
                }
            }
            if (!best) return false;
            const cx = clamp(b.x, best.x, best.x + best.w), cy = clamp(b.y, best.y, best.y + best.h);
            let nx, ny;
            if (bestD === 0) {
                const m = Math.min(b.x - best.x, best.x + best.w - b.x, b.y - best.y, best.y + best.h - b.y);
                if (m === b.y - best.y) { nx = 0; ny = -1; b.y = best.y - BALL_R - 0.01; }
                else if (m === best.y + best.h - b.y) { nx = 0; ny = 1; b.y = best.y + best.h + BALL_R + 0.01; }
                else if (m === b.x - best.x) { nx = -1; ny = 0; b.x = best.x - BALL_R - 0.01; }
                else { nx = 1; ny = 0; b.x = best.x + best.w + BALL_R + 0.01; }
            } else {
                const d = Math.sqrt(bestD); nx = (b.x - cx) / d; ny = (b.y - cy) / d;
                b.x = cx + nx * (BALL_R + 0.01); b.y = cy + ny * (BALL_R + 0.01);
            }
            const dot = b.vx * nx + b.vy * ny;
            if (dot < 0) { b.vx -= 2 * dot * nx; b.vy -= 2 * dot * ny; }
            fixAngle(b, Math.hypot(b.vx, b.vy) || 1);
            hitBrick(best, false);
            return true;
        }
        function stepBall(b, dt) {
            const sp = speedNow(), m = Math.hypot(b.vx, b.vy) || 1;
            b.vx *= sp / m; b.vy *= sp / m;
            const n = Math.max(1, Math.ceil((sp * dt) / MAX_SUB)), h = dt / n;
            for (let i = 0; i < n && !b.dead && g.phase === 'playing'; i++) {
                b.x += b.vx * h; b.y += b.vy * h;
                if (b.x < BALL_R) { b.x = BALL_R; b.vx = Math.abs(b.vx); ev({ t: 'wall' }); fixAngle(b, sp); }
                else if (b.x > W - BALL_R) { b.x = W - BALL_R; b.vx = -Math.abs(b.vx); ev({ t: 'wall' }); fixAngle(b, sp); }
                if (b.y < BALL_R) { b.y = BALL_R; b.vy = Math.abs(b.vy); ev({ t: 'wall' }); fixAngle(b, sp); }
                const p = g.paddle;
                if (b.vy > 0 && b.y + BALL_R >= PADDLE_Y && b.y <= PADDLE_Y + PADDLE_H && b.x >= p.x - BALL_R && b.x <= p.x + p.w + BALL_R) {
                    const t = clamp((b.x - (p.x + p.w / 2)) / (p.w / 2 + BALL_R), -1, 1), a = t * 1.05;
                    b.y = PADDLE_Y - BALL_R - 0.01;
                    g.combo = 0;
                    if (g.timers.catch > 0) { b.stuck = true; b.vx = 0; b.vy = 0; b.off = clamp(b.x - paddleCenter(), -p.w / 2, p.w / 2); ev({ t: 'catch' }); return; }
                    b.vx = Math.sin(a) * sp; b.vy = -Math.cos(a) * sp;
                    ev({ t: 'paddle' });
                }
                collideBricks(b);
                if (b.y - BALL_R > H) { b.dead = true; }
            }
        }

        // ---- the fixed step ----
        function step(dt) {
            const p = g.paddle;
            const wantW = g.timers.wide > 0 ? WIDE_W : PADDLE_W;
            if (p.w !== wantW) { const c = p.x + p.w / 2; p.w = p.w < wantW ? Math.min(wantW, p.w + 360 * dt) : Math.max(wantW, p.w - 360 * dt); p.x = c - p.w / 2; }
            if (p.dir !== 0) { p.x += p.dir * PADDLE_SPEED * dt; p.target = null; }
            else if (p.target !== null) { const goal = p.target - p.w / 2, d = goal - p.x, mx = DRAG_SPEED * dt; p.x += Math.abs(d) <= mx ? d : Math.sign(d) * mx; }
            p.x = clamp(p.x, 0, W - p.w);
            for (const b of g.balls) if (b.stuck) { b.off = clamp(b.off, -p.w / 2 + 6, p.w / 2 - 6); b.x = paddleCenter() + b.off; b.y = PADDLE_Y - BALL_R - 0.5; }
            if (g.phase !== 'playing') return;
            g.elapsed += dt;
            if (g.laserCd > 0) g.laserCd -= dt;
            for (const k of Object.keys(g.timers)) if (g.timers[k] > 0) { g.timers[k] = Math.max(0, g.timers[k] - dt); if (k === 'catch' && g.timers.catch === 0) releaseStuck(); }
            if (mode === 'challenge' && g.started) {
                g.timeLeft -= dt;
                if (g.timeLeft <= 0) { g.timeLeft = 0; return finish('time'); }
            }
            // capsules
            for (const c of g.capsules) {
                c.y += 130 * dt;
                if (c.y + c.h / 2 >= PADDLE_Y && c.y - c.h / 2 <= PADDLE_Y + PADDLE_H && c.x + c.w / 2 >= p.x && c.x - c.w / 2 <= p.x + p.w) { c.taken = true; applyCapsule(c.kind); }
                else if (c.y > H + 20) c.taken = true;
            }
            g.capsules = g.capsules.filter(c => !c.taken);
            // laser shots
            for (const s of g.shots) {
                s.y -= 640 * dt;
                if (s.y < TOP - 40) { s.dead = true; continue; }
                const c = Math.floor((s.x - LEFT) / CELL_W), r = Math.floor((s.y - TOP) / CELL_H);
                const br = c >= 0 && c < COLS && r >= 0 && r < ROWS_MAX ? cells[cellIdx(c, r)] : null;
                if (br && !br.dead) { s.dead = true; hitBrick(br, true); }
            }
            g.shots = g.shots.filter(s => !s.dead);
            // balls
            for (const b of g.balls) if (!b.stuck && !b.dead && g.phase === 'playing') stepBall(b, dt);
            if (g.phase !== 'playing') return;
            g.balls = g.balls.filter(b => !b.dead);
            if (g.balls.length === 0) loseLife(true);
        }

        function update(seconds) {
            if (g.paused || g.phase === 'over') return;
            acc += Math.min(Math.max(seconds, 0), MAX_FRAME);
            while (acc >= STEP) { step(STEP); acc -= STEP; if (g.phase === 'over') { acc = 0; break; } }
        }
        function launch() {
            if (g.paused || g.phase === 'over') return false;
            if (g.phase === 'ready') {
                g.phase = 'playing'; g.started = true;
                for (const b of g.balls) if (b.stuck) launchBall(b);
                ev({ t: 'launch' });
                return true;
            }
            if (g.phase !== 'playing') return false;
            if (releaseStuck()) { ev({ t: 'launch' }); return true; }
            if (g.timers.laser > 0 && g.laserCd <= 0) {
                const p = g.paddle;
                g.shots.push({ x: p.x + 6, y: PADDLE_Y - 4 }, { x: p.x + p.w - 6, y: PADDLE_Y - 4 });
                g.laserCd = 0.35; ev({ t: 'laser' });
                return true;
            }
            return false;
        }

        // ---- start ----
        buildLevel(); serve();

        Object.assign(g, {
            update, step, launch, advance, spawnCapsule, speedNow, serve,
            setDir(d) { g.paddle.dir = d < 0 ? -1 : d > 0 ? 1 : 0; },
            dragTo(cx) { g.paddle.target = clamp(cx, 0, W); g.paddle.dir = 0; },
            dragBy(dx) { const base = g.paddle.target !== null ? g.paddle.target : paddleCenter(); g.paddle.target = clamp(base + dx, 0, W); g.paddle.dir = 0; },
            pause() { g.paused = true; },
            resume() { g.paused = false; },
            drain() { const e = g.events; g.events = []; return e; },
            snapshot() {
                return { mode, band, score: g.score, level: g.level, lives: g.lives, phase: g.phase, reason: g.reason, left: g.left, combo: g.combo, streak: g.streak, bestStreak: g.bestStreak,
                    right: g.right, broken: g.broken, mistakes: g.mistakes, asked: g.asked, timeLeft: g.timeLeft, elapsed: g.elapsed, balls: g.balls.length };
            },
            /** Replaces the board with classic rows (tests and level previews). */
            _loadRows: loadRows
        });
        return g;
    }

    return {
        W, H, COLS, CELL_W, CELL_H, LEFT, TOP, PADDLE_Y, PADDLE_H, PADDLE_W, WIDE_W, BALL_R, STEP, BASE_SPEED, MAX_SPEED, MIN_VY,
        BANDS, MODES, LEVELS, CAPSULES, TIMERS, CHALLENGE_SECONDS, START_LIVES,
        createGame, genLevel, classicRows, isClearable, floodClearable, countBreakable, matches, pickRule, poolFor, buildNumberBricks, makeSum, sumOptions,
        fracForms, intForms, sup
    };
}));
