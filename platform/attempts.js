/**
 * Games Hub - learning record on the client (docs/specs/06-learning-record.md, UC-GH-370 .. 383).
 *
 * POSTGRES PHASE ONLY. The record lives in the open backend (gameshub.attempts, migration 0006). While the live
 * backend is Firestore (GamesHubBackend.backend = 'firebase') attempts are still queued on the device but never
 * sent, and the history screen says the feature is not switched on. Nothing here touches Firestore.
 *
 *   Attempts.create({ scope, storage, transport, now, maxQueue })   a queue for one person (scope = uid or uid/pid)
 *     .record({ product, activity, itemId, skill, result, score?, durationMs?, lvlMin?, lvlMax? })  -> key | null
 *     .pending() / .items() / .dropped() / .clear()
 *     .flush()   sends in batches of 50; { ok, sent, duplicates, left, reason? }
 *       - every attempt carries its own key, so a repeated send (lost answer, two tabs) is ignored by the server
 *       - reason 'limit' (daily limit reached) and 'offline'/'error' keep the queue and try again later
 *   Attempts.watch(queue, getTransport)  flush when the device is back online; returns a stop function
 *   Attempts.normalize(raw)            pure: validated attempt or null
 *   Attempts.groupHistory(rows, lang)  pure: [{ day, label, groups: [{ activity, rows }] }], newest first
 *   Attempts.dict(lang) / ROWS         texts in es, en, eu, gl, ca, fr
 *   Attempts.pgSource(pid)             history source over the Neon Data API (null while Firestore is live)
 *   Attempts.render(root, opts)        history screen: loading, empty, error (retry), more, repeat buttons
 *   Attempts.mountPage(root, opts)     page entry point of historial.html
 *
 * The queue is stored in localStorage under 'gh:attempts:v1:<scope>' (the repo has no shared storage kit yet;
 * when platform/kit/storage.js exists this key is the only thing to move). Safe DOM only: text goes through
 * textContent, never innerHTML.
 */
(function (root, factory) {
    'use strict';
    var api = factory(root);
    root.PlatformAttempts = api;
    if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : (typeof self !== 'undefined' ? self : this), function (root) {
    'use strict';

    var LANGS = ['es', 'en', 'eu', 'gl', 'ca', 'fr'];
    var RESULTS = ['correct', 'partial', 'wrong', 'completed'];
    var BATCH = 50;
    var MAX_QUEUE = 200;
    var KEY_RE = /^[A-Za-z0-9_.:-]{8,64}$/;
    var ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
    var PRODUCT_RE = /^[a-z0-9_-]{1,24}$/;
    var SKILL_RE = /^[A-Za-z0-9_.-]{1,40}$/;

    // ── Texts ────────────────────────────────────────────────────────────────
    var ROWS = {
        title: ['Qué hice', 'What I did', 'Zer egin dut', 'Que fixen', 'Què he fet', 'Ce que j\'ai fait'],
        sub: ['Lo que has leído y jugado, día a día.', 'What you read and played, day by day.', 'Irakurri eta jolastu duzuna, egunez egun.', 'O que liches e xogaches, día a día.', 'Què has llegit i jugat, dia a dia.', 'Ce que tu as lu et joué, jour après jour.'],
        loading: ['Cargando...', 'Loading...', 'Kargatzen...', 'Cargando...', 'Carregant...', 'Chargement...'],
        empty: ['Todavía no hay nada aquí. Juega o lee algo y aparecerá.', 'Nothing here yet. Play or read something and it will show up.', 'Oraindik ez dago ezer. Jolastu edo irakurri zerbait eta agertuko da.', 'Aínda non hai nada aquí. Xoga ou le algo e aparecerá.', 'Encara no hi ha res aquí. Juga o llegeix alguna cosa i apareixerà.', 'Rien ici pour le moment. Joue ou lis quelque chose et ça apparaîtra.'],
        error: ['No se pudo cargar. Inténtalo de nuevo.', 'Could not load. Try again.', 'Ezin izan da kargatu. Saiatu berriro.', 'Non se puido cargar. Téntao de novo.', 'No s\'ha pogut carregar. Torna-ho a provar.', 'Impossible de charger. Réessaie.'],
        retry: ['Reintentar', 'Try again', 'Saiatu berriro', 'Tentar de novo', 'Torna-ho a provar', 'Réessayer'],
        more: ['Ver más', 'Show more', 'Erakutsi gehiago', 'Ver máis', 'Mostra\'n més', 'Voir plus'],
        repeat: ['Repetir', 'Repeat', 'Errepikatu', 'Repetir', 'Repeteix', 'Refaire'],
        repeatItem: ['Repetir {item}', 'Repeat {item}', 'Errepikatu {item}', 'Repetir {item}', 'Repeteix {item}', 'Refaire {item}'],
        notReady: ['Esta función se activará con el servidor abierto de Games Hub. Lo que hagas desde ya se guarda en este dispositivo.', 'This feature turns on with the open Games Hub server. What you do from now on is kept on this device.', 'Eginbide hau Games Hub zerbitzari irekiarekin aktibatuko da. Hemendik aurrera egiten duzuna gailu honetan gordetzen da.', 'Esta función activarase co servidor aberto de Games Hub. O que fagas desde agora gárdase neste dispositivo.', 'Aquesta funció s\'activarà amb el servidor obert de Games Hub. El que facis a partir d\'ara es guarda en aquest dispositiu.', 'Cette fonction s\'activera avec le serveur ouvert de Games Hub. Ce que tu fais dès maintenant est gardé sur cet appareil.'],
        pendingN: ['{n} por enviar', '{n} waiting to be sent', '{n} bidaltzeko', '{n} por enviar', '{n} per enviar', '{n} à envoyer'],
        back: ['Volver', 'Back', 'Itzuli', 'Volver', 'Tornar', 'Retour'],
        today: ['Hoy', 'Today', 'Gaur', 'Hoxe', 'Avui', 'Aujourd\'hui'],
        yesterday: ['Ayer', 'Yesterday', 'Atzo', 'Onte', 'Ahir', 'Hier'],
        correct: ['Bien', 'Right', 'Zuzen', 'Ben', 'Bé', 'Juste'],
        partial: ['A medias', 'Partly', 'Erdizka', 'A medias', 'A mitges', 'En partie'],
        wrong: ['A repasar', 'To review', 'Berrikusteko', 'A repasar', 'A repassar', 'À revoir'],
        completed: ['Terminado', 'Finished', 'Amaituta', 'Rematado', 'Acabat', 'Terminé'],
        score: ['{n} puntos', '{n} points', '{n} puntu', '{n} puntos', '{n} punts', '{n} points']
    };

    function dict(lang) {
        var i = LANGS.indexOf(lang);
        if (i < 0) i = 0;
        var o = {};
        Object.keys(ROWS).forEach(function (k) { o[k] = ROWS[k][i]; });
        return o;
    }
    function fmt(s, vars) {
        var out = String(s);
        Object.keys(vars || {}).forEach(function (k) { out = out.split('{' + k + '}').join(String(vars[k])); });
        return out;
    }
    function curLang() {
        var l = String((root.PlatformI18n && root.PlatformI18n.currentLanguage) || 'es').slice(0, 2);
        return LANGS.indexOf(l) >= 0 ? l : 'es';
    }

    // ── Pure helpers ─────────────────────────────────────────────────────────
    function clampNum(v, lo, hi) { var n = Number(v); return isFinite(n) ? Math.max(lo, Math.min(hi, n)) : null; }

    /** Validated, trimmed attempt as the server wants it, or null. The key is made by the queue, not here. */
    function normalize(a) {
        if (!a || typeof a !== 'object') return null;
        var itemId = a.itemId == null ? '' : String(a.itemId).slice(0, 80);
        if (!PRODUCT_RE.test(String(a.product || '')) || !ID_RE.test(String(a.activity || '')) || !itemId || !SKILL_RE.test(String(a.skill || '')) || RESULTS.indexOf(a.result) < 0) return null;
        var out = { product: a.product, activity: a.activity, item_id: itemId, skill: a.skill, result: a.result };
        var score = a.score == null ? null : clampNum(a.score, 0, 100);
        if (score != null) out.score = Math.round(score * 100) / 100;
        var dur = a.durationMs == null ? null : clampNum(a.durationMs, 0, 3600000);
        if (dur != null) out.duration_ms = Math.round(dur);
        var lo = a.lvlMin == null ? null : clampNum(a.lvlMin, 1, 12), hi = a.lvlMax == null ? null : clampNum(a.lvlMax, 1, 12);
        if (lo != null) out.lvl_min = Math.round(lo);
        if (hi != null) out.lvl_max = Math.round(hi);
        if (out.lvl_min != null && out.lvl_max != null && out.lvl_min > out.lvl_max) { var t = out.lvl_min; out.lvl_min = out.lvl_max; out.lvl_max = t; }
        return out;
    }

    function dayKey(ms) {
        var d = new Date(ms);
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }

    /** Rows (newest first) -> by local day, then by activity (activities in order of first appearance). */
    function groupHistory(rows, lang, now) {
        var t = dict(lang), today = dayKey(now == null ? Date.now() : now), yest = dayKey((now == null ? Date.now() : now) - 86400000);
        var days = [], byDay = {};
        (rows || []).forEach(function (r) {
            var key = dayKey(new Date(r.played_at || r.created_at).getTime());
            var d = byDay[key];
            if (!d) {
                var label = key === today ? t.today : key === yest ? t.yesterday : key;
                d = byDay[key] = { day: key, label: label, groups: [], idx: {} };
                days.push(d);
            }
            var g = d.idx[r.activity];
            if (!g) { g = d.idx[r.activity] = { activity: r.activity, rows: [] }; d.groups.push(g); }
            g.rows.push(r);
        });
        return days.map(function (d) { return { day: d.day, label: d.label, groups: d.groups }; });
    }

    // ── Queue ────────────────────────────────────────────────────────────────
    function genKey(now, rnd) {
        var r = '';
        for (var i = 0; i < 3; i++) r += Math.floor(rnd() * 0x7fffffff).toString(36);
        return ('a' + now.toString(36) + '-' + r).slice(0, 64);
    }

    function create(opts) {
        opts = opts || {};
        var scope = String(opts.scope || 'anon').replace(/[^A-Za-z0-9_/-]/g, '').slice(0, 80) || 'anon';
        var storeKey = 'gh:attempts:v1:' + scope;
        var maxQueue = Math.max(1, Math.min(MAX_QUEUE, opts.maxQueue || MAX_QUEUE));
        var nowFn = opts.now || function () { return Date.now(); };
        var rnd = opts.random || Math.random;
        var store = opts.storage;
        if (store === undefined) { try { store = root.localStorage; } catch (e) { store = null; } }
        var memory = { items: [], dropped: 0 };
        var busy = false;

        function load() {
            if (!store) return memory;
            try {
                var d = JSON.parse(store.getItem(storeKey) || 'null');
                if (d && Array.isArray(d.items)) return { items: d.items.filter(function (x) { return x && KEY_RE.test(String(x.key)); }), dropped: Number(d.dropped) || 0 };
            } catch (e) { /* corrupt or blocked: start empty */ }
            return { items: [], dropped: 0 };
        }
        function save(d) {
            memory = d;
            if (!store) return;
            try { store.setItem(storeKey, JSON.stringify(d)); } catch (e) { /* quota or blocked: the memory copy still serves this page */ }
        }

        var q = {
            record: function (raw) {
                var a = normalize(raw);
                if (!a) return null;
                var d = load();
                a.key = genKey(nowFn(), rnd);
                a.played_at = new Date(nowFn()).toISOString();
                d.items.push(a);
                while (d.items.length > maxQueue) { d.items.shift(); d.dropped += 1; }   // oldest first: the newest play matters most
                save(d);
                return a.key;
            },
            items: function () { return load().items.slice(); },
            pending: function () { return load().items.length; },
            dropped: function () { return load().dropped; },
            clear: function () { save({ items: [], dropped: 0 }); },
            /** transport(items) -> { ok: true, stored, duplicates } | { ok: false, reason, retry_after? }; may throw. */
            flush: async function (transport) {
                var send = transport || opts.transport;
                if (busy) return { ok: false, reason: 'busy', sent: 0, duplicates: 0, left: q.pending() };
                if (typeof send !== 'function') return { ok: false, reason: 'inactive', sent: 0, duplicates: 0, left: q.pending() };
                busy = true;
                var sent = 0, dup = 0;
                try {
                    for (;;) {
                        var d = load();
                        if (!d.items.length) return { ok: true, sent: sent, duplicates: dup, left: 0 };
                        var batch = d.items.slice(0, BATCH);
                        var res;
                        try { res = await send(batch); } catch (e) { return { ok: false, reason: 'error', sent: sent, duplicates: dup, left: q.pending() }; }
                        if (!res || res.ok !== true) {
                            return { ok: false, reason: (res && res.reason) || 'error', retryAfter: res && res.retry_after, sent: sent, duplicates: dup, left: q.pending() };
                        }
                        // re-read: record() may have added items while the request was in flight
                        var cur = load(), gone = {};
                        batch.forEach(function (b) { gone[b.key] = true; });
                        cur.items = cur.items.filter(function (x) { return !gone[x.key]; });
                        save(cur);
                        sent += Number(res.stored) || 0; dup += Number(res.duplicates) || 0;
                    }
                } finally { busy = false; }
            }
        };
        return q;
    }

    /** Sends the queue when the device gets back online and when the page becomes visible. Returns a stop function. */
    function watch(queue, getTransport, win) {
        var w = win || root;
        if (!w || typeof w.addEventListener !== 'function') return function () {};
        var go = function () { var tr = getTransport && getTransport(); if (tr && queue.pending()) queue.flush(tr); };
        w.addEventListener('online', go);
        return function () { w.removeEventListener('online', go); };
    }

    // ── Postgres source ──────────────────────────────────────────────────────
    function pgClient() {
        var pg = root.PlatformBackendPg;
        return pg && pg.isActive() ? pg.client() : null;
    }
    /** Transport of the queue for a child (pid) or the adult (null). null while Firestore is live. */
    function pgTransport(pid) {
        var c = pgClient();
        if (!c) return null;
        return function (items) { return c.rpc('record_attempts', { p_items: items, p_pid: pid || null }); };
    }
    /** History source: fetch(cursor) -> rows (newest first, at most `limit`). null while Firestore is live. */
    function pgSource(pid, limit) {
        var c = pgClient();
        if (!c) return null;
        return {
            fetch: function (cursor) {
                return c.rpc('attempt_history', { p_pid: pid || null, p_before_ts: cursor ? cursor.ts : null, p_before_id: cursor ? cursor.id : null, p_limit: limit || 50, p_activity: null });
            }
        };
    }

    // ── Screen ───────────────────────────────────────────────────────────────
    function el(tag, cls, text, attrs) {
        var n = root.document.createElement(tag);
        if (cls) n.className = cls;
        if (text != null) n.textContent = text;
        if (attrs) Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
        return n;
    }

    function css() {
        var doc = root.document;
        if (doc.getElementById('at-style')) return;
        var st = doc.createElement('style');
        st.id = 'at-style';
        st.textContent = [
            '.at-wrap{max-width:820px;margin:0 auto;padding:calc(var(--header-height,56px) + 20px) 16px 48px;color:var(--text-primary,#f8fafc)}',
            '.at-wrap *{box-sizing:border-box}',
            '.at-wrap h1{margin:0 0 6px;font-size:clamp(1.4rem,5vw,2rem)}',
            '.at-sub{margin:0 0 14px;color:var(--text-secondary,#a8b8cc);line-height:1.5}',
            '.at-msg{padding:16px;border-radius:14px;background:var(--bg-surface,#1e293b);border:1px solid var(--border-color,#334155);overflow-wrap:anywhere}',
            '.at-day{margin:18px 0 6px;font-size:1.1rem}',
            '.at-act{margin:10px 0 4px;font-size:.95rem;color:var(--text-secondary,#a8b8cc);text-transform:none}',
            '.at-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}',
            '.at-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:12px;background:var(--bg-surface,#1e293b);border:1px solid var(--border-color,#334155);min-width:0}',
            '.at-info{min-width:0;display:flex;flex-direction:column;gap:2px}',
            '.at-item{overflow-wrap:anywhere;font-weight:600}',
            '.at-res{font-size:.88rem;color:var(--text-secondary,#a8b8cc)}',
            '.at-btn{flex:none;min-height:44px;min-width:44px;padding:8px 14px;border-radius:12px;border:1px solid var(--hub-brand-light,#818cf8);background:transparent;color:var(--hub-brand-light,#818cf8);font:inherit;font-weight:600;cursor:pointer}',
            '.at-btn:focus-visible,.at-link:focus-visible{outline:3px solid var(--hub-brand-light,#818cf8);outline-offset:2px}',
            '.at-more{margin:14px 0}',
            '.at-link{display:inline-flex;align-items:center;min-height:44px;color:var(--hub-brand-light,#818cf8)}',
            '@media (prefers-reduced-motion:reduce){.at-wrap *{transition:none!important;animation:none!important}}'
        ].join('');
        doc.head.appendChild(st);
    }

    function rowNode(r, t, opts) {
        var li = el('li', 'at-row');
        var info = el('div', 'at-info');
        info.appendChild(el('span', 'at-item', r.item_id));
        var line = t[r.result] || r.result;
        if (r.score != null) line += ' · ' + fmt(t.score, { n: Math.round(Number(r.score)) });
        info.appendChild(el('span', 'at-res', line));
        li.appendChild(info);
        var btn = el('button', 'at-btn', t.repeat, { type: 'button', 'aria-label': fmt(t.repeatItem, { item: r.item_id }) });
        btn.addEventListener('click', function () {
            var ev = typeof root.CustomEvent === 'function' ? new root.CustomEvent('attempts:repeat', { detail: r, bubbles: true }) : null;
            if (ev) btn.dispatchEvent(ev);
            if (opts.onRepeat) opts.onRepeat(r);
        });
        li.appendChild(btn);
        return li;
    }

    /**
     * Draws the history into `box`. opts: { source (fetch(cursor) -> rows), lang, pageSize, now, onRepeat(row),
     * pending (number of attempts still on this device), rootPath }. Never uses innerHTML.
     */
    async function render(box, opts) {
        opts = opts || {};
        var lang = opts.lang || curLang(), t = dict(lang), size = (opts.source && opts.source.pageSize) || opts.pageSize || 50;
        css();
        var rows = [], cursor = null, done = false;
        var status = el('p', 'at-msg', t.loading, { role: 'status' });
        box.replaceChildren(status);
        if (!opts.source) {
            var wrap = el('div');
            wrap.appendChild(el('p', 'at-msg', t.notReady, { role: 'status' }));
            if (opts.pending) wrap.appendChild(el('p', 'at-sub', fmt(t.pendingN, { n: opts.pending })));
            box.replaceChildren(wrap);
            return { state: 'inactive' };
        }

        async function load() {
            var page = await opts.source.fetch(cursor);
            if (!Array.isArray(page)) throw new Error('bad page');
            rows = rows.concat(page);
            if (page.length < size) done = true;
            if (page.length) cursor = { ts: page[page.length - 1].created_at, id: page[page.length - 1].id };
        }
        function draw() {
            var wrap = el('div');
            if (opts.pending) wrap.appendChild(el('p', 'at-sub', fmt(t.pendingN, { n: opts.pending })));
            if (!rows.length) {
                wrap.appendChild(el('p', 'at-msg', t.empty, { role: 'status' }));
                box.replaceChildren(wrap);
                return 'empty';
            }
            groupHistory(rows, lang, opts.now).forEach(function (d) {
                wrap.appendChild(el('h2', 'at-day', d.label));
                d.groups.forEach(function (g) {
                    wrap.appendChild(el('h3', 'at-act', g.activity));
                    var ul = el('ul', 'at-list');
                    g.rows.forEach(function (r) { ul.appendChild(rowNode(r, t, opts)); });
                    wrap.appendChild(ul);
                });
            });
            if (!done) {
                var more = el('button', 'at-btn at-more', t.more, { type: 'button' });
                more.addEventListener('click', function () {
                    more.disabled = true;
                    load().then(draw, function () { more.disabled = false; showError(); });
                });
                wrap.appendChild(more);
            }
            box.replaceChildren(wrap);
            return 'list';
        }
        function showError() {
            var wrap = el('div');
            wrap.appendChild(el('p', 'at-msg', t.error, { role: 'alert' }));
            var retry = el('button', 'at-btn', t.retry, { type: 'button' });
            retry.addEventListener('click', function () { start(); });
            wrap.appendChild(retry);
            box.replaceChildren(wrap);
            retry.focus();
        }
        async function start() {
            rows = []; cursor = null; done = false;
            box.replaceChildren(el('p', 'at-msg', t.loading, { role: 'status' }));
            try { await load(); } catch (e) { showError(); return 'error'; }
            return draw();
        }
        return { state: await start() };
    }

    /** Entry point of historial.html: heading, back link, and the list of ?pid=<child> (or the adult). */
    function mountPage(rootEl, opts) {
        opts = opts || {};
        css();
        var lang = curLang(), t = dict(lang), rootPath = opts.rootPath || '';
        var params = new root.URLSearchParams(root.location.search);
        var pid = /^[a-z0-9]{6,20}$/.test(params.get('pid') || '') ? params.get('pid') : null;
        root.document.title = t.title + ' · Games Hub';
        var head = el('div');
        head.appendChild(el('h1', null, t.title, { id: 'at-title', tabindex: '-1' }));
        head.appendChild(el('p', 'at-sub', t.sub));
        var body = el('div', null, null, { id: 'at-body' });
        var back = el('a', 'at-link', '← ' + t.back, { href: rootPath + 'progreso.html' });
        rootEl.replaceChildren(head, body, back);
        var queue = create({ scope: 'page' });
        return render(body, {
            source: opts.source || root.GamesHubAttemptsSource || pgSource(pid), lang: lang, pending: queue.pending(),
            onRepeat: opts.onRepeat || function (r) {
                var games = root.PlatformProgress && root.PlatformProgress.GAMES;
                var g = games && games[r.activity];
                if (g) root.location.href = rootPath + g.dir + '/index.html?repeat=' + encodeURIComponent(r.item_id);
            }
        });
    }

    return { LANGS: LANGS, ROWS: ROWS, KEY_RE: KEY_RE, dict: dict, fmt: fmt, normalize: normalize, dayKey: dayKey, groupHistory: groupHistory, create: create, watch: watch,
        pgTransport: pgTransport, pgSource: pgSource, render: render, mountPage: mountPage };
});
