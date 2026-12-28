/**
 * Snake: word list for the Words mode, hand written for this game (not generated).
 * Each entry has the same word in es, en and eu, short and everyday, grouped by theme. The engine spells the word in the chosen
 * language (accents and the letter n with tilde are removed when spelling, so no entry may need one), and shows the translation in
 * another language as the clue. The Basque column has not been reviewed by a native speaker (see docs/review-pending-snake.md).
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.SnakeData = factory();
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const LANGS = ['es', 'en', 'eu'];
    const BANDS = ['b56', 'b78', 'b910', 'b1112', 'b13', 'adult'];
    // theme, es, en, eu
    const RAW = [
        ['animals', 'gato', 'cat', 'katua'], ['animals', 'perro', 'dog', 'txakurra'], ['animals', 'pez', 'fish', 'arraina'],
        ['animals', 'pájaro', 'bird', 'txoria'], ['animals', 'vaca', 'cow', 'behia'], ['animals', 'cerdo', 'pig', 'txerria'],
        ['animals', 'caballo', 'horse', 'zaldia'], ['animals', 'lobo', 'wolf', 'otsoa'], ['animals', 'oso', 'bear', 'hartza'],
        ['body', 'mano', 'hand', 'eskua'], ['body', 'pie', 'foot', 'oina'], ['body', 'ojo', 'eye', 'begia'],
        ['body', 'nariz', 'nose', 'sudurra'], ['body', 'boca', 'mouth', 'ahoa'],
        ['colours', 'rojo', 'red', 'gorria'], ['colours', 'verde', 'green', 'berdea'], ['colours', 'azul', 'blue', 'urdina'],
        ['colours', 'blanco', 'white', 'zuria'], ['colours', 'negro', 'black', 'beltza'],
        ['food', 'manzana', 'apple', 'sagarra'], ['food', 'pera', 'pear', 'udarea'], ['food', 'queso', 'cheese', 'gazta'],
        ['food', 'huevo', 'egg', 'arrautza'], ['food', 'pan', 'bread', 'ogia'], ['food', 'leche', 'milk', 'esnea'],
        ['home', 'casa', 'house', 'etxea'], ['home', 'mesa', 'table', 'mahaia'], ['home', 'puerta', 'door', 'atea'],
        ['home', 'silla', 'chair', 'aulkia'], ['home', 'cama', 'bed', 'ohea'], ['home', 'libro', 'book', 'liburua'],
        ['transport', 'coche', 'car', 'autoa'], ['transport', 'tren', 'train', 'trena'], ['transport', 'barco', 'boat', 'untzia'],
        ['nature', 'sol', 'sun', 'eguzkia'], ['nature', 'luna', 'moon', 'ilargia'], ['nature', 'agua', 'water', 'ura'],
        ['nature', 'árbol', 'tree', 'zuhaitza'], ['nature', 'flor', 'flower', 'lorea'], ['nature', 'nube', 'cloud', 'hodeia'],
        ['nature', 'lluvia', 'rain', 'euria'], ['nature', 'fuego', 'fire', 'sua'], ['nature', 'piedra', 'stone', 'harria'],
        ['nature', 'mar', 'sea', 'itsasoa'], ['nature', 'monte', 'mountain', 'mendia'],
        ['school', 'escuela', 'school', 'eskola'], ['school', 'amigo', 'friend', 'laguna'], ['school', 'pelota', 'ball', 'pilota'],
        ['time', 'noche', 'night', 'gaua'], ['time', 'día', 'day', 'eguna'],
    ];
    const WORDS = RAW.map(r => ({ theme: r[0], es: r[1], en: r[2], eu: r[3] }));

    /** Upper case letters A to Z only: accents are removed. */
    function spell(text) { return String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z]/g, ''); }

    return { LANGS, BANDS, WORDS, spell };
}));
