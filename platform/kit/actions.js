/* Delegated click actions: replaces inline click attributes so the CSP can drop
 * 'unsafe-inline' for scripts (SEC-WEB-02, SEC-INPUT-03).
 * Markup: <button data-act="fn" data-arg="text">  or  data-num to pass Number(arg).
 * Only own function properties of the api object are callable. */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.PlatformActions = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    // Pure: what to call for a clicked element, or null.
    function resolve(api, el) {
        if (!api || !el || !el.dataset) return null;
        const name = el.dataset.act;
        if (typeof name !== 'string' || !Object.prototype.hasOwnProperty.call(api, name)) return null;
        if (typeof api[name] !== 'function') return null;
        if (el.disabled || el.getAttribute('aria-disabled') === 'true') return null;
        const hasArg = el.dataset.arg !== undefined;
        const arg = hasArg && el.dataset.num !== undefined ? Number(el.dataset.arg) : el.dataset.arg;
        return { name, args: hasArg ? [arg] : [] };
    }

    function bind(target, api) {
        target.addEventListener('click', function (e) {
            const el = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
            if (!el || !target.contains(el)) return;
            const call = resolve(api, el);
            if (call) api[call.name].apply(api, call.args);
        });
    }

    return { bind, resolve };
});
