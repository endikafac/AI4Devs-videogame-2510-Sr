/**
 * Games Hub - Reading comfort (docs/specs/04-reading-support.md, part A; UC-GH-330..344).
 *
 * A presentation setting for everybody (universal design), never a diagnosis: wider spacing, a clearer font, a soft
 * background tint, optional syllable marks (Spanish and Basque) and a read-aloud helper with on-device speech synthesis.
 *
 * Two levels, one script:
 *  - Device: stored in localStorage (guests included). The platform header settings panel switches it.
 *  - Player: the boolean `readingSupport` of players/{pid}, switched by the owner or a guardian with edit rights. While that
 *    child plays, the comfort is on whatever the device says (event `platformProfileReady`).
 *
 * The script only sets attributes on <html> (data-reading-comfort, data-rc-spacing, data-rc-font, data-rc-tint,
 * data-rc-syllables); the CSS lives in platform.css. Games opt in with the classes `.rc-text` (readable measure, left
 * aligned) and `.rc-syllables` (words are split into `.rc-syl` spans when syllable marks are on, es and eu only).
 * Pure helpers are exported for the unit tests; the DOM functions take the document as an argument.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(require('./kit/syllables.js'));
    else root.PlatformReadingComfort = factory(root.Syllables);
})(typeof self !== 'undefined' ? self : this, function (Syllables) {
    'use strict';

    var KEY = 'games_hub_reading_comfort';
    var PLAYER_KEY = 'games_hub_rc_player';
    var SPACING = ['normal', 'wide', 'xwide'];
    var FONTS = ['default', 'legible'];
    var TINTS = ['off', 'cream', 'gray'];
    var DEFAULTS = { on: false, spacing: 'wide', font: 'default', tint: 'off', syllables: false };

    function oneOf(v, list, dflt) { return list.indexOf(v) >= 0 ? v : dflt; }

    /** Pure: any stored value -> a complete, valid setting object. */
    function normalize(raw) {
        var r = raw && typeof raw === 'object' ? raw : {};
        return {
            on: r.on === true,
            spacing: oneOf(r.spacing, SPACING, DEFAULTS.spacing),
            font: oneOf(r.font, FONTS, DEFAULTS.font),
            tint: oneOf(r.tint, TINTS, DEFAULTS.tint),
            syllables: r.syllables === true
        };
    }

    /** Pure: the setting that is really applied (device setting, or the player's flag switching the comfort on). */
    function effective(device, playerFlag) {
        var d = normalize(device);
        if (playerFlag === true) d.on = true;
        return d;
    }

    /** Pure: the attributes to put on <html> (null = remove the attribute). */
    function attrsFor(s) {
        var e = normalize(s);
        if (!e.on) return { 'data-reading-comfort': null, 'data-rc-spacing': null, 'data-rc-font': null, 'data-rc-tint': null, 'data-rc-syllables': null };
        return {
            'data-reading-comfort': 'on',
            'data-rc-spacing': e.spacing,
            'data-rc-font': e.font,
            'data-rc-tint': e.tint,
            'data-rc-syllables': e.syllables ? 'on' : null
        };
    }

    function load(storage) {
        try { return normalize(JSON.parse(storage.getItem(KEY))); } catch (e) { return normalize(null); }
    }
    function save(storage, s) {
        try { storage.setItem(KEY, JSON.stringify(normalize(s))); return true; } catch (e) { return false; }
    }
    function loadPlayerFlag(storage) {
        try { return storage.getItem(PLAYER_KEY) === '1'; } catch (e) { return false; }
    }
    function savePlayerFlag(storage, flag) {
        try { if (flag) storage.setItem(PLAYER_KEY, '1'); else storage.removeItem(PLAYER_KEY); } catch (e) { /* storage blocked */ }
    }

    /** Pure: the language code used for syllables from a locale ('es-ES' -> 'es'); '' when unsupported. */
    function syllableLang(lang) {
        var l = String(lang || '').toLowerCase().slice(0, 2);
        return Syllables && Syllables.supports(l) ? l : '';
    }

    // ── DOM layer (the document is passed in, so the unit tests use a small fake) ──────────────

    var state = { device: normalize(null), player: false };

    function applyTo(doc, s) {
        var a = attrsFor(s), el = doc.documentElement;
        Object.keys(a).forEach(function (k) { if (a[k] === null) el.removeAttribute(k); else el.setAttribute(k, a[k]); });
        applySyllables(doc, s);
    }

    /** Splits the words of every `.rc-syllables` element into `.rc-syl` spans (or restores the text when off). */
    function applySyllables(doc, s) {
        var e = normalize(s);
        var nodes = doc.querySelectorAll ? doc.querySelectorAll('.rc-syllables') : [];
        var lang = syllableLang(doc.documentElement.getAttribute('lang') || doc.documentElement.lang);
        var want = e.on && e.syllables && lang !== '';
        for (var i = 0; i < nodes.length; i++) {
            var n = nodes[i];
            if (!want) {
                if (n.getAttribute('data-rc-orig') !== null) { n.textContent = n.getAttribute('data-rc-orig'); n.removeAttribute('data-rc-orig'); }
                continue;
            }
            var src = n.getAttribute('data-rc-orig');
            if (src === null) { src = n.textContent; n.setAttribute('data-rc-orig', src); }
            fillSyllables(doc, n, src, lang);
        }
    }

    function fillSyllables(doc, node, text, lang) {
        node.textContent = '';
        var parts = String(text).split(/(\s+)/);
        parts.forEach(function (p) {
            if (/^\s*$/.test(p)) { node.appendChild(doc.createTextNode(p)); return; }
            var w = doc.createElement('span');
            w.className = 'rc-word';
            Syllables.syllabify(p, lang).forEach(function (syl) {
                var s = doc.createElement('span');
                s.className = 'rc-syl';
                s.textContent = syl;
                w.appendChild(s);
            });
            node.appendChild(w);
        });
    }

    function refresh(doc, storage) {
        state.device = load(storage);
        state.player = loadPlayerFlag(storage);
        var eff = effective(state.device, state.player);
        applyTo(doc, eff);
        syncPanel(doc);
        return eff;
    }

    /** Reflects the device setting in the header panel controls (ids rc-*). */
    function syncPanel(doc) {
        var d = state.device, q = function (id) { return doc.getElementById(id); };
        var tog = q('platform-reading-btn');
        if (tog) tog.setAttribute('aria-pressed', String(d.on));
        var box = q('rc-options');
        if (box) box.hidden = !(d.on || state.player);
        var note = q('rc-player-note');
        if (note) note.hidden = !state.player;
        [['rc-spacing', d.spacing], ['rc-font', d.font], ['rc-tint', d.tint]].forEach(function (p) {
            var el = q(p[0]); if (el) el.value = p[1];
        });
        var syl = q('rc-syllables'); if (syl) syl.checked = d.syllables;
    }

    /** Changes one part of the device setting, stores it and applies it. */
    function update(doc, storage, patch) {
        var next = normalize(Object.assign({}, load(storage), patch));
        save(storage, next);
        return refresh(doc, storage);
    }

    /** Called when the active profile is known: `kid.readingSupport === true` turns the comfort on for that child. */
    function setPlayerFlag(doc, storage, flag) {
        savePlayerFlag(storage, flag === true);
        return refresh(doc, storage);
    }

    /** Wires the header panel controls (toggle button, selects, syllables checkbox) once they exist. */
    function bindPanel(doc, storage) {
        var q = function (id) { return doc.getElementById(id); };
        var tog = q('platform-reading-btn');
        if (tog && !tog.getAttribute('data-rc-bound')) {
            tog.setAttribute('data-rc-bound', '1');
            tog.addEventListener('click', function () { update(doc, storage, { on: !load(storage).on }); });
        }
        [['rc-spacing', 'spacing'], ['rc-font', 'font'], ['rc-tint', 'tint']].forEach(function (p) {
            var el = q(p[0]);
            if (el && !el.getAttribute('data-rc-bound')) {
                el.setAttribute('data-rc-bound', '1');
                el.addEventListener('change', function () { var patch = {}; patch[p[1]] = el.value; update(doc, storage, patch); });
            }
        });
        var syl = q('rc-syllables');
        if (syl && !syl.getAttribute('data-rc-bound')) {
            syl.setAttribute('data-rc-bound', '1');
            syl.addEventListener('change', function () { update(doc, storage, { syllables: syl.checked }); });
        }
        syncPanel(doc);
    }

    /**
     * Read-aloud helper for games: speaks `text` with the on-device voice for `lang` (nothing leaves the device).
     * Returns true when speech was started, false when the browser has no speech synthesis.
     */
    function speak(text, lang, win) {
        var w = win || (typeof window !== 'undefined' ? window : null);
        if (!w || !w.speechSynthesis || typeof w.SpeechSynthesisUtterance !== 'function' || !String(text || '').trim()) return false;
        var u = new w.SpeechSynthesisUtterance(String(text));
        u.lang = String(lang || 'es-ES');
        u.rate = 0.85;
        w.speechSynthesis.cancel();
        w.speechSynthesis.speak(u);
        return true;
    }

    /** Browser start-up: apply the stored setting, bind the panel, follow the active profile and language changes. */
    function init(doc, storage) {
        refresh(doc, storage);
        bindPanel(doc, storage);
        doc.addEventListener('platformProfileReady', function (ev) {
            var p = ev && ev.detail;
            setPlayerFlag(doc, storage, !!(p && p.readingSupport === true));
        });
        doc.addEventListener('platformLanguageChanged', function () { applyTo(doc, effective(load(storage), loadPlayerFlag(storage))); });
    }

    var api = {
        KEY: KEY, PLAYER_KEY: PLAYER_KEY, SPACING: SPACING, FONTS: FONTS, TINTS: TINTS, DEFAULTS: DEFAULTS,
        normalize: normalize, effective: effective, attrsFor: attrsFor, load: load, save: save,
        loadPlayerFlag: loadPlayerFlag, savePlayerFlag: savePlayerFlag, syllableLang: syllableLang,
        applyTo: applyTo, applySyllables: applySyllables, refresh: refresh, update: update, setPlayerFlag: setPlayerFlag,
        bindPanel: bindPanel, syncPanel: syncPanel, speak: speak, init: init,
        /** Browser shortcut for games: PlatformReadingComfort.speakText('casa', 'es'). */
        speakText: function (text, lang) { return speak(text, lang); },
        /** Browser shortcut: re-apply syllable marks after a game rewrites its `.rc-syllables` text. */
        markSyllables: function () {
            if (typeof document !== 'undefined' && typeof localStorage !== 'undefined')
                applySyllables(document, effective(load(localStorage), loadPlayerFlag(localStorage)));
        }
    };
    if (typeof document !== 'undefined' && typeof localStorage !== 'undefined' && !(typeof module === 'object' && module.exports)) {
        var go = function () { init(document, localStorage); };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
    }
    return api;
});
