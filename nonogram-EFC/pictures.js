/**
 * Pixel Detective - the picture catalogue (data only). 41 original pixel pictures.
 * Each picture: id, size (5 | 8 | 10), lv (difficulty rank inside its size, 1 to 8), theme, n (names es|en|eu|gl|ca|fr)
 * and rows: '.' is an empty cell, any other character is a colour key of NG_PALETTE (filled cell).
 * Every picture is checked by the solver in tests/unit/nonogram.test.mjs: it must be solvable by line logic alone,
 * hence its solution is unique.
 */
(function (root, factory) {
    var d = factory();
    if (typeof module === 'object' && module.exports) module.exports = d;
    else { root.NG_PALETTE = d.palette; root.NG_PICS = d.pics; }
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';
    var palette = {
        r: '#ef4444', o: '#f97316', y: '#facc15', g: '#22c55e', d: '#15803d', b: '#3b82f6', l: '#38bdf8',
        p: '#a855f7', m: '#ec4899', n: '#92400e', k: '#334155', w: '#f1f5f9', a: '#94a3b8', t: '#14b8a6'
    };
    function P(id, size, lv, theme, n, rows) { return { id: id, size: size, lv: lv, theme: theme, n: n, rows: rows }; }
    var pics = [
        // ---------- 5x5 ----------
        P('apple', 5, 1, 'food', 'Manzana|Apple|Sagarra|Mazá|Poma|Pomme', ['..ng.', '.rrr.', 'rrrrr', 'rrrrr', '.rrr.']),
        P('tree5', 5, 1, 'nature', 'Árbol|Tree|Zuhaitza|Árbore|Arbre|Arbre', ['.ggg.', 'ggggg', '.ggg.', '..n..', '..n..']),
        P('house5', 5, 2, 'general', 'Casa|House|Etxea|Casa|Casa|Maison', ['..r..', '.rrr.', 'rrrrr', 'ooooo', 'oonoo']),
        P('heart', 5, 2, 'general', 'Corazón|Heart|Bihotza|Corazón|Cor|Cœur', ['.r.r.', 'rrrrr', 'rrrrr', '.rrr.', '..r..']),
        P('fish5', 5, 3, 'animals', 'Pez|Fish|Arraina|Peixe|Peix|Poisson', ['.....', '.bb.b', 'bbbbb', '.bb.b', '.....']),
        P('star5', 5, 3, 'space', 'Estrella|Star|Izarra|Estrela|Estrella|Étoile', ['..y..', '.yyy.', 'yyyyy', '.yyy.', '.y.y.']),
        P('cat5', 5, 4, 'animals', 'Gato|Cat|Katua|Gato|Gat|Chat', ['o...o', 'ooooo', 'o.o.o', 'ooooo', '.ooo.']),
        P('flower5', 5, 4, 'nature', 'Flor|Flower|Lorea|Flor|Flor|Fleur', ['.mmm.', 'mmymm', '.mmm.', '..g..', '.gg..']),
        P('rocket5', 5, 5, 'space', 'Cohete|Rocket|Suziria|Foguete|Coet|Fusée', ['..w..', '.www.', '.wbw.', '.www.', 'r.o.r']),
        P('boat5', 5, 5, 'vehicles', 'Velero|Sailboat|Belaontzia|Veleiro|Veler|Voilier', ['..nw.', '.wnww', 'wwnww', 'bbbbb', '.bbb.']),
        P('note5', 5, 6, 'music', 'Nota musical|Music note|Musika-nota|Nota musical|Nota musical|Note de musique', ['..kk.', '..k.k', '..k..', 'kkk..', 'kk...']),
        P('icecream5', 5, 6, 'food', 'Helado|Ice cream|Izozkia|Xeado|Gelat|Glace', ['.mmm.', 'mmmmm', 'mmmmm', '.ooo.', '..o..']),
        P('robot5', 5, 7, 'robots', 'Robot|Robot|Robota|Robot|Robot|Robot', ['..k..', 'aaaaa', 'a.a.a', 'aaaaa', 'a.a.a']),
        P('moon5', 5, 8, 'space', 'Luna|Moon|Ilargia|Lúa|Lluna|Lune', ['.yyy.', 'yy...', 'y....', 'yy...', '.yyy.']),
        // ---------- 8x8 ----------
        P('sun8', 8, 1, 'nature', 'Sol|Sun|Eguzkia|Sol|Sol|Soleil', ['...yy...', '.y.yy.y.', '..yyyy..', 'yyyyyyyy', 'yyyyyyyy', '..yyyy..', '.y.yy.y.', '...yy...']),
        P('pine8', 8, 1, 'nature', 'Pino|Pine tree|Pinua|Piñeiro|Pi|Sapin', ['...dd...', '..dddd..', '.dddddd.', '..dddd..', '.dddddd.', 'dddddddd', '...nn...', '...nn...']),
        P('house8', 8, 2, 'vehicles', 'Casa|House|Etxea|Casa|Casa|Maison', ['...rr...', '..rrrr..', '.rrrrrr.', 'rrrrrrrr', '.oooooo.', '.o.oo.o.', '.o.oo.o.', '.oonnoo.']),
        P('car8', 8, 2, 'vehicles', 'Coche|Car|Autoa|Coche|Cotxe|Voiture', ['........', '..bbbb..', '.bb..bb.', 'bbbbbbbb', 'bbbbbbbb', '.kk..kk.', '.kk..kk.', '........']),
        P('butterfly8', 8, 3, 'animals', 'Mariposa|Butterfly|Tximeleta|Bolboreta|Papallona|Papillon', ['mm....mm', 'mmm..mmm', 'mmmkkmmm', '.mmkkmm.', '.mmkkmm.', 'mmmkkmmm', 'mmm..mmm', 'mm....mm']),
        P('duck8', 8, 3, 'animals', 'Pato|Duck|Ahatea|Pato|Ànec|Canard', ['...yy...', '..yyyy..', '.oyyyy..', '..yyy...', '.yyyyyy.', 'yyyyyyyy', '.yyyyyy.', '..oo.oo.']),
        P('cupcake8', 8, 4, 'food', 'Magdalena|Cupcake|Madalena|Madalena|Magdalena|Muffin', ['...rr...', '..mmmm..', '.mmmmmm.', 'mmmmmmmm', '.oooooo.', '.o.oo.o.', '.o.oo.o.', '..oooo..']),
        P('fish8', 8, 4, 'animals', 'Pez|Fish|Arraina|Peixe|Peix|Poisson', ['........', '..bbb..b', '.bbbbb.b', 'bbbbbbbb', '.bbbbb.b', '..bbb..b', '........', '........']),
        P('rocket8', 8, 5, 'space', 'Cohete|Rocket|Suziria|Foguete|Coet|Fusée', ['...rr...', '..wwww..', '..wwww..', '..wbbw..', '..wwww..', '.rwwwwr.', 'rr.oo.rr', '...oo...']),
        P('cat8', 8, 5, 'animals', 'Gato|Cat|Katua|Gato|Gat|Chat', ['oo....oo', 'ooo..ooo', 'oooooooo', 'o.oooo.o', 'oooooooo', 'oo.oo.oo', '.oooooo.', '..oooo..']),
        P('trophy8', 8, 5, 'sports', 'Trofeo|Trophy|Garaikurra|Trofeo|Trofeu|Trophée', ['yyyyyyyy', 'y.yyyy.y', 'y.yyyy.y', '.yyyyyy.', '..yyyy..', '...yy...', '...yy...', '..yyyy..']),
        P('robot8', 8, 6, 'robots', 'Robot|Robot|Robota|Robot|Robot|Robot', ['...kk...', '...kk...', '.aaaaaa.', '.a.aa.a.', '.aaaaaa.', '.a.aa.a.', '.aaaaaa.', 'aa....aa']),
        P('dino8', 8, 6, 'dinosaurs', 'Dinosaurio|Dinosaur|Dinosauroa|Dinosauro|Dinosaure|Dinosaure', ['.gg.....', '.gg.....', '..g.....', '..g.....', '..gggggg', '.ggggggg', '.gggggg.', '.gg..gg.']),
        P('hat8', 8, 7, 'magic', 'Sombrero mágico|Wizard hat|Mago-txapela|Sombreiro de mago|Barret de mag|Chapeau de magicien', ['.....p..', '....pp..', '...ppp..', '...pyp..', '..ppppp.', '..ppppp.', 'bbbbbbbb', '.bbbbbb.']),
        P('planet8', 8, 8, 'space', 'Planeta|Planet|Planeta|Planeta|Planeta|Planète', ['........', '..pppp..', '.pppppp.', 'yyyyyyyy', 'yyyyyyyy', '.pppppp.', '..pppp..', '........']),
        // ---------- 10x10 ----------
        P('boat10', 10, 1, 'vehicles', 'Velero|Sailboat|Belaontzia|Veleiro|Veler|Voilier', ['....nn....', '...wnww...', '..wwnwww..', '.wwwnwwww.', 'wwwwnwwwww', '..........', 'bbbbbbbbbb', '.bbbbbbbb.', '..bbbbbb..', '..........']),
        P('tree10', 10, 1, 'nature', 'Manzano|Apple tree|Sagarrondoa|Maceira|Pomera|Pommier', ['...dddd...', '..dddddd..', '.dddddddd.', 'dddddddddd', 'dddddddddd', '..dddddd..', '....nn....', '....nn....', '....nn....', '...nnnn...']),
        P('rocket10', 10, 2, 'space', 'Cohete|Rocket|Suziria|Foguete|Coet|Fusée', ['....rr....', '...rrrr...', '...wwww...', '..wwwwww..', '..wwbbww..', '..wwbbww..', '..wwwwww..', '.rrwwwwrr.', 'rrr.oo.rrr', '....oo....']),
        P('mushroom10', 10, 2, 'magic', 'Seta mágica|Magic mushroom|Perretxiko magikoa|Cogomelo máxico|Bolet màgic|Champignon magique', ['...rrrr...', '.rrrwwrrr.', 'rrwwrrrwrr', 'rrrrrrrrrr', 'rrrrrrrrrr', '.rrrrrrrr.', '....ww....', '....ww....', '....ww....', '...wwww...']),
        P('car10', 10, 3, 'vehicles', 'Coche|Car|Autoa|Coche|Cotxe|Voiture', ['...bbbb...', '..bb..bb..', '.bbbbbbbb.', 'bbbbbbbbbb', 'bbbbbbbbbb', '.kkk..kkk.', '.kkk..kkk.', '..........', 'gggggggggg', 'gggggggggg']),
        P('whale10', 10, 3, 'animals', 'Ballena|Whale|Balea|Balea|Balena|Baleine', ['....l.l...', '.....l....', '..bbbbb..b', '.bbbbbbb.b', 'bbbbbbbbbb', 'bbbbbbbbbb', '.bbbbbbbb.', '..bbbbbb..', '..........', 'llllllllll']),
        P('castle10', 10, 4, 'magic', 'Castillo|Castle|Gaztelua|Castelo|Castell|Château', ['a.a.aa.a.a', 'aaaaaaaaaa', '.aaaaaaaa.', '.aa.aa.aa.', '.aaaaaaaa.', '.aaaaaaaa.', '.aaa..aaa.', '.aaa..aaa.', '.aaa..aaa.', 'gggggggggg']),
        P('notes10', 10, 4, 'music', 'Notas|Music notes|Musika-notak|Notas musicais|Notes musicals|Notes de musique', ['...kkkkkk.', '...kkkkkk.', '...k....k.', '...k....k.', '...k....k.', '...k....k.', '.kkkk.kkkk', '.kkkk.kkkk', '..kk...kk.', '..........']),
        P('trex10', 10, 5, 'dinosaurs', 'Tiranosaurio|T-rex|Tirano-sauroa|Tiranosauro|Tiranosaure|Tyrannosaure', ['......ggg.', '.....ggggg', '.....gg.gg', '.....ggggg', 'g....gg...', 'gg..ggg...', 'ggggggggg.', '.ggggggg..', '..gg..gg..', '..gg..ggg.']),
        P('robot10', 10, 6, 'robots', 'Robot|Robot|Robota|Robot|Robot|Robot', ['....kk....', '....kk....', '.aaaaaaaa.', '.a..aa..a.', '.aaaaaaaa.', '.a.aaaa.a.', '.aaaaaaaa.', '..aaaaaa..', '.aa....aa.', '.aa....aa.']),
        P('ufo10', 10, 7, 'space', 'Platillo volante|Flying saucer|Plater hegalaria|Platillo voador|Plat volador|Soucoupe volante', ['..........', '....ll....', '...llll...', '..llllll..', 'aaaaaaaaaa', 'aaayaayaaa', '.aaaaaaaa.', '..y.yy.y..', '...yyyy...', '....yy....']),
        P('pirate10', 10, 8, 'vehicles', 'Barco pirata|Pirate ship|Ontzi piratak|Barco pirata|Vaixell pirata|Bateau pirate', ['....nrr...', '...wnw....', '..wwnww...', '.wwwnwww..', '.wwwnwww..', '....n.....', 'nnnnnnnnnn', '.nnnnnnnn.', '..nnnnnn..', 'bbbbbbbbbb'])
    ];
    return { palette: palette, pics: pics };
});
