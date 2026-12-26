/**
 * Games Hub - Jakin-mina sync bridge (protocol v1, see docs/adr/0003-jakinmina-popup-bridge.md).
 *
 * Jakin-mina (a separate, account-less study site) opens platform/jakinmina-sync.html in a popup. The popup lets a
 * signed in adult choose a target (the adult or one child), receives the study progress keys with postMessage,
 * merges them with the cloud copy and answers with the merged result. Nothing is read from the opener before the
 * user presses "Sync now".
 *
 * This file is UMD: pure logic (whitelist, origin checks, message validation, merge functions) is required by the
 * node tests; the Firestore IO and the DOM part are used by jakinmina-sync.html only.
 *
 * Merge rules (all commutative, associative and idempotent, checked by property tests):
 *   jm-prof : xp = max, days = union keeping the max of every counter per day, streak = the latest (by day, then n),
 *             any other number = max.
 *   ing-v1  : box = per word the entry with the latest due (then the highest box), known = union,
 *             weak = derived from the merged box (box 0), union for words without a box; other maps = key wise max.
 *   irak*   : res = union by (id, language, date) keeping the best result, newest 300; seen = union; others max.
 */
(function (root, factory) {
    const api = factory();
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (root) root.PlatformJakinmina = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
    'use strict';

    // ── Constants ────────────────────────────────────────────────────────────

    const VERSION = 1;
    /** UNVERIFIED: the real Games Hub origin must be confirmed by the owner before release. */
    const GH_ORIGIN = 'https://gameshub-efc.web.app';
    const OPENER_ORIGIN = 'https://endikafac.github.io';
    const MAX_VALUE = 100000;
    const MAX_RESULTS = 300;
    const KEY_RE = /^(jm-prof|ing-v1|irak-v1|irak[1-6]-v1|irake[1-4]-v1|irakb[12]-v1)$/;
    const LOCAL_ORIGIN_RE = /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/;
    const ERRORS = ['bad-state', 'bad-origin', 'timeout', 'cancelled', 'no-data', 'too-large', 'denied', 'offline', 'unknown'];

    const isLocalHost = h => h === 'localhost' || h === '127.0.0.1';

    // ── Whitelist, origins, messages ─────────────────────────────────────────

    const isAllowedKey = k => typeof k === 'string' && KEY_RE.test(k);

    /** Is `origin` (event.origin of a message) the Jakin-mina site, or a local test origin when we run on localhost? */
    function isAllowedOpenerOrigin(origin, hostname) {
        if (typeof origin !== 'string') return false;
        if (origin === OPENER_ORIGIN) return true;
        return isLocalHost(hostname) && LOCAL_ORIGIN_RE.test(origin);
    }

    /** Origin of the Games Hub bridge. The override (tests) is honoured on localhost only. */
    function resolveGhOrigin(hostname, override) {
        if (isLocalHost(hostname) && typeof override === 'string' && LOCAL_ORIGIN_RE.test(override)) return override;
        return GH_ORIGIN;
    }

    /** Origin the popup talks to: the Jakin-mina site; on localhost only, a local origin given by the test opener. */
    function resolveOpenerOrigin(hostname, override) {
        return isLocalHost(hostname) && typeof override === 'string' && LOCAL_ORIGIN_RE.test(override) ? override : OPENER_ORIGIN;
    }

    /** The opener checks that a reply comes from the Games Hub origin it opened (exported for the Jakin-mina side). */
    const isGhOrigin = (origin, ghOrigin) => typeof origin === 'string' && origin === ghOrigin;

    const isPlain = v => v !== null && typeof v === 'object' && !Array.isArray(v);
    const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

    /** Opener -> popup. Returns { ok: true, keys } or { ok: false, code }. */
    function validateState(data) {
        if (!isPlain(data) || data.type !== 'jm:state' || data.v !== VERSION || !isPlain(data.keys)) return { ok: false, code: 'bad-state' };
        const names = Object.keys(data.keys);
        if (!names.length) return { ok: false, code: 'no-data' };
        const keys = {};
        for (const k of names) {
            const v = data.keys[k];
            if (!isAllowedKey(k) || typeof v !== 'string') return { ok: false, code: 'bad-state' };
            if (v.length > MAX_VALUE) return { ok: false, code: 'too-large' };
            keys[k] = v;
        }
        return { ok: true, keys };
    }

    /** Popup -> opener replies, validated by the opener (and by our e2e opener). Returns { ok, kind, ... }. */
    function validateReply(data) {
        if (!isPlain(data) || data.v !== VERSION) return { ok: false };
        if (data.type === 'gh-sync:ready') return { ok: true, kind: 'ready' };
        if (data.type === 'gh-sync:error') return typeof data.code === 'string' && /^[a-z-]{1,24}$/.test(data.code) ? { ok: true, kind: 'error', code: data.code } : { ok: false };
        if (data.type !== 'gh-sync:merged' || !isPlain(data.keys) || typeof data.at !== 'number' || !Number.isFinite(data.at)) return { ok: false };
        const keys = {};
        for (const k of Object.keys(data.keys)) {
            const v = data.keys[k];
            if (!isAllowedKey(k) || typeof v !== 'string' || v.length > MAX_VALUE) return { ok: false };
            keys[k] = v;
        }
        return { ok: true, kind: 'merged', keys, at: data.at };
    }

    const readyMessage = () => ({ type: 'gh-sync:ready', v: VERSION });
    const mergedMessage = (keys, at) => ({ type: 'gh-sync:merged', v: VERSION, keys, at });
    const errorMessage = code => ({ type: 'gh-sync:error', v: VERSION, code: ERRORS.includes(code) ? code : 'unknown' });

    // ── Merge: generic building blocks ───────────────────────────────────────

    /** Type rank: when two values differ in type the higher rank wins (keeps the merge a lattice). */
    function rank(v) {
        if (v === null) return 0;
        if (typeof v === 'boolean') return 1;
        if (typeof v === 'number') return 2;
        if (typeof v === 'string') return 3;
        return Array.isArray(v) ? 4 : 5;
    }

    /** JSON with sorted object keys: equal values always give equal text. */
    function canonical(v) {
        if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
        if (isPlain(v)) return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}';
        return JSON.stringify(v);
    }

    /** Deep merge: numbers max, objects key wise, anything else the greater canonical text. */
    function mergeValue(a, b) {
        const ra = rank(a), rb = rank(b);
        if (ra !== rb) return ra > rb ? a : b;
        if (ra === 2) return Math.max(a, b);
        if (ra === 5) {
            const out = {};
            for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
                if (!hasOwn(a, k)) out[k] = b[k];
                else if (!hasOwn(b, k)) out[k] = a[k];
                else out[k] = mergeValue(a[k], b[k]);
            }
            return out;
        }
        return canonical(a) >= canonical(b) ? a : b;
    }

    /** Keeps the value with the greater sort key (arrays compared element by element); equal keys are merged. */
    function latestBy(a, b, sortKey) {
        const ka = sortKey(a), kb = sortKey(b);
        for (let i = 0; i < ka.length; i++) {
            if (ka[i] !== kb[i]) return ka[i] > kb[i] ? a : b;
        }
        return mergeValue(a, b);
    }

    const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
    const str = v => (typeof v === 'string' ? v : '');

    // ── Merge: jm-prof ───────────────────────────────────────────────────────

    const streakKey = s => [str(s.last), num(s.n)];

    function mergeProfile(a, b) {
        const out = mergeValue(a, b);
        if (isPlain(a.streak) && isPlain(b.streak)) out.streak = latestBy(a.streak, b.streak, streakKey);
        return out;
    }

    // ── Merge: ing-v1 (English Leitner boxes) ────────────────────────────────

    const boxKey = e => [str(e.due), num(e.b)];

    function mergeBox(a, b) {
        const out = {};
        for (const w of new Set([...Object.keys(a), ...Object.keys(b)])) {
            const x = a[w], y = b[w];
            if (!hasOwn(a, w)) out[w] = y;
            else if (!hasOwn(b, w)) out[w] = x;
            else out[w] = isPlain(x) && isPlain(y) ? latestBy(x, y, boxKey) : mergeValue(x, y);
        }
        return out;
    }

    const plain = v => (isPlain(v) ? v : {});

    function mergeEnglish(a, b) {
        const out = mergeValue(a, b);
        const box = mergeBox(plain(a.box), plain(b.box));
        const known = mergeValue(plain(a.known), plain(b.known));
        const weakIn = mergeValue(plain(a.weak), plain(b.weak));
        // weak means "the last answer was wrong" = box 0: the merged box decides, the union only covers words with no box
        const weak = {};
        for (const w of Object.keys(weakIn)) {
            if (!hasOwn(box, w) || !isPlain(box[w])) weak[w] = weakIn[w];
        }
        for (const w of Object.keys(box)) {
            if (isPlain(box[w]) && num(box[w].b) === 0) weak[w] = 1;
        }
        out.box = box; out.known = known; out.weak = weak;
        return out;
    }

    // ── Merge: irak* (reading history) ───────────────────────────────────────

    const validResult = r => isPlain(r) && (typeof r.id === 'string' || typeof r.id === 'number') && typeof r.l === 'string'
        && typeof r.d === 'number' && Number.isFinite(r.d);
    const resultId = r => r.id + '|' + r.l + '|' + r.d;
    const ratio = r => (num(r.n) > 0 ? num(r.s) / num(r.n) : 0);
    /** Better result of the same reading: higher ratio, then more correct, then fewer helps; ties by canonical text. */
    const betterResult = (a, b) => {
        const ka = [ratio(a), num(a.s), -num(a.h)], kb = [ratio(b), num(b.s), -num(b.h)];
        for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return ka[i] > kb[i] ? a : b;
        return canonical(a) >= canonical(b) ? a : b;
    };
    const orderResult = (a, b) => (a.d - b.d) || (canonical(a) < canonical(b) ? -1 : canonical(a) > canonical(b) ? 1 : 0);

    function mergeResults(a, b) {
        const byId = new Map();
        for (const r of [...a, ...b]) {
            if (!validResult(r)) continue;
            const id = resultId(r), old = byId.get(id);
            byId.set(id, old ? betterResult(old, r) : r);
        }
        return [...byId.values()].sort(orderResult).slice(-MAX_RESULTS);
    }

    function mergeReading(a, b) {
        const out = mergeValue(a, b);
        out.res = mergeResults(Array.isArray(a.res) ? a.res : [], Array.isArray(b.res) ? b.res : []);
        return out;
    }

    // ── Merge: per key entry points ──────────────────────────────────────────

    const MERGERS = { 'jm-prof': mergeProfile, 'ing-v1': mergeEnglish };

    /** Parses a stored value: a plain object, or null (missing, not JSON, not an object). */
    function parseState(s) {
        if (typeof s !== 'string' || s.length > MAX_VALUE) return null;
        try { const v = JSON.parse(s); return isPlain(v) ? v : null; } catch (e) { return null; }
    }

    /** Pure merge of two parsed states of `key`. */
    function mergeState(key, a, b) {
        return (MERGERS[key] || mergeReading)(a, b);
    }

    /**
     * Merges two stored strings of `key`. A missing or invalid side is ignored. Returns the canonical merged string,
     * or null when neither side is usable or the result is larger than MAX_VALUE.
     */
    function mergeKey(key, local, cloud) {
        if (!isAllowedKey(key)) return null;
        const a = parseState(local), b = parseState(cloud);
        if (!a && !b) return null;
        const merged = a && b ? mergeState(key, a, b) : mergeState(key, a || b, a || b);
        const text = canonical(merged);
        return text.length > MAX_VALUE ? null : text;
    }

    /**
     * Merges every key. `local` and `cloud` map key -> string. Returns { keys, changed, skipped }:
     * keys = merged strings, changed = keys whose cloud copy must be written, skipped = keys that could not be merged.
     */
    function mergeAll(local, cloud) {
        const keys = {}, changed = [], skipped = [];
        for (const k of Object.keys(local)) {
            const text = mergeKey(k, local[k], cloud && cloud[k]);
            if (text === null) { skipped.push(k); continue; }
            keys[k] = text;
            const old = cloud && parseState(cloud[k]);
            if (!old || canonical(old) !== text) changed.push(k);
        }
        return { keys, changed, skipped };
    }

    // ── Targets and Firestore IO ─────────────────────────────────────────────

    const UID_RE = /^[A-Za-z0-9]{6,128}$/;
    const PID_RE = /^[a-z0-9]{6,20}$/;

    /** Collection path of the data of a target: users/{owner}[/players/{pid}]/jakinmina. Throws on a bad id. */
    function targetPath(owner, pid) {
        if (!UID_RE.test(owner || '')) throw new Error('invalid');
        if (pid) {
            if (!PID_RE.test(pid)) throw new Error('invalid');
            return 'users/' + owner + '/players/' + pid + '/jakinmina';
        }
        return 'users/' + owner + '/jakinmina';
    }

    function colRef(db, path) {
        const parts = path.split('/');
        let ref = db.collection(parts[0]);
        for (let i = 1; i < parts.length; i += 2) {
            const d = ref.doc(parts[i]);
            ref = parts[i + 1] ? d.collection(parts[i + 1]) : d;
        }
        return ref;
    }

    /** One query: { key: string } of the cloud copy (only whitelisted keys with a string value are kept). */
    async function readCloud(db, owner, pid) {
        const snap = await colRef(db, targetPath(owner, pid)).get();
        const out = {};
        snap.docs.forEach(d => {
            const v = d.data() && d.data().v;
            if (isAllowedKey(d.id) && typeof v === 'string') out[d.id] = v;
        });
        return out;
    }

    /** Writes the given keys in one batch with a server timestamp: { v, updatedAt } exactly. */
    async function writeCloud(db, owner, pid, keys, stamp) {
        const col = colRef(db, targetPath(owner, pid));
        const names = Object.keys(keys);
        if (!names.length) return 0;
        const batch = db.batch();
        for (const k of names) {
            if (!isAllowedKey(k) || keys[k].length > MAX_VALUE) throw new Error('invalid');
            batch.set(col.doc(k), { v: keys[k], updatedAt: stamp });
        }
        await batch.commit();
        return names.length;
    }

    // ── Summary for the progress panel ───────────────────────────────────────

    /** Small read-only summary of a cloud copy: xp, streak, days, minutes and English words known. Null when empty. */
    function summarize(cloud) {
        if (!cloud) return null;
        const prof = parseState(cloud['jm-prof']), ing = parseState(cloud['ing-v1']);
        if (!prof && !ing) return null;
        const days = prof && isPlain(prof.days) ? Object.values(prof.days) : [];
        const minutes = days.reduce((t, d) => t + (isPlain(d) ? num(d.min) : 0), 0);
        const known = ing && isPlain(ing.known) ? Object.keys(ing.known).length : 0;
        return {
            xp: prof ? Math.max(0, num(prof.xp)) : 0,
            streak: prof && isPlain(prof.streak) ? Math.max(0, num(prof.streak.n)) : 0,
            days: days.length,
            minutes: Math.round(minutes),
            words: known
        };
    }

    // ── Texts (es, en, eu) ───────────────────────────────────────────────────

    const TEXT = {
        es: {
            title: 'Guardar el progreso de Jakin-mina', intro: 'Jakin-mina quiere guardar tu progreso de estudio en tu cuenta de Games Hub para que te siga a otros dispositivos.',
            signin: 'Entra con tu cuenta de adulto para continuar.', signinBtn: 'Entrar con Google', who: 'Quién guarda el progreso',
            me: 'Yo (persona adulta)', kidOf: 'Familia de {name}', shareTitle: 'Qué se comparte',
            shareList: ['Solo las claves de estudio de Jakin-mina: puntos, días y minutos, palabras de inglés y textos leídos.', 'Nada de nombres, fotos ni contactos.', 'Se guarda en el perfil que elijas y se puede borrar desde la página de privacidad.'],
            pinLabel: 'PIN de {name}', pinBtn: 'Desbloquear', pinWrong: 'PIN incorrecto. Intentos que quedan: {n}.', pinLocked: 'Demasiados intentos. Espera {n} segundos.',
            sync: 'Sincronizar ahora', cancel: 'Cancelar', waiting: 'Esperando a Jakin-mina...', working: 'Sincronizando...',
            done: 'Listo. Tu progreso está guardado. Esta ventana se cerrará.', closeNow: 'Cerrar',
            noOpener: 'Abre esta página desde Jakin-mina (botón "Guardar mi progreso").',
            setup: 'Termina primero de crear tu perfil de Games Hub y vuelve a intentarlo.',
            e_bad: 'Jakin-mina envió datos que no se pueden guardar.', e_denied: 'No tienes permiso para guardar en este perfil.', e_offline: 'No hay conexión. Inténtalo de nuevo.',
            e_timeout: 'Jakin-mina no ha respondido. Cierra esta ventana y vuelve a intentarlo.', e_nodata: 'No hay progreso que guardar todavía.', e_unknown: 'No se pudo sincronizar. Inténtalo de nuevo.',
            e_large: 'Hay demasiado progreso para guardarlo.', cancelled: 'Cancelado. No se ha guardado nada.', loading: 'Cargando...'
        },
        en: {
            title: 'Save Jakin-mina progress', intro: 'Jakin-mina wants to save your study progress in your Games Hub account so it follows you to other devices.',
            signin: 'Sign in with your adult account to continue.', signinBtn: 'Sign in with Google', who: 'Who is saving the progress',
            me: 'Me (adult)', kidOf: 'Family of {name}', shareTitle: 'What is shared',
            shareList: ['Only the Jakin-mina study keys: points, days and minutes, English words and texts read.', 'No names, photos or contacts.', 'It is stored in the profile you choose and can be erased from the privacy page.'],
            pinLabel: 'PIN of {name}', pinBtn: 'Unlock', pinWrong: 'Wrong PIN. Tries left: {n}.', pinLocked: 'Too many tries. Wait {n} seconds.',
            sync: 'Sync now', cancel: 'Cancel', waiting: 'Waiting for Jakin-mina...', working: 'Syncing...',
            done: 'Done. Your progress is saved. This window will close.', closeNow: 'Close',
            noOpener: 'Open this page from Jakin-mina (the "Save my progress" button).',
            setup: 'Finish creating your Games Hub profile first, then try again.',
            e_bad: 'Jakin-mina sent data that cannot be saved.', e_denied: 'You are not allowed to save in this profile.', e_offline: 'No connection. Please try again.',
            e_timeout: 'Jakin-mina did not answer. Close this window and try again.', e_nodata: 'There is no progress to save yet.', e_unknown: 'Could not sync. Please try again.',
            e_large: 'There is too much progress to save.', cancelled: 'Cancelled. Nothing was saved.', loading: 'Loading...'
        },
        eu: {
            title: 'Gorde Jakin-mina aurrerapena', intro: 'Jakin-minak zure ikasketa aurrerapena zure Games Hub kontuan gorde nahi du, beste gailuetan ere izan dezazun.',
            signin: 'Hasi saioa zure helduaren kontuarekin jarraitzeko.', signinBtn: 'Sartu Googlerekin', who: 'Nork gordetzen du aurrerapena',
            me: 'Ni (heldua)', kidOf: '{name}-(r)en familia', shareTitle: 'Zer partekatzen da',
            shareList: ['Jakin-minaren ikasketa-gakoak soilik: puntuak, egunak eta minutuak, ingeleseko hitzak eta irakurritako testuak.', 'Ez izenik, ez argazkirik, ez kontakturik.', 'Aukeratzen duzun profilean gordetzen da eta pribatutasun orritik ezabatu daiteke.'],
            pinLabel: '{name}-(r)en PINa', pinBtn: 'Desblokeatu', pinWrong: 'PIN okerra. Geratzen diren saiakerak: {n}.', pinLocked: 'Saiakera gehiegi. Itxaron {n} segundo.',
            sync: 'Sinkronizatu orain', cancel: 'Utzi', waiting: 'Jakin-minaren zain...', working: 'Sinkronizatzen...',
            done: 'Eginda. Zure aurrerapena gordeta dago. Leiho hau itxiko da.', closeNow: 'Itxi',
            noOpener: 'Ireki orri hau Jakin-minatik ("Gorde nire aurrerapena" botoia).',
            setup: 'Amaitu lehenengo zure Games Hub profila sortzen eta saiatu berriro.',
            e_bad: 'Jakin-minak gorde ezin diren datuak bidali ditu.', e_denied: 'Ez duzu baimenik profil honetan gordetzeko.', e_offline: 'Konexiorik ez. Saiatu berriro.',
            e_timeout: 'Jakin-minak ez du erantzun. Itxi leiho hau eta saiatu berriro.', e_nodata: 'Oraindik ez dago gordetzeko aurrerapenik.', e_unknown: 'Ezin izan da sinkronizatu. Saiatu berriro.',
            e_large: 'Aurrerapen gehiegi dago gordetzeko.', cancelled: 'Utzita. Ez da ezer gorde.', loading: 'Kargatzen...'
        }
    };

    const ERROR_TEXT = { 'bad-state': 'e_bad', 'bad-origin': 'e_bad', timeout: 'e_timeout', cancelled: 'cancelled', 'no-data': 'e_nodata', 'too-large': 'e_large', denied: 'e_denied', offline: 'e_offline', unknown: 'e_unknown' };

    /** Language code for the texts from the platform language (es-ES, en-US, eu-ES, gl-ES ...). */
    const langOf = l => { const c = String(l || '').slice(0, 2).toLowerCase(); return c === 'en' || c === 'eu' ? c : 'es'; };

    /** Maps a Firestore or generic error to one of the protocol codes. */
    function errorCode(e) {
        const c = e && e.code;
        if (e && e.message === 'invalid') return 'bad-state';
        if (c === 'permission-denied') return 'denied';
        if (c === 'unavailable' || c === 'deadline-exceeded') return 'offline';
        return 'unknown';
    }

    return {
        VERSION, GH_ORIGIN, OPENER_ORIGIN, MAX_VALUE, MAX_RESULTS, KEY_RE, ERRORS, TEXT, ERROR_TEXT,
        isAllowedKey, isAllowedOpenerOrigin, resolveOpenerOrigin, resolveGhOrigin, isGhOrigin, validateState, validateReply,
        readyMessage, mergedMessage, errorMessage,
        rank, canonical, mergeValue, mergeProfile, mergeEnglish, mergeReading, mergeState, mergeKey, mergeAll, parseState,
        targetPath, readCloud, writeCloud, summarize, langOf, errorCode
    };
});
