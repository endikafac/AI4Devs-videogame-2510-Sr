/**
 * Games Hub - age band of the active profile, shared by the games that start at a level by age.
 *
 *   AgeLevel.BANDS                 ['b56','b78','b910','b1112','b13','adult'] (same ids as Lectura)
 *   AgeLevel.get()                 band of the active profile or null (key gh_age_<owner>; reuses reading_<owner>.band)
 *   AgeLevel.set(band)             stores the band (ignored if it is not a known band)
 *   AgeLevel.ask(cb)               friendly modal with age tiles, calls cb(band)
 *   AgeLevel.ensure(cb)            cb(band) now if known, otherwise asks first
 *   AgeLevel.startLevel(game)      recommended starting difficulty index (0..N) for 'sudoku' | 'nonogram' | 'crossword' | 'wordsearch'
 *
 * Owner key: uid_pid for a signed in child, uid for an account, 'guest' otherwise (same rule as Lectura).
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(null);
    else root.AgeLevel = factory(root);
})(typeof self !== 'undefined' ? self : this, function (win) {
    'use strict';

    var BANDS = ['b56', 'b78', 'b910', 'b1112', 'b13', 'adult'];
    var LABEL = ['5-6', '7-8', '9-10', '11-12', '13-17', '18+'];
    var EMOJI = ['🧸', '🚀', '🦄', '🎮', '🎧', '🧠'];
    var TXT = {
        es: { q: '¿Cuántos años tienes?', s: 'Así te propongo juegos a tu medida. Puedes cambiarlo cuando quieras.', yrs: 'años' },
        en: { q: 'How old are you?', s: 'So I can suggest games that fit you. You can change it any time.', yrs: 'years' },
        eu: { q: 'Zenbat urte dituzu?', s: 'Zuri egokitutako jokoak proposatzeko. Noiznahi alda dezakezu.', yrs: 'urte' },
        gl: { q: 'Cantos anos tes?', s: 'Así propoño xogos á túa medida. Podes cambialo cando queiras.', yrs: 'anos' },
        ca: { q: 'Quants anys tens?', s: 'Així et proposo jocs a mesura. Ho pots canviar quan vulguis.', yrs: 'anys' },
        fr: { q: 'Quel âge as-tu ?', s: 'Pour te proposer des jeux à ta mesure. Tu peux le changer quand tu veux.', yrs: 'ans' }
    };
    // First difficulty index per band. Sudoku ladder: 20 levels (4x4 = 0-5, 6x6 = 6-11, 9x9 = 12-19).
    var START = {
        sudoku: [0, 2, 6, 9, 12, 14],
        nonogram: [0, 2, 5, 8, 11, 14],
        crossword: [0, 1, 3, 5, 7, 9],
        wordsearch: [0, 1, 3, 5, 7, 9]
    };

    function store() { try { return win && win.localStorage ? win.localStorage : null; } catch (e) { return null; } }
    function owner() {
        var u = null;
        try { u = (win && win.PlatformAuth && win.PlatformAuth.currentUser) || null; } catch (e) { u = null; }
        if (!u) return 'guest';
        var pid = null;
        try { pid = win.PlatformFirestore._pid(u.uid); } catch (e) { pid = null; }
        return u.uid + (pid ? '_' + pid : '');
    }
    function key() { return 'gh_age_' + owner(); }
    function lang() {
        var l = 'es';
        try { if (win && win.PlatformI18n && win.PlatformI18n.currentLanguage) l = String(win.PlatformI18n.currentLanguage).slice(0, 2); } catch (e) { /* ignore */ }
        return TXT[l] ? l : 'es';
    }
    function get() {
        var s = store(); if (!s) return null;
        try {
            var b = s.getItem(key());
            if (BANDS.indexOf(b) >= 0) return b;
            var r = JSON.parse(s.getItem('reading_' + owner()));
            if (r && BANDS.indexOf(r.band) >= 0) return r.band;
        } catch (e) { /* ignore */ }
        return null;
    }
    function set(band) {
        if (BANDS.indexOf(band) < 0) return false;
        var s = store(); if (!s) return false;
        try { s.setItem(key(), band); return true; } catch (e) { return false; }
    }
    function startLevel(game) {
        var t = START[game]; if (!t) return 0;
        var i = BANDS.indexOf(get());
        return i < 0 ? 0 : t[i];
    }

    var CSS = '.agl-back{position:fixed;inset:0;z-index:10000;background:rgba(15,23,42,.8);display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto}' +
        '.agl-box{background:#fff;color:#1f2937;border-radius:24px;padding:22px 18px;max-width:460px;width:100%;text-align:center;box-shadow:0 20px 60px rgba(0,0,0,.4);font-family:inherit}' +
        '.agl-box h2{margin:0 0 6px;font-size:1.6rem}.agl-box p{margin:0 0 16px;font-size:1rem;color:#4b5563}' +
        '.agl-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}' +
        '.agl-tile{min-height:76px;border-radius:18px;border:3px solid #e5e7eb;background:#fef3c7;color:#1f2937;font:inherit;font-size:1.35rem;font-weight:800;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;box-shadow:0 4px 0 rgba(0,0,0,.15)}' +
        '.agl-tile small{font-size:.9rem;font-weight:600;color:#4b5563}.agl-tile span{font-size:1.5rem}' +
        '.agl-tile:active{transform:translateY(3px);box-shadow:none}.agl-tile:focus-visible{outline:4px solid #f59e0b;outline-offset:2px}' +
        '@media (prefers-reduced-motion:reduce){.agl-tile:active{transform:none}}';

    function ask(cb) {
        var doc = win && win.document;
        if (!doc) { if (cb) cb(get()); return; }
        if (!doc.getElementById('agl-css')) { var st = doc.createElement('style'); st.id = 'agl-css'; st.textContent = CSS; doc.head.appendChild(st); }
        var prev = doc.getElementById('agl-modal'); if (prev) prev.remove();
        var t = TXT[lang()], focusBefore = doc.activeElement;
        var back = doc.createElement('div'); back.className = 'agl-back'; back.id = 'agl-modal';
        var box = doc.createElement('div'); box.className = 'agl-box';
        box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'agl-q');
        var h = doc.createElement('h2'); h.id = 'agl-q'; h.textContent = t.q;
        var p = doc.createElement('p'); p.textContent = t.s;
        var grid = doc.createElement('div'); grid.className = 'agl-grid';
        function done(band) {
            set(band); back.remove();
            try { if (focusBefore && focusBefore.focus) focusBefore.focus(); } catch (e) { /* ignore */ }
            if (cb) cb(band);
        }
        BANDS.forEach(function (b, i) {
            var btn = doc.createElement('button'); btn.type = 'button'; btn.className = 'agl-tile'; btn.setAttribute('data-band', b);
            var em = doc.createElement('span'); em.textContent = EMOJI[i]; em.setAttribute('aria-hidden', 'true');
            btn.appendChild(em); btn.appendChild(doc.createTextNode(LABEL[i]));
            if (i < 5) { var sm = doc.createElement('small'); sm.textContent = t.yrs; btn.appendChild(sm); }
            btn.addEventListener('click', function () { done(b); });
            grid.appendChild(btn);
        });
        box.appendChild(h); box.appendChild(p); box.appendChild(grid); back.appendChild(box);
        doc.body.appendChild(back);
        try { grid.firstChild.focus(); } catch (e) { /* ignore */ }
    }
    function ensure(cb) {
        var b = get();
        if (b) { if (cb) cb(b); return; }
        ask(cb);
    }

    return { BANDS: BANDS, get: get, set: set, ask: ask, ensure: ensure, startLevel: startLevel, _start: START, TXT: TXT };
});
