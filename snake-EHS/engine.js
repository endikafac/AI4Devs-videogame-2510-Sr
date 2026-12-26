/**
 * SnakeEngine - pure logic of Snake (no DOM, no clock, no globals except the UMD export).
 * Three modes on one board: classic (apples, obstacles per level, power-ups), calc (eat the numbered apple that answers the question)
 * and words (eat the letters of a word in order). Three variants: levels (obstacles, a finish line), endless and timed (60 s of game time).
 * Every random decision goes through one seeded rng, so a seed plus the same inputs reproduce a game exactly. Time is counted in
 * game milliseconds (the sum of the tick lengths), never read from a clock.
 *
 * State `g` is a plain object (only `_rng` is a function). Use: create(opts), turn(g, dir), start(g), step(g) -> events, tickMs(g).
 * The calc answers are never trusted: `solve(spec)` recomputes the result of a question from its spec, independent of the generator.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(require('../platform/kit/random.js'), require('./data.js'));
    else root.SnakeEngine = factory(root.Random, root.SnakeData);
}(typeof self !== 'undefined' ? self : this, function (Rnd, DATA) {
    'use strict';

    const DIRS = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
    const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
    const MODES = ['classic', 'calc', 'words'];
    const VARIANTS = ['levels', 'endless', 'timed'];
    const POWERS = ['slow', 'bonus', 'shrink', 'shield'];
    const MAX_LEVEL = 8, TIMED_MS = 60000, POWER_TTL = 70, EFFECT_TICKS = 40, SHIELD_TICKS = 120, MIN_LEN = 3, QUEUE_MAX = 3;
    const CFG = {
        classic: { cols: 16, lives: 3, perLevel: 5, baseMs: 200, minMs: 85, stepMs: 3, obstacles: 3, obstacleMax: 24 },
        calc: { cols: 12, lives: 3, perLevel: 5, baseMs: 260, minMs: 140, stepMs: 4, obstacles: 2, obstacleMax: 8 },
        words: { cols: 12, lives: 4, perLevel: 2, baseMs: 260, minMs: 150, stepMs: 5, obstacles: 2, obstacleMax: 8 },
    };
    const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

    const ri = (rng, lo, hi) => Rnd.randInt(lo, hi, rng);
    const pick = (rng, list) => Rnd.pick(list, rng);

    // ---------------- calc questions ----------------

    /** Value of a question spec, recomputed from its parts. Returns NaN when the spec is not valid. */
    function solve(s) {
        if (!s) return NaN;
        switch (s.op) {
            case '+': return s.a + s.b;
            case '-': return s.a - s.b;
            case 'x': return s.a * s.b;
            case '/': return s.b !== 0 && s.a % s.b === 0 ? s.a / s.b : NaN;
            case '%': return (s.p * s.of) % 100 === 0 ? (s.p * s.of) / 100 : NaN;
            case 'mix': return s.a + s.b * s.c;
            default: return NaN;
        }
    }
    function textOf(s) {
        switch (s.op) {
            case '+': return `${s.a} + ${s.b}`;
            case '-': return `${s.a} \u2212 ${s.b}`;
            case 'x': return `${s.a} \u00d7 ${s.b}`;
            case '/': return `${s.a} \u00f7 ${s.b}`;
            case '%': return `${s.p}% \u00d7 ${s.of}`;
            default: return `${s.a} + ${s.b} \u00d7 ${s.c}`;
        }
    }
    const G = {
        addS: (r, m) => { const a = ri(r, 1, m - 1), b = ri(r, 1, m - a); return { op: '+', a, b }; },
        subS: (r, m) => { const a = ri(r, 2, m), b = ri(r, 1, a); return { op: '-', a, b }; },
        addC: (r, m) => { const a = ri(r, 10, m - 10), b = ri(r, 10, m - a); return { op: '+', a, b }; },
        subC: (r, m) => { const a = ri(r, 20, m), b = ri(r, 10, a); return { op: '-', a, b }; },
        mul2510: r => { const a = ri(r, 1, 10), b = pick(r, [2, 5, 10]); return r() < 0.5 ? { op: 'x', a, b } : { op: 'x', a: b, b: a }; },
        mulT: (r, ma, mb) => ({ op: 'x', a: ri(r, 2, ma), b: ri(r, 2, mb) }),
        div: (r, mq, md) => { const b = ri(r, 2, md), q = ri(r, 2, mq); return { op: '/', a: b * q, b }; },
        mulBig: (r, loA, hiA, loB, hiB) => ({ op: 'x', a: ri(r, loA, hiA), b: ri(r, loB, hiB) }),
        add3: r => { const a = ri(r, 100, 800), b = ri(r, 100, 999 - a); return { op: '+', a, b }; },
        sub3: r => { const a = ri(r, 300, 999), b = ri(r, 100, a - 50); return { op: '-', a, b }; },
        pct: r => ({ op: '%', p: pick(r, [10, 20, 25, 50]), of: ri(r, 1, 10) * 20 }),
        mix: r => ({ op: 'mix', a: ri(r, 1, 20), b: ri(r, 2, 9), c: ri(r, 2, 9) }),
    };
    // band index -> three sub levels -> list of generators (a function of the rng)
    const TYPES = [
        [[r => G.addS(r, 5), r => G.subS(r, 5)], [r => G.addS(r, 10), r => G.subS(r, 10)], [r => G.addS(r, 10), r => G.subS(r, 10)]],
        [[r => G.addS(r, 20), r => G.subS(r, 20)], [r => G.mul2510(r), r => G.addS(r, 20)], [r => G.addC(r, 50), r => G.subC(r, 50), r => G.mul2510(r)]],
        [[r => G.addC(r, 100), r => G.subC(r, 100)], [r => G.mulT(r, 10, 10), r => G.div(r, 10, 10)], [r => G.mulBig(r, 11, 30, 2, 5), r => G.div(r, 12, 12), r => G.addC(r, 100)]],
        [[r => G.mulT(r, 12, 12), r => G.div(r, 12, 12)], [r => G.mulBig(r, 11, 99, 2, 9), r => G.add3(r), r => G.sub3(r)], [r => G.pct(r), r => G.mix(r), r => G.mulBig(r, 11, 99, 2, 9)]],
        [[r => G.mulBig(r, 11, 99, 2, 9), r => G.add3(r), r => G.sub3(r)], [r => G.pct(r), r => G.mix(r), r => G.div(r, 20, 12)], [r => G.mulBig(r, 12, 25, 11, 25), r => G.pct(r), r => G.mix(r)]],
        [[r => G.mulBig(r, 12, 25, 11, 25), r => G.add3(r), r => G.sub3(r)], [r => G.pct(r), r => G.mix(r), r => G.div(r, 20, 15)], [r => G.mulBig(r, 12, 40, 12, 25), r => G.pct(r), r => G.mix(r), r => G.div(r, 25, 20)]],
    ];

    /** Question for a band id ('b56' ... 'adult') and a sub level 1 to 3: { spec, text, answer }. */
    function makeQuestion(band, sub, rng) {
        const bi = Math.max(0, DATA.BANDS.indexOf(band));
        const list = TYPES[bi][Math.min(3, Math.max(1, sub)) - 1];
        const spec = pick(rng, list)(rng);
        return { spec, text: textOf(spec), answer: solve(spec) };
    }
    /** `count` distinct, plausible, non negative wrong answers for `answer`. */
    function distractors(answer, count, rng) {
        const near = [1, -1, 2, -2, 10, -10, 5, -5, 3, -3];
        const out = [], seen = new Set([answer]);
        const add = v => { if (Number.isInteger(v) && v >= 0 && !seen.has(v) && out.length < count) { seen.add(v); out.push(v); } };
        Rnd.shuffled(near, rng).forEach(d => add(answer + d));
        for (let k = 1; out.length < count; k++) add(answer + k * 7 + ri(rng, 0, 3));
        return out;
    }

    // ---------------- helpers on the board ----------------

    const cellKey = (g, x, y) => y * g.cols + x;
    function occupied(g) {
        const set = new Set();
        g.snake.forEach(s => set.add(cellKey(g, s.x, s.y)));
        g.obstacles.forEach(o => set.add(cellKey(g, o.x, o.y)));
        g.items.forEach(i => set.add(cellKey(g, i.x, i.y)));
        return set;
    }
    /** Every empty cell of the board, in reading order. */
    function freeCells(g) {
        const occ = occupied(g), out = [];
        for (let y = 0; y < g.rows; y++) for (let x = 0; x < g.cols; x++) if (!occ.has(cellKey(g, x, y))) out.push({ x, y });
        return out;
    }
    /** Cells that the snake needs when it starts (the middle rows, up to a bit more than half way): no obstacle goes there. */
    function inSpawnZone(g, x, y) { const mid = Math.floor(g.rows / 2); return Math.abs(y - mid) <= 1 && x <= Math.floor(g.cols / 2) + 3; }
    const itemAt = (g, x, y) => g.items.find(i => i.x === x && i.y === y) || null;
    const mult = g => (g.effects.bonus > 0 ? 2 : 1);

    function placeItem(g, props) {
        const free = freeCells(g);
        if (!free.length) return null;
        const c = pick(g._rng, free);
        const item = Object.assign({ x: c.x, y: c.y }, props);
        g.items.push(item);
        return item;
    }

    function placeObstacles(g) {
        g.obstacles = [];
        if (g.variant !== 'levels') return;
        const cfg = CFG[g.mode];
        const n = Math.min(cfg.obstacleMax, cfg.obstacles * (g.level - 1));
        const cand = [];
        for (let y = 1; y < g.rows - 1; y++) for (let x = 1; x < g.cols - 1; x++) if (!inSpawnZone(g, x, y)) cand.push({ x, y });
        for (const c of Rnd.shuffled(cand, g._rng)) {
            if (g.obstacles.length >= n) break;
            // never touching another rock (not even by a corner): a single rock cannot close a pocket
            if (g.obstacles.some(o => Math.abs(o.x - c.x) <= 1 && Math.abs(o.y - c.y) <= 1)) continue;
            g.obstacles.push(c);
        }
    }

    function spawnSnake(g, len) {
        const cap = Math.max(MIN_LEN, Math.floor(g.cols / 2) - 1);
        const n = Math.min(Math.max(MIN_LEN, len), cap);
        const y = Math.floor(g.rows / 2), hx = Math.max(n - 1, 3);
        g.snake = [];
        for (let i = 0; i < n; i++) g.snake.push({ x: hx - i, y });
        g.dir = 'right'; g.queue = [];
    }
    /** Items that sit on a cell the snake now covers are put somewhere else. */
    function relocateItems(g) {
        const body = new Set(g.snake.map(s => cellKey(g, s.x, s.y)));
        const stuck = g.items.filter(i => body.has(cellKey(g, i.x, i.y)));
        if (!stuck.length) return;
        g.items = g.items.filter(i => !stuck.includes(i));
        stuck.forEach(i => { const f = freeCells(g); if (f.length) { const c = pick(g._rng, f); i.x = c.x; i.y = c.y; g.items.push(i); } });
    }

    // ---------------- questions and words ----------------

    const subOf = g => Math.min(3, 1 + Math.floor((g.variant === 'levels' ? g.level - 1 : g.total) / (g.variant === 'levels' ? 3 : 6)));
    const clueLangOf = (wordLang, uiLang) => (uiLang !== wordLang ? uiLang : wordLang === 'es' ? 'en' : 'es');

    function newQuestion(g) {
        g.question = makeQuestion(g.band, subOf(g), g._rng);
        g.items = g.items.filter(i => i.kind === 'power');
        const opts = Rnd.shuffled([g.question.answer].concat(distractors(g.question.answer, 3, g._rng)), g._rng);
        opts.forEach(v => placeItem(g, { kind: 'num', label: String(v), value: v, ok: v === g.question.answer }));
    }
    function newWord(g) {
        const sub = subOf(g), maxLen = sub === 1 ? 4 : sub === 2 ? 6 : 8;
        let pool = DATA.WORDS.filter(w => !g._used.has(w.en) && DATA.spell(w[g.wordLang]).length <= maxLen);
        if (!pool.length) { g._used = new Set(); pool = DATA.WORDS.filter(w => DATA.spell(w[g.wordLang]).length <= maxLen); }
        const w = pick(g._rng, pool);
        g._used.add(w.en);
        const cl = clueLangOf(g.wordLang, g.uiLang);
        g.word = { spell: DATA.spell(w[g.wordLang]), shown: w[g.wordLang], clue: w[cl], clueLang: cl, pos: 0 };
        placeLetters(g);
    }
    function placeLetters(g) {
        g.items = g.items.filter(i => i.kind === 'power');
        const target = g.word.spell[g.word.pos];
        const letters = Rnd.shuffled(ALPHABET.split('').filter(c => c !== target), g._rng).slice(0, subOf(g) + 1);
        Rnd.shuffled([target].concat(letters), g._rng).forEach(ch => placeItem(g, { kind: 'letter', label: ch, ch, ok: ch === target }));
    }
    function spawnFood(g) {
        if (g.mode === 'classic') { if (!g.items.some(i => i.kind === 'apple')) placeItem(g, { kind: 'apple' }); }
        else if (g.mode === 'calc') newQuestion(g);
        else if (g.word) placeLetters(g);
        else newWord(g);
    }

    // ---------------- public API ----------------

    /**
     * New game. opts: seed, mode, variant, walls (default true), band (calc), wordLang and uiLang (words).
     * The game starts `ready`: the first turn or start() makes it `playing`.
     */
    function create(opts) {
        const o = opts || {};
        const mode = MODES.includes(o.mode) ? o.mode : 'classic', variant = VARIANTS.includes(o.variant) ? o.variant : 'levels';
        const cfg = CFG[mode];
        const seed = Number.isFinite(Number(o.seed)) ? Number(o.seed) >>> 0 : 1;
        const uiLang = DATA.LANGS.includes(o.uiLang) ? o.uiLang : 'es';
        const g = {
            mode, variant, walls: o.walls !== false, band: DATA.BANDS.includes(o.band) ? o.band : 'b78', seed,
            uiLang, wordLang: DATA.LANGS.includes(o.wordLang) ? o.wordLang : (uiLang === 'en' ? 'es' : 'en'),
            cols: cfg.cols, rows: cfg.cols, status: 'ready', dir: 'right', queue: [], snake: [], grow: 0, items: [], obstacles: [],
            score: 0, lives: cfg.lives, maxLives: cfg.lives, level: 1, eaten: 0, total: 0, answered: 0, wrong: 0, streak: 0, bestStreak: 0, words: 0,
            ticks: 0, elapsedMs: 0, maxLen: MIN_LEN, effects: { slow: 0, bonus: 0, shield: 0 }, question: null, word: null, reason: null,
            _rng: Rnd.seeded(seed), _used: new Set(),
        };
        spawnSnake(g, MIN_LEN);
        placeObstacles(g);
        spawnFood(g);
        return g;
    }

    /** Length of the current tick in game milliseconds: faster with every point, slower under the slow power-up. */
    function tickMs(g) {
        const cfg = CFG[g.mode];
        const base = Math.max(cfg.minMs, cfg.baseMs - cfg.stepMs * g.total);
        return Math.round(g.effects.slow > 0 ? base * 1.5 : base);
    }

    /** Makes a ready game playing (a tap on the board). */
    function start(g) { if (g.status === 'ready') g.status = 'playing'; return g.status === 'playing'; }

    /** Queues a turn. No instant reversal, no repeat of the same direction. Returns true when it was accepted. */
    function turn(g, dir) {
        if (!DIRS[dir] || (g.status !== 'ready' && g.status !== 'playing')) return false;
        const last = g.queue.length ? g.queue[g.queue.length - 1] : g.dir;
        if (g.status === 'ready') {
            if (dir === OPP[g.dir]) return false; // the body is behind the head
            g.dir = dir; g.status = 'playing';
            return true;
        }
        if (dir === last || dir === OPP[last] || g.queue.length >= QUEUE_MAX) return false;
        g.queue.push(dir);
        return true;
    }

    function respawn(g, ev) {
        spawnSnake(g, Math.ceil(g.snake.length / 2));
        relocateItems(g);
        g.effects.shield = 0;
        g.status = 'ready';
        if (ev) ev.push({ type: 'respawn' });
    }
    function over(g, ev, reason) { g.status = 'over'; g.reason = reason; ev.push({ type: 'over', reason }); }
    function shrink(g, n) { const k = Math.max(0, Math.min(n, g.snake.length - MIN_LEN)); g.snake.length -= k; return k; }

    function loseLife(g, ev, why) {
        g.lives--; g.streak = 0;
        ev.push({ type: 'crash', why });
        if (g.lives <= 0) over(g, ev, 'lives'); else respawn(g, ev);
    }
    function levelUp(g, ev) {
        g.eaten = 0; g.level++;
        if (g.variant !== 'levels') { ev.push({ type: 'level', level: g.level }); return; }
        if (g.level > MAX_LEVEL) { g.level = MAX_LEVEL; g.status = 'won'; g.reason = 'won'; ev.push({ type: 'won' }); return; }
        g.items = []; g.question = null; g.word = null;
        placeObstacles(g);
        respawn(g, null);
        spawnFood(g);
        ev.push({ type: 'level', level: g.level });
    }
    function progress(g, ev) {
        g.eaten++;
        if (g.eaten >= CFG[g.mode].perLevel) levelUp(g, ev);
    }
    function addStreak(g) { g.streak++; if (g.streak > g.bestStreak) g.bestStreak = g.streak; }

    function eat(g, item, ev) {
        g.items = g.items.filter(i => i !== item);
        if (item.kind === 'power') { applyPower(g, item.power, ev); return; }
        if (item.kind === 'apple') {
            g.grow++; g.total++; g.answered++; addStreak(g); g.score += 10 * mult(g);
            ev.push({ type: 'eat', kind: 'apple' });
            maybePower(g);
            if (!spawnApple(g, ev)) return;
            progress(g, ev);
            return;
        }
        g.answered++;
        if (!item.ok) { wrongItem(g, item, ev); return; }
        g.grow++; g.total++; addStreak(g);
        if (item.kind === 'num') {
            g.score += 10 * mult(g) + Math.min(g.streak, 5) * 2;
            ev.push({ type: 'right', answer: g.question.answer });
            newQuestion(g);
            progress(g, ev);
            return;
        }
        // a right letter
        g.score += 5 * mult(g);
        g.word.pos++;
        ev.push({ type: 'letter', ch: item.ch });
        if (g.word.pos >= g.word.spell.length) {
            g.words++; g.score += 10 * g.word.spell.length * mult(g);
            ev.push({ type: 'word', word: g.word.shown });
            g.word = null; spawnFood(g);
            progress(g, ev);
        } else placeLetters(g);
    }
    function wrongItem(g, item, ev) {
        g.wrong++; g.streak = 0; g.lives--;
        const cut = shrink(g, item.kind === 'num' ? 2 : 1);
        ev.push({ type: 'wrong', kind: item.kind, expected: item.kind === 'num' ? g.question.answer : g.word.spell[g.word.pos], cut });
        if (g.lives <= 0) over(g, ev, 'lives');
    }
    function spawnApple(g, ev) {
        if (g.items.some(i => i.kind === 'apple')) return true;
        if (placeItem(g, { kind: 'apple' })) return true;
        g.status = 'won'; g.reason = 'full'; ev.push({ type: 'won' });
        return false;
    }
    function maybePower(g) {
        if (g.mode !== 'classic' || g.items.some(i => i.kind === 'power') || g._rng() >= 0.3) return;
        placeItem(g, { kind: 'power', power: pick(g._rng, POWERS), ttl: POWER_TTL });
    }
    function applyPower(g, kind, ev) {
        g.score += 5;
        if (kind === 'slow') g.effects.slow = EFFECT_TICKS;
        else if (kind === 'bonus') g.effects.bonus = EFFECT_TICKS;
        else if (kind === 'shield') g.effects.shield = SHIELD_TICKS;
        else shrink(g, 3);
        ev.push({ type: 'power', power: kind });
    }

    /** Advances one tick. Returns the list of events (crash, eat, right, wrong, level, won, over ...). Does nothing unless playing. */
    function step(g) {
        const ev = [];
        if (g.status !== 'playing') return ev;
        g.ticks++; g.elapsedMs += tickMs(g);
        if (g.queue.length) g.dir = g.queue.shift();
        const d = DIRS[g.dir], head = g.snake[0];
        let nx = head.x + d.x, ny = head.y + d.y, hit = null, hitIdx = -1;
        if (nx < 0 || ny < 0 || nx >= g.cols || ny >= g.rows) {
            if (g.walls) hit = 'wall';
            else { nx = (nx + g.cols) % g.cols; ny = (ny + g.rows) % g.rows; }
        }
        if (!hit) {
            if (g.obstacles.some(o => o.x === nx && o.y === ny)) hit = 'rock';
            else {
                // the tail leaves its cell on this tick, unless the snake is growing
                const last = g.grow > 0 ? g.snake.length : g.snake.length - 1;
                for (let i = 0; i < last; i++) if (g.snake[i].x === nx && g.snake[i].y === ny) { hit = 'self'; hitIdx = i; break; }
            }
        }
        let keepTail = false;
        if (hit) {
            if (g.effects.shield > 0) {
                g.effects.shield = 0; ev.push({ type: 'shield', why: hit });
                if (hit === 'wall') { nx = (nx + g.cols) % g.cols; ny = (ny + g.rows) % g.rows; }
                else if (hit === 'rock') g.obstacles = g.obstacles.filter(o => !(o.x === nx && o.y === ny));
                else { g.snake.length = Math.max(MIN_LEN - 1, hitIdx); keepTail = true; }
            } else { loseLife(g, ev, hit); return ev; }
        }
        g.snake.unshift({ x: nx, y: ny });
        if (!keepTail) { if (g.grow > 0) g.grow--; else g.snake.pop(); }
        if (g.snake.length > g.maxLen) g.maxLen = g.snake.length;
        const item = itemAt(g, nx, ny);
        if (item) eat(g, item, ev);
        if (g.status === 'playing') {
            ['slow', 'bonus', 'shield'].forEach(k => { if (g.effects[k] > 0) g.effects[k]--; });
            g.items.forEach(i => { if (i.kind === 'power') i.ttl--; });
            g.items = g.items.filter(i => i.kind !== 'power' || i.ttl > 0);
            if (g.variant === 'timed' && g.elapsedMs >= TIMED_MS) over(g, ev, 'time');
        }
        return ev;
    }

    /** Game milliseconds left in a timed game (null for the other variants). */
    function timeLeft(g) { return g.variant === 'timed' ? Math.max(0, TIMED_MS - g.elapsedMs) : null; }

    /** What the platform and the end screen need to know about a game. */
    function summary(g) {
        const apples = g.mode === 'classic';
        return {
            mode: g.mode, variant: g.variant, score: g.score, level: g.level, length: g.maxLen, right: g.total, wrong: g.wrong, words: g.words,
            attempts: apples ? g.total : g.answered, bestStreak: g.bestStreak, seconds: Math.round(g.elapsedMs / 1000), reason: g.reason, won: g.status === 'won',
        };
    }

    return { DIRS, OPP, MODES, VARIANTS, POWERS, CFG, MAX_LEVEL, TIMED_MS, MIN_LEN, create, turn, start, step, tickMs, freeCells, timeLeft, summary,
        solve, textOf, makeQuestion, distractors, clueLangOf, subOf, inSpawnZone };
}));
