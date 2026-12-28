/**
 * Games Hub - Classes and teachers: logic and data access (no DOM).
 *
 * See docs/clases-profesorado.md. Three audiences, each with its own scope:
 *   teacher   classes, alias-only students, assignments, and family children ONLY with an
 *             active consent of the guardian;
 *   guardian  share code, access requests, link codes and the consents they gave;
 *   student   class code + alias + PIN, no Google account, only their own progress.
 *
 * Pure helpers are exported for the unit tests (tests/unit/classes.test.mjs). The data access
 * layer (`createApi`) takes the Neon client of platform/backend-pg.js (or a stub in the front
 * tests), so nothing here talks to a network by itself.
 *
 * Privacy rules this file enforces on the client (the database enforces them again):
 *   - a student alias never contains @ < > / \ and is at most 16 characters;
 *   - a PIN is only sent as a salted PBKDF2 record (PlatformFirestore.hashPin), never as digits;
 *   - the class dashboard orders students alphabetically, never by result.
 */
(function (root, factory) {
    'use strict';
    var api = factory(root);
    root.PlatformClasses = api;
    if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : (typeof self !== 'undefined' ? self : this), function (root) {
    'use strict';

    var ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    var CODE6 = /^[ABCDEFGHJKLMNPQRSTUVWXYZ2-9]{6}$/;
    var CODE8 = /^[ABCDEFGHJKLMNPQRSTUVWXYZ2-9]{8}$/;
    var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    var PID = /^[a-z0-9]{6,20}$/;
    var ALIAS_MAX = 16, CLASS_MAX_STUDENTS = 40, CLASS_NAME_MAX = 40;
    var STAGES = ['infantil', 'primaria', 'eso', 'other'];
    var SCOPES = ['progress', 'assignments'];
    var KINDS = ['game', 'reading', 'book'];
    var BAD_ALIAS_CHARS = /[@<>/\\]/;
    var ANIMALS = [['Zorro', '🦊'], ['Panda', '🐼'], ['Tigre', '🐯'], ['León', '🦁'], ['Rana', '🐸'], ['Mono', '🐵'], ['Pulpo', '🐙'], ['Unicornio', '🦄'],
        ['Tortuga', '🐢'], ['Búho', '🦉'], ['Delfín', '🐬'], ['Mariposa', '🦋'], ['Pingüino', '🐧'], ['Abeja', '🐝'], ['Koala', '🐨'], ['Lince', '🐱']];

    // ── Pure helpers ────────────────────────────────────────────────────────

    /** Pure: {key} and {key?one|many} placeholders. */
    function fmt(s, vars) {
        var out = String(s).replace(/\{([a-z]+)\?([^|{}]*)\|([^{}]*)\}/g, function (m, k, one, many) { return vars && Number(vars[k]) === 1 ? one : many; });
        Object.keys(vars || {}).forEach(function (k) { out = out.split('{' + k + '}').join(String(vars[k] == null ? '' : vars[k])); });
        return out;
    }

    /** Pure: the number of characters the way a person counts them (emoji count as one). */
    function charLen(s) { return Array.from(String(s)).length; }

    /** Pure: trims, collapses spaces, drops the characters a nickname never needs, cuts to 16. */
    function cleanAlias(s) {
        var t = String(s == null ? '' : s).replace(/[@<>/\\]/g, ' ').replace(/\s+/g, ' ').trim();
        return Array.from(t).slice(0, ALIAS_MAX).join('').trim();
    }

    /** Pure: why an alias cannot be used, or null. Codes: empty, long, chars. */
    function aliasProblem(s) {
        var t = String(s == null ? '' : s).trim();
        if (!t) return 'empty';
        if (BAD_ALIAS_CHARS.test(t)) return 'chars';
        if (charLen(t) > ALIAS_MAX) return 'long';
        return null;
    }

    /**
     * Pure: a SOFT warning for an alias that looks like personal data. 'realname' for two words that
     * both look like a first name and a surname (letters only, capitalised), 'number' for a run of
     * six or more digits (a phone number, an id). Never blocks: a teacher may really use "Luna Azul".
     */
    function aliasWarning(s) {
        var t = String(s == null ? '' : s).trim();
        if (/\d{6,}/.test(t.replace(/[\s.-]/g, ''))) return 'number';
        if (/^\p{Lu}\p{Ll}{2,}(\s+(de|del|la|las|los|y|da|do)){0,2}\s+\p{Lu}\p{Ll}{2,}(\s+\p{Lu}\p{Ll}{2,})?$/u.test(t)) return 'realname';
        return null;
    }

    /**
     * Pure: a pasted list of nicknames. Separators: new line, comma, semicolon. Returns
     * { items: [{ alias, warn, problem }], dropped, over } with duplicates (any case) removed.
     */
    function parseAliasList(text, existing, max) {
        var cap = max == null ? CLASS_MAX_STUDENTS : max;
        var seen = {};
        (existing || []).forEach(function (a) { seen[String(a).toLowerCase()] = true; });
        var items = [], dropped = 0, over = 0;
        String(text == null ? '' : text).split(/[\n\r,;]+/).forEach(function (raw) {
            var a = cleanAlias(raw);
            if (!a) { if (String(raw).trim()) dropped++; return; }
            var key = a.toLowerCase();
            if (seen[key]) { dropped++; return; }
            if (items.length + (existing || []).length >= cap) { over++; return; }
            seen[key] = true;
            items.push({ alias: a, warn: aliasWarning(a), problem: aliasProblem(a) });
        });
        return { items: items, dropped: dropped, over: over };
    }

    /** Pure: n animal nicknames ("Zorro 3") not in `used`, with their emoji. Never a real name. */
    function suggestAliases(n, used) {
        var taken = {};
        (used || []).forEach(function (a) { taken[String(a).toLowerCase()] = true; });
        var out = [], round = 1;
        while (out.length < n && round < 60) {
            for (var i = 0; i < ANIMALS.length && out.length < n; i++) {
                var alias = ANIMALS[i][0] + ' ' + round;
                if (!taken[alias.toLowerCase()]) { taken[alias.toLowerCase()] = true; out.push({ alias: alias, avatar: ANIMALS[i][1] }); }
            }
            round++;
        }
        return out;
    }

    /** Pure: the avatar of an alias nickname from the list, or a default. */
    function avatarFor(alias) {
        var base = String(alias || '').replace(/\s*\d+$/, '').toLowerCase();
        var hit = ANIMALS.filter(function (a) { return a[0].toLowerCase() === base; })[0];
        return hit ? hit[1] : '🙂';
    }

    /** Pure: a random 4 digit PIN without the easiest ones. rng() must return an integer below its argument. */
    function randomPin(rng) {
        var pick = rng || function (n) {
            var a = new Uint32Array(1);
            (root.crypto || {}).getRandomValues ? root.crypto.getRandomValues(a) : (a[0] = Math.floor(Math.random() * 4294967296));
            return a[0] % n;
        };
        var weak = { '0000': 1, '1111': 1, '2222': 1, '3333': 1, '4444': 1, '5555': 1, '6666': 1, '7777': 1, '8888': 1, '9999': 1, '1234': 1, '4321': 1, '0123': 1 };
        for (var i = 0; i < 50; i++) {
            var p = String(pick(10000)).padStart(4, '0');
            if (!weak[p]) return p;
        }
        return '2580';
    }

    /** Pure: a typed class or link code, upper case, spaces and dashes removed. */
    function normalizeCode(s) { return String(s == null ? '' : s).toUpperCase().replace(/[\s-]+/g, ''); }
    function isClassCode(s) { return CODE6.test(normalizeCode(s)); }
    function isLinkCode(s) { return CODE8.test(normalizeCode(s)); }
    /** Pure: a code in groups, easy to read aloud: ABC DEF / ABCD EFGH. */
    function formatCode(s) {
        var c = normalizeCode(s);
        return c.length === 6 ? c.slice(0, 3) + ' ' + c.slice(3) : c.length === 8 ? c.slice(0, 4) + ' ' + c.slice(4) : c;
    }

    /** Pure: the Monday of the week of `d` as yyyy-mm-dd (local time). */
    function weekStart(d) {
        var x = new Date(d == null ? Date.now() : d);
        x = new Date(x.getFullYear(), x.getMonth(), x.getDate());
        var back = (x.getDay() + 6) % 7;
        x.setDate(x.getDate() - back);
        return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
    }

    /** Pure: validates a task and returns { ok, error, row } with the row ready for the table. */
    function validateAssignment(a) {
        a = a || {};
        var kind = KINDS.indexOf(a.kind) >= 0 ? a.kind : '';
        if (!kind) return { ok: false, error: 'kind' };
        var row = { kind: kind, note: String(a.note || '').trim().slice(0, 140) };
        if (kind === 'game') {
            if (!/^[A-Za-z0-9_-]{1,40}$/.test(String(a.game || ''))) return { ok: false, error: 'game' };
            row.game = a.game;
            var lvl = String(a.level || '').trim().slice(0, 20);
            if (lvl) row.level = lvl;
        } else {
            var ref = String(a.ref || '').trim().slice(0, 60);
            if (!ref) return { ok: false, error: 'ref' };
            row.ref = ref;
        }
        if (a.week_start && /^\d{4}-\d{2}-\d{2}$/.test(a.week_start)) row.week_start = a.week_start;
        return { ok: true, row: row };
    }

    /** Pure: the scope list a guardian picked, only known values, never empty ('progress' when nothing). */
    function cleanScope(list) {
        var out = [];
        (list || []).forEach(function (s) { if (SCOPES.indexOf(s) >= 0 && out.indexOf(s) < 0) out.push(s); });
        return out;
    }

    /** Pure: the games of the week from the stats of the class students: [{ gid, n }] by number of students, then by id. Never by student. */
    function classOverview(students, statsByStudent, now) {
        var days = {}, i;
        for (i = 0; i < 7; i++) days[dayKey((now == null ? Date.now() : now) - i * 86400000)] = true;
        var perGame = {}, active = 0;
        students.forEach(function (s) {
            var st = statsByStudent[s.id] || {}, played = false;
            Object.keys(st).forEach(function (g) {
                var daily = (st[g] && st[g].daily) || {};
                var hit = Object.keys(daily).some(function (d) { return days[d] && Number(daily[d] && daily[d].games) > 0; });
                if (hit) { perGame[g] = (perGame[g] || 0) + 1; played = true; }
            });
            if (played) active++;
        });
        var games = Object.keys(perGame).map(function (g) { return { gid: g, n: perGame[g] }; })
            .sort(function (a, b) { return b.n - a.n || (a.gid < b.gid ? -1 : 1); });
        return { active: active, total: students.length, games: games };
    }
    function dayKey(ms) {
        var d = new Date(ms);
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }

    /** Pure: students in alphabetical order (accents ignored). The only order the dashboard uses. */
    function alphabetical(students) {
        return students.slice().sort(function (a, b) { return String(a.alias).localeCompare(String(b.alias), 'es', { sensitivity: 'base' }); });
    }

    /** Pure: the stats rows of student_game_stats into { studentId: { game: stats with daily } }. */
    function groupStats(rows) {
        var out = {};
        (rows || []).forEach(function (r) {
            var s = Object.assign({}, r.stats || {});
            if (r.daily) s.daily = r.daily;
            var sid = r.student_id || r.consent_id;
            (out[sid] = out[sid] || {})[r.game] = s;
        });
        return out;
    }

    /** Pure: the task of this week first, then older ones, for the student hub. */
    function currentTasks(list, now) {
        var wk = weekStart(now);
        return (list || []).filter(function (a) { return a && a.kind; })
            .sort(function (a, b) { return (a.week_start === b.week_start ? 0 : a.week_start < b.week_start ? 1 : -1); })
            .map(function (a) { return Object.assign({ current: a.week_start >= wk }, a); });
    }

    // ── Data access ─────────────────────────────────────────────────────────

    function eq(v) { return 'eq.' + v; }
    var STUDENT_COLS = 'id,class_id,alias,avatar,has_pin,xp,total_points,level,created_at';

    /**
     * @param {Object} c     Neon client (platform/backend-pg.js): rpc, get, insert, patch, remove, api, state
     * @param {Object} opts  { hashPin(pin) -> record, fetch, loginUrl }
     */
    function createApi(c, opts) {
        opts = opts || {};
        function me() { return c.state && c.state.raw ? c.state.raw.uid : null; }
        function need() { var u = me(); if (!u) { var e = new Error('no-session'); e.code = 'unauthenticated'; throw e; } return u; }
        async function hash(pin) {
            if (!opts.hashPin) throw new Error('no-hash');
            return opts.hashPin(pin);
        }
        var api = {
            // teacher
            getTeacher: async function () {
                var rows = await c.get('teachers', { id: eq(need()), select: '*' });
                return rows && rows[0] ? rows[0] : null;
            },
            becomeTeacher: async function (name, school) {
                var rows = await c.insert('teachers', { id: need(), display_name: String(name || '').trim().slice(0, 40), school_note: String(school || '').trim().slice(0, 80) });
                return rows && rows[0];
            },
            listClasses: function () { return c.get('classes', { select: '*', order: 'created_at.asc' }); },
            createClass: async function (name, stage) {
                var n = String(name || '').trim().slice(0, CLASS_NAME_MAX);
                if (!n || STAGES.indexOf(stage) < 0) throw new Error('invalid');
                for (var i = 0; i < 3; i++) {
                    try { return (await c.insert('classes', { teacher_id: need(), name: n, stage: stage }))[0]; }
                    catch (e) { if (e.code !== 'already-exists' || i === 2) throw e; }     // a code collision: the default makes a new one
                }
            },
            deleteClass: function (id) { return c.remove('classes', { id: eq(id), select: 'id' }); },
            rotateCode: function (id) { return c.rpc('rotate_class_code', { p_class: id }); },
            setCodeOpen: function (id, open) { return c.patch('classes', { id: eq(id), select: 'id,code_open' }, { code_open: !!open }); },
            listStudents: function (classId) { return c.get('class_students', { class_id: eq(classId), select: STUDENT_COLS, order: 'alias.asc' }); },
            /** items: [{ alias, avatar, pin }]. Hashes the PINs here: the digits never leave this function. */
            addStudents: async function (classId, items) {
                var rows = [];
                for (var i = 0; i < items.length; i++) {
                    var it = items[i], alias = cleanAlias(it.alias);
                    if (aliasProblem(alias)) throw new Error('invalid');
                    var row = { class_id: classId, alias: alias, avatar: String(it.avatar || avatarFor(alias)).slice(0, 8) };
                    if (it.pin) row.pin = await hash(it.pin);
                    rows.push(row);
                }
                if (!rows.length) return [];
                return c.api('POST', 'class_students', { body: rows, query: { select: STUDENT_COLS }, prefer: 'return=representation' });
            },
            setPin: async function (studentId, pin) {
                return c.rpc('set_student_pin', { p_student: studentId, p_pin: pin ? await hash(pin) : null });
            },
            removeStudent: function (id) { return c.remove('class_students', { id: eq(id), select: 'id' }); },
            studentStats: async function (studentIds) {
                if (!studentIds.length) return {};
                var rows = await c.get('student_game_stats', { student_id: 'in.(' + studentIds.join(',') + ')', select: '*' });
                return groupStats(rows);
            },
            // teacher: families
            linkCode: function (studentId) { return c.rpc('create_link_code', { p_student: studentId }); },
            endLink: function (studentId) { return c.rpc('end_link', { p_student: studentId }); },
            listLinks: function (classId) { return c.get('class_links', { class_id: eq(classId), select: 'id,student_id,code,expires,status' }); },
            requestAccess: function (code, classId, note) {
                return c.rpc('request_family_access', { p_code: normalizeCode(code), p_class: classId || null, p_note: String(note || '').slice(0, 80) });
            },
            consented: function () { return c.rpc('teacher_consented'); },
            consentStats: async function () { return groupStats(await c.rpc('teacher_consent_stats')); },
            release: function (consentId) { return c.rpc('teacher_release', { p_consent: consentId }); },
            // teacher: assignments
            listAssignments: function (classId) { return c.get('assignments', { class_id: eq(classId), select: '*', order: 'week_start.desc,created_at.desc' }); },
            addAssignment: async function (classId, a) {
                var v = validateAssignment(a);
                if (!v.ok) throw new Error('invalid');
                v.row.class_id = classId;
                return (await c.insert('assignments', v.row))[0];
            },
            removeAssignment: function (id) { return c.remove('assignments', { id: eq(id), select: 'id' }); },
            // guardian
            familyCode: function (rotate) { return c.rpc('family_code', { p_rotate: !!rotate }); },
            accessRequests: function () { return c.rpc('my_access_requests'); },
            answerRequest: function (id, accept, pids, scope) {
                return c.rpc('answer_access_request', { p_request: id, p_accept: !!accept, p_pids: (pids || []).filter(function (p) { return PID.test(p); }), p_scope: accept ? cleanScope(scope) : null });
            },
            acceptLink: async function (code, pid, scope) {
                var sc = cleanScope(scope);
                if (!isLinkCode(code) || !PID.test(pid || '') || !sc.length) throw new Error('invalid');
                return c.rpc('accept_link', { p_code: normalizeCode(code), p_pid: pid, p_scope: sc });
            },
            consents: function () { return c.rpc('my_consents'); },
            setScope: function (id, scope) { return c.rpc('set_consent_scope', { p_consent: id, p_scope: cleanScope(scope) }); },
            revoke: function (id) { return c.rpc('revoke_consent', { p_consent: id }); },
            kidAssignments: function (owner, pid) { return c.rpc('kid_assignments', { p_owner: owner, p_pid: pid }); },
            // student (Data API, with the student token)
            studentContext: function () { return c.rpc('student_context'); }
        };
        return api;
    }

    // ── The login service (phase 2) ─────────────────────────────────────────

    /**
     * Client of the class login service. Two calls, no cookies, no credentials of the browser:
     *   GET  {url}/roster?code=ABCDEF            -> { class_name, students: [{ id, alias, avatar }] } | 404
     *   POST {url}/login { code, student, pin }  -> { token, expires_in, student: { id, alias, avatar, class_id, class_name } }
     *                                              | 401 invalid | 429 { retry_after }
     */
    function loginClient(url, doFetch) {
        var base = String(url || '').replace(/\/+$/, '');
        var f = doFetch || function () { return root.fetch.apply(root, arguments); };
        function unavailable() { var e = new Error('unavailable'); e.code = 'unavailable'; return e; }
        return {
            available: !!base,
            roster: async function (code) {
                if (!base) throw unavailable();
                var res = await f(base + '/roster?code=' + encodeURIComponent(normalizeCode(code)), { method: 'GET', headers: { Accept: 'application/json' }, credentials: 'omit' });
                if (res.status === 404) return null;
                if (!res.ok) throw unavailable();
                var j = await res.json();
                var list = Array.isArray(j.students) ? j.students.filter(function (s) { return s && UUID.test(String(s.id || '')); })
                    .map(function (s) { return { id: s.id, alias: String(s.alias || '').slice(0, ALIAS_MAX), avatar: String(s.avatar || '').slice(0, 8) }; }) : [];
                return { class_name: String(j.class_name || '').slice(0, CLASS_NAME_MAX), students: alphabetical(list) };
            },
            login: async function (code, studentId, pin) {
                if (!base) throw unavailable();
                if (!UUID.test(String(studentId || '')) || !/^[0-9]{4}$/.test(String(pin || ''))) return { ok: false, reason: 'invalid' };
                var res = await f(base + '/login', {
                    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, credentials: 'omit',
                    body: JSON.stringify({ code: normalizeCode(code), student: studentId, pin: String(pin) })
                });
                if (res.status === 429) { var j429 = {}; try { j429 = await res.json(); } catch (e) { /* no body */ } return { ok: false, reason: 'locked', retryAfter: Number(j429.retry_after) || 900 }; }
                if (res.status === 401 || res.status === 404) return { ok: false, reason: 'invalid' };
                if (!res.ok) throw unavailable();
                var j = await res.json();
                if (!j || !j.token || !j.student) throw unavailable();
                return { ok: true, token: j.token, expiresIn: Number(j.expires_in) || 7200, student: {
                    id: j.student.id, alias: j.student.alias, avatar: j.student.avatar, classId: j.student.class_id, className: j.student.class_name } };
            }
        };
    }

    return {
        ALPHABET: ALPHABET, STAGES: STAGES, SCOPES: SCOPES, KINDS: KINDS, ALIAS_MAX: ALIAS_MAX, CLASS_MAX_STUDENTS: CLASS_MAX_STUDENTS,
        fmt: fmt, charLen: charLen, cleanAlias: cleanAlias, aliasProblem: aliasProblem, aliasWarning: aliasWarning, parseAliasList: parseAliasList,
        suggestAliases: suggestAliases, avatarFor: avatarFor, randomPin: randomPin, normalizeCode: normalizeCode, isClassCode: isClassCode, isLinkCode: isLinkCode,
        formatCode: formatCode, weekStart: weekStart, validateAssignment: validateAssignment, cleanScope: cleanScope, classOverview: classOverview,
        alphabetical: alphabetical, groupStats: groupStats, currentTasks: currentTasks, createApi: createApi, loginClient: loginClient
    };
});
