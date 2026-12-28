/**
 * GameLadder: small shared helpers for the level ladders of the crossword and the word search.
 * Pure logic (testable in Node) plus per-profile storage keys and the optional window.AgeLevel start level.
 * The same file is shipped inside each game folder.
 *
 *   GameLadder.unlockedUpTo(completed, startIdx, max)   highest open level (1-based)
 *   GameLadder.isUnlocked(level, completed, startIdx, max)
 *   GameLadder.recommended(completed, startIdx, max)    the level to suggest now
 *   GameLadder.pickFresh(build, sigOf, seen, tries)     builds puzzles until one has not been seen
 *   GameLadder.remember(list, sig, cap)                 appends a signature (no duplicates, capped)
 *   GameLadder.startIndex(game, max)                    0-based start from AgeLevel (0 when missing)
 *   GameLadder.storageKey(base)                         base key made per profile (guest keeps base)
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(null);
    else root.GameLadder = factory(root);
})(typeof self !== 'undefined' ? self : this, function (win) {
    'use strict';

    var AGE_LABEL = { b56: '5-6', b78: '7-8', b910: '9-10', b1112: '11-12', b13: '13-17', adult: '18+' };

    var LANGS = ['es', 'en', 'eu', 'gl', 'ca', 'fr'];
    function L(es, en, eu, gl, ca, fr) { return { es: es, en: en, eu: eu, gl: gl, ca: ca, fr: fr }; }
    var TXT = {
        sum: L('Estrellas: {n} de {m}. Nivel recomendado: {l}', 'Stars: {n} of {m}. Recommended level: {l}', 'Izarrak: {n} / {m}. Gomendatutako maila: {l}', 'Estrelas: {n} de {m}. Nivel recomendado: {l}', 'Estrelles: {n} de {m}. Nivell recomanat: {l}', 'Étoiles : {n} sur {m}. Niveau conseillé : {l}'),
        locked: L('Termina el nivel anterior para abrir este.', 'Finish the previous level to open this one.', 'Amaitu aurreko maila hau irekitzeko.', 'Remata o nivel anterior para abrir este.', 'Acaba el nivell anterior per obrir aquest.', 'Termine le niveau précédent pour ouvrir celui-ci.'),
        unlocked: L('¡Nivel {n} desbloqueado!', 'Level {n} unlocked!', '{n}. maila irekita!', 'Nivel {n} desbloqueado!', 'Nivell {n} desbloquejat!', 'Niveau {n} débloqué !'),
        age: L('Mi edad', 'My age', 'Nire adina', 'A miña idade', 'La meva edat', 'Mon âge'),
        rec: L('Recomendado', 'Recommended', 'Gomendatua', 'Recomendado', 'Recomanat', 'Conseillé'),
        level: L('Nivel', 'Level', 'Maila', 'Nivel', 'Nivell', 'Niveau'),
        stars: L('{n} de 3 estrellas', '{n} of 3 stars', '{n} / 3 izar', '{n} de 3 estrelas', '{n} de 3 estrelles', '{n} étoiles sur 3'),
        letters: L('palabras de {a} a {b} letras', 'words of {a} to {b} letters', '{a} eta {b} letra arteko hitzak', 'palabras de {a} a {b} letras', 'paraules de {a} a {b} lletres', 'mots de {a} à {b} lettres'),
        grid: L('Cuadrícula {s}×{s}', '{s}×{s} grid', '{s}×{s} sareta', 'Cuadrícula {s}×{s}', 'Quadrícula {s}×{s}', 'Grille {s}×{s}'),
        words: L('{n} palabras', '{n} words', '{n} hitz', '{n} palabras', '{n} paraules', '{n} mots'),
        free: L('Modo libre sin fin', 'Endless free mode', 'Modu librea, amaierarik gabe', 'Modo libre sen fin', 'Mode lliure sense fi', 'Mode libre sans fin'),
        freeSub: L('Puzzles nuevos sin parar. Elige la dificultad y el tamaño.', 'New puzzles non stop. Pick the difficulty and the size.', 'Puzzle berriak etengabe. Aukeratu zailtasuna eta tamaina.', 'Puzzles novos sen parar. Elixe a dificultade e o tamaño.', 'Puzzles nous sense parar. Tria la dificultat i la mida.', 'Des puzzles neufs sans arrêt. Choisis la difficulté et la taille.'),
        freeGo: L('Jugar sin fin', 'Play endlessly', 'Jokatu amaierarik gabe', 'Xogar sen fin', 'Jugar sense fi', 'Jouer sans fin'),
        freeNext: L('Otro puzzle nuevo', 'Another new puzzle', 'Beste puzzle berri bat', 'Outro puzzle novo', 'Un altre puzzle nou', 'Un autre nouveau puzzle'),
        freeAfter: L('Has terminado todos los niveles. ¡Sigue en el modo libre!', 'You finished every level. Carry on in free mode!', 'Maila guztiak amaitu dituzu. Jarraitu modu libreran!', 'Remataches todos os niveis. Segue no modo libre!', 'Has acabat tots els nivells. Continua en el mode lliure!', 'Tu as fini tous les niveaux. Continue en mode libre !'),
        diffLabel: L('Dificultad', 'Difficulty', 'Zailtasuna', 'Dificultade', 'Dificultat', 'Difficulté'),
        sizeLabel: L('Tamaño', 'Size', 'Tamaina', 'Tamaño', 'Mida', 'Taille'),
        easy: L('Fácil', 'Easy', 'Erraza', 'Fácil', 'Fàcil', 'Facile'),
        medium: L('Medio', 'Medium', 'Ertaina', 'Medio', 'Mitjà', 'Moyen'),
        hard: L('Difícil', 'Hard', 'Zaila', 'Difícil', 'Difícil', 'Difficile'),
        expert: L('Experto', 'Expert', 'Aditua', 'Experto', 'Expert', 'Expert'),
        dirs2: L('solo horizontal y vertical', 'across and down only', 'horizontala eta bertikala soilik', 'só horizontal e vertical', 'només horitzontal i vertical', 'horizontal et vertical seulement'),
        dirs4: L('4 direcciones', '4 directions', '4 norabide', '4 direccións', '4 direccions', '4 directions'),
        dirs8: L('8 direcciones', '8 directions', '8 norabide', '8 direccións', '8 direccions', '8 directions'),
        groupPacks: L('Packs por tema', 'Theme packs', 'Gai-paketeak', 'Packs por tema', 'Packs per tema', 'Packs par thème'),
        kids: L('Peques (5-8 años)', 'Little ones (5-8)', 'Txikiak (5-8 urte)', 'Cativos (5-8 anos)', 'Petits (5-8 anys)', 'Petits (5-8 ans)'),
        animals: L('Animales y naturaleza', 'Animals and nature', 'Animaliak eta natura', 'Animais e natureza', 'Animals i natura', 'Animaux et nature'),
        space: L('Espacio y ciencia', 'Space and science', 'Espazioa eta zientzia', 'Espazo e ciencia', 'Espai i ciència', 'Espace et sciences'),
        sports: L('Deportes y vehículos', 'Sports and vehicles', 'Kirolak eta ibilgailuak', 'Deportes e vehículos', 'Esports i vehicles', 'Sports et véhicules'),
        food: L('Comida y hogar', 'Food and home', 'Janaria eta etxea', 'Comida e fogar', 'Menjar i llar', 'Cuisine et maison'),
        music: L('Música y cultura', 'Music and culture', 'Musika eta kultura', 'Música e cultura', 'Música i cultura', 'Musique et culture'),
        school: L('Escuela y palabras', 'School and words', 'Eskola eta hitzak', 'Escola e palabras', 'Escola i paraules', 'École et mots')
    };
    /** Theme packs by interest and age: pack id -> category keys (categories a game does not have are ignored). */
    var PACKS = {
        kids: ['animales', 'comida', 'cuerpo', 'hogar', 'transporte', 'deportes', 'mar', 'naturaleza', 'colores'],
        animals: ['animales', 'mar', 'naturaleza', 'biologia'],
        space: ['astronomia', 'ciencia', 'tecnologia', 'matematicas'],
        sports: ['deportes', 'transporte'],
        food: ['comida', 'hogar', 'cuerpo'],
        music: ['musica', 'cultura', 'historia', 'oficios'],
        school: ['escuela', 'verbos', 'geografia', 'vocabulario']
    };
    var PACK_IDS = Object.keys(PACKS);
    function lang() {
        var l = 'es';
        try { var P = win && win.PlatformI18n; if (P && P.currentLanguage) l = String(P.currentLanguage).slice(0, 2); } catch (e) { /* ignore */ }
        return LANGS.indexOf(l) >= 0 ? l : 'es';
    }
    function t(key, vars) {
        var e = TXT[key], s = e ? (e[lang()] || e.es) : key;
        if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(vars[k]); });
        return s;
    }
    var DIFF_IDS = ['easy', 'medium', 'hard', 'expert'];
    var FREE_SIZES = { crossword: [7, 9, 11, 13, 15], wordsearch: [8, 10, 12, 15, 18], nonogram: [5, 8, 10, 12, 15] };
    /**
     * Parameters of an endless-mode puzzle. kind: 'crossword' | 'wordsearch'. Harder means more words, longer words and
     * (word search) more hidden directions; size is the grid side. level is the matching level of the ladder (for scoring).
     */
    function freeParams(kind, diff, size) {
        var i = Math.max(0, DIFF_IDS.indexOf(diff)), sizes = FREE_SIZES[kind] || FREE_SIZES.crossword;
        var n = sizes.indexOf(size) >= 0 ? size : sizes[2];
        var mult = [0.55, 0.7, 0.85, 1.0][i], minLen = [3, 3, 4, 5][i], maxLen = Math.min(n - 1, [5, 7, 10, 15][i]);
        if (kind === 'wordsearch') { mult = [0.6, 0.75, 0.9, 1.0][i]; maxLen = Math.min(n, [5, 7, 10, 15][i]); }
        return { size: n, words: Math.max(4, Math.round(n * mult)), lenMin: minLen, lenMax: Math.max(minLen, maxLen), dirs: kind === 'wordsearch' ? [2, 4, 8, 8][i] : 0,
            level: [5, 13, 21, 30][i], diff: DIFF_IDS[i] };
    }
    /** 'pack:kids' gives its category keys, anything else gives null. */
    function packCategories(value) {
        var m = /^pack:([a-z]+)$/.exec(value || '');
        return m && PACKS[m[1]] ? PACKS[m[1]] : null;
    }
    /** Pack suggested by the age band when the player has not picked a theme yet. */
    function defaultPack(bandId) { return bandId === 'b56' || bandId === 'b78' ? 'pack:kids' : null; }

    function maxOf(list) { var m = 0; for (var i = 0; i < list.length; i++) if (list[i] > m) m = list[i]; return m; }
    /** Highest open level: the start level of the age band, or one more than the best finished level. */
    function unlockedUpTo(completed, startIdx, max) {
        var s = Math.max(0, (startIdx | 0)) + 1, m = maxOf(completed || []) + 1;
        return Math.max(1, Math.min(max, Math.max(s, m)));
    }
    function isUnlocked(level, completed, startIdx, max) { return level >= 1 && level <= unlockedUpTo(completed, startIdx, max); }
    /** First level at or after the start that is not finished, then any unfinished one, else the last. */
    function recommended(completed, startIdx, max) {
        var done = completed || [], s = Math.min(max, Math.max(0, (startIdx | 0)) + 1), l;
        for (l = s; l <= max; l++) if (done.indexOf(l) < 0) return l;
        for (l = 1; l < s; l++) if (done.indexOf(l) < 0) return l;
        return max;
    }
    function hash(str) {
        var h = 2166136261;
        for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
        return (h >>> 0).toString(36);
    }
    /** A signature of a puzzle: the sorted words that make it up. */
    function signature(words) { return hash(words.slice().sort().join('|')); }
    function remember(list, sig, cap) {
        var out = (list || []).filter(function (x) { return x !== sig; });
        out.push(sig);
        return out.slice(-(cap || 80));
    }
    /**
     * Calls build() up to tries times until sigOf(result) is not in seen. build may return null (failure).
     * Returns { result, sig, repeat }; repeat is true only when every attempt was already seen. result is null when build always fails.
     */
    function pickFresh(build, sigOf, seen, tries) {
        var known = seen || [], last = null, lastSig = null;
        for (var i = 0; i < (tries || 8); i++) {
            var r = build(i);
            if (!r) continue;
            var s = sigOf(r);
            if (known.indexOf(s) < 0) return { result: r, sig: s, repeat: false };
            last = r; lastSig = s;
        }
        return { result: last, sig: lastSig, repeat: !!last };
    }
    /** Words not used recently first: returns pool minus recent when enough words are left, else the whole pool. */
    function freshWords(pool, recent, need, key) {
        var set = {}; (recent || []).forEach(function (w) { set[w] = true; });
        var fresh = pool.filter(function (p) { return !set[key(p)]; });
        return fresh.length >= need ? fresh : pool;
    }

    // ---- environment (browser only) ----
    function owner() {
        try {
            var u = win && win.PlatformAuth && win.PlatformAuth.currentUser;
            if (!u) return 'guest';
            var pid = null; try { pid = win.PlatformFirestore._pid(u.uid); } catch (e) { /* ignore */ }
            return u.uid + (pid ? '_' + pid : '');
        } catch (e) { return 'guest'; }
    }
    function storageKey(base) { var o = owner(); return o === 'guest' ? base : base + '_' + o; }
    function startIndex(game, max) {
        try {
            if (win && win.AgeLevel && typeof win.AgeLevel.startLevel === 'function') {
                var v = win.AgeLevel.startLevel(game);
                if (typeof v === 'number' && isFinite(v)) {
                    // the age table counts a ladder of 10 levels: longer ladders scale it
                    if (max > 10 && game !== 'nonogram') v = v * Math.round(max / 10);
                    return Math.max(0, Math.min(max - 1, v | 0));
                }
            }
        } catch (e) { /* ignore */ }
        return 0;
    }
    function band() { try { return win && win.AgeLevel && typeof win.AgeLevel.get === 'function' ? win.AgeLevel.get() : null; } catch (e) { return null; } }
    function hasAge() { return !!(win && win.AgeLevel && (typeof win.AgeLevel.ask === 'function' || typeof win.AgeLevel.ensure === 'function')); }
    function askAge(cb) {
        try {
            if (typeof win.AgeLevel.ask === 'function') win.AgeLevel.ask(cb);
            else if (typeof win.AgeLevel.ensure === 'function') win.AgeLevel.ensure(cb);
        } catch (e) { /* ignore */ }
    }

    // ---- DOM: the visible path of levels and the age/summary row ----
    function mk(tag, cls, text) { var e = win.document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
    /**
     * Fills a level grid with buttons (number, stars, lock). o: { container, prefix ('cw'|'ws'), max, level, completed[], stars{}, startIdx,
     * onSelect(level), onLocked(level, button) }. Locked levels are shown but cannot be started; finished levels can always be replayed.
     */
    function renderPath(o) {
        var c = o.container; if (!c) return;
        c.textContent = '';
        var up = unlockedUpTo(o.completed, o.startIdx, o.max), rec = recommended(o.completed, o.startIdx, o.max);
        for (var lv = 1; lv <= o.max; lv++) {
            (function (lv) {
                var done = (o.completed || []).indexOf(lv) >= 0, open = lv <= up, st = Math.max(0, Math.min(3, (o.stars && o.stars[lv]) || 0));
                var b = mk('button', o.prefix + '-level-btn gl-lv' + (done ? ' completed' : '') + (lv === o.level ? ' selected' : '') + (open ? '' : ' locked') + (lv === rec ? ' rec' : ''));
                b.type = 'button'; b.dataset.level = lv; b.setAttribute('role', 'option'); b.setAttribute('aria-selected', lv === o.level ? 'true' : 'false');
                b.appendChild(mk('span', 'gl-num', open ? String(lv) : '🔒'));
                var s = mk('span', 'gl-st', done ? '★'.repeat(st) + '☆'.repeat(3 - st) : '☆☆☆'); s.setAttribute('aria-hidden', 'true'); b.appendChild(s);
                b.setAttribute('aria-label', t('level') + ' ' + lv + (done ? ', ' + t('stars', { n: st }) : '') + (lv === rec ? ', ' + t('rec') : '') + (open ? '' : ', ' + t('locked')));
                if (!open) b.setAttribute('aria-disabled', 'true');
                b.addEventListener('click', function () {
                    if (lv > unlockedUpTo(o.completed, o.startIdx, o.max)) { if (o.onLocked) o.onLocked(lv, b); } else o.onSelect(lv);
                });
                c.appendChild(b);
            })(lv);
        }
    }
    /** Summary line (stars, recommended level) and the age button, placed right after o.after (created once, refreshed afterwards). */
    function renderMeta(o) {
        var box = win.document.getElementById(o.id);
        if (!box) {
            box = mk('div', 'gl-meta'); box.id = o.id;
            box.appendChild(mk('p', 'gl-sum')); var ab = mk('button', 'gl-age'); ab.type = 'button'; box.appendChild(ab);
            o.after.parentNode.insertBefore(box, o.after.nextSibling);
        }
        var total = 0; Object.keys(o.stars || {}).forEach(function (k) { total += o.stars[k]; });
        box.querySelector('.gl-sum').textContent = t('sum', { n: total, m: o.max * 3, l: recommended(o.completed, o.startIdx, o.max) });
        var b = box.querySelector('.gl-age');
        if (hasAge()) {
            var bd = band(); b.hidden = false; b.textContent = '🎂 ' + t('age') + (bd && AGE_LABEL[bd] ? ': ' + AGE_LABEL[bd] : '');
            b.onclick = function () { askAge(function () { if (o.onAge) o.onAge(); }); };
        } else b.hidden = true;
        return box;
    }
    /**
     * The endless mode block: difficulty buttons, size buttons and a play button. o: { id, after, kind, onStart({ diff, size }), glow }.
     * Created once and refreshed afterwards (texts follow the language). The choice is remembered per game.
     */
    function renderFree(o) {
        var box = win.document.getElementById(o.id), sizes = FREE_SIZES[o.kind], store = 'gl_free_' + o.kind, sel = { diff: 'medium', size: sizes[2] };
        try { var sv = JSON.parse(win.localStorage.getItem(store)); if (sv && DIFF_IDS.indexOf(sv.diff) >= 0 && sizes.indexOf(sv.size) >= 0) sel = sv; } catch (e) { /* ignore */ }
        if (box && box._sel) sel = box._sel;
        if (!box) { box = mk('section', 'gl-free'); box.id = o.id; o.after.parentNode.insertBefore(box, o.after.nextSibling); }
        box._sel = sel; box.textContent = ''; box.classList.toggle('glow', !!o.glow);
        box.appendChild(mk('h3', 'gl-free-h', '∞ ' + t('free')));
        box.appendChild(mk('p', 'gl-free-sub', o.glow ? t('freeAfter') : t('freeSub')));
        function group(label, items, key, text) {
            var g = mk('div', 'gl-opts'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', label);
            g.appendChild(mk('span', 'gl-opt-l', label));
            items.forEach(function (v) {
                var b = mk('button', 'gl-opt' + (sel[key] === v ? ' on' : ''), text(v)); b.type = 'button'; b.dataset.v = v; b.setAttribute('aria-pressed', String(sel[key] === v));
                b.addEventListener('click', function () {
                    sel[key] = v; try { win.localStorage.setItem(store, JSON.stringify(sel)); } catch (e) { /* ignore */ }
                    Array.prototype.forEach.call(g.querySelectorAll('.gl-opt'), function (x) { var on = String(x.dataset.v) === String(v); x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
                });
                g.appendChild(b);
            });
            box.appendChild(g);
        }
        group(t('diffLabel'), DIFF_IDS, 'diff', function (v) { return t(v); });
        group(t('sizeLabel'), sizes, 'size', function (v) { return v + '×' + v; });
        var go = mk('button', 'gl-go', '∞ ' + t('freeGo')); go.type = 'button'; go.id = o.id + '-go';
        go.addEventListener('click', function () { o.onStart({ diff: sel.diff, size: sel.size }); });
        box.appendChild(go);
        return box;
    }
    /** Floating message near a button (uses Juice when present). */
    function toast(text, anchor) {
        var x = (win.innerWidth || 400) / 2, y = 160;
        if (anchor && anchor.getBoundingClientRect) { var r = anchor.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top; }
        try { if (win.Juice && win.Juice.floatText) win.Juice.floatText(x, y, text, true); } catch (e) { /* ignore */ }
    }

    return { DIFF_IDS: DIFF_IDS, FREE_SIZES: FREE_SIZES, freeParams: freeParams, renderFree: renderFree, TXT: TXT, PACKS: PACKS, PACK_IDS: PACK_IDS, t: t, packCategories: packCategories, defaultPack: defaultPack, renderPath: renderPath, renderMeta: renderMeta, toast: toast, AGE_LABEL: AGE_LABEL, unlockedUpTo: unlockedUpTo, isUnlocked: isUnlocked, recommended: recommended, hash: hash, signature: signature, remember: remember,
        pickFresh: pickFresh, freshWords: freshWords, owner: owner, storageKey: storageKey, startIndex: startIndex, band: band, hasAge: hasAge, askAge: askAge };
});
