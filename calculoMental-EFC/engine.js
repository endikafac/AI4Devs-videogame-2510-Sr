/**
 * CalculoMentalEngine - pure logic of the mental calculation game (no DOM, no globals except the UMD export).
 * Eight strategy topics (see data.js): friends of 10/100 (make10), doubles and halves, compensation, splitting numbers apart,
 * multiplying by 10/5/9/11/25, percentages, estimation and rounding, number sense. Integer arithmetic only.
 * Every random decision goes through a seeded rng (Random.seeded), so a seed reproduces a session. A session never repeats a
 * question: asked ones and lesson examples leave the pool until reset().
 *
 * The checker never reads the stored answer: `solve(q)` recomputes it from `q.spec` with `evaluate`, independent of the builders.
 *
 * Question: { id, band, sub, topic, strategy, kind: 'input' | 'choice' | 'line', ask, vars, expr, answer, options (choice),
 *   slips: [{ value, tag }], how: { strategy, vars: { ..., chain } }, spec, sig, level }
 * `chain` is language neutral text made only of numbers and signs ("27 + 20 = 47; 47 - 1 = 46"), so every language can reuse it.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(require('../platform/kit/random.js'));
    else root.CalculoMentalEngine = factory(root.Random);
}(typeof self !== 'undefined' ? self : this, function (Rnd) {
    'use strict';

    const MAX_SUB = 3;
    const STREAK_UP = 3, STREAK_DOWN = 2;
    const TRIES = 60;

    // ---- small helpers ----

    const ri = (rng, lo, hi) => Rnd.randInt(lo, hi, rng);
    const pick = (rng, list) => Rnd.pick(list, rng);
    /** Round half up to a multiple of `u`. */
    const roundTo = (n, u) => Math.floor(n / u + 0.5) * u;
    const floorTo = (n, u) => Math.floor(n / u) * u;
    const ceilTo = (n, u) => Math.ceil(n / u) * u;
    const digitsOf = n => String(n).split('').map(Number);
    /** Non-zero place values of n, biggest first: 347 -> [300, 40, 7]. */
    function placeParts(n) {
        const s = String(n), out = [];
        for (let i = 0; i < s.length; i++) if (s[i] !== '0') out.push(Number(s[i]) * Math.pow(10, s.length - 1 - i));
        return out;
    }
    const distinct = (list, avoid) => { const seen = new Set(avoid || []); return list.filter(v => Number.isFinite(v) && v >= 0 && !seen.has(v) && seen.add(v)); };
    const shuffled = (list, rng) => Rnd.shuffled(list, rng);

    // ---- tiny helpers for the expression based topics ----

    /** Value of a token list with the usual precedence and parentheses: [3, '+', 4, '×', 2] gives 11. */
    function evalTokens(tk) {
        let i = 0;
        const atom = () => { if (tk[i] === '(') { i++; const v = expr(); i++; return v; } return Number(tk[i++]); };
        const term = () => { let v = atom(); while (tk[i] === '×' || tk[i] === '÷') { const o = tk[i++], r = atom(); v = o === '×' ? v * r : v / r; } return v; };
        const expr = () => { let v = term(); while (tk[i] === '+' || tk[i] === '-') { const o = tk[i++], r = term(); v = o === '+' ? v + r : v - r; } return v; };
        return expr();
    }
    /** The same tokens read from left to right, parentheses ignored: the typical mistake of the order of operations. */
    function leftToRight(tk) {
        const t = tk.filter(x => x !== '(' && x !== ')');
        let acc = Number(t[0]);
        for (let i = 1; i < t.length; i += 2) { const n = Number(t[i + 1]), o = t[i]; acc = o === '+' ? acc + n : o === '-' ? acc - n : o === '×' ? acc * n : acc / n; }
        return acc;
    }
    /** One step of the working: the innermost bracket first, then × and ÷, then + and -. Returns { arr, text } or null when only a number is left. */
    function stepOnce(arr) {
        if (arr.length === 1) return null;
        const close = arr.indexOf(')');
        if (close >= 0) {
            const open = arr.lastIndexOf('(', close), inner = arr.slice(open + 1, close);
            if (inner.length === 1) return { arr: arr.slice(0, open).concat(inner, arr.slice(close + 1)), text: '' };
            const st = stepOnce(inner);
            return { arr: arr.slice(0, open + 1).concat(st.arr, arr.slice(close)), text: st.text };
        }
        let k = arr.findIndex(x => x === '×' || x === '÷');
        if (k < 0) k = arr.findIndex(x => x === '+' || x === '-');
        const a = Number(arr[k - 1]), b = Number(arr[k + 1]), o = arr[k], r = o === '+' ? a + b : o === '-' ? a - b : o === '×' ? a * b : a / b;
        return { arr: arr.slice(0, k - 1).concat([r], arr.slice(k + 2)), text: `${a} ${o} ${b} = ${r}` };
    }
    function orderChain(tk) {
        let arr = tk.slice(); const out = [];
        for (let guard = 0; guard < 20; guard++) { const st = stepOnce(arr); if (!st) break; arr = st.arr; if (st.text) out.push(st.text); }
        return out.join('; ');
    }
    function permutations(list) {
        if (list.length <= 1) return [list.slice()];
        const out = [];
        list.forEach((x, i) => permutations(list.slice(0, i).concat(list.slice(i + 1))).forEach(r => out.push([x].concat(r))));
        return out;
    }
    /** Numbers made with every digit once (no leading zero): max, min, or the one closest to t (the smaller on a tie). */
    function arrange(digits, mode, t) {
        const nums = permutations(digits).filter(p => p[0] !== 0 || p.length === 1).map(p => Number(p.join('')));
        if (mode === 'max') return Math.max.apply(null, nums);
        if (mode === 'min') return Math.min.apply(null, nums);
        return nums.reduce((best, n) => (Math.abs(n - t) < Math.abs(best - t) || (Math.abs(n - t) === Math.abs(best - t) && n < best) ? n : best), nums[0]);
    }
    function missingValue(s) {
        switch (s.form) {
            case 'add': return s.c - s.a;
            case 'subL': return s.c + s.a;
            case 'subR': return s.a - s.c;
            case 'mul': return s.c / s.a;
            case 'div': return s.c * s.a;
            default: return (s.c - s.b) / s.a;
        }
    }
    function wordValue(s) {
        switch (s.form) {
            case 'gain': return s.a + s.b - s.c;
            case 'groups': return s.a * s.b + s.c;
            case 'groupsLess': return s.a * s.b - s.c;
            default: return s.a / s.b + s.c;
        }
    }
    /** Value of "a ? b ? c" with the signs of an option such as "+ ×". */
    const exprValue = (nums, signs) => { const o = signs.split(' '), tk = [nums[0], o[0], nums[1]]; if (nums.length > 2) tk.push(o[1], nums[2]); return evalTokens(tk); };

    // ---- the independent evaluator ----

    /** Value of a spec. Choice questions compare their options with it; `between` has no single value (see correctOptions). */
    function evaluate(s) {
        switch (s.op) {
            case 'add': return s.a + s.b;
            case 'sub': return s.a - s.b;
            case 'mul': return s.a * s.b;
            case 'div': return s.a / s.b;
            case 'gap': return s.t - s.a;
            case 'pct': return s.base * s.p / 100;
            case 'round': return roundTo(s.n, s.u);
            case 'estAdd': return roundTo(s.a, s.u) + roundTo(s.b, s.u);
            case 'estSub': return roundTo(s.a, s.u) - roundTo(s.b, s.u);
            case 'estMul': return (s.a >= 10 ? roundTo(s.a, 10) : s.a) * (s.b >= 10 ? roundTo(s.b, 10) : s.b);
            case 'more': return s.n + s.sign * s.d;
            case 'place': return s.digit * Math.pow(10, s.pos);
            case 'ext': return s.mode === 'min' ? Math.min.apply(null, s.vals) : Math.max.apply(null, s.vals);
            case 'next': return s.a + 3 * s.s;
            case 'line': return s.target;
            case 'missing': return missingValue(s);
            case 'arrange': return arrange(s.digits, s.mode, s.t);
            case 'order': return evalTokens(s.tokens);
            case 'expr': return s.target;
            case 'cmp': { const l = evalTokens(s.l), r = evalTokens(s.r); return l > r ? 0 : l === r ? 1 : 2; }
            case 'tf': return evalTokens(s.tokens) === s.claim ? 1 : 0;
            case 'word': return wordValue(s);
            default: return NaN;
        }
    }

    /** Indexes of the options that answer a choice question. A valid question has exactly one. */
    function correctOptions(q) {
        if (q.spec.op === 'between') return q.options.map((v, i) => (v > q.spec.lo && v < q.spec.hi ? i : -1)).filter(i => i >= 0);
        if (q.spec.op === 'expr') return q.options.map((v, i) => (exprValue(q.spec.nums, v) === q.spec.target ? i : -1)).filter(i => i >= 0);
        const want = evaluate(q.spec);
        return q.options.map((v, i) => (v === want ? i : -1)).filter(i => i >= 0);
    }

    /** The right answer, recomputed: a number (input), an option index (choice) or the target (line). */
    function solve(q) {
        if (q.kind === 'choice') return correctOptions(q)[0];
        return evaluate(q.spec);
    }

    // ---- question assembly ----

    /** Builds the common shape. `slips` are typical wrong answers with a tag that names the mistake (never equal to the answer). */
    function make(topic, strategy, kind, o) {
        const answer = evaluate(o.spec);
        const slips = (o.slips || []).filter((s, i, all) => Number.isInteger(s.value) && s.value >= 0 && s.value !== answer && all.findIndex(x => x.value === s.value) === i);
        const q = { topic, strategy, kind, ask: o.ask, vars: o.vars, expr: o.expr || '', answer, slips, spec: o.spec,
            how: { strategy, vars: Object.assign({ ans: answer }, o.how || {}) } };
        if (kind === 'choice') {
            q.options = o.options;
            if (o.spec.op === 'between' || o.spec.op === 'expr') { q.answer = q.options[correctOptions(q)[0]]; q.how.vars.ans = q.answer; }
        }
        return q;
    }

    // ---- topic builders: (rng, p) -> question or null ----

    const jumps = (a, t) => {
        const out = []; let cur = a;
        for (let u = 10; u <= t * 10 && cur < t; u *= 10) { const nx = Math.min(t, ceilTo(cur, u)); if (nx > cur) { out.push([cur, nx - cur, nx]); cur = nx; } }
        return out;
    };
    function buildMake10(rng, p) {
        const kLo = Math.ceil(p.min / p.step), kHi = Math.floor((p.t - 1) / p.step);
        if (kHi < kLo) return null;
        const a = ri(rng, kLo, kHi) * p.step, form = pick(rng, p.forms), ans = p.t - a;
        const js = jumps(a, p.t);
        const chain = js.map(j => `${j[0]} + ${j[1]} = ${j[2]}`).join('; ') || `${a} + ${ans} = ${p.t}`;
        const o = { spec: { op: 'gap', t: p.t, a }, how: { a, t: p.t, chain } };
        if (form === 'sub') return make('make10', 'bond', 'input', Object.assign(o, { ask: 'sub', vars: { a: p.t, b: a }, expr: `${p.t} - ${a} = ?` }));
        return make('make10', 'bond', 'input', Object.assign(o, { ask: 'gap', vars: { a, t: p.t }, expr: form === 'gap' ? `${a} + ? = ${p.t}` : `? + ${a} = ${p.t}` }));
    }

    function halfChain(n) {
        if (n < 20) return `${n} ÷ 2 = ${n / 2}`;
        const parts = placeParts(n), steps = parts.map(x => `${x} ÷ 2 = ${x / 2}`);
        return (parts.length > 1 ? steps.concat([parts.map(x => x / 2).join(' + ') + ' = ' + n / 2]) : steps).join('; ');
    }
    function doubleChain(n) {
        if (n < 20) return `${n} + ${n} = ${2 * n}`;
        const parts = placeParts(n), steps = parts.map(x => `2 × ${x} = ${2 * x}`);
        return (parts.length > 1 ? steps.concat([parts.map(x => 2 * x).join(' + ') + ' = ' + 2 * n]) : steps).join('; ');
    }
    function buildDoubles(rng, p) {
        const step = p.step || 1, kind = pick(rng, p.types);
        const k = hi => ri(rng, 1, Math.max(1, Math.floor(hi / step))) * step;
        if (kind === 'double') {
            const n = Math.max(1, k(p.max));
            return make('doubles', 'double', 'input', { spec: { op: 'add', a: n, b: n }, ask: 'double', vars: { n }, expr: `${n} + ${n} = ?`, how: { n, chain: doubleChain(n) } });
        }
        if (kind === 'near') {
            const n = Math.max(2, k(p.max)), other = rng() < 0.5 ? n + 1 : n - 1, m = Math.min(n, other);
            return make('doubles', 'near', 'input', { spec: { op: 'add', a: n, b: other }, ask: 'near', vars: { a: n, b: other }, expr: `${n} + ${other} = ?`,
                how: { a: n, b: other, m, chain: `${m} + ${m} = ${2 * m}; ${2 * m} + 1 = ${2 * m + 1}` }, slips: [{ value: 2 * m, tag: 'forgotOne' }] });
        }
        const m = Math.max(1, k(p.max)), n = 2 * m;
        return make('doubles', 'half', 'input', { spec: { op: 'div', a: n, b: 2 }, ask: 'half', vars: { n }, expr: `${n} ÷ 2 = ?`, how: { n, chain: halfChain(n) }, slips: [{ value: 2 * n, tag: 'doubledInstead' }] });
    }

    function buildCompensation(rng, p) {
        const type = pick(rng, p.types), k = ri(rng, 2, p.kMax), d = ri(rng, p.dMin, p.dMax), r = p.unit * k, b = r - d;
        const aMin = p.unit <= 10 ? 11 : p.unit + 1;
        if (type === 'add') {
            const a = ri(rng, aMin, p.aMax), ans = a + b;
            return make('compensation', 'compAdd', 'input', { spec: { op: 'add', a, b }, ask: 'add', vars: { a, b }, expr: `${a} + ${b} = ?`,
                how: { a, b, r, d, chain: `${a} + ${r} = ${a + r}; ${a + r} - ${d} = ${ans}` }, slips: [{ value: a + r, tag: 'forgotFix' }, { value: a + r + d, tag: 'wrongWay' }] });
        }
        const lo = Math.max(r, b + 3);
        if (lo > p.aMax) return null;
        const a = ri(rng, lo, p.aMax), ans = a - b;
        return make('compensation', 'compSub', 'input', { spec: { op: 'sub', a, b }, ask: 'sub', vars: { a, b }, expr: `${a} - ${b} = ?`,
            how: { a, b, r, d, chain: `${a} - ${r} = ${a - r}; ${a - r} + ${d} = ${ans}` }, slips: [{ value: a - r, tag: 'forgotFix' }, { value: a - r - d, tag: 'wrongWay' }] });
    }

    function noCarry(a, b, sub) {
        const da = digitsOf(a).reverse(), db = digitsOf(b).reverse();
        return db.every((x, i) => (sub ? da[i] >= x : (da[i] || 0) + x <= 9)) && (sub ? da.length >= db.length : true);
    }
    function randomB(rng, bHi) {
        const lo = bHi >= 100 ? 101 : 11;
        for (let i = 0; i < 30; i++) { const b = ri(rng, lo, bHi); if (placeParts(b).length >= 2) return b; }
        return null;
    }
    function buildSplit(rng, p) {
        const type = pick(rng, p.types);
        if (type === 'mul') {
            for (let i = 0; i < 30; i++) {
                const a = ri(rng, 12, p.mulA), parts = placeParts(a);
                if (parts.length < 2) continue;
                const b = ri(rng, 3, p.mulB), prods = parts.map(x => x * b), ans = a * b;
                return make('split', 'splitMul', 'input', { spec: { op: 'mul', a, b }, ask: 'mul', vars: { a, b }, expr: `${a} × ${b} = ?`,
                    how: { a, b, parts: parts.join(' + '), chain: parts.map((x, j) => `${x} × ${b} = ${prods[j]}`).concat([prods.join(' + ') + ' = ' + ans]).join('; ') },
                    slips: [{ value: prods[0], tag: 'forgotPart' }, { value: digitsOf(a)[0] * b + (a % 10) * b, tag: 'placeValue' }] });
            }
            return null;
        }
        const b = randomB(rng, p.bHi);
        if (b === null) return null;
        const sub = type === 'sub';
        for (let i = 0; i < 40; i++) {
            const lo = sub ? b + 1 : 10;
            if (lo > p.aHi) return null;
            const a = ri(rng, lo, p.aHi);
            if (!p.cross && !noCarry(a, b, sub)) continue;
            const parts = placeParts(b), sign = sub ? '-' : '+';
            let cur = a; const steps = parts.map(x => { const nx = sub ? cur - x : cur + x, s = `${cur} ${sign} ${x} = ${nx}`; cur = nx; return s; });
            const partial = sub ? a - parts.slice(0, -1).reduce((s, x) => s + x, 0) : a + parts.slice(0, -1).reduce((s, x) => s + x, 0);
            return make('split', sub ? 'splitSub' : 'splitAdd', 'input', { spec: { op: sub ? 'sub' : 'add', a, b }, ask: sub ? 'sub' : 'add', vars: { a, b }, expr: `${a} ${sign} ${b} = ?`,
                how: { a, b, parts: parts.join(' + '), chain: steps.join('; ') }, slips: [{ value: partial, tag: 'forgotPart' }] });
        }
        return null;
    }

    function buildTimes(rng, p) {
        const type = pick(rng, p.types), n = ri(rng, type === 'x11' ? 11 : 2, type === 'x11' ? Math.min(p.max, 99) : p.max);
        const ten = n * 10;
        switch (type) {
            case 'x10': return make('times', 'x10', 'input', { spec: { op: 'mul', a: n, b: 10 }, ask: 'mul', vars: { a: n, b: 10 }, expr: `${n} × 10 = ?`, how: { chain: `${n} × 10 = ${ten}` }, slips: [{ value: n + 10, tag: 'addInstead' }] });
            case 'x100': return make('times', 'x100', 'input', { spec: { op: 'mul', a: n, b: 100 }, ask: 'mul', vars: { a: n, b: 100 }, expr: `${n} × 100 = ?`, how: { chain: `${n} × 100 = ${n * 100}` }, slips: [{ value: ten, tag: 'fewZeros' }] });
            case 'd10': return make('times', 'd10', 'input', { spec: { op: 'div', a: ten, b: 10 }, ask: 'div', vars: { a: ten, b: 10 }, expr: `${ten} ÷ 10 = ?`, how: { chain: `${ten} ÷ 10 = ${n}` }, slips: [{ value: ten * 10, tag: 'wrongWayTimes' }] });
            case 'd100': return make('times', 'd100', 'input', { spec: { op: 'div', a: n * 100, b: 100 }, ask: 'div', vars: { a: n * 100, b: 100 }, expr: `${n * 100} ÷ 100 = ?`, how: { chain: `${n * 100} ÷ 100 = ${n}` }, slips: [{ value: n * 10, tag: 'fewZerosDown' }] });
            case 'x5': return make('times', 'x5', 'input', { spec: { op: 'mul', a: n, b: 5 }, ask: 'mul', vars: { a: n, b: 5 }, expr: `${n} × 5 = ?`, how: { n, chain: `${n} × 10 = ${ten}; ${ten} ÷ 2 = ${ten / 2}` }, slips: [{ value: ten, tag: 'forgotHalf' }] });
            case 'x9': return make('times', 'x9', 'input', { spec: { op: 'mul', a: n, b: 9 }, ask: 'mul', vars: { a: n, b: 9 }, expr: `${n} × 9 = ?`, how: { n, chain: `${n} × 10 = ${ten}; ${ten} - ${n} = ${ten - n}` }, slips: [{ value: ten, tag: 'forgotSub' }] });
            case 'x11': return make('times', 'x11', 'input', { spec: { op: 'mul', a: n, b: 11 }, ask: 'mul', vars: { a: n, b: 11 }, expr: `${n} × 11 = ?`, how: { n, chain: `${n} × 10 = ${ten}; ${ten} + ${n} = ${ten + n}` }, slips: [{ value: ten, tag: 'forgotAdd' }] });
            case 'x25': { const m = Math.max(1, Math.floor(n / 4)) * 4; return make('times', 'x25', 'input', { spec: { op: 'mul', a: m, b: 25 }, ask: 'mul', vars: { a: m, b: 25 }, expr: `${m} × 25 = ?`, how: { n: m, chain: `${m} × 100 = ${m * 100}; ${m * 100} ÷ 4 = ${m * 25}` }, slips: [{ value: m * 100, tag: 'forgotDivide' }] }); }
            case 'x4': return make('times', 'x4', 'input', { spec: { op: 'mul', a: n, b: 4 }, ask: 'mul', vars: { a: n, b: 4 }, expr: `${n} × 4 = ?`, how: { n, chain: `${n} + ${n} = ${2 * n}; ${2 * n} + ${2 * n} = ${4 * n}` }, slips: [{ value: 2 * n, tag: 'onlyOnce' }] });
            default: return null;
        }
    }

    const PCT_UNIT = { 1: 100, 5: 20, 10: 10, 15: 20, 20: 10, 25: 4, 30: 10, 40: 10, 50: 2, 60: 10, 70: 10, 75: 4, 80: 10, 90: 10 };
    function pctChain(p, b) {
        const x = b / 10, ans = b * p / 100;
        if (p === 10) return `${b} ÷ 10 = ${ans}`;
        if (p === 50) return `${b} ÷ 2 = ${ans}`;
        if (p === 1) return `${b} ÷ 100 = ${ans}`;
        if (p === 25) return `${b} ÷ 2 = ${b / 2}; ${b / 2} ÷ 2 = ${ans}`;
        if (p === 75) return `${b} ÷ 2 = ${b / 2}; ${b / 2} ÷ 2 = ${b / 4}; ${b / 4} × 3 = ${ans}`;
        if (p === 5) return `${b} ÷ 10 = ${x}; ${x} ÷ 2 = ${ans}`;
        if (p === 15) return `${b} ÷ 10 = ${x}; ${x} ÷ 2 = ${x / 2}; ${x} + ${x / 2} = ${ans}`;
        return `${b} ÷ 10 = ${x}; ${x} × ${p / 10} = ${ans}`;
    }
    function buildPercent(rng, p) {
        const pc = pick(rng, p.pcts), unit = PCT_UNIT[pc], top = Math.floor(p.max / unit);
        if (!unit || top < 1) return null;
        const b = unit * ri(rng, 1, top), slips = [];
        if (pc === 25) slips.push({ value: b / 2, tag: 'oneHalf' });
        if (pc === 20) slips.push({ value: b / 10, tag: 'tenOnly' });
        if (pc === 75) slips.push({ value: b / 4, tag: 'quarterOnly' });
        if (pc === 10) slips.push({ value: b / 100, tag: 'tenthWrong' });
        return make('percent', 'pct', 'input', { spec: { op: 'pct', p: pc, base: b }, ask: 'pct', vars: { p: pc, n: b }, how: { p: pc, n: b, chain: pctChain(pc, b) }, slips });
    }

    /** Fills the wrong options of a choice question: the first candidates that are distinct from the answer and each other. */
    function withOptions(answer, candidates, rng, count) {
        const wrong = distinct(candidates, [answer]).slice(0, (count || 4) - 1);
        return wrong.length === (count || 4) - 1 ? shuffled([answer].concat(wrong), rng) : null;
    }
        function buildEstimate(rng, p) {
        const type = pick(rng, p.types);
        if (type === 'line') {
            const step = Math.max(1, p.span / 100), target = ri(rng, 5, 95) * step;
            return make('estimate', 'line', 'line', { spec: { op: 'line', target, span: p.span, tol: p.tol }, ask: 'line', vars: { v: target, max: p.span }, how: { v: target, max: p.span, tol: p.tol, chain: `0 < ${target} < ${p.span}` } });
        }
        if (type.indexOf('round') === 0) {
            const u = type === 'round10' ? 10 : type === 'round100' ? 100 : 1000;
            let n = ri(rng, u + 1, Math.max(u + 2, p.hi));
            if (n % u === 0) n += 1;
            const r = roundTo(n, u), other = n >= r ? r + u : r - u;
            const options = withOptions(r, [other, roundTo(n, u / 10 >= 1 ? u / 10 : u * 10), roundTo(n, u * 10), n, r + 2 * u, Math.max(0, r - 2 * u)], rng);
            if (!options) return null;
            const lo = floorTo(n, u), hi = lo + u;
            return make('estimate', 'round', 'choice', { spec: { op: 'round', n, u }, ask: 'round', vars: { n, u }, options, how: { n, u, lo, hi, chain: `${lo} < ${n} < ${hi}` } });
        }
        const u = p.eUnit, aLo = u + 1;
        if (type === 'estMul') {
            const a = ri(rng, 12, p.mHi), b = p.bMax <= 9 ? ri(rng, 3, p.bMax) : ri(rng, 12, p.bMax);
            if (a % 10 === 0 || (b >= 10 && b % 10 === 0)) return null;
            const ra = roundTo(a, 10), rb = b >= 10 ? roundTo(b, 10) : b, est = ra * rb;
            const fl = (a >= 10 ? floorTo(a, 10) : a) * (b >= 10 ? floorTo(b, 10) : b), ce = (a >= 10 ? ceilTo(a, 10) : a) * (b >= 10 ? ceilTo(b, 10) : b);
            const options = withOptions(est, [fl, ce, a * b, est + 10 * rb, Math.max(0, est - 10 * rb), est * 10], rng);
            if (!options) return null;
            return make('estimate', 'estimate', 'choice', { spec: { op: 'estMul', a, b }, ask: 'estMul', vars: { a, b }, expr: `${a} × ${b}`, options, how: { chain: `${ra} × ${rb} = ${est}` } });
        }
        const apx = type === 'apxAdd' || type === 'apxSub';
        const a = ri(rng, aLo, p.eHi), b = ri(rng, aLo, p.eHi), sub = type === 'estSub' || type === 'apxSub';
        const big = sub ? Math.max(a, b) : a, small = sub ? Math.min(a, b) : b;
        if (a % u === 0 || b % u === 0 || (sub && big - small < 2 * u)) return null;
        const ra = roundTo(big, u), rb = roundTo(small, u), est = sub ? ra - rb : ra + rb, exact = sub ? big - small : big + small;
        const cands = sub ? [floorTo(big, u) - floorTo(small, u), ceilTo(big, u) - ceilTo(small, u), exact, est + u, est - u, est + 2 * u]
            : [floorTo(big, u) + floorTo(small, u), ceilTo(big, u) + ceilTo(small, u), exact, est + u, est - u, est + 2 * u];
        const options = withOptions(est, apx ? cands.filter(v => v !== exact) : cands, rng);
        if (!options) return null;
        // "about how much": the answer must be the option nearest to the exact value, so a child who just feels the size can find it
        if (apx && options.some(v => v !== est && Math.abs(v - exact) <= Math.abs(est - exact))) return null;
        const ask = (apx ? 'apx' : 'est') + (sub ? 'Sub' : 'Add');
        return make('estimate', 'estimate', 'choice', { spec: { op: sub ? 'estSub' : 'estAdd', a: big, b: small, u }, ask, vars: { a: big, b: small, u }, expr: `${big} ${sub ? '-' : '+'} ${small}`,
            options, how: { u, chain: `${big} ≈ ${ra}; ${small} ≈ ${rb}; ${ra} ${sub ? '-' : '+'} ${rb} = ${est}` } });
    }

    const POW = Math.pow;
    function randomDigits(rng, len) {
        const pool = shuffled([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], rng), ds = pool.slice(0, len);
        if (ds[0] === 0) { const j = ds.findIndex(d => d !== 0); ds[0] = ds[j]; ds[j] = 0; }
        return ds;
    }
    const lengthOf = hi => String(Math.max(1, hi - 1)).length;
    function buildSense(rng, p) {
        const type = pick(rng, p.types);
        if (type === 'more') {
            const d = pick(rng, p.deltas), n = ri(rng, d + 1, Math.max(d + 2, p.hi - d - 1)), sign = n - d >= 0 && rng() < 0.5 ? -1 : 1;
            const ans = n + sign * d, slips = [];
            [d * 10, d / 10].filter(x => Number.isInteger(x) && x >= 1).forEach(x => slips.push({ value: n + sign * x, tag: 'wrongPlace' }));
            return make('sense', 'more', 'input', { spec: { op: 'more', n, d, sign }, ask: sign > 0 ? 'more' : 'less', vars: { n, d }, how: { n, d, chain: `${n} ${sign > 0 ? '+' : '-'} ${d} = ${ans}` }, slips });
        }
        if (type === 'place') {
            const len = ri(rng, 2, Math.min(6, lengthOf(p.hi))), ds = randomDigits(rng, len), n = Number(ds.join(''));
            const idx = ri(rng, 0, len - 2), digit = ds[idx], pos = len - 1 - idx;
            if (digit === 0) return null;
            const value = digit * POW(10, pos), options = withOptions(value, [digit, value * 10, value / 10, value * 100], rng);
            if (!options) return null;
            return make('sense', 'place', 'choice', { spec: { op: 'place', digit, pos }, ask: 'place', vars: { d: digit, n }, expr: String(n), options, how: { n, d: digit, chain: `${digit} × ${POW(10, pos)} = ${value}` } });
        }
        if (type === 'max') {
            const mode = rng() < 0.5 ? 'max' : 'min', len = lengthOf(p.hi);
            let vals = null;
            if (len >= 2) {
                const ds = randomDigits(rng, Math.min(len, 6)), perms = new Set();
                for (let i = 0; i < 60 && perms.size < 4; i++) { const s = shuffled(ds, rng); if (s[0] !== 0) perms.add(Number(s.join(''))); }
                if (perms.size === 4) vals = [...perms];
            }
            if (!vals) { const set = new Set(); for (let i = 0; i < 40 && set.size < 4; i++) set.add(ri(rng, 1, Math.max(5, p.hi - 1))); vals = [...set]; }
            if (vals.length < 4) return null;
            const options = shuffled(vals, rng);
            return make('sense', 'compare', 'choice', { spec: { op: 'ext', mode, vals }, ask: mode, vars: {}, options, how: { chain: options.slice().sort((x, y) => x - y).join(' < ') } });
        }
        if (type === 'between') {
            const u = POW(10, Math.max(0, Math.floor(Math.log10(p.hi)) - 2)), lo = u * ri(rng, 5, 80), gap = u * ri(rng, 5, 15), hi = lo + gap;
            if (hi > p.hi) return null;
            const inside = lo + u * ri(rng, 1, gap / u - 1);
            const options = withOptions(inside, [lo - u * ri(rng, 1, 3), hi + u * ri(rng, 1, 3), lo - u * ri(rng, 4, 9), hi + u * ri(rng, 4, 9)], rng);
            if (!options) return null;
            return make('sense', 'between', 'choice', { spec: { op: 'between', lo, hi }, ask: 'between', vars: { lo, hi }, options, how: { lo, hi, chain: `${lo} < ${inside} < ${hi}` } });
        }
        const s = pick(rng, p.steps), dir = rng() < 0.5 ? -1 : 1, top = p.hi;
        const a = dir > 0 ? ri(rng, 0, Math.max(0, top - 3 * s)) : ri(rng, 3 * s, Math.max(3 * s, top));
        const st = dir * s;
        if (a + 3 * st < 0) return null;
        return make('sense', 'next', 'input', { spec: { op: 'next', a, s: st }, ask: 'next', vars: { s }, expr: `${a}, ${a + st}, ${a + 2 * st}, ?`, how: { s, chain: `${a + 2 * st} ${dir > 0 ? '+' : '-'} ${s} = ${a + 3 * st}` } });
    }

    // ---- topics added in v2: hidden numbers, digit cards, expressions, comparing, word problems ----

    function buildMissing(rng, p) {
        const form = pick(rng, p.forms), M = p.max, mm = p.mulMax || 5, flip = rng() < 0.5;
        let a, b = 0, c, x, expr, ask = 'missing', strategy = 'miss', chain, slips;
        switch (form) {
            case 'add': a = ri(rng, 1, Math.max(1, M - 1)); x = ri(rng, 1, Math.max(1, M - a)); c = a + x; expr = flip ? `? + ${a} = ${c}` : `${a} + ? = ${c}`; chain = `${c} - ${a} = ${x}`; slips = [{ value: c + a, tag: 'wrongInverse' }]; break;
            case 'subL': a = ri(rng, 1, Math.max(1, M - 2)); c = ri(rng, 1, Math.max(1, M - a)); x = c + a; expr = `? - ${a} = ${c}`; chain = `${c} + ${a} = ${x}`; slips = [{ value: c - a, tag: 'wrongInverse' }]; break;
            case 'subR': a = ri(rng, 2, M); c = ri(rng, 1, a - 1); x = a - c; expr = `${a} - ? = ${c}`; chain = `${a} - ${c} = ${x}`; slips = [{ value: a + c, tag: 'wrongInverse' }]; break;
            case 'mul': a = ri(rng, 2, mm); x = ri(rng, 2, mm); c = a * x; expr = flip ? `? × ${a} = ${c}` : `${a} × ? = ${c}`; strategy = 'missMul'; chain = `${c} ÷ ${a} = ${x}`; slips = [{ value: c * a, tag: 'wrongInverse' }]; break;
            case 'div': a = ri(rng, 2, mm); c = ri(rng, 2, mm); x = a * c; expr = `? ÷ ${a} = ${c}`; strategy = 'missMul'; chain = `${c} × ${a} = ${x}`; slips = [{ value: c / a, tag: 'wrongInverse' }]; break;
            default: a = ri(rng, 2, mm); x = ri(rng, 1, mm); b = ri(rng, 1, M); c = a * x + b; expr = `${a} × ? + ${b} = ${c}`; ask = 'hidden'; strategy = 'missTwo'; chain = `${c} - ${b} = ${c - b}; ${c - b} ÷ ${a} = ${x}`; slips = [{ value: c - b, tag: 'forgotLast' }];
        }
        return make('missing', strategy, 'input', { spec: { op: 'missing', form, a, b, c }, ask, vars: {}, expr, how: { chain }, slips });
    }

    function buildPuzzle(rng, p) {
        const mode = pick(rng, p.modes), len = p.len;
        for (let i = 0; i < 25; i++) {
            const ds = randomDigits(rng, len), lo = POW(10, len - 1);
            let t = 0;
            if (mode === 'near') {
                t = ri(rng, lo + 1, lo * 10 - 2);
                const dist = permutations(ds).filter(x => x[0] !== 0).map(x => Math.abs(Number(x.join('')) - t)).sort((x, y) => x - y);
                if (dist[0] === dist[1]) continue;
            }
            const spec = { op: 'arrange', digits: ds, mode, t }, n = evaluate(spec), sortedDesc = ds.slice().sort((x, y) => y - x), sortedAsc = ds.slice().sort((x, y) => x - y);
            const given = Number(ds.join(''));
            const chain = mode === 'max' ? `${sortedDesc.join(' > ')}; ${n}` : mode === 'min' ? `${sortedAsc.join(' < ')}; ${n}` : `${Math.max(n, t)} - ${Math.min(n, t)} = ${Math.abs(n - t)}`;
            const slips = mode === 'max' ? [{ value: arrange(ds, 'min', 0), tag: 'reversedOrder' }, { value: given, tag: 'asGiven' }]
                : mode === 'min' ? [{ value: arrange(ds, 'max', 0), tag: 'reversedOrder' }, { value: given, tag: 'asGiven' }, { value: Number(sortedAsc.join('')), tag: 'leadingZero' }] : [{ value: given, tag: 'asGiven' }];
            const ask = mode === 'max' ? 'maxNum' : mode === 'min' ? 'minNum' : 'nearNum';
            return make('puzzle', 'cards' + mode[0].toUpperCase() + mode.slice(1), 'input', { spec, ask, vars: { cards: ds.join(', '), t }, expr: ds.join(' '), how: { chain, t }, slips });
        }
        return null;
    }

    const OPSIGN = { '+': (a, b) => a + b, '-': (a, b) => a - b, '×': (a, b) => a * b };
    const PATTERNS = {
        'a+b*c': ['a', '+', 'b', '×', 'c'], 'a*b+c': ['a', '×', 'b', '+', 'c'], 'a-b*c': ['a', '-', 'b', '×', 'c'], 'a+b*c-d': ['a', '+', 'b', '×', 'c', '-', 'd'],
        '(a+b)*c': ['(', 'a', '+', 'b', ')', '×', 'c'], 'a*(b-c)': ['a', '×', '(', 'b', '-', 'c', ')'], 'a*b-c*d': ['a', '×', 'b', '-', 'c', '×', 'd'], 'a+b*c+d*e': ['a', '+', 'b', '×', 'c', '+', 'd', '×', 'e'],
    };
    function buildOrder(rng, p) {
        const type = pick(rng, p.types);
        if (type === 'build') {
            for (let i = 0; i < 40; i++) {
                const nums = [ri(rng, 2, p.max), ri(rng, 2, p.max), ri(rng, 2, p.max)], combos = [];
                p.ops.forEach(o1 => p.ops.forEach(o2 => combos.push(o1 + ' ' + o2)));
                const vals = combos.map(c => exprValue(nums, c)), right = pick(rng, combos), target = exprValue(nums, right);
                if (!(target >= 0) || vals.filter(v => v === target).length !== 1 || vals.filter(v => v !== target).length < 3) continue;
                const tk = [nums[0], right.split(' ')[0], nums[1], right.split(' ')[1], nums[2]];
                if (stepChainHasNegative(tk)) continue;
                const options = shuffled([right].concat(shuffled(combos.filter(c => exprValue(nums, c) !== target), rng).slice(0, 3)), rng);
                return make('order', 'build', 'choice', { spec: { op: 'expr', nums, target }, ask: 'build', vars: { t: target }, expr: `${nums[0]} ? ${nums[1]} ? ${nums[2]} = ${target}`, options, how: { chain: orderChain(tk) } });
            }
            return null;
        }
        for (let i = 0; i < 40; i++) {
            const pat = PATTERNS[pick(rng, p.patterns)], tk = pat.map(x => (/^[a-e]$/.test(x) ? ri(rng, 2, x === 'a' && pat[1] === '-' ? p.max : Math.min(p.max, 9)) : x));
            const v = evalTokens(tk);
            if (!Number.isInteger(v) || v < 0 || stepChainHasNegative(tk)) continue;
            const ltr = leftToRight(tk);
            if (ltr === v) continue;
            const expr = tk.join(' ').replace(/\( /g, '(').replace(/ \)/g, ')');
            return make('order', 'order', 'input', { spec: { op: 'order', tokens: tk }, ask: 'order', vars: {}, expr: expr + ' = ?', how: { chain: orderChain(tk) }, slips: [{ value: ltr, tag: 'leftToRight' }] });
        }
        return null;
    }
    function stepChainHasNegative(tk) {
        let arr = tk.slice();
        for (let g = 0; g < 20; g++) { const st = stepOnce(arr); if (!st) return false; const m = /= (-?[\d.]+)$/.exec(st.text); if (m && (Number(m[1]) < 0 || !Number.isInteger(Number(m[1])))) return true; arr = st.arr; }
        return false;
    }

    function buildCompare(rng, p) {
        const type = pick(rng, p.types), M = p.max;
        if (type === 'tf') {
            const o = pick(rng, p.ops), big = o === '×' ? (p.mulMax || 9) : M;
            const a = ri(rng, o === '×' ? 2 : 1, big), b = ri(rng, o === '×' ? 2 : 1, o === '-' ? a : big);
            if (o === '-' && b >= a) return null;
            const real = OPSIGN[o](a, b), claim = rng() < 0.5 ? real : real + pick(rng, [-10, -2, -1, 1, 2, 10]);
            if (claim < 0) return null;
            return make('compare', 'tf', 'choice', { spec: { op: 'tf', tokens: [a, o, b], claim }, ask: 'tf', vars: {}, expr: `${a} ${o} ${b} = ${claim}`, options: shuffled([1, 0], rng), how: { chain: `${a} ${o} ${b} = ${real}` } });
        }
        const useMul = p.ops.includes('×') && rng() < 0.45;
        let l, r;
        if (useMul) {
            const a = ri(rng, 2, p.mulMax || 9), b = ri(rng, 2, p.mulMax || 9);
            if (rng() < 0.3 && b % 2 === 0) { l = [a, '×', b]; r = [a * 2, '×', b / 2]; } else { l = [a, '×', b]; r = [a + pick(rng, [-1, 1]), '×', b + pick(rng, [-1, 0, 1])]; }
        } else {
            const sub = p.ops.includes('-') && rng() < 0.4, a = ri(rng, sub ? 5 : 2, M), b = ri(rng, 1, sub ? a - 1 : M), k = ri(rng, 1, 9), e = pick(rng, [0, 0, 1, -1, 2]);
            if (sub) { l = [a, '-', b]; r = [a + k, '-', b + k + e]; } else { l = [a, '+', b]; r = [a + k, '+', b - k + e]; }
        }
        if (r.some(x => typeof x === 'number' && x < 1) || l.join(' ') === r.join(' ')) return null;
        const lv = evalTokens(l), rv = evalTokens(r);
        if (lv < 0 || rv < 0) return null;
        return make('compare', 'cmp', 'choice', { spec: { op: 'cmp', l, r }, ask: 'cmp', vars: {}, expr: `${l.join(' ')}  ?  ${r.join(' ')}`, options: [0, 1, 2], how: { chain: `${l.join(' ')} = ${lv}; ${r.join(' ')} = ${rv}` } });
    }

    function buildWord(rng, p) {
        const form = pick(rng, p.forms), M = p.max, mm = p.mulMax || 5;
        let a, b, c, chain, slips, mid;
        if (form === 'gain') { a = ri(rng, 3, M); b = ri(rng, 2, M); c = ri(rng, 1, Math.min(M, a + b - 1)); mid = a + b; chain = `${a} + ${b} = ${mid}; ${mid} - ${c} = ${mid - c}`; slips = [{ value: mid, tag: 'forgotStep' }]; }
        else if (form === 'groups') { a = ri(rng, 2, mm); b = ri(rng, 2, mm); c = ri(rng, 1, M); mid = a * b; chain = `${a} × ${b} = ${mid}; ${mid} + ${c} = ${mid + c}`; slips = [{ value: mid, tag: 'forgotStep' }, { value: a + b + c, tag: 'wrongOp' }]; }
        else if (form === 'groupsLess') { a = ri(rng, 2, mm); b = ri(rng, 2, mm); mid = a * b; c = ri(rng, 1, mid - 1); chain = `${a} × ${b} = ${mid}; ${mid} - ${c} = ${mid - c}`; slips = [{ value: mid, tag: 'forgotStep' }, { value: mid + c, tag: 'wrongOp' }]; }
        else { b = ri(rng, 2, mm); mid = ri(rng, 2, mm); a = b * mid; c = ri(rng, 1, M); chain = `${a} ÷ ${b} = ${mid}; ${mid} + ${c} = ${mid + c}`; slips = [{ value: a, tag: 'forgotStep' }, { value: mid, tag: 'forgotStep' }]; }
        const ask = { gain: 'wGain', groups: 'wGroups', groupsLess: 'wGroupsLess', share: 'wShare' }[form];
        return make('word', 'word', 'input', { spec: { op: 'word', form, a, b, c }, ask, vars: { a, b, c }, how: { chain }, slips });
    }

    const BUILDERS = { make10: buildMake10, doubles: buildDoubles, compensation: buildCompensation, split: buildSplit, times: buildTimes, percent: buildPercent, estimate: buildEstimate, sense: buildSense, missing: buildMissing, puzzle: buildPuzzle, order: buildOrder, compare: buildCompare, word: buildWord };

    // ---- questions ----

    const clampSub = s => Math.max(1, Math.min(MAX_SUB, Math.round(Number(s)) || 1));
    function signature(q) { return [q.topic, q.ask, JSON.stringify(q.vars), q.expr, q.spec.vals ? q.spec.vals.slice().sort((x, y) => x - y).join(',') : ''].join(':'); }
    /** Topics a band teaches, in the order of data.TOPICS. */
    function topicsOf(data, band) { const lv = data.LEVELS[band] || {}; return data.TOPICS.filter(t => lv[t]); }
    function paramsOf(data, band, topic, sub) { const lv = data.LEVELS[band] && data.LEVELS[band][topic]; return lv ? lv[clampSub(sub) - 1] : null; }

    /** One question of a topic (not checked against a session pool), or null if the builder could not make a valid one. */
    function makeQuestion(data, band, topic, sub, rng) {
        const p = paramsOf(data, band, topic, sub), b = BUILDERS[topic];
        if (!p || !b) return null;
        const q = b(rng, p);
        if (!q) return null;
        q.band = band; q.sub = clampSub(sub); q.sig = signature(q);
        return q;
    }

    /** Right or wrong. For input and line `given` is a number (or text of digits), for a choice the option index. `slip` names a typical mistake. */
    function check(q, given) {
        if (q.kind === 'choice') {
            const right = correctOptions(q), idx = typeof given === 'number' || /^\d+$/.test(String(given)) ? Number(given) : NaN;
            if (!Number.isInteger(idx) || idx < 0 || idx >= q.options.length) return { ok: false, partial: false, invalid: true, answer: q.answer, slip: null };
            return { ok: right.includes(idx), partial: false, invalid: false, answer: q.answer, slip: null };
        }
        const text = String(given == null ? '' : given).trim();
        if (!/^\d{1,9}$/.test(text)) return { ok: false, partial: false, invalid: true, answer: solve(q), slip: null };
        const v = Number(text), right = solve(q);
        if (q.kind === 'line') {
            const err = Math.abs(v - right) / q.spec.span * 100;
            return { ok: err <= q.spec.tol, partial: err > q.spec.tol && err <= q.spec.tol * 2.5, invalid: false, answer: right, slip: null, error: Math.round(err * 10) / 10 };
        }
        const slip = v === right ? null : (q.slips.find(s => s.value === v) || {}).tag || null;
        return { ok: v === right, partial: false, invalid: false, answer: right, slip };
    }

    /** The strategy behind the answer: { strategy, vars: { ans, chain, ... } }. */
    function explain(q) { return q.how; }

    /**
     * Hints in steps. 1 = the idea (strategy name, never the answer). 2 = the first step of the working; for a choice one wrong option is
     * crossed out; for the number line the half of the line that holds the target.
     */
    function hint(q, step, crossed) {
        if (step <= 1) return { kind: 'idea', strategy: q.strategy, vars: q.how.vars };
        if (q.kind === 'choice') {
            const gone = crossed || [], right = correctOptions(q), i = q.options.findIndex((v, j) => !right.includes(j) && !gone.includes(j));
            return i < 0 ? { kind: 'none' } : { kind: 'cross', index: i };
        }
        if (q.kind === 'line') { const half = q.spec.span / 2, low = q.spec.target < half; return { kind: 'range', from: low ? 0 : half, to: low ? half : q.spec.span }; }
        return { kind: 'step', text: String(q.how.vars.chain).split('; ')[0] };
    }

    /** Points of a question: right on the first try 1, right after a hint or close on the line 0.5, wrong 0. */
    function points(r, hints) { return r.ok ? (hints > 0 ? 0.5 : 1) : r.partial ? 0.5 : 0; }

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

    // ---- spaced review of missed questions (Leitner boxes, in days) ----

    const INTERVALS = [1, 2, 4, 8, 16];
    const REVIEW_MAX = 30;
    /** Day number of a moment (local time): the unit of the review calendar. */
    const dayOf = (ms, tzMinutes) => Math.floor((ms - (tzMinutes || 0) * 60000) / 86400000);
    /** A missed question enters box 0 and is due the next day. The list keeps the newest REVIEW_MAX and never the same question twice. */
    function reviewAdd(list, q, today) {
        const out = (list || []).filter(it => !(it.topic === q.topic && it.qs === q.qs && it.band === q.band));
        if (!q.qs) return out;
        out.push({ band: q.band, topic: q.topic, sub: q.sub, qs: q.qs, box: 0, due: today + INTERVALS[0] });
        return out.slice(-REVIEW_MAX);
    }
    /** After a review question is answered: right moves up one box (the gap grows); after the last box it graduates; wrong goes back to box 0. */
    function reviewUpdate(list, item, ok, today) {
        const rest = (list || []).filter(it => !(it.topic === item.topic && it.qs === item.qs && it.band === item.band));
        if (!ok) return rest.concat([Object.assign({}, item, { box: 0, due: today + INTERVALS[0] })]);
        const box = item.box + 1;
        if (box >= INTERVALS.length) return rest;
        return rest.concat([Object.assign({}, item, { box, due: today + INTERVALS[box] })]);
    }
    const reviewDue = (list, today, band) => (list || []).filter(it => it.due <= today && (!band || it.band === band)).sort((x, y) => x.due - y.due || x.box - y.box);
    /** The same questions for everybody on the same day and course: the seed of the daily set. */
    function dailySeed(day, course) { let h = 2166136261; const s = day + ':' + course; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return (h % 2147483000) + 1; }

    // ---- the idea made visible: data for the pictures shown after a miss (the game draws them) ----

    const parseHop = step => { const m = /^(\d+) ([+-]) (\d+) = (\d+)$/.exec(step); return m ? { from: Number(m[1]), by: (m[2] === '-' ? -1 : 1) * Number(m[3]), to: Number(m[4]) } : null; };
    /**
     * What to draw for the working of a question: { type, steps, ... }. Types: frame (ten frames), dots (two rows of counters), jumps (hops on a
     * number line), area (a rectangle split in parts), places (digits moving on the place value chart), bar (a bar cut in equal parts),
     * rounding (a number between two round numbers), cards (the digit cards in the order of the answer), steps (the working as a list).
     */
    function visual(q) {
        const steps = String(q.how.vars.chain).split('; '), s = q.spec, st = q.strategy, v = q.how.vars;
        if (st === 'bond' && s.t <= 20) return { type: 'frame', a: s.a, t: s.t, steps };
        if (st === 'double' && s.a <= 10) return { type: 'dots', rows: [s.a, s.b], steps };
        if (st === 'near' && s.a <= 11 && s.b <= 11) return { type: 'dots', rows: [s.a, s.b], steps };
        if (st === 'half' && s.a <= 20) return { type: 'dots', rows: [s.a / 2, s.a / 2], steps };
        if (st === 'splitMul') { const parts = placeParts(s.a); return { type: 'area', parts, rows: s.b, products: parts.map(x => x * s.b), steps }; }
        if (st === 'x10' || st === 'x100') return { type: 'places', digits: String(s.a), shift: st === 'x10' ? 1 : 2, steps };
        if (st === 'd10' || st === 'd100') return { type: 'places', digits: String(s.a), shift: st === 'd10' ? -1 : -2, steps };
        if (st === 'pct') {
            const table = { 10: [10, 1], 20: [10, 2], 30: [10, 3], 40: [10, 4], 50: [2, 1], 60: [10, 6], 70: [10, 7], 80: [10, 8], 90: [10, 9], 25: [4, 1], 75: [4, 3], 5: [20, 1], 15: [20, 3], 1: [100, 1] }[s.p];
            if (table && table[0] <= 20) return { type: 'bar', parts: table[0], shaded: table[1], base: s.base, steps };
        }
        if (st === 'round') return { type: 'rounding', n: v.n, lo: v.lo, hi: v.hi, steps };
        if (st === 'cardsMax' || st === 'cardsMin' || st === 'cardsNear') return { type: 'cards', digits: String(q.answer).split('').map(Number), steps };
        if (st === 'next') { const pts = [s.a, s.a + s.s, s.a + 2 * s.s, s.a + 3 * s.s]; return { type: 'jumps', points: pts, hops: [s.s, s.s, s.s], steps }; }
        const hops = steps.map(parseHop);
        if (hops.length && hops.every(Boolean) && hops.every((h, i) => i === 0 || h.from === hops[i - 1].to)) return { type: 'jumps', points: [hops[0].from].concat(hops.map(h => h.to)), hops: hops.map(h => h.by), steps };
        return { type: 'steps', steps };
    }

    /**
     * A session: opts = { data, band, sub, subs, seed, topic ('mix' or a topic id), topics (a course: the tricks to rotate), weak: { topic: misses },
     * review: [due items] }. Every topic has its own level inside the band (up after three right in a row, down after two wrong). Topics rotate
     * in a shuffled order; the ones the child missed before come twice per rotation; every third question is a due review when there is one.
     */
    function createSession(opts) {
        const data = opts.data, band = data.BANDS.includes(opts.band) ? opts.band : 'b78';
        const all = topicsOf(data, band), course = Array.isArray(opts.topics) ? all.filter(t => opts.topics.includes(t)) : all;
        const one = all.includes(opts.topic) ? opts.topic : null, topics = one ? [one] : (course.length ? course : all);
        const rnd = Rnd.seeded(opts.seed == null ? Date.now() : opts.seed), weak = opts.weak || {};
        const seen = new Set(), subs = {}, review = (opts.review || []).filter(it => it.band === band && topics.includes(it.topic));
        topics.forEach(t => { const o = (opts.subs && opts.subs[t]) || {}; subs[t] = { sub: clampSub(o.sub || opts.sub || 1), right: 0, wrong: 0 }; });
        let counter = 0, queue = [], last = null;

        const refill = () => { const bag = []; topics.forEach(t => { bag.push(t); if (weak[t] > 0 && topics.length > 1) bag.push(t); }); queue = shuffled(bag, rnd); };
        function fresh(topic, sub) {
            for (let i = 0; i < TRIES; i++) {
                const qs = ri(rnd, 1, 2147483646), q = makeQuestion(data, band, topic, sub, Rnd.seeded(qs));
                if (q && !seen.has(q.sig)) { q.qs = qs; return q; }
            }
            return null;
        }
        function finish(q) { seen.add(q.sig); q.id = ++counter; q.level = q.sub; last = q.topic; return q; }
        function fromReview() {
            if (counter < 2 || counter % 3 !== 2) return null;
            while (review.length) {
                const item = review.shift(), q = makeQuestion(data, band, item.topic, item.sub, Rnd.seeded(item.qs));
                if (q && !seen.has(q.sig)) { q.qs = item.qs; q.review = item; return finish(q); }
            }
            return null;
        }

        return {
            band, topics, get sub() { return subs[last || topics[0]].sub; },
            subOf: t => (subs[t] ? subs[t].sub : 1),
            /** The level of every topic, to store: { topic: { sub } }. */
            levels() { const out = {}; topics.forEach(t => { out[t] = { sub: subs[t].sub }; }); return out; },
            /** Next fresh question, or null when nothing new is left. */
            next() {
                const rv = fromReview(); if (rv) return rv;
                for (let k = 0; k < topics.length * 2; k++) {
                    if (!queue.length) refill();
                    const t = queue.shift(), q = fresh(t, subs[t].sub);
                    if (q) return finish(q);
                }
                for (const t of topics) { const q = fresh(t, subs[t].sub); if (q) return finish(q); }
                return null;
            },
            /** Tells the session how the last question went; moves the level of its topic. Returns +1, -1 or 0. */
            report(ok) { if (!last) return 0; const r = adapt(subs[last], ok); subs[last] = { sub: r.sub, right: r.right, wrong: r.wrong }; return r.moved; },
            /** n lesson examples of a topic (level 1); they leave the pool, so they never come back as questions. */
            examples(n, topic) {
                const out = [], t = topics.includes(topic) ? topic : topics[0];
                for (let i = 0; i < n; i++) { const q = fresh(t, 1); if (!q) break; out.push(finish(q)); }
                if (out.length) last = null;
                return out;
            },
            reset() { seen.clear(); queue = []; },
            seenCount: () => seen.size,
        };
    }

    return { MAX_SUB, INTERVALS, roundTo, placeParts, evaluate, evalTokens, orderChain, correctOptions, solve, makeQuestion, signature, topicsOf, paramsOf, check, explain, hint, points, stars, adapt, createSession,
        visual, reviewAdd, reviewUpdate, reviewDue, dayOf, dailySeed };
}));
