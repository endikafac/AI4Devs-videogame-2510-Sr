/**
 * Monedas y compras: curated data, hand written for this game (not generated).
 * All money is in whole cents (integers), so there is never a floating point error. Euro coins: 1, 2, 5, 10, 20, 50, 100, 200;
 * euro notes used in the game: 500, 1000, 2000, 5000, 10000 (5, 10, 20, 50, 100 euros).
 * Levels: 1 whole euros up to 20; 2 whole euros up to 100; 3 cents in tens; 4 cents in fives; 5 any cents (decimals); 6 bigger amounts.
 * Per level: denoms = coins and notes that appear; step = smallest unit of the amounts; count = [min, max] pieces to count and the cap of the
 * total; price = [min, max] of a price (exact payment and change); good = [min, max] of one priced product; goods = [min, max] products
 * in a shopping list; sumCap = cap of the shopping list total.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.MonedasData = factory();
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const COINS = [1, 2, 5, 10, 20, 50, 100, 200];
    const NOTES = [500, 1000, 2000, 5000, 10000];

    const GOODS = [
        { key: 'bread', ico: '🍞' }, { key: 'milk', ico: '🥛' }, { key: 'apple', ico: '🍎' }, { key: 'pencil', ico: '✏️' },
        { key: 'notebook', ico: '📓' }, { key: 'ball', ico: '⚽' }, { key: 'icecream', ico: '🍦' }, { key: 'juice', ico: '🧃' },
        { key: 'banana', ico: '🍌' }, { key: 'book', ico: '📘' }, { key: 'cheese', ico: '🧀' }, { key: 'sticker', ico: '⭐' },
    ];

    const LEVELS = {
        1: { denoms: [100, 200, 500, 1000, 2000], step: 100, count: [2, 4, 2000], price: [100, 3000], good: [100, 1000], goods: [2, 2], sumCap: 2000 },
        2: { denoms: [100, 200, 500, 1000, 2000, 5000], step: 100, count: [3, 5, 10000], price: [100, 9900], good: [100, 4000], goods: [2, 3], sumCap: 10000 },
        3: { denoms: [10, 20, 50, 100, 200, 500, 1000], step: 10, count: [3, 5, 3000], price: [10, 2000], good: [10, 990], goods: [2, 3], sumCap: 3000 },
        4: { denoms: [5, 10, 20, 50, 100, 200, 500, 1000, 2000], step: 5, count: [3, 6, 5000], price: [5, 3000], good: [5, 1995], goods: [2, 3], sumCap: 5000 },
        5: { denoms: [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000], step: 1, count: [3, 6, 10000], price: [1, 5000], good: [1, 2999], goods: [3, 4], sumCap: 10000 },
        6: { denoms: [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000], step: 1, count: [4, 7, 20000], price: [1, 10000], good: [1, 4999], goods: [3, 4], sumCap: 20000 },
    };

    return { meta: { currency: 'EUR', unit: 'cents' }, COINS, NOTES, GOODS, LEVELS };
}));
