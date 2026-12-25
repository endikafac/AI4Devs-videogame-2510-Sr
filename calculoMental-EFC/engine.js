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
            default: return NaN;
        }
    }

    /** Indexes of the options that answer a choice question. A valid question has exactly one. */
    function correctOptions(q) {
        if (q.spec.op === 'between') return q.options.map((v, i) => (v > q.spec.lo && v < q.spec.hi ? i : -1)).filter(i => i >= 0);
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
            if (o.spec.op === 'between') { q.answer = o.options.find(v => v > o.spec.lo && v < o.spec.hi); q.how.vars.ans = q.answer; }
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
        const a = ri(rng, aLo, p.eHi), b = ri(rng, aLo, p.eHi), sub = type === 'estSub';
        const big = sub ? Math.max(a, b) : a, small = sub ? Math.min(a, b) : b;
        if (a % u === 0 || b % u === 0 || (sub && big - small < 2 * u)) return null;
        const ra = roundTo(big, u), rb = roundTo(small, u), est = sub ? ra - rb : ra + rb, exact = sub ? big - small : big + small;
        const cands = sub ? [floorTo(big, u) - floorTo(small, u), ceilTo(big, u) - ceilTo(small, u), exact, est + u, est - u, est + 2 * u]
            : [floorTo(big, u) + floorTo(small, u), ceilTo(big, u) + ceilTo(small, u), exact, est + u, est - u, est + 2 * u];
        const options = withOptions(est, cands, rng);
        if (!options) return null;
        return make('estimate', 'estimate', 'choice', { spec: { op: sub ? 'estSub' : 'estAdd', a: big, b: small, u }, ask: sub ? 'estSub' : 'estAdd', vars: { a: big, b: small, u }, expr: `${big} ${sub ? '-' : '+'} ${small}`,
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

    const BUILDERS = { make10: buildMake10, doubles: buildDoubles, compensation: buildCompensation, split: buildSplit, times: buildTimes, percent: buildPercent, estimate: buildEstimate, sense: buildSense };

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
            if (!Number.isInteger(idx) || !q.options[idx]) return { ok: false, partial: false, invalid: true, answer: q.answer, slip: null };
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

    /**
     * A session: opts = { data, band, sub, seed, topic ('mix' or a topic id), weak: { topic: misses } }. Topics rotate in a shuffled
     * order; the ones the child missed before come twice per rotation.
     */
    function createSession(opts) {
        const data = opts.data, band = data.BANDS.includes(opts.band) ? opts.band : 'b78';
        const all = topicsOf(data, band), one = all.includes(opts.topic) ? opts.topic : null, topics = one ? [one] : all;
        const rnd = Rnd.seeded(opts.seed == null ? Date.now() : opts.seed), weak = opts.weak || {};
        const seen = new Set();
        let st = { sub: clampSub(opts.sub || 1), right: 0, wrong: 0 }, counter = 0, queue = [];

        const refill = () => { const bag = []; topics.forEach(t => { bag.push(t); if (weak[t] > 0 && topics.length > 1) bag.push(t); }); queue = shuffled(bag, rnd); };
        function fresh(topic, sub) {
            for (let i = 0; i < TRIES; i++) {
                const q = makeQuestion(data, band, topic, sub, rnd);
                if (q && !seen.has(q.sig)) return q;
            }
            return null;
        }
        function finish(q) { seen.add(q.sig); q.id = ++counter; q.level = q.sub; return q; }

        return {
            band, topics, get sub() { return st.sub; },
            /** Next fresh question, or null when nothing new is left. */
            next() {
                for (let k = 0; k < topics.length * 2; k++) {
                    if (!queue.length) refill();
                    const q = fresh(queue.shift(), st.sub);
                    if (q) return finish(q);
                }
                for (const t of topics) { const q = fresh(t, st.sub); if (q) return finish(q); }
                return null;
            },
            /** Tells the session how the last question went; moves the sub level. Returns +1, -1 or 0. */
            report(ok) { st = adapt(st, ok); return st.moved; },
            /** n lesson examples of a topic (level 1); they leave the pool, so they never come back as questions. */
            examples(n, topic) {
                const out = [], t = topics.includes(topic) ? topic : topics[0];
                for (let i = 0; i < n; i++) { const q = fresh(t, 1); if (!q) break; out.push(finish(q)); }
                return out;
            },
            reset() { seen.clear(); queue = []; },
            seenCount: () => seen.size,
        };
    }

    return { MAX_SUB, roundTo, placeParts, evaluate, correctOptions, solve, makeQuestion, signature, topicsOf, paramsOf, check, explain, hint, points, stars, adapt, createSession };
}));
