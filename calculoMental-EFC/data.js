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
 *   missing       forms add | subL | subR | mul | div | two (a hidden step), max biggest number, mulMax biggest factor
 *   puzzle        len digit cards, modes max | min | near (the number closest to a target)
 *   order         types build (put the signs in) | eval (patterns of the order of operations), ops, max, patterns
 *   compare       types cmp (which side is greater) | tf (true or false equation), ops, max, mulMax
 *   word          forms gain | groups | groupsLess | share (two step problems), max, mulMax
 * COURSES: school course (primary 1 to 6, secondary 1 and 2, adult) -> the age band it starts in (table D1 of docs/specs/05-course-age-table.md),
 * its first sub level and the tricks it works on (a course only rotates the tricks its band teaches). Secondary 2 and adult share the last band.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.CalculoMentalData = factory();
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const BANDS = ['b56', 'b78', 'b910', 'b1112', 'b13', 'adult'];
    const TOPICS = ['make10', 'doubles', 'compensation', 'split', 'times', 'percent', 'estimate', 'sense', 'missing', 'puzzle', 'order', 'compare', 'word'];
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
            missing: [{ forms: ['add'], max: 10 }, { forms: ['add', 'subL', 'subR'], max: 10 }, { forms: ['add', 'subL', 'subR'], max: 20 }],
            puzzle: [{ len: 2, modes: ['max', 'min'] }, { len: 2, modes: ['max', 'min'] }, { len: 3, modes: ['max', 'min'] }],
            compare: [{ types: ['tf'], ops: ['+'], max: 10 }, { types: ['tf', 'cmp'], ops: ['+'], max: 10 }, { types: ['tf', 'cmp'], ops: ['+', '-'], max: 20 }],
            word: [{ forms: ['gain'], max: 10 }, { forms: ['gain'], max: 20 }, { forms: ['gain', 'groups'], max: 20, mulMax: 4 }],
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
            missing: [{ forms: ['add', 'subL', 'subR'], max: 20 }, { forms: ['add', 'subL', 'subR'], max: 100 }, { forms: ['add', 'subL', 'subR', 'mul', 'div'], max: 100, mulMax: 5 }],
            puzzle: [{ len: 3, modes: ['max', 'min'] }, { len: 3, modes: ['max', 'min', 'near'] }, { len: 4, modes: ['max', 'min', 'near'] }],
            order: [{ types: ['build'], ops: ['+', '-'], max: 9 }, { types: ['build'], ops: ['+', '-'], max: 12 }, { types: ['build'], ops: ['+', '-', '×'], max: 6 }],
            compare: [{ types: ['tf', 'cmp'], ops: ['+', '-'], max: 50 }, { types: ['tf', 'cmp'], ops: ['+', '-'], max: 100 }, { types: ['tf', 'cmp'], ops: ['+', '-', '×'], max: 100, mulMax: 6 }],
            word: [{ forms: ['gain'], max: 50 }, { forms: ['gain', 'groups'], max: 50, mulMax: 5 }, { forms: ['gain', 'groups', 'groupsLess'], max: 100, mulMax: 9 }],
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
                { types: ['round10', 'estAdd', 'apxAdd'], hi: 99, eHi: 99, eUnit: 10 },
                { types: ['round10', 'round100', 'estAdd', 'estSub', 'apxAdd', 'apxSub', 'line'], hi: 999, eHi: 99, eUnit: 10, span: 1000, tol: 8 },
                { types: ['round100', 'estAdd', 'estSub', 'apxAdd', 'apxSub', 'estMul', 'line'], hi: 999, eHi: 999, eUnit: 100, mHi: 99, bMax: 9, span: 1000, tol: 5 },
            ],
            sense: [
                { types: ['more', 'max', 'between', 'next', 'place'], hi: 1000, deltas: [1, 10, 100], steps: [25, 50, 100] },
                { types: ['more', 'max', 'between', 'next', 'place'], hi: 10000, deltas: [10, 100, 1000], steps: [25, 50, 100, 250] },
                { types: ['more', 'max', 'between', 'next', 'place'], hi: 10000, deltas: [10, 100, 1000], steps: [125, 250, 500, 1000] },
            ],
            missing: [{ forms: ['add', 'subL', 'subR', 'mul', 'div'], max: 100, mulMax: 10 }, { forms: ['add', 'subL', 'subR', 'mul', 'div'], max: 1000, mulMax: 10 }, { forms: ['mul', 'div', 'two'], max: 100, mulMax: 9 }],
            puzzle: [{ len: 4, modes: ['max', 'min'] }, { len: 4, modes: ['max', 'min', 'near'] }, { len: 5, modes: ['max', 'min', 'near'] }],
            order: [{ types: ['build', 'eval'], ops: ['+', '-', '×'], max: 9, patterns: ['a+b*c', 'a*b+c'] }, { types: ['build', 'eval'], ops: ['+', '-', '×'], max: 12, patterns: ['a+b*c', 'a*b+c', 'a-b*c'] }, { types: ['build', 'eval'], ops: ['+', '-', '×'], max: 20, patterns: ['a+b*c', 'a*b+c', 'a-b*c', 'a+b*c-d'] }],
            compare: [{ types: ['tf', 'cmp'], ops: ['+', '-', '×'], max: 100, mulMax: 9 }, { types: ['tf', 'cmp'], ops: ['+', '-', '×'], max: 500, mulMax: 9 }, { types: ['tf', 'cmp'], ops: ['+', '-', '×'], max: 1000, mulMax: 12 }],
            word: [{ forms: ['gain', 'groups', 'groupsLess'], max: 100, mulMax: 9 }, { forms: ['gain', 'groups', 'groupsLess', 'share'], max: 200, mulMax: 9 }, { forms: ['gain', 'groups', 'groupsLess', 'share'], max: 500, mulMax: 12 }],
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
                { types: ['round100', 'estAdd', 'estSub', 'apxAdd', 'apxSub', 'line'], hi: 9999, eHi: 999, eUnit: 100, span: 10000, tol: 6 },
                { types: ['round100', 'estAdd', 'estSub', 'apxAdd', 'apxSub', 'estMul', 'line'], hi: 9999, eHi: 999, eUnit: 100, mHi: 99, bMax: 9, span: 10000, tol: 5 },
                { types: ['round1000', 'estAdd', 'estSub', 'apxAdd', 'apxSub', 'estMul', 'line'], hi: 99999, eHi: 9999, eUnit: 1000, mHi: 99, bMax: 99, span: 10000, tol: 4 },
            ],
            sense: [
                { types: ['more', 'max', 'between', 'next', 'place'], hi: 100000, deltas: [100, 1000, 10000], steps: [250, 500, 1000] },
                { types: ['more', 'max', 'between', 'next', 'place'], hi: 100000, deltas: [100, 1000, 10000], steps: [125, 250, 1500, 2500] },
                { types: ['more', 'max', 'between', 'next', 'place'], hi: 1000000, deltas: [1000, 10000, 100000], steps: [1500, 2500, 5000, 12500] },
            ],
            missing: [{ forms: ['add', 'subL', 'subR', 'mul', 'div', 'two'], max: 1000, mulMax: 10 }, { forms: ['add', 'subL', 'subR', 'mul', 'div', 'two'], max: 5000, mulMax: 12 }, { forms: ['mul', 'div', 'two'], max: 1000, mulMax: 15 }],
            puzzle: [{ len: 4, modes: ['max', 'min', 'near'] }, { len: 5, modes: ['max', 'min', 'near'] }, { len: 5, modes: ['min', 'near'] }],
            order: [{ types: ['build', 'eval'], ops: ['+', '-', '×'], max: 12, patterns: ['a+b*c', 'a*b+c', 'a-b*c', '(a+b)*c'] }, { types: ['build', 'eval'], ops: ['+', '-', '×'], max: 20, patterns: ['(a+b)*c', 'a*(b-c)', 'a+b*c-d', 'a*b-c*d'] }, { types: ['eval'], ops: ['+', '-', '×'], max: 30, patterns: ['(a+b)*c', 'a*(b-c)', 'a*b-c*d', 'a+b*c+d*e'] }],
            compare: [{ types: ['tf', 'cmp'], ops: ['+', '-', '×'], max: 1000, mulMax: 12 }, { types: ['tf', 'cmp'], ops: ['+', '-', '×'], max: 5000, mulMax: 15 }, { types: ['tf', 'cmp'], ops: ['+', '-', '×'], max: 10000, mulMax: 25 }],
            word: [{ forms: ['gain', 'groups', 'groupsLess', 'share'], max: 500, mulMax: 12 }, { forms: ['groups', 'groupsLess', 'share'], max: 1000, mulMax: 15 }, { forms: ['groups', 'groupsLess', 'share'], max: 5000, mulMax: 25 }],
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
                { types: ['estAdd', 'estSub', 'apxAdd', 'apxSub', 'estMul', 'line'], eHi: 9999, eUnit: 1000, mHi: 99, bMax: 9, span: 100000, tol: 5 },
                { types: ['round1000', 'estAdd', 'estSub', 'apxAdd', 'apxSub', 'estMul', 'line'], hi: 99999, eHi: 9999, eUnit: 1000, mHi: 99, bMax: 99, span: 100000, tol: 4 },
                { types: ['estAdd', 'estSub', 'apxAdd', 'apxSub', 'estMul', 'line'], eHi: 99999, eUnit: 1000, mHi: 99, bMax: 99, span: 1000000, tol: 3 },
            ],
            sense: [
                { types: ['more', 'max', 'between', 'next', 'place'], hi: 1000000, deltas: [1000, 10000, 100000], steps: [1500, 2500, 5000, 12500] },
                { types: ['more', 'max', 'between', 'next', 'place'], hi: 1000000, deltas: [1000, 10000, 100000], steps: [2500, 7500, 12500, 25000] },
                { types: ['more', 'max', 'between', 'next', 'place'], hi: 1000000, deltas: [10000, 100000], steps: [12500, 37500, 125000] },
            ],
            missing: [{ forms: ['mul', 'div', 'two'], max: 1000, mulMax: 15 }, { forms: ['add', 'subL', 'subR', 'two'], max: 10000, mulMax: 20 }, { forms: ['two', 'mul', 'div'], max: 10000, mulMax: 25 }],
            puzzle: [{ len: 5, modes: ['max', 'min', 'near'] }, { len: 5, modes: ['min', 'near'] }, { len: 5, modes: ['near'] }],
            order: [{ types: ['build', 'eval'], ops: ['+', '-', '×'], max: 20, patterns: ['(a+b)*c', 'a*(b-c)', 'a+b*c-d', 'a*b-c*d'] }, { types: ['eval'], ops: ['+', '-', '×'], max: 30, patterns: ['(a+b)*c', 'a*(b-c)', 'a*b-c*d', 'a+b*c+d*e'] }, { types: ['eval'], ops: ['+', '-', '×'], max: 50, patterns: ['(a+b)*c', 'a*(b-c)', 'a*b-c*d', 'a+b*c+d*e'] }],
            compare: [{ types: ['tf', 'cmp'], ops: ['+', '-', '×'], max: 5000, mulMax: 15 }, { types: ['tf', 'cmp'], ops: ['+', '-', '×'], max: 10000, mulMax: 25 }, { types: ['tf', 'cmp'], ops: ['+', '-', '×'], max: 50000, mulMax: 40 }],
            word: [{ forms: ['groups', 'groupsLess', 'share'], max: 1000, mulMax: 15 }, { forms: ['groups', 'groupsLess', 'share'], max: 5000, mulMax: 25 }, { forms: ['groups', 'groupsLess', 'share'], max: 10000, mulMax: 40 }],
        },
    };
    LEVELS.adult = LEVELS.b13;

    /** Course -> start band, first sub level and the tricks it works on (table D1 of docs/specs/05-course-age-table.md; bands are shared by courses). */
    const COURSES = {
        p1: { band: 'b56', sub: 1, topics: ['make10', 'doubles', 'sense', 'missing', 'puzzle', 'compare', 'word'] },
        p2: { band: 'b78', sub: 1, topics: ['make10', 'doubles', 'split', 'sense', 'missing', 'puzzle', 'compare', 'word', 'order'] },
        p3: { band: 'b78', sub: 2, topics: ['make10', 'doubles', 'compensation', 'split', 'estimate', 'sense', 'missing', 'puzzle', 'compare', 'word', 'order'] },
        p4: { band: 'b910', sub: 1, topics: ['compensation', 'split', 'times', 'estimate', 'sense', 'missing', 'puzzle', 'compare', 'word', 'order'] },
        p5: { band: 'b910', sub: 2, topics: ['split', 'times', 'estimate', 'sense', 'missing', 'puzzle', 'compare', 'word', 'order'] },
        p6: { band: 'b1112', sub: 1, topics: ['compensation', 'times', 'percent', 'estimate', 'missing', 'puzzle', 'compare', 'word', 'order'] },
        e1: { band: 'b1112', sub: 2, topics: ['times', 'percent', 'estimate', 'missing', 'compare', 'word', 'order'] },
        e2: { band: 'b13', sub: 1, topics: ['compensation', 'times', 'percent', 'estimate', 'missing', 'compare', 'word', 'order'] },
        adult: { band: 'adult', sub: 1, topics: ['compensation', 'split', 'times', 'percent', 'estimate', 'order', 'missing', 'word'] },
    };
    const COURSE_IDS = Object.keys(COURSES);
    /** The course a child sees first when only the age band is known. */
    const COURSE_OF_BAND = { b56: 'p1', b78: 'p2', b910: 'p4', b1112: 'p6', b13: 'e2', adult: 'adult' };

    return { BANDS, TOPICS, LEVELS, COURSES, COURSE_IDS, COURSE_OF_BAND };
}));
