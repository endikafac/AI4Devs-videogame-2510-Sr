/**
 * Gira y encaja: curated level table, hand written for this game (not generated).
 * One row per age band (same ids as platform/agelevel.js). Inside a band the game moves between three sub levels (1 easy .. 3 hard)
 * that only change the number of cells; the adaptive rule is in engine.js.
 *   dim      2 = flat figures made of squares, 3 = figures made of cubes (drawn isometric)
 *   cells    [sub1, sub2, sub3] number of squares or cubes
 *   options  how many figures the child chooses from
 *   rots     flat figures only: quarter turns (clockwise) that can separate the target from the right answer
 *   mirror   true from b910: one wrong option is the mirror image of the target (turning never gives a mirror image)
 *   bound    largest extent of a figure along x, y (and z for cubes)
 * Marks and colours of the options live in the game (they only change the look).
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.GiraEncajaData = factory();
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const BANDS = ['b56', 'b78', 'b910', 'b1112', 'b13', 'adult'];

    const LEVELS = {
        b56: { dim: 2, cells: [4, 5, 5], options: 2, rots: [2], mirror: false, bound: [3, 3, 1] },
        b78: { dim: 2, cells: [4, 5, 6], options: 3, rots: [1, 2, 3], mirror: false, bound: [4, 4, 1] },
        b910: { dim: 2, cells: [5, 6, 6], options: 3, rots: [1, 2, 3], mirror: true, bound: [4, 4, 1] },
        b1112: { dim: 3, cells: [5, 5, 6], options: 3, rots: [], mirror: true, bound: [3, 3, 3] },
        b13: { dim: 3, cells: [6, 6, 7], options: 4, rots: [], mirror: true, bound: [3, 3, 3] },
        adult: { dim: 3, cells: [7, 7, 8], options: 4, rots: [], mirror: true, bound: [3, 3, 3] },
    };

    return { BANDS, LEVELS };
}));
