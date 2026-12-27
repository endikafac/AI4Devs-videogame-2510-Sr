/**
 * Gira y encaja: endless spatial practice, ten skills in a learning path, an exercise on screen at once.
 * Flow: the game opens on a ready exercise of the recommended skill (no menu). A bar of skill tiles switches skill; the first time a skill is
 * used a short note gives the idea (worked examples one tap away). Tap a figure to choose it (tap it again to answer) or, on the figure
 * on top, to turn it. Nothing repeats inside a session; the level (1 to 3) of each skill follows the answers, and skills come back for
 * review after growing intervals. Questions come from engine.js and skills.js (pure, seeded); pictures are SVG from draw.js.
 * Progress is stored per player on this device (guest, adult or child profile). Stats go to the platform (updateGameStats with numeric
 * fields) when somebody is signed in.
 * Keys: arrows choose, R / T / Y turn the figure (T and Y tip cubes), Enter confirms, H asks for a hint, Esc closes a panel.
 * Test hooks: ?seed=123 makes the session reproducible; GiraEncajaGame._S exposes the state.
 */
const GiraEncajaGame = (() => {
    'use strict';
    const E = (typeof GiraEncajaEngine !== 'undefined') ? GiraEncajaEngine : require('./engine.js');
    const I = (typeof GiraEncajaI18n !== 'undefined') ? GiraEncajaI18n : require('./i18n.js');
    const D = (typeof GiraEncajaDraw !== 'undefined') ? GiraEncajaDraw : null;
    const DATA = (typeof GiraEncajaData !== 'undefined') ? GiraEncajaData : null;

    const ROUND = 10, GAME_ID = 'giraEncaja', STEP_MS = 900, DEFAULT_BAND = 'b78';
    const LOOK = [{ color: '#3b82f6', mark: 'none' }, { color: '#f59e0b', mark: 'slash' }, { color: '#10b981', mark: 'dot' }, { color: '#ec4899', mark: 'plus' }];
    const TARGET_LOOK = { color: '#8b5cf6', mark: 'none' };
    const TURNERS = ['rot2', 'rot3', 'mirror'];
    const S = { band: DEFAULT_BAND, mode: 'free', user: null, prog: null, skill: 'rot2', session: null, q: null, view: [], hi: [], crossed: [], sel: -1, taps: 0,
                result: null, total: 0, done: 0, points: 0, right: 0, streak: 0, best: 0, hints: 0, answered: false, missed: [], t0: 0, lessonEx: [], from: 'play',
                timer: null, note: '', rec: null, flushed: 0, played: {} };
    const $ = id => document.getElementById(id);
    const uiLang = () => ((window.PlatformI18n && PlatformI18n.currentLanguage) || 'es').slice(0, 2);
    const t = (k, v) => I.t(uiLang(), k, v);
    function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
    const J = () => (typeof window !== 'undefined' && window.Juice) || null;
    const seedFromUrl = () => { const v = new URLSearchParams(location.search).get('seed'); return v !== null && /^\d+$/.test(v) ? Number(v) : null; };
    const say = msg => { $('ge-live').textContent = ''; $('ge-live').textContent = msg; };
    const reduced = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const clearTimer = () => { if (S.timer) { clearTimeout(S.timer); S.timer = null; } };
    const available = () => DATA.skillsFor(S.band);
    const letter = i => I.letter(i);

    // ---- storage (per player, device-local) ----
    function owner() {
        const u = S.user; if (!u) return 'guest';
        let pid = null; try { pid = PlatformFirestore._pid(u.uid); } catch (e) { /* no profile */ }
        return u.uid + (pid ? '_' + pid : '');
    }
    const key = () => 'giraEncaja_prog_' + owner();
    const blankProg = () => ({ v: 2, m: {}, intro: {}, last: {}, answered: 0 });
    function loadProg() {
        S.progKey = key();
        let p; try { p = JSON.parse(localStorage.getItem(S.progKey)); } catch (e) { p = null; }
        S.prog = Object.assign(blankProg(), p && p.v === 2 ? p : { answered: (p && p.answered) || 0 });
    }
    // Never write progress loaded for another owner (guest or account before the profile is known) over this owner's.
    function saveProg() { if (key() !== S.progKey) return; try { localStorage.setItem(key(), JSON.stringify(S.prog)); } catch (e) { /* storage full or blocked */ } }
    function loadBand() {
        const b = (window.AgeLevel && AgeLevel.get && AgeLevel.get()) || null;
        if (b && DATA.BANDS.includes(b)) S.band = b;
    }
    const bandProg = () => (S.prog.m[S.band] = S.prog.m[S.band] || {});
    const skillState = id => bandProg()[id] || E.blankSkill();

    // ---- pictures ----
    const describeFig = (cells, dim) => I.describe(uiLang(), E.describe(cells, dim));
    const picText = pic => I.describePic(uiLang(), pic, describeFig);
    /** A picture as a node. `label` (string) makes it a described image; without it the picture is hidden from screen readers. */
    function picNode(pic, look, label) {
        const w = el('span', 'ge-figwrap');
        w.innerHTML = D.svg(pic, { color: look && look.color, mark: look && look.mark, label: label || undefined });
        return w;
    }
    const kindLook = (pic, look) => (pic.t === 'flat' || pic.t === 'iso' || pic.t === 'board' ? look : null);

    // ---- screens ----
    const SCREENS = ['ge-play-screen', 'ge-lesson', 'ge-end'];
    function show(id) { SCREENS.forEach(s => { $(s).hidden = s !== id; }); $('ge-map').hidden = true; $('ge-map-btn').setAttribute('aria-expanded', 'false'); if (id !== 'ge-play-screen') window.scrollTo(0, 0); }
    function focusOn(node) { if (node) { node.setAttribute('tabindex', '-1'); node.focus({ preventScroll: true }); } }

    // ---- chrome: age, mode, tiles, map ----
    function renderChrome() {
        const names = t('bandNames').split(',');
        $('ge-h1').textContent = t('title'); $('ge-agelabel').textContent = t('ageLabel'); $('ge-age').setAttribute('aria-label', t('ageLabel'));
        const sel = $('ge-age'); sel.textContent = '';
        DATA.BANDS.forEach((b, i) => { const o = el('option', '', names[i]); o.value = b; sel.appendChild(o); });
        sel.value = S.band;
        const mode = $('ge-mode'); mode.textContent = t(S.mode === 'round' ? 'modeRound' : 'modeFree'); mode.setAttribute('aria-pressed', String(S.mode === 'round'));
        mode.setAttribute('aria-label', t('modeLabel') + ': ' + mode.textContent);
        $('ge-map-btn').textContent = '🗺 ' + t('mapOpen');
        $('ge-skills').setAttribute('aria-label', t('skillsLabel'));
        $('ge-hint').textContent = '💡 ' + t('hint'); $('ge-rule').textContent = '📖 ' + t('idea'); $('ge-finish').textContent = t('finish');
        $('ge-note').textContent = t('saved'); $('ge-keys').textContent = t('keysNote'); $('ge-visual').textContent = t('visualNote');
        $('ge-basque').hidden = uiLang() !== 'eu'; $('ge-basque').textContent = t('basqueNote');
        renderTiles(); renderMap();
    }
    function recompute() { S.rec = E.recommend(bandProg(), available(), Date.now(), S.prog.last[S.band]); }
    function renderTiles() {
        recompute();
        const box = $('ge-skills'); box.textContent = '';
        const ok = available(), fromNames = t('fromBand').split(',');
        DATA.SKILLS.forEach(sk => {
            const id = sk.id, st = skillState(id), m = E.mastery(st), isOn = ok.includes(id), rec = S.rec && S.rec.skill === id, due = E.reviewDue(st, Date.now());
            const b = el('button', 'ge-tile' + (S.skill === id ? ' on' : '') + (rec ? ' rec' : '') + (due ? ' due' : '') + ' st-' + m.stage); b.type = 'button'; b.dataset.skill = id;
            b.setAttribute('aria-pressed', String(S.skill === id));
            const bar = el('span', 'ge-tile-bar'); const fill = el('i'); fill.style.width = m.pct + '%'; bar.appendChild(fill);
            b.append(el('span', 'ge-tile-ico', I.ICONS[id]), el('span', 'ge-tile-name', t('name_' + id)), bar);
            const parts = [t('name_' + id), t('stage_' + m.stage)];
            if (rec) parts.push(t('recommended')); if (due) parts.push(t('review'));
            if (!isOn) { b.disabled = true; parts.push(t('from', { a: fromNames[DATA.BANDS.indexOf(sk.from)] })); b.title = t('from', { a: fromNames[DATA.BANDS.indexOf(sk.from)] }); }
            b.setAttribute('aria-label', parts.join('. '));
            b.onclick = () => selectSkill(id);
            box.appendChild(b);
        });
    }
    function renderMap() {
        $('ge-map-h').textContent = t('mapTitle'); $('ge-map-help').textContent = t('mapHelp');
        const ol = $('ge-maplist'); ol.textContent = '';
        const ok = available(), fromNames = t('fromBand').split(',');
        DATA.SKILLS.forEach(sk => {
            const id = sk.id, st = skillState(id), m = E.mastery(st), on = ok.includes(id), li = el('li', 'ge-mapitem st-' + m.stage);
            const head = el('div', 'ge-maphead'); head.append(el('span', 'ge-tile-ico', I.ICONS[id]), el('strong', '', t('L_' + id + '_t')), el('span', 'ge-badge', t('stage_' + m.stage)));
            const bar = el('div', 'ge-mapbar'); const fill = el('i'); fill.style.width = m.pct + '%'; bar.appendChild(fill);
            bar.setAttribute('role', 'img'); bar.setAttribute('aria-label', m.pct + ' %');
            const meta = el('p', 'ge-ex-work', st.answered ? t('mapLine', { n: st.answered, l: st.sub }) : t('mapNone'));
            const why = el('p', 'ge-why', t('tip_' + id));
            const go = el('button', 'ge-tool', on ? t('lessonStart') : t('from', { a: fromNames[DATA.BANDS.indexOf(sk.from)] })); go.type = 'button'; go.disabled = !on; go.onclick = () => selectSkill(id);
            li.append(head, bar, meta, why, go); ol.appendChild(li);
        });
    }
    function toggleMap(open) {
        const map = $('ge-map'), want = open == null ? map.hidden : open;
        if (want) show('ge-play-screen');
        map.hidden = !want; $('ge-map-btn').setAttribute('aria-expanded', String(want));
        if (want) { renderMap(); focusOn($('ge-map-h')); map.scrollIntoView({ block: 'start' }); }
    }

    // ---- skill and session ----
    function newSession() {
        const seed = seedFromUrl(), rec = skillState(S.skill);
        S.session = E.createSession({ data: DATA, band: S.band, skill: S.skill, sub: rec.sub || 1, seed: seed == null ? undefined : seed });
    }
    function selectSkill(id) {
        if (!available().includes(id)) return;
        flush();
        S.skill = id; S.prog.last[S.band] = id; saveProg();
        S.played = {};
        newSession(); renderTiles(); startRound(); toggleMap(false);
    }
    function pickStart() {
        recompute();
        S.skill = S.rec ? S.rec.skill : 'rot2';
        S.prog.last[S.band] = S.skill;
    }

    // ---- intro note and lesson ----
    function showIntro() {
        const seen = S.prog.intro[S.skill], box = $('ge-intro');
        box.hidden = !!seen;
        if (seen) return;
        const info = I.topic(uiLang(), S.skill);
        $('ge-intro-t').textContent = info.ico + ' ' + t('newSkill') + ': ' + info.title;
       
        $('ge-intro-ex').textContent = t('seeExamples'); $('ge-intro-ok').textContent = t('hideNote');
    }
    function dismissIntro() { S.prog.intro[S.skill] = 1; saveProg(); $('ge-intro').hidden = true; }
    function openLesson(from) {
        S.from = from;
        if (!S.lessonEx.length || S.lessonSkill !== S.skill) { S.lessonEx = S.session.examples(3); S.lessonSkill = S.skill; }
        const info = I.topic(uiLang(), S.skill);
        $('ge-lesson-h').textContent = info.ico + ' ' + info.title; $('ge-lesson-body').textContent = info.body;
        $('ge-lesson-why').textContent = t('why') + ': ' + info.tip;
        $('ge-lesson-ex-h').textContent = t('lessonExamples'); $('ge-lesson-ex-h').hidden = !S.lessonEx.length;
        const ul = $('ge-lesson-ex'); ul.textContent = '';
        S.lessonEx.forEach(ex => ul.appendChild(exampleItem(ex)));
        $('ge-lesson-back').textContent = t('backToGame'); $('ge-lesson-go').textContent = t('backToGame');
        show('ge-lesson'); focusOn($('ge-lesson-h'));
    }
    function exampleItem(ex) {
        const li = el('li'), ans = ex.kind === 'turn' ? -1 : E.solve(ex)[0];
        li.appendChild(el('p', 'ge-ex-q', promptOf(ex)));
        const stem = el('div', 'ge-stemrow');
        ex.stem.forEach(p => stem.appendChild(captioned(p, p.role ? t('role_' + p.role) : t('target'), TARGET_LOOK, true)));
        if (ex.kind === 'turn') { stem.appendChild(captioned({ t: ex.dim === 2 ? 'flat' : 'iso', cells: ex.start }, t('role_mine'), LOOK[1], true)); }
        li.appendChild(stem);
        if (ex.options.length) {
            const opts = el('div', 'ge-ex-opts');
            ex.options.forEach((o, i) => {
                const d = el('div', 'ge-ex-opt' + (i === ans ? ' right' : ''));
                d.append(el('strong', '', (i === ans ? '✓ ' : '') + t('option', { l: letter(i) })), picNode(o, kindLook(o, LOOK[i]), t('option', { l: letter(i) }) + (i === ans ? ' (' + t('ok') + ')' : '') + '. ' + picText(o)));
                opts.appendChild(d);
            });
            li.append(opts, el('p', 'ge-ex-a', t('exampleAnswer', { l: letter(ans) })));
        }
        li.appendChild(el('p', 'ge-ex-work', explainLine(ex)));
        return li;
    }
    function leaveLesson() { show('ge-play-screen'); if (S.q && !S.answered) focusOn($('ge-q')); }

    /** A picture with a caption on top; `label` true gives it a written description. */
    function captioned(pic, caption, look, label) {
        const d = el('div', 'ge-stemitem'); d.append(el('span', 'ge-label', caption), picNode(pic, kindLook(pic, look), label ? caption + '. ' + picText(pic) : null));
        return d;
    }
    const promptOf = q => {
        if (q.skill === 'views') return t(q.mode === 'figure' ? 'q_views_figure' : 'q_views_' + q.which);
        if (q.skill === 'hands') return t(q.kind === 'turn' ? 'q_hands_turn' : 'q_hands_predict');
        return t('q_' + q.skill);
    };

    // ---- round ----
    function startRound() {
        clearTimer();
        S.total = S.mode === 'round' ? ROUND : 0;
        Object.assign(S, { done: 0, points: 0, right: 0, streak: 0, best: 0, missed: [], t0: Date.now(), q: null, note: '', flushed: 0, lessonEx: [] });
        $('ge-finish').hidden = S.mode !== 'free';
        show('ge-play-screen'); showIntro(); nextQuestion();
    }
    function progress() {
        const round = S.mode === 'round' && S.total;
        const pct = round ? Math.round(S.done / S.total * 100) : Math.min(100, E.mastery(skillState(S.skill)).pct);
        $('ge-barfill').style.width = pct + '%';
        $('ge-barfill').parentNode.setAttribute('aria-valuenow', String(pct));
        $('ge-barfill').parentNode.setAttribute('aria-label', round ? t('count', { n: S.done, m: S.total }) : t('mapTitle'));
        $('ge-count').textContent = round ? `${S.done}/${S.total}` : String(S.done);
        $('ge-streak').textContent = S.streak >= 2 ? t('streak', { n: S.streak }) : '';
        $('ge-level').textContent = t('levelOf', { n: S.session.sub });
    }
    function nextQuestion() {
        clearTimer();
        if (S.mode === 'round' && S.done >= S.total) return finish();
        const q = S.session.next();
        if (!q) return finish(true);
        S.q = q; S.answered = false; S.hints = 0; S.result = null; S.hi = []; S.crossed = []; S.sel = -1; S.taps = 0;
        S.view = q.kind === 'turn' ? q.start : (q.target || []);
        const hb = $('ge-helpbox'); hb.hidden = !S.note; hb.textContent = S.note; S.note = '';
        progress(); renderQuestion(q);
    }

    const isTurner = () => TURNERS.includes(S.q.skill);
    const viewPic = () => E.picOf(S.view, S.q.dim, { hi: S.hi });
    function paintTarget() {
        const box = $('ge-target'); if (!box) return;
        box.textContent = '';
        const cap = t('target') + '. ' + describeFig(S.view, S.q.dim) + '. ' + t('tapToTurn');
        box.setAttribute('aria-label', cap);
        box.appendChild(picNode(viewPic(), TARGET_LOOK));
    }
    function paintMine() {
        const box = $('ge-mine'); if (!box) return;
        box.textContent = '';
        box.setAttribute('aria-label', t('role_mine') + '. ' + describeFig(S.view, S.q.dim) + '. ' + t('tapToTurn'));
        box.appendChild(picNode(E.picOf(S.view, S.q.dim), LOOK[1]));
        const n = S.q.need;
        $('ge-turns').textContent = t('turnsCounter', { n: S.taps }) + (S.session.sub === 1 ? ' · ' + t('turnsNeeded', { n }) : '');
    }
    function turnButtons(parent, q) {
        const vb = el('div', 'ge-viewbtns');
        const mk = (id, text, axis) => { const b = el('button', 'ge-tool', text); b.type = 'button'; b.id = id; b.onclick = () => rotate(axis); vb.appendChild(b); };
        mk('ge-rot', '↻ ' + t('rotate'), 'z');
        if (q.dim === 3) { mk('ge-tilt', '⤵ ' + t('tilt'), 'x'); mk('ge-tilt2', '⤷ ' + t('tiltSide'), 'y'); }
        if (q.kind !== 'turn') { const rs = el('button', 'ge-tool', '↺ ' + t('viewReset')); rs.type = 'button'; rs.id = 'ge-reset'; rs.onclick = resetView; vb.appendChild(rs); }
        parent.appendChild(vb);
    }
    function renderQuestion(q) {
        const card = $('ge-card'); card.textContent = '';
        const num = S.mode === 'round' ? t('count', { n: S.done + 1, m: S.total }) : t('countEndless', { n: S.done + 1 });
        const head = el('div', 'ge-qhead'); head.append(el('span', 'ge-kind', I.ICONS[q.skill] + ' ' + t('name_' + q.skill) + ' · ' + num));
        card.appendChild(head);
        const h = el('h2', 'ge-q', promptOf(q)); h.id = 'ge-q'; card.appendChild(h);
        if (q.skill === 'fold') card.appendChild(el('p', 'ge-howto', I.foldText(uiLang(), q.ops)));

        const grid = el('div', 'ge-qgrid');
        const stage = el('div', 'ge-stage');
        if (isTurner()) {
            stage.appendChild(el('span', 'ge-label', t('target')));
            const tg = el('button', 'ge-figbtn ge-target'); tg.type = 'button'; tg.id = 'ge-target'; tg.onclick = () => rotate('z'); stage.appendChild(tg);
            turnButtons(stage, q);
        } else if (q.kind === 'turn') {
            const row = el('div', 'ge-stemrow');
            row.appendChild(captioned(q.stem[0], t('role_model'), TARGET_LOOK, true));
            const mine = el('div', 'ge-stemitem'); mine.appendChild(el('span', 'ge-label', t('role_mine')));
            const mb = el('button', 'ge-figbtn ge-target'); mb.type = 'button'; mb.id = 'ge-mine'; mb.onclick = () => rotate('z'); mine.appendChild(mb);
            row.appendChild(mine); stage.appendChild(row);
            const cnt = el('p', 'ge-turns'); cnt.id = 'ge-turns'; stage.appendChild(cnt);
            turnButtons(stage, q);
            const show1 = el('button', 'ge-tool', t('showMe')); show1.type = 'button'; show1.id = 'ge-show'; show1.onclick = () => finishTurn(true); stage.appendChild(show1);
        } else {
            const row = el('div', 'ge-stemrow');
            q.stem.forEach(p => row.appendChild(captioned(p, p.role ? t('role_' + p.role) : t('target'), TARGET_LOOK, true)));
            stage.appendChild(row);
        }
        if (stage.childNodes.length) grid.appendChild(stage); else grid.classList.add('solo');

        const side = el('div', 'ge-side');
        if (q.kind !== 'turn') {
            const ol = el('p', 'ge-label', t('optionsLabel')); ol.id = 'ge-opts-label'; side.appendChild(ol);
            const box = el('div', 'ge-options n' + q.options.length + (q.options[0].t === 'num' ? ' nums' : '')); box.id = 'ge-options'; box.setAttribute('role', 'radiogroup'); box.setAttribute('aria-labelledby', 'ge-opts-label');
            q.options.forEach((o, i) => {
                const b = el('button', 'ge-opt'); b.type = 'button'; b.dataset.index = String(i); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false');
                b.tabIndex = i === 0 ? 0 : -1;
                b.setAttribute('aria-label', t('option', { l: letter(i) }) + '. ' + picText(o));
                b.append(el('span', 'ge-opt-letter', letter(i)), picNode(o, kindLook(o, LOOK[i])));
                b.onclick = () => (S.sel === i && !S.answered ? confirm() : select(i)); box.appendChild(b);
            });
            side.appendChild(box);
            const acts = el('div', 'ge-actions');
            const go = el('button', 'ge-btn', t('check')); go.type = 'button'; go.id = 'ge-check'; go.disabled = true; go.onclick = confirm;
            acts.appendChild(go); side.appendChild(acts);
        }
        grid.appendChild(side); card.appendChild(grid);

        const fb = el('div', 'ge-fb'); fb.id = 'ge-fb'; fb.setAttribute('role', 'status'); fb.setAttribute('aria-live', 'polite'); card.appendChild(fb);
        const ex = el('div', 'ge-expl'); ex.id = 'ge-expl'; ex.hidden = true; card.appendChild(ex);
        const nx = el('button', 'ge-btn', t('next')); nx.type = 'button'; nx.id = 'ge-next'; nx.hidden = true; nx.onclick = nextQuestion; card.appendChild(nx);
        if (isTurner()) paintTarget(); else if (q.kind === 'turn') paintMine();
        const first = card.querySelector('.ge-opt') || card.querySelector('.ge-figbtn');
        if (first && document.activeElement === document.body) first.focus({ preventScroll: true });
    }

    // ---- turning the figure (preview or hands-on) ----
    function rotate(axis) {
        if (!S.q || S.answered) return;
        if (axis !== 'z' && S.q.dim !== 3) return;
        S.view = E.turnKeep(S.view, axis);
        if (S.q.kind === 'turn') {
            S.taps++; paintMine(); say(t('viewTurned') + ' ' + describeFig(S.view, S.q.dim));
            if (E.samePose(S.view, S.q.goal)) finishTurn(false);
        } else { paintTarget(); say(t('viewTurned') + ' ' + describeFig(S.view, S.q.dim)); }
    }
    function resetView() { if (!S.q || S.q.kind === 'turn') return; S.view = S.q.target; paintTarget(); say(t('viewReseted')); }

    // ---- choice ----
    const usable = i => !S.crossed.includes(i);
    function select(i) {
        if (S.answered || !S.q || !usable(i)) return;
        S.sel = i;
        document.querySelectorAll('#ge-options .ge-opt').forEach((b, j) => { b.setAttribute('aria-checked', String(j === i)); b.tabIndex = j === i ? 0 : -1; });
        const b = document.querySelector(`#ge-options .ge-opt[data-index="${i}"]`); if (b) b.focus({ preventScroll: true });
        $('ge-check').disabled = false;
        say(t('selected', { l: letter(i) }));
    }
    function move(step) {
        const n = S.q.options.length;
        let i = S.sel < 0 ? (step > 0 ? -1 : 0) : S.sel;
        for (let k = 0; k < n; k++) { i = (i + step + n) % n; if (usable(i)) return select(i); }
    }

    // ---- check ----
    /** Common bookkeeping after an answer (a choice or a finished hands-on turn). */
    function conclude(ok, pts) {
        const q = S.q;
        S.answered = true; S.done++;
        S.points += pts;
        if (ok) { S.right++; S.streak++; S.best = Math.max(S.best, S.streak); } else S.streak = 0;
        S.prog.answered = (S.prog.answered || 0) + 1;
        const prev = skillState(S.skill), rec = E.record(prev, ok, Date.now());
        const moved = S.session.report(ok);
        rec.sub = S.session.sub; bandProg()[S.skill] = rec; S.played[S.skill] = 1; saveProg();
        if (moved) S.note = t(moved > 0 ? 'up' : 'down', { n: S.session.sub });
        const j = J();
        if (j) { if (ok) j.correct($('ge-card'), { streak: S.streak }); else j.wrong($('ge-card')); }
        progress(); renderTiles();
        const nx = $('ge-next'); nx.hidden = false; nx.textContent = (S.mode === 'round' && S.done >= S.total) ? t('finish') : t('next'); nx.focus();
        return q;
    }
    function lockOptions(r) {
        document.querySelectorAll('#ge-options .ge-opt').forEach((b, j) => {
            b.disabled = true;
            if (j === r.answer) b.classList.add('right'); else if (j === S.sel) b.classList.add('wrong');
        });
        const c = $('ge-check'); if (c) c.disabled = true;
    }
    const WHY = { mirror: 'koMirror', different: 'koDifferent', turned: 'koTurned', otherSide: 'koOtherSide', swapped: 'koSwapped', differs: 'koDiffers', visible: 'koVisible', less: 'koLess', more: 'koMore',
                  silhouette: 'koSilhouette', unfolded: 'koUnfolded', place: 'koPlace', count: 'koCountHoles', block: 'koBlock', overlap: 'koOverlap', turns: 'koTurns' };
    function confirm() {
        if (S.answered || !S.q || S.sel < 0 || S.q.kind === 'turn') return;
        const q = S.q, r = E.check(q, S.sel), fb = $('ge-fb');
        S.result = r;
        fb.className = 'ge-fb ' + (r.ok ? 'ok' : 'bad'); fb.textContent = '';
        const whyKey = q.skill === 'fit' && r.why === 'mirror' ? 'koFitMirror' : WHY[r.why] || 'koDifferent';
        fb.appendChild(el('strong', '', r.ok ? '✓ ' + t('ok') + '. ' + t('okMsg') : '✗ ' + t('ko') + '. ' + t(whyKey)));
        if (!r.ok) fb.appendChild(el('span', 'ge-fb-work', t('koRight', { l: letter(r.answer) })));
        lockOptions(r);
        conclude(r.ok, E.points(r.ok, S.hints));
        if (!r.ok) { S.missed.push({ text: promptOf(q) + ' ' + t('option', { l: letter(r.answer) }), work: explainLine(q) }); showExplanation(q); }
    }
    /** The hands-on turn ended: the figure matches the model (or the child asked to be shown). */
    function finishTurn(giveUp) {
        const q = S.q; if (!q || S.answered || q.kind !== 'turn') return;
        const r = giveUp ? { solved: false, ok: false, points: 0, min: E.turnResult(q, q.start, 0).min, taps: S.taps } : E.turnResult(q, S.view, S.taps);
        S.result = r;
        const fb = $('ge-fb'); fb.className = 'ge-fb ' + (r.solved ? 'ok' : 'bad'); fb.textContent = '';
        fb.appendChild(el('strong', '', r.solved ? '✓ ' + t('solved') : '✗ ' + t('koTurns')));
        if (r.solved) fb.appendChild(el('span', 'ge-fb-work', t('solvedIn', { n: r.taps, m: r.min })));
        document.querySelectorAll('.ge-viewbtns button, #ge-show').forEach(b => { b.disabled = true; });
        $('ge-mine').disabled = true;
        conclude(r.ok, r.points);
        if (!r.ok) { S.missed.push({ text: promptOf(q), work: explainLine(q) }); showExplanation(q); }
    }

    // ---- explanations ----
    function explainLine(q) {
        const ex = E.explain(q), l = uiLang();
        switch (q.skill) {
            case 'views': return t('explainViews');
            case 'count': return t('explainCount', { list: ex.layers.join(' + '), n: ex.total });
            case 'section': return t('explainSection', { k: ex.cut });
            case 'fold': return I.foldText(l, q.ops) + ' ' + t('explainFold');
            case 'nets': return t('explainNets');
            case 'fit': return t('explainFit');
            default: {
                const steps = I.steps(l, q.dim, ex.turns);
                return ex.flip ? (ex.turns.length ? t('explainFlip', { steps }) : t('explainFlipOnly')) : t('explainSteps', { steps });
            }
        }
    }
    /** Pictures one after the other (a short animation); with reduced motion only the last one. */
    function playSeq(box, seq) {
        const slot = el('div', 'ge-slot'); box.appendChild(slot);
        const caption = el('p', 'ge-ex-work'); caption.setAttribute('aria-live', 'polite'); box.appendChild(caption);
        const paint = k => {
            const it = seq[k]; slot.textContent = '';
            const node = picNode(it.pic, TARGET_LOOK, it.text.replace(/\.$/, '') + '. ' + picText(it.pic)); node.firstChild.setAttribute('role', 'img'); slot.appendChild(node);
            caption.textContent = it.text;
        };
        const play = () => {
            clearTimer();
            if (reduced() || seq.length < 2) { paint(seq.length - 1); return; }
            let n = 0; paint(0);
            const tick = () => { n++; paint(n); S.timer = n < seq.length - 1 ? setTimeout(tick, STEP_MS) : null; };
            S.timer = setTimeout(tick, STEP_MS);
        };
        if (!reduced() && seq.length > 1) { const again = el('button', 'ge-tool', '▶ ' + t('play_again_turn')); again.type = 'button'; again.onclick = play; box.appendChild(again); }
        play();
    }
    const strip = (box, items) => {
        const row = el('div', 'ge-stemrow ge-strip');
        items.forEach(it => row.appendChild(captioned(it.pic, it.text, it.look || TARGET_LOOK, true)));
        box.appendChild(row);
    };
    function layerPics(q) {
        const ex = E.explain(q), w = Math.max(...q.stack.map(c => c[0])) + 1, h = Math.max(...q.stack.map(c => c[1])) + 1;
        return ex.layers.map((n, z) => ({ pic: { t: 'board', w, h, cells: q.stack.filter(c => c[2] === z).map(c => [c[0], c[1], 0]) }, text: t('layer', { l: z + 1, rows: '' }).replace(/[:\s]+$/, '') + ': ' + n, look: LOOK[0] }));
    }
    function showExplanation(q) {
        const box = $('ge-expl'), ex = E.explain(q);
        box.hidden = false; box.textContent = '';
        box.append(el('strong', '', t('explainTitle')), el('p', 'ge-ex-work', explainLine(q)));
        const dim = q.dim, fig = cells => E.picOf(cells, dim);
        switch (q.skill) {
            case 'views': {
                const v = ex.views, lbl = ['top', 'front', 'right'];
                strip(box, [{ pic: E.picOf(q.stack, 3), text: t('role_whole') }].concat(lbl.map(k => ({ pic: E.picOf(v[k], 2), text: t('role_' + k), look: LOOK[0] }))));
                break;
            }
            case 'count': {
                strip(box, layerPics(q));
                const hid = ex.hiddenIdx;
                if (hid.length) { box.appendChild(el('p', 'ge-ex-work', t('explainCountHidden'))); box.appendChild(captioned(E.picOf(q.stack, 3, { hi: hid }), t('role_whole'), TARGET_LOOK, true)); }
                break;
            }
            case 'section': strip(box, [{ pic: { t: 'board', w: ex.grid[0], h: ex.grid[1], cells: ex.foot }, text: t('role_cut'), look: LOOK[0] }]); break;
            case 'fold': strip(box, ex.steps.map((p, i) => ({ pic: p, text: p.role ? t('role_' + p.role) : t('role_open'), look: LOOK[0] }))); break;
            case 'nets': strip(box, ex.folded.map(f => ({ pic: f, text: t('option', { l: letter(f.index) }) + (f.ok ? ' ✓' : ' ✗'), look: LOOK[f.index] }))); break;
            case 'fit': {
                const seq = [{ pic: fig(q.options[ex.answer].cells), text: t('option', { l: letter(ex.answer) }) }].concat(ex.states.map((s, i) => ({ pic: fig(s), text: t('turnsStep', { n: i + 1, m: ex.states.length }) })));
                seq.push({ pic: ex.final, text: t('explainFitDone') }); playSeq(box, seq); break;
            }
            default: {
                const seq = [];
                if (q.skill === 'hands') seq.push({ pic: fig(q.start), text: t('role_mine') });
                else seq.push({ pic: fig(q.target), text: t('target') });
                if (ex.flip) ex.states.forEach((s, i) => seq.push({ pic: fig(s), text: i === 0 ? t('mirrorStep') : t('turnsStep', { n: i, m: ex.states.length - 1 }) }));
                else ex.states.forEach((s, i) => seq.push({ pic: fig(s), text: t('turnsStep', { n: i + 1, m: ex.states.length }) }));
                const last = seq[seq.length - 1];
                last.text = q.skill === 'hands' ? t('solved') : t('shownTurned', { l: letter(ex.answer) });
                playSeq(box, seq);
            }
        }
    }

    // ---- hints ----
    function hint() {
        if (!S.q || S.answered) return;
        const box = $('ge-helpbox');
        if (S.hints >= 2) { box.hidden = false; box.textContent = t('noMoreHints'); return; }
        S.hints++;
        const h = E.hint(S.q, S.hints, S.crossed);
        box.hidden = false;
        if (h.kind === 'line') {
            S.hi = h.idx; paintTarget();
            box.textContent = t('hintLine', { n: h.len, u: t(S.q.dim === 2 ? 'squares' : 'cubes') });
        } else if (h.kind === 'cross') {
            S.crossed.push(h.index);
            const b = document.querySelector(`#ge-options .ge-opt[data-index="${h.index}"]`);
            if (b) { b.classList.add('crossed'); b.dataset.crossed = t('crossedOut'); b.disabled = true; b.setAttribute('aria-label', b.getAttribute('aria-label') + ' (' + t('crossedOut') + ')'); }
            if (S.sel === h.index) { S.sel = -1; $('ge-check').disabled = true; }
            box.textContent = t('hintCross', { l: letter(h.index) });
        } else if (h.kind === 'tip') box.textContent = t(h.key, { n: h.n });
        else if (h.kind === 'layers') box.textContent = t('hintLayers', { n: h.bottom });
        else if (h.kind === 'turns') box.textContent = t('hintTurns', { n: h.n });
        else box.textContent = t('noMoreHints');
    }

    // ---- end ----
    const NAMES = { ge_first: '🥇', ge_perfect: '💯', ge_streak10: '🔥', ge_100: '📚', ge_explorer: '🧊' };
    function finish(exhausted) {
        clearTimer();
        const answered = S.done, st = E.stars(S.points, answered);
        $('ge-trophy').textContent = st >= 3 ? '🏆' : st === 2 ? '⭐' : '💪';
        const box = $('ge-stars'); box.textContent = '';
        for (let i = 0; i < 3; i++) box.appendChild(el('span', 'ge-star' + (i < st ? ' on' : ''), '★'));
        $('ge-endtitle').textContent = exhausted ? t('exhaustedTitle') : t(S.mode === 'round' ? 'endTitle' : 'endEndless');
        $('ge-endtext').textContent = t('endScore', { a: S.points, b: answered, m: answered });
        const note = $('ge-endnote'); note.hidden = !exhausted; note.textContent = exhausted ? t('exhaustedText') : '';
        const list = $('ge-endlist'); list.textContent = '';
        if (S.missed.length) S.missed.forEach(m => { const li = el('li'); li.append(el('strong', '', m.text), el('span', 'ge-fb-work', m.work)); list.appendChild(li); });
        else if (answered) list.appendChild(el('li', '', t('noMistakes')));
        $('ge-again').textContent = t('again'); $('ge-home-btn').textContent = t('home');
        show('ge-end'); focusOn($('ge-endtitle'));
        const j = J(); if (j && st >= 3) j.levelUp($('ge-trophy'));
        flush();
    }
    function flush() {
        if (S.done > S.flushed && S.done > 0) { S.flushed = S.done; saveStats(); }
    }
    async function saveStats() {
        if (!S.user || typeof PlatformFirestore === 'undefined') return;
        const snap = { right: S.right, done: S.done, best: S.best, secs: Math.round((Date.now() - S.t0) / 1000), skill: S.skill, band: S.band, sub: S.session ? S.session.sub : 1, points: S.points };
        try {
            await PlatformFirestore.updateGameStats(S.user.uid, GAME_ID, {
                correctAnswers: snap.right, totalQuestions: snap.done, totalAttempts: snap.done, bestStreak: snap.best,
                elapsedSeconds: snap.secs, level: DATA.BANDS.indexOf(snap.band) * 3 + snap.sub, operation: snap.band });
        } catch (e) { console.warn('[GiraEncaja] stats not saved', e); }
        achieve(snap);
    }
    async function achieve(snap) {
        if (!PlatformFirestore.unlockAchievement) return;
        const got = ['ge_first'];
        if (snap.done >= ROUND && snap.points === snap.done) got.push('ge_perfect');
        if (snap.best >= 10) got.push('ge_streak10');
        if (S.prog.answered >= 100) got.push('ge_100');
        if (Object.values(S.prog.m).some(b => b.rot3 && b.rot3.answered)) got.push('ge_explorer');
        try {
            const have = (await PlatformFirestore.getAchievements(S.user.uid, GAME_ID)).unlockedAchievements || [];
            for (const id of got.filter(i => !have.includes(i))) {
                await PlatformFirestore.unlockAchievement(S.user.uid, GAME_ID, id);
                if (window.PlatformHeader && PlatformHeader.showToast) PlatformHeader.showToast(NAMES[id] + ' ' + t('ach_' + id), 'success', 4500);
            }
        } catch (e) { console.warn('[GiraEncaja] achievements not saved', e); }
    }

    function onKey(e) {
        if ($('ge-play-screen').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
        const k = e.key, tag = e.target && e.target.tagName;
        if (tag === 'SELECT' || tag === 'INPUT') return;
        if (k === 'Escape') { if (!$('ge-map').hidden) { e.preventDefault(); toggleMap(false); const mb = $('ge-map-btn'); if (mb) mb.focus(); } return; }
        if (!S.q || S.answered) return;
        const onButton = tag === 'BUTTON' && !e.target.classList.contains('ge-opt');
        if (k === 'ArrowRight' || k === 'ArrowDown') { if (S.q.kind === 'turn') return; e.preventDefault(); move(1); }
        else if (k === 'ArrowLeft' || k === 'ArrowUp') { if (S.q.kind === 'turn') return; e.preventDefault(); move(-1); }
        else if (k === 'r' || k === 'R') { e.preventDefault(); rotate('z'); }
        else if (k === 't' || k === 'T') { e.preventDefault(); rotate('x'); }
        else if (k === 'y' || k === 'Y') { e.preventDefault(); rotate('y'); }
        else if (k === 'h' || k === 'H') { e.preventDefault(); hint(); }
        else if (k === 'Enter' && !onButton && S.sel >= 0) { e.preventDefault(); confirm(); }
    }

    function changeBand(b) {
        if (!DATA.BANDS.includes(b)) return;
        flush(); S.band = b; if (window.AgeLevel && AgeLevel.set) AgeLevel.set(b);
        pickStart(); newSession(); renderChrome(); startRound();
    }
    function init() {
        if (!DATA || !D) { $('ge-visual').textContent = t('loadError'); return; }
        loadProg(); loadBand();
        $('ge-lesson-back').onclick = leaveLesson; $('ge-lesson-go').onclick = leaveLesson;
        $('ge-hint').onclick = hint;
        $('ge-rule').onclick = () => openLesson('play');
        $('ge-intro-ex').onclick = () => { dismissIntro(); openLesson('play'); };
        $('ge-intro-ok').onclick = dismissIntro;
        $('ge-finish').onclick = () => finish();
        $('ge-again').onclick = () => startRound();
        $('ge-home-btn').onclick = () => { S.mode = 'free'; renderChrome(); startRound(); };
        $('ge-age').onchange = e => changeBand(e.target.value);
        $('ge-mode').onclick = () => { S.mode = S.mode === 'round' ? 'free' : 'round'; renderChrome(); startRound(); };
        $('ge-map-btn').onclick = () => toggleMap();
        const j = J(); if (j && j.mountSoundToggle) j.mountSoundToggle($('ge-tools'));
        document.addEventListener('keydown', onKey);
        window.addEventListener('pagehide', flush);
        pickStart(); newSession(); renderChrome(); startRound();
        if (window.PlatformAuth && PlatformAuth.onAuthStateChanged) PlatformAuth.onAuthStateChanged(u => {
            const was = S.user && S.user.uid; S.user = u || null;
            if ((u && u.uid) === was) return;
            loadProg(); loadBand(); renderChrome();
            if (!S.answered && S.done === 0) { pickStart(); newSession(); renderChrome(); startRound(); }
        });
        // The child's profile id arrives after the first auth state: reload the progress stored for it (UC-GH-660).
        document.addEventListener('platformProfileReady', () => {
            if (key() === S.progKey) return;
            loadProg(); loadBand(); renderChrome();
            if (!S.answered && S.done === 0) { pickStart(); newSession(); renderChrome(); startRound(); }
        });
        window.addEventListener('platformLanguageChanged', () => {
            renderChrome();
            if (S.q && !S.answered && !$('ge-play-screen').hidden) { const sel = S.sel, v = S.view; renderQuestion(S.q); S.view = v; if (S.q.kind === 'turn') paintMine(); else if (isTurner()) paintTarget(); if (sel >= 0) select(sel); showIntro(); }
        });
    }
    return { init, _S: S };
})();
