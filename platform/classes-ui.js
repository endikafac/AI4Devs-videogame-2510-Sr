/**
 * Games Hub - Classes and teachers: screens (DOM).
 *
 *   mountTeacher(root)     profesorado.html: classes, alias-only students, PINs, dashboard, families, tasks
 *   mountStudent(root)     clase.html: class code + alias + PIN, then the task of the week
 *   guardianSection(el)    block "Colegio y profesorado" inside the Familia screen (platform/identity.js)
 *   mountHubTile()         the "Entrar a mi clase" tile and the task of the week on the hub
 *
 * Needs: i18n-classes.js, classes.js. The teacher dashboard also uses platform/progress-panel.js
 * (zones, stars, never grades or rankings). Every stored text is set with textContent, never innerHTML.
 *
 * The data layer comes from an "environment" (see defaultEnv): the Neon client of platform/backend-pg.js
 * in production, or window.__CLASSES_ENV, the injection point the front tests use to run these screens
 * against a stubbed backend. Without the open source backend (the Firebase default) `available` is false and
 * every screen says so, or stays hidden (hub tile, Familia block): production does not change.
 */
(function (root, factory) {
    'use strict';
    var api = factory(root);
    root.PlatformClassesUI = api;
    if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : (typeof self !== 'undefined' ? self : this), function (root) {
    'use strict';

    var C = function () { return root.PlatformClasses; };
    var I = function () { return root.PlatformClassesI18n; };

    // ── Small DOM helpers ───────────────────────────────────────────────────
    function el(tag, cls, text, attrs) {
        var n = document.createElement(tag);
        if (cls) n.className = cls;
        if (text != null) n.textContent = text;
        if (attrs) Object.keys(attrs).forEach(function (k) { if (attrs[k] != null) n.setAttribute(k, attrs[k]); });
        return n;
    }
    function add(parent) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) parent.appendChild(arguments[i]); return parent; }
    var uidSeq = 0;
    function uniq(p) { uidSeq++; return 'cl-' + p + '-' + uidSeq; }
    /** A labelled field: <div><label for>..</label><input id></div>. */
    function field(label, input, hint) {
        var id = input.id || (input.id = uniq('f'));
        var box = el('div', 'cl-field');
        add(box, el('label', null, label, { for: id }));
        add(box, input);
        if (hint) { var h = el('p', 'cl-hint', hint, { id: id + '-hint' }); input.setAttribute('aria-describedby', id + '-hint'); add(box, h); }
        return box;
    }
    function button(text, cls, fn, attrs) {
        var b = el('button', 'cl-btn' + (cls ? ' ' + cls : ''), text, Object.assign({ type: 'button' }, attrs || {}));
        if (fn) b.addEventListener('click', fn);
        return b;
    }
    function langOf() {
        var l = String((root.PlatformI18n && root.PlatformI18n.currentLanguage) || 'es').slice(0, 2);
        return I().LANGS.indexOf(l) >= 0 ? l : 'es';
    }
    function dateText(v, lang) {
        try { return new Date(v).toLocaleDateString(lang === 'es' ? 'es-ES' : lang, { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return String(v || '').slice(0, 10); }
    }

    function css() {
        if (document.getElementById('cl-style')) return;
        var st = el('style', null, null, { id: 'cl-style' });
        st.textContent = [
            '.cl-wrap{max-width:1100px;margin:0 auto;padding:calc(var(--header-height,56px) + 16px) 16px 48px;color:var(--text-primary,#f8fafc)}',
            '.cl-wrap.cl-in{max-width:none;margin:14px 0;padding:0}',
            '.cl-wrap *{box-sizing:border-box}',
            '.cl-wrap h1{margin:0 0 6px;font-family:var(--font-display,inherit);font-size:clamp(1.4rem,5vw,2rem);overflow-wrap:anywhere}',
            '.cl-wrap h2{margin:0 0 8px;font-size:1.2rem;overflow-wrap:anywhere}',
            '.cl-wrap h3{margin:14px 0 6px;font-size:1rem}',
            '.cl-sub,.cl-hint{margin:0 0 12px;color:var(--text-secondary,#a8b8cc);line-height:1.5;overflow-wrap:anywhere}',
            '.cl-hint{font-size:.85rem;margin:4px 0 0}',
            '.cl-card{background:var(--bg-surface,#1e293b);border:1px solid var(--border-color,#334155);border-radius:var(--radius-lg,20px);padding:16px;margin:0 0 16px;min-width:0}',
            '.cl-warn{padding:10px 12px;border-radius:12px;border:1px solid var(--hub-accent,#f59e0b);line-height:1.5;overflow-wrap:anywhere}',
            '.cl-msg{margin:8px 0;padding:10px 12px;border-radius:12px;background:var(--bg-raised,#334155);line-height:1.5;overflow-wrap:anywhere}',
            '.cl-msg.err{border:1px solid var(--hub-danger,#ef4444)}',
            '.cl-field{display:flex;flex-direction:column;gap:4px;margin:0 0 12px;min-width:0}',
            '.cl-field label,.cl-check{font-size:.92rem;color:var(--text-secondary,#a8b8cc)}',
            '.cl-wrap input[type=text],.cl-wrap input[type=password],.cl-wrap input[type=search],.cl-wrap select,.cl-wrap textarea{width:100%;min-height:48px;padding:10px 12px;border-radius:12px;border:2px solid var(--border-color,#334155);background:var(--bg-page,#0f172a);color:var(--text-primary,#f8fafc);font:inherit}',
            '.cl-wrap textarea{min-height:110px}',
            '.cl-wrap input:focus-visible,.cl-wrap select:focus-visible,.cl-wrap textarea:focus-visible,.cl-btn:focus-visible,.cl-link:focus-visible{outline:3px solid var(--hub-brand-light,#818cf8);outline-offset:2px}',
            '.cl-check{display:flex;align-items:center;gap:10px;min-height:48px;margin:0 0 6px}',
            '.cl-check input{width:24px;height:24px;flex:none}',
            '.cl-btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:10px 16px;border-radius:12px;border:2px solid var(--hub-brand-color,#6366f1);background:var(--hub-brand-color,#6366f1);color:#fff;font:inherit;font-weight:700;cursor:pointer;text-decoration:none}',
            '.cl-btn.ghost{background:transparent;color:var(--text-primary,#f8fafc);border-color:var(--border-color,#475569)}',
            '.cl-btn.danger{background:transparent;border-color:var(--hub-danger,#ef4444);color:var(--text-primary,#f8fafc)}',
            '.cl-btn[disabled]{opacity:.55;cursor:default}',
            '.cl-actions{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}',
            '.cl-link{display:inline-flex;align-items:center;min-height:48px;color:var(--hub-brand-light,#818cf8)}',
            '.cl-chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px}',
            '.cl-chip{min-height:48px;padding:8px 16px;border-radius:999px;border:2px solid var(--border-color,#475569);background:transparent;color:var(--text-primary,#f8fafc);font:inherit;cursor:pointer}',
            '.cl-chip[aria-pressed=true]{background:var(--hub-brand-color,#6366f1);border-color:var(--hub-brand-color,#6366f1);color:#fff}',
            '.cl-code{display:inline-block;padding:10px 16px;border-radius:14px;background:var(--bg-raised,#334155);font-family:var(--font-display,monospace);font-size:clamp(1.5rem,7vw,2.4rem);letter-spacing:.12em;overflow-wrap:anywhere}',
            '.cl-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;padding:10px 0;border-top:1px solid var(--border-color,#334155)}',
            '.cl-row .who{flex:1 1 180px;min-width:0;display:flex;align-items:center;gap:10px;overflow-wrap:anywhere}',
            '.cl-av{flex:none;width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:1.4rem;background:var(--bg-raised,#334155)}',
            '.cl-row small{display:block;color:var(--text-secondary,#a8b8cc)}',
            '.cl-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:16px}',
            '@media (min-width:800px){.cl-grid.two{grid-template-columns:repeat(2,minmax(0,1fr))}}',
            '.cl-pins{margin:8px 0;padding:0;list-style:none;display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px}',
            '.cl-pins li{padding:8px 10px;border-radius:10px;background:var(--bg-raised,#334155);overflow-wrap:anywhere}',
            '.cl-pick{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px;margin:10px 0}',
            '.cl-pick button{min-height:84px;border-radius:16px;border:2px solid var(--border-color,#475569);background:var(--bg-surface,#1e293b);color:var(--text-primary,#f8fafc);font:inherit;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:8px;overflow-wrap:anywhere}',
            '.cl-pick button[aria-pressed=true]{border-color:var(--hub-brand-light,#818cf8);background:var(--bg-raised,#334155)}',
            '.cl-pick .em{font-size:2rem}',
            '.cl-task{padding:12px;border-radius:14px;background:var(--bg-raised,#334155);margin:8px 0;line-height:1.5;overflow-wrap:anywhere}',
            '.cl-hub{max-width:1100px;margin:0 auto 16px;padding:0 16px}',
            '.cl-hub .cl-card{margin:0}',
            '.cl-top{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;margin:0 0 12px}'
        ].join('');
        document.head.appendChild(st);
    }

    // ── Environment ─────────────────────────────────────────────────────────
    /**
     * The things a screen needs from outside. Production: the Neon client of backend-pg.js behind
     * PlatformFirestore._neon. Tests: window.__CLASSES_ENV.
     */
    function defaultEnv() {
        if (root.__CLASSES_ENV) return root.__CLASSES_ENV;
        var P = root.PlatformFirestore, c = P && P._neon;
        if (!c || !root.PlatformClasses) return { available: false };
        var cfg = (root.GamesHubBackend && root.GamesHubBackend.neon) || {};
        return {
            available: true,
            api: C().createApi(c, { hashPin: function (pin) { return P.hashPin(pin); } }),
            login: C().loginClient(cfg.classLoginUrl),
            user: function () { return root.PlatformAuth ? root.PlatformAuth.currentUser : null; },
            onUser: function (cb) { if (root.PlatformAuth) root.PlatformAuth.onAuthStateChanged(cb); else cb(null); },
            signIn: function () { return root.PlatformAuth.signInWithGoogle(); },
            student: function () { return c.state.student; },
            startStudent: function (session) {
                var st = c.startStudentSession(session.token, session.expiresIn, session.student);
                if (root.PlatformAuth && root.PlatformAuth._handleAuthChange && root.PlatformAuth._studentUser) root.PlatformAuth._handleAuthChange(root.PlatformAuth._studentUser(st));
                return st;
            },
            endStudent: function () {
                c.endStudentSession();
                if (root.PlatformAuth) { root.PlatformAuth.currentUser = null; if (root.PlatformAuth._notifyListeners) root.PlatformAuth._notifyListeners(null); }
            }
        };
    }

    function errText(e, t) {
        var m = e && e.message;
        if (e && (e.code === '54000' || e.pgCode === '54000')) return t.errFull;
        if (e && e.pgCode === '23505') return t.errDup;
        if (m === 'unavailable' || (e && e.code === 'unavailable' && e.where == null)) return t.notReady;
        return t.error;
    }

    // ═══════════════════════════════════════════════════════════════════════
    //  Teacher
    // ═══════════════════════════════════════════════════════════════════════

    function mountTeacher(rootEl, opts) {
        css();
        var env = (opts && opts.env) || defaultEnv();
        var state = { user: null, teacher: null, classes: [], sel: null, loaded: false, flash: '', flashErr: false, pins: null };
        var token = 0;
        var rootPath = (opts && opts.rootPath) || '';

        function T() { return I().dict(langOf()); }
        function say(msg, isErr) { state.flash = msg || ''; state.flashErr = !!isErr; }

        async function load() {
            var mine = ++token;
            if (!env.available) return draw();
            try {
                if (state.user) {
                    state.teacher = await env.api.getTeacher();
                    state.classes = state.teacher ? await env.api.listClasses() : [];
                    if (!state.classes.some(function (c) { return c.id === state.sel; })) state.sel = state.classes[0] ? state.classes[0].id : null;
                }
                state.loaded = true;
            } catch (e) { say(errText(e, T()), true); state.loaded = true; }
            if (mine === token) draw();
        }

        function shell() {
            var t = T();
            var top = el('div', 'cl-top');
            add(top, el('a', 'cl-link', '← ' + t.back, { href: rootPath + 'index.html' }));
            var head = el('div');
            add(head, el('h1', null, t.tTitle, { id: 'cl-title', tabindex: '-1' }), el('p', 'cl-sub', t.tIntro));
            document.title = t.tTitle + ' · Games Hub';
            var status = el('div', 'cl-msg' + (state.flashErr ? ' err' : ''), state.flash, { id: 'cl-status', role: state.flashErr ? 'alert' : 'status' });
            if (!state.flash) status.hidden = true;
            return [top, head, status];
        }

        function draw() {
            var t = T();
            var nodes = shell();
            var body = el('div', null, null, { id: 'cl-body' });
            if (!env.available) add(body, el('p', 'cl-msg', t.notReady));
            else if (!state.user) {
                var box = el('div', 'cl-card');
                add(box, el('p', null, t.needLogin), button(t.signIn, '', function () { Promise.resolve(env.signIn()).catch(function () { say(t.error, true); draw(); }); }, { id: 'cl-signin' }));
                add(body, box);
            } else if (!state.loaded) add(body, el('p', 'cl-msg', t.loading, { role: 'status' }));
            else if (!state.teacher) add(body, setupCard());
            else add(body, classesView());
            rootEl.replaceChildren.apply(rootEl, nodes.concat([body]));
        }

        function rerender(msg, isErr) { say(msg, isErr); return load(); }
        function guard(fn) {
            return async function () {
                var t = T();
                try { await fn(); } catch (e) { say(errText(e, t), true); draw(); }
            };
        }

        // -- declaration
        function setupCard() {
            var t = T(), card = el('form', 'cl-card', null, { id: 'cl-setup', novalidate: '' });
            add(card, el('h2', null, t.setupTitle), el('p', 'cl-sub', t.setupText));
            var name = el('input', null, null, { type: 'text', maxlength: '40', autocomplete: 'off', id: 'cl-tname' });
            var school = el('input', null, null, { type: 'text', maxlength: '80', autocomplete: 'off', id: 'cl-tschool' });
            add(card, field(t.teacherName, name), field(t.teacherSchool, school));
            add(card, el('button', 'cl-btn', t.becomeTeacher, { type: 'submit', id: 'cl-become' }));
            card.addEventListener('submit', function (ev) {
                ev.preventDefault();
                if (!name.value.trim()) { name.focus(); return; }
                guard(async function () { await env.api.becomeTeacher(name.value, school.value); await rerender(''); })();
            });
            return card;
        }

        // -- classes
        function classesView() {
            var t = T(), wrap = el('div');
            add(wrap, el('h2', null, t.classesTitle));
            var chips = el('div', 'cl-chips', null, { role: 'group', 'aria-label': t.classesTitle });
            state.classes.forEach(function (c) {
                var chip = el('button', 'cl-chip', c.name, { type: 'button', 'aria-pressed': String(c.id === state.sel) });
                chip.addEventListener('click', function () { state.sel = c.id; state.pins = null; say(''); draw2(); });
                add(chips, chip);
            });
            add(wrap, chips);
            if (!state.classes.length) add(wrap, el('p', 'cl-sub', t.noClasses, { id: 'cl-noclasses' }));
            add(wrap, newClassCard());
            var cls = state.classes.filter(function (c) { return c.id === state.sel; })[0];
            if (cls) add(wrap, classPanel(cls));
            add(wrap, familiesCard());
            return wrap;
        }
        function draw2() { draw(); }

        function newClassCard() {
            var t = T(), card = el('form', 'cl-card', null, { id: 'cl-newclass', novalidate: '' });
            add(card, el('h3', null, t.newClass));
            var name = el('input', null, null, { type: 'text', maxlength: '40', autocomplete: 'off', id: 'cl-cname' });
            var stage = el('select', null, null, { id: 'cl-cstage' });
            C().STAGES.forEach(function (s) { add(stage, el('option', null, t['stage' + s.charAt(0).toUpperCase() + s.slice(1)], { value: s })); });
            stage.value = 'primaria';
            add(card, field(t.className, name), field(t.stage, stage), el('button', 'cl-btn', t.createClass, { type: 'submit', id: 'cl-create' }));
            card.addEventListener('submit', function (ev) {
                ev.preventDefault();
                if (!name.value.trim()) { name.focus(); return; }
                guard(async function () { var c = await env.api.createClass(name.value, stage.value); state.sel = c.id; await rerender(''); })();
            });
            return card;
        }

        function classPanel(cls) {
            var t = T(), panel = el('section', 'cl-card', null, { 'aria-labelledby': 'cl-h-' + cls.id, id: 'cl-class' });
            add(panel, el('h2', null, cls.name, { id: 'cl-h-' + cls.id }));
            // code
            add(panel, el('h3', null, t.classCode));
            if (cls.code_open) add(panel, el('div', 'cl-code', C().formatCode(cls.join_code), { id: 'cl-code', 'aria-label': t.classCode + ' ' + C().formatCode(cls.join_code).split('').join(' ') }));
            else add(panel, el('p', 'cl-msg', t.codeClosed, { id: 'cl-code-closed' }));
            add(panel, el('p', 'cl-hint', t.codeHelp));
            var acts = el('div', 'cl-actions');
            add(acts, button(t.rotateCode, 'ghost', guard(async function () {
                if (!root.confirm(t.rotateAsk)) return;
                await env.api.rotateCode(cls.id); await rerender('');
            }), { id: 'cl-rotate' }));
            add(acts, button(cls.code_open ? t.closeCode : t.openCode, 'ghost', guard(async function () {
                await env.api.setCodeOpen(cls.id, !cls.code_open); await rerender('');
            }), { id: 'cl-toggle' }));
            add(acts, button(t.deleteClass, 'danger', guard(async function () {
                if (!root.confirm(t.deleteAsk)) return;
                await env.api.deleteClass(cls.id); state.sel = null; await rerender('');
            }), { id: 'cl-delete' }));
            add(panel, acts);
            var studentsBox = el('div', null, null, { id: 'cl-students' });
            var dashBox = el('div', null, null, { id: 'cl-dash' });
            var taskBox = el('div', null, null, { id: 'cl-tasks' });
            add(panel, studentsBox, dashBox, taskBox);
            loadClassParts(cls, studentsBox, dashBox, taskBox);
            return panel;
        }

        async function loadClassParts(cls, studentsBox, dashBox, taskBox) {
            var t = T(), mine = token;
            try {
                var students = await env.api.listStudents(cls.id);
                var links = await env.api.listLinks(cls.id).catch(function () { return []; });
                if (mine !== token) return;
                renderStudents(cls, students, links, studentsBox);
                var stats = await env.api.studentStats(students.map(function (s) { return s.id; }));
                var consented = await env.api.consented().catch(function () { return []; });
                var home = consented.length ? await env.api.consentStats().catch(function () { return {}; }) : {};
                if (mine !== token) return;
                renderDashboard(students, stats, consented, home, dashBox);
                var tasks = await env.api.listAssignments(cls.id);
                if (mine !== token) return;
                renderTasks(cls, tasks, taskBox);
            } catch (e) {
                add(studentsBox, el('p', 'cl-msg err', errText(e, t), { role: 'alert' }));
            }
        }

        // -- students
        function renderStudents(cls, students, links, box) {
            var t = T();
            box.replaceChildren();
            add(box, el('h3', null, t.students + ' (' + students.length + ')'));
            add(box, el('p', 'cl-warn', t.aliasWarn, { id: 'cl-aliaswarn' }));
            if (state.pins) {
                var pbox = el('div', 'cl-msg', null, { id: 'cl-pinbox', role: 'status' });
                add(pbox, el('p', null, state.pins.msg));
                var ul = el('ul', 'cl-pins');
                state.pins.list.forEach(function (p) { add(ul, el('li', null, p.alias + ': ' + p.pin)); });
                add(pbox, ul);
                add(box, pbox);
            }
            if (!students.length) add(box, el('p', 'cl-sub', t.noStudents));
            var linkByStudent = {};
            (links || []).forEach(function (l) { linkByStudent[l.student_id] = l; });
            students.forEach(function (s) {
                var row = el('div', 'cl-row', null, { 'data-alias': s.alias });
                var who = el('div', 'who');
                add(who, el('span', 'cl-av', s.avatar || '🙂', { 'aria-hidden': 'true' }));
                var nm = el('div');
                add(nm, el('span', null, s.alias), el('small', null, s.has_pin ? t.hasPin : t.noPin));
                var lk = linkByStudent[s.id];
                if (lk && lk.status === 'active') add(nm, el('small', null, t.linkLinked));
                add(who, nm);
                add(row, who);
                add(row, button(t.resetPin, 'ghost', guard(async function () {
                    var pin = C().randomPin();
                    await env.api.setPin(s.id, pin);
                    state.pins = { msg: C().fmt(t.pinShown, { alias: s.alias, pin: pin }), list: [{ alias: s.alias, pin: pin }] };
                    await rerender('');
                }), { 'aria-label': t.resetPin + ': ' + s.alias, 'data-act': 'pin' }));
                if (lk && lk.status === 'active') {
                    add(row, button(t.linkEnd, 'ghost', guard(async function () { await env.api.endLink(s.id); await rerender(''); }), { 'aria-label': t.linkEnd + ': ' + s.alias }));
                } else {
                    add(row, button(t.linkCreate, 'ghost', guard(async function () {
                        var r = await env.api.linkCode(s.id);
                        var msg = C().fmt(t.linkShow, { alias: s.alias, date: dateText(r.expires, langOf()) }) + ' ' + C().formatCode(r.code);
                        say(msg, false); draw();
                    }), { 'aria-label': t.linkCreate + ': ' + s.alias, 'data-act': 'link' }));
                }
                add(row, button(t.removeStudent, 'danger', guard(async function () {
                    if (!root.confirm(C().fmt(t.removeAsk, { alias: s.alias }))) return;
                    await env.api.removeStudent(s.id); await rerender('');
                }), { 'aria-label': t.removeStudent + ': ' + s.alias, 'data-act': 'remove' }));
                add(box, row);
            });
            add(box, addOneForm(cls, students), bulkForm(cls, students));
        }

        function addOneForm(cls, students) {
            var t = T(), form = el('form', 'cl-card', null, { id: 'cl-addone', novalidate: '' });
            add(form, el('h3', null, t.addOne));
            var alias = el('input', null, null, { type: 'text', maxlength: '40', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', id: 'cl-alias' });
            var pin = el('input', null, null, { type: 'text', inputmode: 'numeric', pattern: '[0-9]{4}', maxlength: '4', autocomplete: 'off', id: 'cl-pin' });
            var warn = el('p', 'cl-warn', '', { id: 'cl-alias-warn', role: 'status' }); warn.hidden = true;
            var ok = el('input', null, null, { type: 'checkbox', id: 'cl-alias-ok' });
            var okLabel = el('label', 'cl-check'); add(okLabel, ok, document.createTextNode(t.confirmNoReal)); okLabel.hidden = true;
            var err = el('p', 'cl-msg err', '', { id: 'cl-alias-err', role: 'alert' }); err.hidden = true;
            add(form, field(t.aliasLabel, alias), warn, okLabel, field(t.pinLabel, pin), err, el('button', 'cl-btn', t.add, { type: 'submit', id: 'cl-addbtn' }));
            alias.addEventListener('input', function () {
                var w = C().aliasWarning(alias.value);
                warn.hidden = okLabel.hidden = !w;
                warn.textContent = w ? (w === 'number' ? t.warnNumber : t.warnRealName) : '';
                if (!w) ok.checked = false;
                err.hidden = true;
            });
            form.addEventListener('submit', function (ev) {
                ev.preventDefault();
                var a = C().cleanAlias(alias.value), p = C().aliasProblem(alias.value), msg = '';
                if (p === 'empty') msg = t.errEmpty; else if (p === 'chars') msg = t.errChars; else if (p === 'long') msg = t.errLong;
                else if (students.some(function (s) { return s.alias.toLowerCase() === a.toLowerCase(); })) msg = t.errDup;
                else if (pin.value && !/^[0-9]{4}$/.test(pin.value)) msg = t.pinLabel;
                else if (C().aliasWarning(a) && !ok.checked) msg = t.confirmNoReal;
                if (msg) { err.textContent = msg; err.hidden = false; (p ? alias : pin).focus(); return; }
                guard(async function () { await env.api.addStudents(cls.id, [{ alias: a, avatar: C().avatarFor(a), pin: pin.value || null }]); await rerender(''); })();
            });
            return form;
        }

        function bulkForm(cls, students) {
            var t = T(), form = el('form', 'cl-card', null, { id: 'cl-bulk', novalidate: '' });
            add(form, el('h3', null, t.bulkTitle), el('p', 'cl-hint', t.bulkHelp));
            var area = el('textarea', null, null, { id: 'cl-bulk-text', spellcheck: 'false', autocomplete: 'off' });
            var suggest = button(t.bulkSuggest, 'ghost', function () {
                var used = students.map(function (s) { return s.alias; }).concat(C().parseAliasList(area.value).items.map(function (i) { return i.alias; }));
                var room = Math.max(0, C().CLASS_MAX_STUDENTS - used.length);
                var list = C().suggestAliases(Math.min(10, room), used);
                area.value = (area.value.trim() ? area.value.trim() + '\n' : '') + list.map(function (l) { return l.alias; }).join('\n');
                area.dispatchEvent(new Event('input'));
            }, { id: 'cl-suggest' });
            var pins = el('input', null, null, { type: 'checkbox', id: 'cl-bulk-pins' }); pins.checked = true;
            var pinsLabel = el('label', 'cl-check'); add(pinsLabel, pins, document.createTextNode(t.bulkPins));
            var warn = el('p', 'cl-warn', '', { id: 'cl-bulk-warn', role: 'status' }); warn.hidden = true;
            var ok = el('input', null, null, { type: 'checkbox', id: 'cl-bulk-ok' });
            var okLabel = el('label', 'cl-check'); add(okLabel, ok, document.createTextNode(t.confirmNoReal)); okLabel.hidden = true;
            var err = el('p', 'cl-msg err', '', { id: 'cl-bulk-err', role: 'alert' }); err.hidden = true;
            add(form, field(t.aliasLabel, area), el('div', 'cl-actions'), pinsLabel, warn, okLabel, err, el('button', 'cl-btn', t.bulkAdd, { type: 'submit', id: 'cl-bulk-add' }));
            form.querySelector('.cl-actions').appendChild(suggest);
            function parsed() { return C().parseAliasList(area.value, students.map(function (s) { return s.alias; })); }
            area.addEventListener('input', function () {
                var flagged = parsed().items.filter(function (i) { return i.warn; });
                warn.hidden = okLabel.hidden = !flagged.length;
                warn.textContent = flagged.length ? flagged.map(function (i) { return i.alias + ': ' + (i.warn === 'number' ? t.warnNumber : t.warnRealName); }).join(' ') : '';
                if (!flagged.length) ok.checked = false;
                err.hidden = true;
            });
            form.addEventListener('submit', function (ev) {
                ev.preventDefault();
                var r = parsed(), bad = r.items.filter(function (i) { return i.problem; });
                var msg = '';
                if (!r.items.length) msg = t.errEmpty;
                else if (bad.length) msg = bad[0].alias + ': ' + t.errChars;
                else if (r.over) msg = t.errFull;
                else if (r.items.some(function (i) { return i.warn; }) && !ok.checked) msg = t.confirmNoReal;
                if (msg) { err.textContent = msg; err.hidden = false; area.focus(); return; }
                guard(async function () {
                    var items = r.items.map(function (i) { return { alias: i.alias, avatar: C().avatarFor(i.alias), pin: pins.checked ? C().randomPin() : null }; });
                    await env.api.addStudents(cls.id, items);
                    var shown = items.filter(function (i) { return i.pin; });
                    state.pins = { msg: C().fmt(t.bulkDone, { n: items.length }), list: shown };
                    await rerender('');
                })();
            });
            return form;
        }

        // -- dashboard (zones and stars of progress-panel.js; never grades, never a ranking)
        function renderDashboard(students, stats, consented, home, box) {
            var t = T(), lang = langOf(), P = root.PlatformProgress;
            box.replaceChildren();
            add(box, el('h2', null, t.dashTitle), el('p', 'cl-sub', t.dashNote));
            if (!students.length) { add(box, el('p', 'cl-sub', t.dashNone)); return; }
            var ov = C().classOverview(students, stats, Date.now());
            add(box, el('p', 'cl-msg', C().fmt(t.dashWeek, { n: ov.active, m: ov.total }), { id: 'cl-dash-week' }));
            if (ov.games.length && P) {
                var list = el('ul', 'cl-pins', null, { id: 'cl-dash-games' });
                ov.games.slice(0, 6).forEach(function (g) {
                    var name = P.GAME_NAMES && P.GAME_NAMES[g.gid] ? P.GAME_NAMES[g.gid][I().LANGS.indexOf(lang)] : g.gid;
                    add(list, el('li', null, (P.GAMES[g.gid] ? P.GAMES[g.gid].icon + ' ' : '') + C().fmt(t.dashGamesRow, { game: name, n: g.n })));
                });
                add(box, el('h3', null, t.dashGames), list);
            }
            if (!P) return;
            P.css();
            var pt = P.dict(lang), grid = el('div', 'pg-kids', null, { id: 'cl-dash-kids' });
            C().alphabetical(students).forEach(function (s) {
                var m = P.build({ name: s.alias, lang: lang, now: Date.now(), stats: stats[s.id] || {}, local: null });
                grid.appendChild(P.renderKid({ pid: 's' + s.id.replace(/-/g, '').slice(0, 12), name: s.alias, avatar: s.avatar || '🙂', family: '' }, m, lang, pt, '', { teacher: true }));
            });
            add(box, grid);
            // children shared by their families (consent), shown by the alias of the class when linked
            var byStudent = {};
            students.forEach(function (s) { byStudent[s.id] = s; });
            var homeCards = consented.filter(function (k) { return home[k.consent_id]; });
            if (homeCards.length) {
                add(box, el('h3', null, t.dashHome));
                var g2 = el('div', 'pg-kids', null, { id: 'cl-dash-home' });
                homeCards.forEach(function (k) {
                    var name = k.student_id && byStudent[k.student_id] ? byStudent[k.student_id].alias : (k.name || '');
                    var m = P.build({ name: name, lang: lang, now: Date.now(), stats: home[k.consent_id], local: null });
                    g2.appendChild(P.renderKid({ pid: 'h' + k.consent_id.replace(/-/g, '').slice(0, 12), name: name, avatar: k.avatar || (byStudent[k.student_id] && byStudent[k.student_id].avatar) || '🙂', family: '' }, m, lang, pt, '', { teacher: true }));
                });
                add(box, g2);
            }
        }

        // -- families
        function familiesCard() {
            var t = T(), card = el('section', 'cl-card', null, { id: 'cl-families', 'aria-labelledby': 'cl-fam-h' });
            add(card, el('h2', null, t.famTitle, { id: 'cl-fam-h' }), el('p', 'cl-sub', t.famHelp));
            add(card, el('h3', null, t.reqTitle), el('p', 'cl-hint', t.reqHelp));
            var form = el('form', null, null, { id: 'cl-req', novalidate: '' });
            var code = el('input', null, null, { type: 'text', maxlength: '12', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', id: 'cl-req-code' });
            var note = el('input', null, null, { type: 'text', maxlength: '80', autocomplete: 'off', id: 'cl-req-note' });
            var out = el('p', 'cl-msg', '', { id: 'cl-req-out', role: 'status' }); out.hidden = true;
            add(form, field(t.reqCode, code), field(t.reqNote, note), out, el('button', 'cl-btn', t.reqSend, { type: 'submit', id: 'cl-req-send' }));
            form.addEventListener('submit', function (ev) {
                ev.preventDefault();
                out.hidden = false; out.classList.remove('err');
                if (!C().isLinkCode(code.value)) { out.textContent = t.reqInvalid; out.classList.add('err'); code.focus(); return; }
                env.api.requestAccess(code.value, state.sel, note.value).then(function (r) {
                    out.textContent = r && r.ok ? t.reqSent : (r && r.reason === 'locked' ? t.reqLocked : t.reqInvalid);
                    if (!(r && r.ok)) out.classList.add('err'); else { code.value = ''; note.value = ''; }
                }).catch(function (e) { out.textContent = errText(e, t); out.classList.add('err'); });
            });
            add(card, form);
            var held = el('div', null, null, { id: 'cl-held' });
            add(card, held);
            env.api.consented().then(function (list) {
                add(held, el('h3', null, t.heldTitle));
                if (!list.length) { add(held, el('p', 'cl-sub', t.heldNone)); return; }
                add(held, el('p', 'cl-hint', t.heldOnly));
                list.forEach(function (k) {
                    var row = el('div', 'cl-row');
                    var who = el('div', 'who'); add(who, el('span', 'cl-av', k.avatar || '🙂', { 'aria-hidden': 'true' }), el('span', null, k.name || t.linkLinked));
                    add(row, who, button(t.linkEnd, 'ghost', guard(async function () { await env.api.release(k.consent_id); await rerender(''); })));
                    add(held, row);
                });
            }).catch(function () { /* the card still works without the list */ });
            return card;
        }

        // -- tasks
        function renderTasks(cls, tasks, box) {
            var t = T(), lang = langOf(), P = root.PlatformProgress;
            box.replaceChildren();
            add(box, el('h2', null, t.taskTitle), el('p', 'cl-sub', t.taskHelp));
            var form = el('form', 'cl-card', null, { id: 'cl-taskform', novalidate: '' });
            var kind = el('select', null, null, { id: 'cl-task-kind' });
            [['game', t.taskGame], ['reading', t.taskReading], ['book', t.taskBook]].forEach(function (k) { add(kind, el('option', null, k[1], { value: k[0] })); });
            var game = el('select', null, null, { id: 'cl-task-game' });
            var ids = P ? P.ORDER : [];
            ids.forEach(function (g) { add(game, el('option', null, (P.GAMES[g].icon + ' ') + (P.GAME_NAMES[g] ? P.GAME_NAMES[g][I().LANGS.indexOf(lang)] : g), { value: g })); });
            var level = el('input', null, null, { type: 'text', maxlength: '20', autocomplete: 'off', id: 'cl-task-level' });
            var ref = el('input', null, null, { type: 'text', maxlength: '60', autocomplete: 'off', id: 'cl-task-ref' });
            var note = el('input', null, null, { type: 'text', maxlength: '140', autocomplete: 'off', id: 'cl-task-note' });
            var gameBox = el('div'), refBox = el('div'); refBox.hidden = true;
            add(gameBox, field(t.taskGame, game), field(t.taskLevel, level));
            add(refBox, field(t.taskRef, ref));
            kind.addEventListener('change', function () { var g = kind.value === 'game'; gameBox.hidden = !g; refBox.hidden = g; });
            var err = el('p', 'cl-msg err', '', { id: 'cl-task-err', role: 'alert' }); err.hidden = true;
            add(form, field(t.taskKind, kind), gameBox, refBox, field(t.taskNote, note), err, el('button', 'cl-btn', t.taskAdd, { type: 'submit', id: 'cl-task-add' }));
            form.addEventListener('submit', function (ev) {
                ev.preventDefault();
                var a = { kind: kind.value, game: game.value, level: level.value, ref: ref.value, note: note.value, week_start: C().weekStart() };
                if (!C().validateAssignment(a).ok) { err.textContent = t.error; err.hidden = false; (kind.value === 'game' ? game : ref).focus(); return; }
                guard(async function () { await env.api.addAssignment(cls.id, a); await rerender(''); })();
            });
            add(box, form);
            if (!tasks.length) add(box, el('p', 'cl-sub', t.taskNone));
            tasks.forEach(function (a) {
                var row = el('div', 'cl-row');
                var label = a.kind === 'game' ? ((P && P.GAMES[a.game] ? P.GAMES[a.game].icon + ' ' : '') + (P && P.GAME_NAMES[a.game] ? P.GAME_NAMES[a.game][I().LANGS.indexOf(lang)] : a.game) + (a.level ? ' (' + a.level + ')' : '')) : ((a.kind === 'book' ? '📚 ' : '📖 ') + a.ref);
                var who = el('div', 'who'); var nm = el('div');
                add(nm, el('span', null, label), el('small', null, C().fmt(t.taskWeek, { date: dateText(a.week_start, lang) }) + (a.note ? ' · ' + a.note : '')));
                add(who, nm);
                add(row, who, button(t.taskDel, 'ghost', guard(async function () { await env.api.removeAssignment(a.id); await rerender(''); }), { 'aria-label': t.taskDel + ': ' + label }));
                add(box, row);
            });
        }

        // start
        env.onUser ? env.onUser(function (u) {
            var same = (u && u.uid) === (state.user && state.user.uid);
            state.user = u || null;
            if (!same || !state.loaded) { state.loaded = false; state.teacher = null; load(); }
        }) : load();
        document.addEventListener('platformLanguageChanged', function () { draw(); });
        draw();
        return { reload: load };
    }

    // ═══════════════════════════════════════════════════════════════════════
    //  Student: clase.html
    // ═══════════════════════════════════════════════════════════════════════

    function taskLine(a, t, lang) {
        var P = root.PlatformProgress;
        if (a.kind === 'game') {
            var nm = P && P.GAME_NAMES[a.game] ? P.GAME_NAMES[a.game][I().LANGS.indexOf(lang)] : a.game;
            return (P && P.GAMES[a.game] ? P.GAMES[a.game].icon + ' ' : '🎮 ') + nm + (a.level ? ' (' + a.level + ')' : '');
        }
        return (a.kind === 'book' ? '📚 ' : '📖 ') + a.ref;
    }
    function taskHref(a, rootPath) {
        var P = root.PlatformProgress;
        var dir = a.kind === 'game' ? (P && P.GAMES[a.game] ? P.GAMES[a.game].dir : '') : 'readingCoach-EFC';
        return dir ? rootPath + dir + '/index.html' : rootPath + 'index.html';
    }
    function tasksBlock(tasks, t, lang, rootPath) {
        var box = el('div', null, null, { id: 'cl-mytasks' });
        add(box, el('h2', null, t.taskHome));
        var list = C().currentTasks(tasks, Date.now()).filter(function (a) { return a.current; });
        if (!list.length) { add(box, el('p', 'cl-sub', t.noTaskNow)); return box; }
        list.forEach(function (a) {
            var card = el('div', 'cl-task');
            add(card, el('strong', null, taskLine(a, t, lang)));
            if (a.note) add(card, el('p', null, a.note));
            add(card, el('a', 'cl-btn', t.playTask, { href: taskHref(a, rootPath) }));
            add(box, card);
        });
        return box;
    }

    function mountStudent(rootEl, opts) {
        css();
        var env = (opts && opts.env) || defaultEnv();
        var rootPath = (opts && opts.rootPath) || '';
        var st = { step: 'code', code: '', roster: null, pick: null, msg: '', err: false, session: null, ctx: null };

        function T() { return I().dict(langOf()); }
        function top() {
            var t = T();
            document.title = t.enterTitle + ' · Games Hub';
            var bar = el('div', 'cl-top');
            add(bar, el('a', 'cl-link', '← ' + t.back, { href: rootPath + 'index.html' }));
            return [bar, el('h1', null, t.enterTitle, { id: 'cl-title', tabindex: '-1' })];
        }
        function status() {
            var m = el('div', 'cl-msg' + (st.err ? ' err' : ''), st.msg, { id: 'cl-status', role: st.err ? 'alert' : 'status' });
            if (!st.msg) m.hidden = true;
            return m;
        }
        function draw() {
            var t = T(), nodes = top(), card = el('div', 'cl-card', null, { id: 'cl-stu' });
            if (!env.available || !env.login || !env.login.available) {
                if (st.step !== 'home') { add(card, el('p', 'cl-msg', t.notReady, { id: 'cl-notready' })); nodes.push(card); rootEl.replaceChildren.apply(rootEl, nodes); return; }
            }
            if (st.step === 'code') add(card, codeStep());
            else if (st.step === 'alias') add(card, aliasStep());
            else add(card, homeStep());
            nodes.push(status(), card);
            rootEl.replaceChildren.apply(rootEl, nodes);
            var f = rootEl.querySelector('[data-focus]');
            if (f) f.focus();
        }
        function flash(msg, isErr) { st.msg = msg || ''; st.err = !!isErr; }

        function codeStep() {
            var t = T(), form = el('form', null, null, { novalidate: '', id: 'cl-codeform' });
            add(form, el('p', 'cl-sub', t.enterHelp));
            var code = el('input', null, null, { type: 'text', id: 'cl-stu-code', maxlength: '10', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', inputmode: 'text', 'data-focus': '1' });
            code.value = st.code;
            add(form, field(t.codeInput, code), el('button', 'cl-btn', t.next, { type: 'submit', id: 'cl-stu-next' }));
            form.addEventListener('submit', async function (ev) {
                ev.preventDefault();
                st.code = C().normalizeCode(code.value);
                if (!C().isClassCode(st.code)) { flash(t.badCode, true); return draw(); }
                try {
                    var r = await env.login.roster(st.code);
                    if (!r) { flash(t.badCode, true); return draw(); }
                    st.roster = r; st.pick = null; st.step = 'alias'; flash('');
                    if (!r.students.length) flash(t.noRoster, true);
                } catch (e) { flash(t.notReady, true); }
                draw();
            });
            return form;
        }

        function aliasStep() {
            var t = T(), form = el('form', null, null, { novalidate: '', id: 'cl-aliasform' });
            add(form, el('p', 'cl-sub', st.roster.class_name), el('h2', null, t.pickAlias, { id: 'cl-pick-h' }));
            var pick = el('div', 'cl-pick', null, { role: 'group', 'aria-labelledby': 'cl-pick-h' });
            st.roster.students.forEach(function (s) {
                var b = el('button', null, null, { type: 'button', 'aria-pressed': String(st.pick === s.id), 'data-id': s.id });
                add(b, el('span', 'em', s.avatar || '🙂', { 'aria-hidden': 'true' }), el('span', null, s.alias));
                b.addEventListener('click', function () { st.pick = s.id; draw(); var p = rootEl.querySelector('#cl-stu-pin'); if (p) p.focus(); });
                add(pick, b);
            });
            add(form, pick);
            var pin = el('input', null, null, { type: 'password', id: 'cl-stu-pin', maxlength: '4', inputmode: 'numeric', pattern: '[0-9]{4}', autocomplete: 'off' });
            if (st.pick) add(form, field(t.pinPrompt, pin), el('button', 'cl-btn', t.go, { type: 'submit', id: 'cl-stu-go' }));
            add(form, button('← ' + t.codeInput, 'ghost', function () { st.step = 'code'; flash(''); draw(); }, { id: 'cl-stu-back' }));
            form.addEventListener('submit', async function (ev) {
                ev.preventDefault();
                if (!st.pick) return;
                if (!/^[0-9]{4}$/.test(pin.value)) { flash(t.badPin, true); draw(); return; }
                var go = form.querySelector('#cl-stu-go'); if (go) go.disabled = true;
                try {
                    var r = await env.login.login(st.code, st.pick, pin.value);
                    pin.value = '';
                    if (!r.ok) {
                        flash(r.reason === 'locked' ? C().fmt(t.pinLocked, { min: Math.max(1, Math.ceil((r.retryAfter || 900) / 60)) }) : t.badPin, true);
                        return draw();
                    }
                    st.session = env.startStudent(r);
                    await enterHome();
                } catch (e) { flash(t.notReady, true); draw(); }
            });
            return form;
        }

        async function enterHome() {
            st.step = 'home'; flash('');
            try { st.ctx = await env.api.studentContext(); } catch (e) { st.ctx = null; }
            draw();
        }

        function homeStep() {
            var t = T(), lang = langOf(), box = el('div');
            var me = (st.ctx && st.ctx.student) || (st.session) || (env.student && env.student()) || {};
            add(box, el('h2', null, C().fmt(t.welcome, { alias: me.alias || '' }), { id: 'cl-welcome', tabindex: '-1', 'data-focus': '1' }));
            if (st.ctx && st.ctx.class) add(box, el('p', 'cl-sub', st.ctx.class.name));
            add(box, tasksBlock((st.ctx && st.ctx.assignments) || [], t, lang, rootPath));
            var acts = el('div', 'cl-actions');
            add(acts, el('a', 'cl-btn', t.playGames, { href: rootPath + 'index.html', id: 'cl-stu-games' }));
            add(acts, button(t.leave, 'ghost', function () { if (env.endStudent) env.endStudent(); st = { step: 'code', code: '', roster: null, pick: null, msg: '', err: false, session: null, ctx: null }; draw(); }, { id: 'cl-stu-leave' }));
            add(box, acts, el('p', 'cl-hint', t.studentPrivacy));
            return box;
        }

        document.addEventListener('platformLanguageChanged', draw);
        // a session still alive in this tab (short token) goes straight to the home
        if (env.student && env.student()) { st.session = env.student(); enterHome(); } else draw();
    }

    // ═══════════════════════════════════════════════════════════════════════
    //  Guardian: block of the Familia screen
    // ═══════════════════════════════════════════════════════════════════════

    /**
     * @param {HTMLElement} parent  where to append (the Familia modal)
     * @param {Object} o            { kids: [{ pid, username, avatar }], env, onChange }
     */
    async function guardianSection(parent, o) {
        var env = (o && o.env) || defaultEnv();
        if (!env.available || !env.api || !root.PlatformClasses) return null;
        css();
        var kids = (o && o.kids) || [];
        var sec = el('section', 'cl-wrap cl-in', null, { id: 'cl-guardian', 'aria-labelledby': 'cl-g-h' });
        parent.appendChild(sec);
        var token = 0;
        function T() { return I().dict(langOf()); }

        async function draw(msg, isErr) {
            var t = T(), lang = langOf(), mine = ++token;
            var box = el('div', 'cl-guardian-box');
            add(box, el('h3', null, t.gTitle, { id: 'cl-g-h' }), el('p', 'cl-hint', t.gIntro), el('p', 'cl-hint', t.gUnder14));
            if (msg) add(box, el('p', 'cl-msg' + (isErr ? ' err' : ''), msg, { id: 'cl-g-msg', role: isErr ? 'alert' : 'status' }));
            sec.replaceChildren(box);
            var reqs = [], cons = [];
            try { reqs = await env.api.accessRequests(); cons = await env.api.consents(); }
            catch (e) { add(box, el('p', 'cl-msg err', t.error, { role: 'alert' })); return; }
            if (mine !== token) return;
            // share code
            add(box, el('h4', null, t.gShareCode), el('p', 'cl-hint', t.gShareHelp));
            var codeOut = el('div', null, null, { id: 'cl-g-codeout', 'aria-live': 'polite' });
            var acts = el('div', 'cl-actions');
            add(acts, button(t.gShareCode, 'ghost', async function () {
                try { var c = await env.api.familyCode(false); codeOut.replaceChildren(el('div', 'cl-code', C().formatCode(c), { id: 'cl-g-code' })); } catch (e) { codeOut.replaceChildren(el('p', 'cl-msg err', t.error)); }
            }, { id: 'cl-g-showcode' }));
            add(acts, button(t.gRotate, 'ghost', async function () {
                try { var c = await env.api.familyCode(true); codeOut.replaceChildren(el('div', 'cl-code', C().formatCode(c), { id: 'cl-g-code' })); } catch (e) { codeOut.replaceChildren(el('p', 'cl-msg err', t.error)); }
            }, { id: 'cl-g-newcode' }));
            add(box, acts, codeOut);

            // requests
            add(box, el('h4', null, t.gReqTitle));
            if (!reqs.length) add(box, el('p', 'cl-hint', t.gReqNone, { id: 'cl-g-noreq' }));
            reqs.forEach(function (r) { add(box, requestCard(r, t)); });

            // link
            add(box, el('h4', null, t.gLinkTitle), el('p', 'cl-hint', t.gLinkHelp), linkForm(t));

            // consents
            add(box, el('h4', null, t.gConsents));
            if (!cons.length) add(box, el('p', 'cl-hint', t.gConsentNone, { id: 'cl-g-nocons' }));
            cons.forEach(function (c) { add(box, consentRow(c, t, lang)); });
        }

        function kidChecks(prefix, t) {
            var wrap = el('fieldset', null, null, { style: 'border:0;padding:0;margin:8px 0' });
            add(wrap, el('legend', 'cl-hint', t.gChooseKids));
            if (!kids.length) add(wrap, el('p', 'cl-hint', t.gNoKids));
            kids.forEach(function (k) {
                var cb = el('input', null, null, { type: 'checkbox', value: k.pid, id: uniq(prefix) });
                var l = el('label', 'cl-check', null, { for: cb.id });
                add(l, cb, document.createTextNode((k.avatar || '🙂') + ' ' + k.username));
                add(wrap, l);
            });
            return wrap;
        }
        function scopeChecks(prefix, t, allowTasks, initial) {
            var wrap = el('fieldset', null, null, { style: 'border:0;padding:0;margin:8px 0' });
            var items = [['progress', t.gScopeProgress]].concat(allowTasks ? [['assignments', t.gScopeTasks]] : []);
            items.forEach(function (it) {
                var cb = el('input', null, null, { type: 'checkbox', value: it[0], id: uniq(prefix) });
                cb.checked = initial ? initial.indexOf(it[0]) >= 0 : it[0] === 'progress';
                var l = el('label', 'cl-check', null, { for: cb.id });
                add(l, cb, document.createTextNode(it[1]));
                add(wrap, l);
            });
            return wrap;
        }
        function values(wrap) { return Array.prototype.filter.call(wrap.querySelectorAll('input:checked'), function () { return true; }).map(function (i) { return i.value; }); }

        function requestCard(r, t) {
            var card = el('div', 'cl-task', null, { role: 'group', 'aria-label': r.teacher_name, 'data-request': r.id });
            add(card, el('p', null, C().fmt(t.gReqText, { teacher: r.teacher_name || '?', school: r.school_note || '?' })));
            add(card, el('p', 'cl-hint', t.gReqUnverified));
            if (r.note) add(card, el('p', 'cl-hint', '"' + r.note + '"'));
            var kidsBox = kidChecks('rk', t), scopeBox = scopeChecks('rs', t, (r.scope || []).indexOf('assignments') >= 0);
            add(card, kidsBox, scopeBox, el('p', 'cl-hint', t.gNever));
            var err = el('p', 'cl-msg err', '', { role: 'alert' }); err.hidden = true;
            var acts = el('div', 'cl-actions');
            add(acts, button(t.gAccept, '', async function () {
                var pids = values(kidsBox), sc = values(scopeBox);
                if (!pids.length || !sc.length) { err.textContent = t.gChooseKids; err.hidden = false; return; }
                try { await env.api.answerRequest(r.id, true, pids, sc); await draw(t.gLinkOk, false); } catch (e) { err.textContent = t.error; err.hidden = false; }
            }, { 'data-act': 'accept' }));
            add(acts, button(t.gDecline, 'ghost', async function () {
                try { await env.api.answerRequest(r.id, false, [], null); await draw('', false); } catch (e) { err.textContent = t.error; err.hidden = false; }
            }, { 'data-act': 'decline' }));
            add(card, err, acts);
            return card;
        }

        function linkForm(t) {
            var form = el('form', null, null, { id: 'cl-g-linkform', novalidate: '' });
            var code = el('input', null, null, { type: 'text', maxlength: '12', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', id: 'cl-g-linkcode' });
            var kid = el('select', null, null, { id: 'cl-g-linkkid' });
            kids.forEach(function (k) { add(kid, el('option', null, (k.avatar || '🙂') + ' ' + k.username, { value: k.pid })); });
            var scope = scopeChecks('ls', t, true);
            var out = el('p', 'cl-msg', '', { id: 'cl-g-linkout', role: 'status' }); out.hidden = true;
            add(form, field(t.gLinkCode, code), field(t.gLinkKid, kid), scope, el('p', 'cl-hint', t.gNever), out, el('button', 'cl-btn', t.gLinkBtn, { type: 'submit', id: 'cl-g-linkbtn' }));
            form.addEventListener('submit', async function (ev) {
                ev.preventDefault();
                out.hidden = false; out.classList.remove('err');
                var sc = values(scope);
                if (!kids.length) { out.textContent = t.gNoKids; out.classList.add('err'); return; }
                if (!C().isLinkCode(code.value) || !sc.length) { out.textContent = t.gLinkBad; out.classList.add('err'); code.focus(); return; }
                try {
                    var r = await env.api.acceptLink(code.value, kid.value, sc);
                    if (r && r.ok) { await draw(t.gLinkOk, false); return; }
                    out.textContent = r && r.reason === 'locked' ? t.reqLocked : t.gLinkBad; out.classList.add('err');
                } catch (e) { out.textContent = t.error; out.classList.add('err'); }
            });
            return form;
        }

        function scopeWord(scope, t) {
            var p = scope.indexOf('progress') >= 0, a = scope.indexOf('assignments') >= 0;
            return p && a ? t.gScopeBoth : p ? t.gScopeP : t.gScopeT;
        }
        function consentRow(c, t, lang) {
            var gone = !!c.revoked_at;
            var row = el('div', 'cl-row', null, { 'data-consent': c.id, 'data-state': gone ? 'revoked' : 'active' });
            var vars = { teacher: c.teacher_name || '?', school: c.school_note || '?', kid: c.kid_name || '?', scope: scopeWord(c.scope || [], t), date: dateText(gone ? c.revoked_at : c.given_at, lang) };
            add(row, el('div', 'who', C().fmt(gone ? t.gConsentGone : t.gConsentRow, vars)));
            if (!gone) {
                var scope = scopeChecks('cs', t, true, c.scope || []);
                scope.addEventListener('change', async function () {
                    var sc = values(scope);
                    if (!sc.length) { await draw(t.gChooseKids, true); return; }
                    try { await env.api.setScope(c.id, sc); await draw('', false); } catch (e) { await draw(t.error, true); }
                });
                add(row, scope);
                add(row, button(t.gRevoke, 'danger', async function () {
                    if (!root.confirm(C().fmt(t.gRevokeAsk, { kid: c.kid_name || '?' }))) return;
                    try { await env.api.revoke(c.id); await draw('', false); } catch (e) { await draw(t.error, true); }
                }, { 'data-act': 'revoke', 'aria-label': t.gRevoke + ': ' + (c.kid_name || '') }));
            }
            return row;
        }

        await draw('', false);
        return sec;
    }

    // ═══════════════════════════════════════════════════════════════════════
    //  Hub: tile and task of the week
    // ═══════════════════════════════════════════════════════════════════════

    /** Inserts the "Entrar a mi clase" tile (and the task of the week of a student session) before the games grid. No-op without the open source backend. */
    async function mountHubTile(opts) {
        var env = (opts && opts.env) || defaultEnv();
        if (!env.available || !root.PlatformClassesI18n || !root.PlatformClasses) return null;
        css();
        var rootPath = (opts && opts.rootPath) || '';
        var host = (opts && opts.container) || document.getElementById('hub-grid');
        if (!host || !host.parentNode) return null;
        var t = I().dict(langOf());
        var old = document.getElementById('cl-hub'); if (old) old.remove();
        var sec = el('section', 'cl-hub', null, { id: 'cl-hub', 'aria-label': t.enterTitle });
        var card = el('div', 'cl-card');
        var student = env.student && env.student();
        if (student) {
            var ctx = null; try { ctx = await env.api.studentContext(); } catch (e) { ctx = null; }
            add(card, el('h2', null, C().fmt(t.welcome, { alias: student.alias })), tasksBlock((ctx && ctx.assignments) || [], t, langOf(), rootPath));
        } else {
            add(card, el('a', 'cl-btn', '🏫 ' + t.enter, { href: rootPath + 'clase.html', id: 'cl-hub-enter' }));
        }
        add(sec, card);
        host.parentNode.insertBefore(sec, host);
        return sec;
    }

    return { defaultEnv: defaultEnv, mountTeacher: mountTeacher, mountStudent: mountStudent, guardianSection: guardianSection, mountHubTile: mountHubTile, css: css };
});
