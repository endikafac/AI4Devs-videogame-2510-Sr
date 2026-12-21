/**
 * Games Hub kit - safe HTML building (SEC-INPUT-03).
 *
 *   Dom.esc(v)      escapes & < > " ' and ` ; null/undefined become '' ; everything else goes through String()
 *   Dom.html`...`   tagged template: every interpolated value is escaped, the literal parts are trusted
 *   Dom.raw(s)      marks a string that is already safe markup (use only for compile-time constants)
 *
 * Rule: any value that is not a compile-time constant (nicknames, class names, emails, avatars, query string,
 * Firestore or localStorage data) must pass through esc() before it goes into innerHTML, and attribute values
 * built from data must always be quoted.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.Dom = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    var MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };

    function esc(v) {
        if (v === null || v === undefined) return '';
        return String(v).replace(/[&<>"'`]/g, function (c) { return MAP[c]; });
    }

    function Raw(s) { this.value = String(s); }
    function raw(s) { return new Raw(s); }

    function html(strings) {
        var out = strings[0];
        for (var i = 1; i < arguments.length; i++) {
            var v = arguments[i];
            out += (v instanceof Raw ? v.value : esc(v)) + strings[i];
        }
        return out;
    }

    return { esc: esc, html: html, raw: raw };
});
