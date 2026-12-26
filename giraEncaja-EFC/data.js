/**
 * Gira y encaja: curated level table, hand written for this game (not generated).
 * SKILLS is the learning path in teaching order (Sorby: rotation, projection, cross sections, folding, flat patterns). `from` is the first
 * age band where the skill is offered. LEVELS[skill][band] holds the parameters; arrays have three entries, one per sub level (1 easy .. 3 hard).
 * Common keys: dim (2 flat, 3 cubes), cells (number of squares or cubes), options (how many pictures to choose from), bound (largest extent
 * x, y, z of a figure), rots (quarter turns that can separate target and answer, flat only), mirror (a mirror image is a wrong option).
 * Marks and colours of the options live in the game (they only change the look).
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.GiraEncajaData = factory();
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const BANDS = ['b56', 'b78', 'b910', 'b1112', 'b13', 'adult'];
    /** Learning path: id, first band that offers it. */
    const SKILLS = [
        { id: 'hands', from: 'b56' }, { id: 'rot2', from: 'b56' }, { id: 'rot3', from: 'b78' }, { id: 'mirror', from: 'b56' },
        { id: 'views', from: 'b910' }, { id: 'count', from: 'b56' }, { id: 'fold', from: 'b56' }, { id: 'section', from: 'b910' },
        { id: 'nets', from: 'b910' }, { id: 'fit', from: 'b56' },
    ];

    const f = (cells, options, rots, mirror, bound) => ({ dim: 2, cells, options, rots, mirror, bound });
    const c = (cells, options, mirror, bound) => ({ dim: 3, cells, options, rots: [], mirror, bound: bound || [3, 3, 3] });

    const LEVELS = {
        hands: {
            b56: { dim: 2, cells: [5, 5, 6], bound: [3, 3, 1], turns: [1, 2, 3] }, b78: { dim: 2, cells: [5, 5, 6], bound: [3, 3, 1], turns: [1, 2, 3] },
            b910: { dim: 2, cells: [5, 6, 6], bound: [4, 4, 1], turns: [1, 2, 3] }, b1112: { dim: 3, cells: [4, 5, 5], bound: [3, 3, 3], turns: [1, 2, 3] },
            b13: { dim: 3, cells: [5, 5, 6], bound: [3, 3, 3], turns: [1, 2, 3] }, adult: { dim: 3, cells: [5, 6, 6], bound: [3, 3, 3], turns: [1, 2, 3] },
        },
        rot2: {
            b56: f([4, 5, 5], 2, [2], false, [3, 3, 1]), b78: f([4, 5, 6], 3, [1, 2, 3], false, [4, 4, 1]), b910: f([5, 6, 6], 3, [1, 2, 3], true, [4, 4, 1]),
            b1112: f([5, 6, 6], 3, [1, 2, 3], true, [4, 4, 1]), b13: f([6, 6, 7], 4, [1, 2, 3], true, [4, 4, 1]), adult: f([6, 7, 7], 4, [1, 2, 3], true, [4, 4, 1]),
        },
        rot3: {
            b78: c([4, 4, 5], 2, false), b910: c([5, 5, 5], 3, false), b1112: c([5, 5, 6], 3, true), b13: c([6, 6, 7], 4, true), adult: c([7, 7, 8], 4, true),
        },
        mirror: {
            b56: f([4, 4, 5], 2, [1, 2, 3], true, [3, 3, 1]), b78: f([4, 5, 5], 3, [1, 2, 3], true, [4, 4, 1]), b910: f([5, 5, 6], 3, [1, 2, 3], true, [4, 4, 1]),
            b1112: c([5, 5, 6], 3, true), b13: c([6, 6, 7], 4, true), adult: c([7, 7, 8], 4, true),
        },
        views: {
            b910: { grid: [3, 3], hmax: 2, n: [4, 5, 6], options: 3, modes: ['view', 'view', 'figure'] },
            b1112: { grid: [3, 3], hmax: 3, n: [5, 6, 7], options: 3, modes: ['view', 'figure', 'figure'] },
            b13: { grid: [3, 3], hmax: 3, n: [6, 7, 8], options: 4, modes: ['view', 'figure', 'figure'] },
            adult: { grid: [4, 3], hmax: 3, n: [7, 8, 9], options: 4, modes: ['figure', 'figure', 'figure'] },
        },
        count: {
            b56: { grid: [2, 2], hmax: 2, n: [3, 4, 5], hid: [[0, 0], [0, 0], [1, 9]], options: 3 },
            b78: { grid: [3, 3], hmax: 3, n: [5, 7, 9], hid: [[0, 0], [1, 2], [2, 9]], options: 3 },
            b910: { grid: [3, 3], hmax: 3, n: [7, 9, 11], hid: [[1, 2], [2, 4], [3, 9]], options: 4 },
            b1112: { grid: [3, 3], hmax: 4, n: [9, 11, 13], hid: [[2, 4], [3, 6], [4, 9]], options: 4 },
            b13: { grid: [3, 3], hmax: 4, n: [11, 13, 15], hid: [[3, 6], [4, 8], [5, 9]], options: 4 },
            adult: { grid: [4, 3], hmax: 4, n: [13, 16, 19], hid: [[4, 8], [5, 10], [6, 12]], options: 4 },
        },
        fold: {
            b56: { size: 4, folds: [1, 1, 1], punches: [1, 1, 2], options: 2 }, b78: { size: 4, folds: [1, 2, 2], punches: [1, 1, 2], options: 3 },
            b910: { size: 4, folds: [2, 2, 2], punches: [1, 2, 2], options: 3 }, b1112: { size: 8, folds: [2, 2, 3], punches: [1, 2, 2], options: 4 },
            b13: { size: 8, folds: [2, 3, 3], punches: [2, 2, 3], options: 4 }, adult: { size: 8, folds: [3, 3, 3], punches: [2, 3, 3], options: 4 },
        },
        section: {
            b910: { grid: [3, 3], hmax: 3, n: [6, 7, 8], options: 3 }, b1112: { grid: [3, 3], hmax: 3, n: [7, 8, 9], options: 3 },
            b13: { grid: [3, 3], hmax: 4, n: [8, 9, 10], options: 4 }, adult: { grid: [4, 3], hmax: 4, n: [9, 11, 13], options: 4 },
        },
        nets: {
            b910: { options: 3 }, b1112: { options: 3 }, b13: { options: 4 }, adult: { options: 4 },
        },
        fit: {
            b56: { hole: [3, 4, 4], rest: [3, 4, 4], options: 2, bound: [4, 3, 1] }, b78: { hole: [4, 4, 5], rest: [4, 5, 5], options: 3, bound: [4, 4, 1] },
            b910: { hole: [4, 5, 5], rest: [5, 5, 6], options: 3, bound: [4, 4, 1] }, b1112: { hole: [5, 5, 6], rest: [5, 6, 6], options: 3, bound: [4, 4, 1] },
            b13: { hole: [5, 6, 6], rest: [6, 6, 7], options: 4, bound: [4, 4, 1] }, adult: { hole: [6, 6, 7], rest: [6, 7, 7], options: 4, bound: [4, 4, 1] },
        },
    };

    const bandIndex = band => Math.max(0, BANDS.indexOf(band));
    /** Skills offered to an age band, in path order. */
    const skillsFor = band => SKILLS.filter(s => bandIndex(s.from) <= bandIndex(band)).map(s => s.id);
    /** Parameters of a skill for a band (a band below the first one uses the first; null when the skill does not exist). */
    function params(skill, band) {
        const t = LEVELS[skill];
        if (!t) return null;
        if (t[band]) return t[band];
        for (let i = bandIndex(band); i < BANDS.length; i++) if (t[BANDS[i]]) return t[BANDS[i]];
        return null;
    }

    return { BANDS, SKILLS, LEVELS, skillsFor, params };
}));
