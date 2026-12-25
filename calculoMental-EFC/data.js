/**
 * Cálculo mental: curated level table, hand written for this game (not generated).
 * One entry per age band (same ids as platform/agelevel.js); inside a band, one list of three sub levels (1 easy .. 3 hard) per strategy
 * topic. The engine reads the parameters; the adaptive rule is in engine.js. A band only lists the topics it teaches.
 *
 *   make10        t target (10, 20, 100, ...), min smallest first number, step first number is a multiple of step, forms of the question
 *   doubles       types double | near | half, max biggest number (for half: biggest result), step numbers are multiples of step
 *   compensation  types add | sub, unit (10, 100, 1000), kMax multiples of unit, dMin..dMax how far from the round number, aMax
 *   split         types add | sub | mul, aHi, bHi, cross (a column may carry or borrow), mulA / mulB (two digit by one digit)
 *   times         types x10 x100 d10 d100 x5 x9 x11 x25 x4, max biggest number
 *   percent       pcts list of percentages, max biggest base
 *   estimate      types round10 round100 round1000 estAdd estSub estMul line; hi (round*), eHi and eUnit (estAdd/estSub), mHi and
 *                 bMax (estMul), span and tol (line: percent of the span that still counts as right)
 *   sense         types more | place | max | between | next, hi, deltas (more), steps (next)
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.CalculoMentalData = factory();
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const BANDS = ['b56', 'b78', 'b910', 'b1112', 'b13', 'adult'];
    const TOPICS = ['make10', 'doubles', 'compensation', 'split', 'times', 'percent', 'estimate', 'sense'];
    const ALL = ['gap', 'gapL', 'sub'];

    const LEVELS = {
        b56: {
            make10: [{ t: 10, min: 1, step: 1, forms: ['gap'] }, { t: 10, min: 1, step: 1, forms: ALL }, { t: 20, min: 11, step: 1, forms: ALL }],
            doubles: [{ types: ['double'], max: 6 }, { types: ['double', 'half'], max: 10 }, { types: ['double', 'near', 'half'], max: 10 }],
            sense: [
                { types: ['more', 'next'], hi: 20, deltas: [1], steps: [1, 2] },
                { types: ['more', 'max', 'next'], hi: 50, deltas: [1, 10], steps: [1, 2, 5, 10] },
                { types: ['more', 'max', 'between', 'next'], hi: 100, deltas: [1, 10], steps: [2, 5, 10] },
            ],
        },
        b78: {
            make10: [{ t: 20, min: 1, step: 1, forms: ALL }, { t: 100, min: 10, step: 10, forms: ALL }, { t: 100, min: 1, step: 1, forms: ALL }],
            doubles: [{ types: ['double', 'near', 'half'], max: 10 }, { types: ['double', 'near', 'half'], max: 25 }, { types: ['double', 'near', 'half'], max: 50 }],
            compensation: [
                { types: ['add'], unit: 10, kMax: 5, dMin: 1, dMax: 1, aMax: 40 },
                { types: ['add'], unit: 10, kMax: 9, dMin: 1, dMax: 2, aMax: 60 },
                { types: ['add', 'sub'], unit: 10, kMax: 9, dMin: 1, dMax: 2, aMax: 99 },
            ],
            split: [
                { types: ['add'], aHi: 40, bHi: 30, cross: false },
                { types: ['add', 'sub'], aHi: 60, bHi: 40, cross: false },
                { types: ['add', 'sub'], aHi: 99, bHi: 60, cross: true },
            ],
            estimate: [
                { types: ['round10'], hi: 99 },
                { types: ['round10', 'line'], hi: 99, span: 100, tol: 10 },
                { types: ['round10', 'line'], hi: 99, span: 100, tol: 6 },
            ],
            sense: [
                { types: ['more', 'max', 'next', 'place'], hi: 100, deltas: [1, 10], steps: [2, 5, 10] },
                { types: ['more', 'max', 'between', 'next', 'place'], hi: 1000, deltas: [1, 10, 100], steps: [2, 3, 4, 5, 10, 20, 25, 50] },
                { types: ['more', 'max', 'between', 'next', 'place'], hi: 1000, deltas: [1, 10, 100], steps: [3, 4, 20, 25, 50, 100] },
            ],
        },
        b910: {
            make10: [{ t: 100, min: 1, step: 1, forms: ALL }, { t: 1000, min: 100, step: 100, forms: ALL }, { t: 1000, min: 10, step: 10, forms: ALL }],
            doubles: [{ types: ['double', 'near', 'half'], max: 50 }, { types: ['double', 'near', 'half'], max: 100 }, { types: ['double', 'near', 'half'], max: 250 }],
            compensation: [
                { types: ['add', 'sub'], unit: 10, kMax: 19, dMin: 1, dMax: 3, aMax: 150 },
                { types: ['add', 'sub'], unit: 100, kMax: 9, dMin: 1, dMax: 3, aMax: 900 },
                { types: ['add', 'sub'], unit: 100, kMax: 9, dMin: 1, dMax: 6, aMax: 999 },
            ],
            split: [
                { types: ['add', 'sub'], aHi: 99, bHi: 99, cross: true },
                { types: ['add', 'sub'], aHi: 999, bHi: 99, cross: true },
                { types: ['add', 'sub', 'mul'], aHi: 999, bHi: 99, cross: true, mulA: 25, mulB: 6 },
            ],
            times: [
                { types: ['x10', 'd10'], max: 99 },
                { types: ['x10', 'x100', 'd10', 'd100', 'x5'], max: 99 },
                { types: ['x10', 'x100', 'd10', 'd100', 'x5', 'x9'], max: 99 },
            ],
            estimate: [
                { types: ['round10', 'estAdd'], hi: 99, eHi: 99, eUnit: 10 },
                { types: ['round10', 'round100', 'estAdd', 'estSub', 'line'], hi: 999, eHi: 99, eUnit: 10, span: 1000, tol: 8 },
                { types: ['round100', 'estAdd', 'estSub', 'estMul', 'line'], hi: 999, eHi: 999, eUnit: 100, mHi: 99, bMax: 9, span: 1000, tol: 5 },
            ],
            sense: [
                { types: ['more', 'max', 'between', 'next', 'place'], hi: 1000, deltas: [1, 10, 100], steps: [25, 50, 100] },
                { types: ['more', 'max', 'between', 'next', 'place'], hi: 10000, deltas: [10, 100, 1000], steps: [25, 50, 100, 250] },
                { types: ['more', 'max', 'between', 'next', 'place'], hi: 10000, deltas: [10, 100, 1000], steps: [125, 250, 500, 1000] },
            ],
        },
        b1112: {
            make10: [{ t: 1000, min: 10, step: 10, forms: ALL }, { t: 1000, min: 5, step: 5, forms: ALL }, { t: 10000, min: 100, step: 100, forms: ALL }],
            doubles: [
                { types: ['double', 'half'], max: 500, step: 5 },
                { types: ['double', 'half'], max: 1000, step: 5 },
                { types: ['double', 'half'], max: 2500, step: 25 },
            ],
            compensation: [
                { types: ['add', 'sub'], unit: 100, kMax: 9, dMin: 1, dMax: 6, aMax: 999 },
                { types: ['add', 'sub'], unit: 100, kMax: 19, dMin: 1, dMax: 9, aMax: 1999 },
                { types: ['add', 'sub'], unit: 1000, kMax: 9, dMin: 1, dMax: 12, aMax: 9999 },
            ],
            split: [
                { types: ['add', 'sub'], aHi: 999, bHi: 999, cross: true },
                { types: ['add', 'sub', 'mul'], aHi: 999, bHi: 999, cross: true, mulA: 49, mulB: 9 },
                { types: ['add', 'sub', 'mul'], aHi: 9999, bHi: 999, cross: true, mulA: 99, mulB: 9 },
            ],
            times: [
                { types: ['x5', 'x9', 'x100', 'd100'], max: 99 },
                { types: ['x5', 'x9', 'x11', 'x4'], max: 99 },
                { types: ['x5', 'x9', 'x11', 'x25', 'x4'], max: 150 },
            ],
            percent: [
                { pcts: [10, 50], max: 200 },
                { pcts: [10, 50, 25, 20], max: 400 },
                { pcts: [10, 50, 25, 20, 5, 75], max: 400 },
            ],
            estimate: [
                { types: ['round100', 'estAdd', 'estSub', 'line'], hi: 9999, eHi: 999, eUnit: 100, span: 10000, tol: 6 },
                { types: ['round100', 'estAdd', 'estSub', 'estMul', 'line'], hi: 9999, eHi: 999, eUnit: 100, mHi: 99, bMax: 9, span: 10000, tol: 5 },
                { types: ['round1000', 'estAdd', 'estSub', 'estMul', 'line'], hi: 99999, eHi: 9999, eUnit: 1000, mHi: 99, bMax: 99, span: 10000, tol: 4 },
            ],
            sense: [
                { types: ['more', 'max', 'between', 'next', 'place'], hi: 100000, deltas: [100, 1000, 10000], steps: [250, 500, 1000] },
                { types: ['more', 'max', 'between', 'next', 'place'], hi: 100000, deltas: [100, 1000, 10000], steps: [125, 250, 1500, 2500] },
                { types: ['more', 'max', 'between', 'next', 'place'], hi: 1000000, deltas: [1000, 10000, 100000], steps: [1500, 2500, 5000, 12500] },
            ],
        },
        b13: {
            compensation: [
                { types: ['add', 'sub'], unit: 100, kMax: 19, dMin: 1, dMax: 12, aMax: 1999 },
                { types: ['add', 'sub'], unit: 1000, kMax: 9, dMin: 1, dMax: 12, aMax: 9999 },
                { types: ['add', 'sub'], unit: 1000, kMax: 19, dMin: 5, dMax: 25, aMax: 19999 },
            ],
            split: [
                { types: ['add', 'sub', 'mul'], aHi: 999, bHi: 999, cross: true, mulA: 99, mulB: 9 },
                { types: ['add', 'sub', 'mul'], aHi: 9999, bHi: 999, cross: true, mulA: 99, mulB: 9 },
                { types: ['add', 'sub', 'mul'], aHi: 9999, bHi: 999, cross: true, mulA: 199, mulB: 9 },
            ],
            times: [
                { types: ['x9', 'x11', 'x25', 'x4', 'x5'], max: 99 },
                { types: ['x9', 'x11', 'x25', 'x4', 'x5', 'x100', 'd100'], max: 150 },
                { types: ['x9', 'x11', 'x25', 'x4', 'x5', 'x100', 'd100'], max: 400 },
            ],
            percent: [
                { pcts: [10, 50, 25, 20], max: 1000 },
                { pcts: [10, 50, 25, 20, 5, 75, 1], max: 1000 },
                { pcts: [10, 50, 25, 20, 5, 75, 1, 15, 30, 40, 60, 70, 80, 90], max: 1000 },
            ],
            estimate: [
                { types: ['estAdd', 'estSub', 'estMul', 'line'], eHi: 9999, eUnit: 1000, mHi: 99, bMax: 9, span: 100000, tol: 5 },
                { types: ['round1000', 'estAdd', 'estSub', 'estMul', 'line'], hi: 99999, eHi: 9999, eUnit: 1000, mHi: 99, bMax: 99, span: 100000, tol: 4 },
                { types: ['estAdd', 'estSub', 'estMul', 'line'], eHi: 99999, eUnit: 1000, mHi: 99, bMax: 99, span: 1000000, tol: 3 },
            ],
            sense: [
                { types: ['more', 'max', 'between', 'next', 'place'], hi: 1000000, deltas: [1000, 10000, 100000], steps: [1500, 2500, 5000, 12500] },
                { types: ['more', 'max', 'between', 'next', 'place'], hi: 1000000, deltas: [1000, 10000, 100000], steps: [2500, 7500, 12500, 25000] },
                { types: ['more', 'max', 'between', 'next', 'place'], hi: 1000000, deltas: [10000, 100000], steps: [12500, 37500, 125000] },
            ],
        },
    };
    LEVELS.adult = LEVELS.b13;

    return { BANDS, TOPICS, LEVELS };
}));
