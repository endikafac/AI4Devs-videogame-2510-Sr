/**
 * Gira y encaja: endless mental rotation practice, learn first.
 * Flow: home (age band, mode) > the idea with worked examples (first time per kind of figure) > exercises (which option is the figure on
 * top, only turned) > round end with stars. Nothing repeats inside a session; inside the age band the level (1 to 3) follows the answers.
 * Questions come from engine.js (pure, seeded); figures are drawn as SVG by platform/kit/iso.js (flat from b56, cubes from b1112).
 * Shapes are told apart by a mark (none, slash, dot, plus) and a letter as well as by colour. Every figure has a written description.
 * Progress is stored per player on this device (guest, adult or child profile). Stats go to the platform
 * (updateGameStats with numeric fields) when somebody is signed in.
 * Keys: arrows choose an option, R turns the figure on top, T tips it (cubes), Enter confirms, H asks for a hint, Esc leaves.
 * Test hooks: ?seed=123 makes the session reproducible; GiraEncajaGame._S exposes the state.
 */
const GiraEncajaGame = (() => {
    'use strict';
    const E = (typeof GiraEncajaEngine !== 'undefined') ? GiraEncajaEngine : require('./engine.js');
    const I = (typeof GiraEncajaI18n !== 'undefined') ? GiraEncajaI18n : require('./i18n.js');
    const DATA = (typeof GiraEncajaData !== 'undefined') ? GiraEncajaData : null;
    const ISO = (typeof Iso !== 'undefined') ? Iso : null;

    const ROUND = 10, GAME_ID = 'giraEncaja', STEP_MS = 900;
    const LOOK = [{ color: '#3b82f6', mark: 'none' }, { color: '#f59e0b', mark: 'slash' }, { color: '#10b981', mark: 'dot' }, { color: '#ec4899', mark: 'plus' }];
    const TARGET_LOOK = { color: '#8b5cf6', mark: 'none' };
    const S = { band: 'b78', mode: 'round', user: null, prog: { bands: {}, lessons: {}, answered: 0 }, session: null, q: null, view: [], hi: [], crossed: [], sel: -1,
                result: null, total: 0, done: 0, points: 0, right: 0, streak: 0, best: 0, hints: 0, answered: false, missed: [], t0: 0, lessonEx: [], lessonTopic: null,
                from: 'home', timer: null, note: '' };
    const $ = id => document.getElementById(id);
    const uiLang = () => ((window.PlatformI18n && PlatformI18n.currentLanguage) || 'es').slice(0, 2);
    const t = (k, v) => I.t(uiLang(), k, v);
    const topicInfo = id => I.topic(uiLang(), id);
    const topicOf = dim => (dim === 2 ? 'turn2d' : 'turn3d');
    function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
    const J = () => (typeof window !== 'undefined' && window.Juice) || null;
    const seedFromUrl = () => { const v = new URLSearchParams(location.search).get('seed'); return v !== null && /^\d+$/.test(v) ? Number(v) : null; };
    const say = msg => { $('ge-live').textContent = ''; $('ge-live').textContent = msg; };
    const reduced = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const bandDim = band => DATA.LEVELS[band].dim;
    const clearTimer = () => { if (S.timer) { clearTimeout(S.timer); S.timer = null; } };

    // ---- storage (per player, device-local) ----
    function owner() {
        const u = S.user; if (!u) return 'guest';
        let pid = null; try { pid = PlatformFirestore._pid(u.uid); } catch (e) { /* no profile */ }
        return u.uid + (pid ? '_' + pid : '');
    }
    const key = () => 'giraEncaja_prog_' + owner();
    function loadProg() {
        let p; try { p = JSON.parse(localStorage.getItem(key())); } catch (e) { p = null; }
        S.prog = Object.assign({ bands: {}, lessons: {}, answered: 0 }, p || {});
    }
    function saveProg() { try { localStorage.setItem(key(), JSON.stringify(S.prog)); } catch (e) { /* storage full or blocked */ } }
    function loadBand() {
        const b = (window.AgeLevel && AgeLevel.get && AgeLevel.get()) || null;
        if (b && DATA.BANDS.includes(b)) S.band = b;
    }

    // ---- figures ----
    /** A picture of a figure. `label` makes it a described image; without it the picture is hidden from screen readers. */
    function figure(cells, dim, look, extra) {
        const w = el('span', 'ge-figwrap');
        const o = Object.assign({ color: look.color, mark: look.mark, cls: 'ge-fig' }, extra || {});
        w.innerHTML = dim === 2 ? ISO.flatSvg(cells, o) : ISO.isoSvg(cells, o);
        return w;
    }
    const describeFig = (cells, dim) => I.describe(uiLang(), E.describe(cells, dim));
    const letter = i => I.letter(i);

    // ---- screens ----
    const SCREENS = ['ge-home', 'ge-lesson', 'ge-play-screen', 'ge-end'];
    function show(id) { SCREENS.forEach(s => { $(s).hidden = s !== id; }); window.scrollTo(0, 0); }
    function focusOn(node) { if (node) { node.setAttribute('tabindex', '-1'); node.focus({ preventScroll: true }); } }

    function chips(boxId, label, entries, current, onPick) {
        const box = $(boxId); box.textContent = '';
        box.setAttribute('aria-label', label);
        box.appendChild(el('span', 'ge-rowlabel', label));
        entries.forEach(([val, text]) => {
            const b = el('button', 'ge-chip', text); b.type = 'button'; b.dataset.value = val;
            b.setAttribute('aria-pressed', String(val === current));
            b.onclick = () => onPick(val); box.appendChild(b);
        });
    }

    function renderHome() {
        $('ge-h1').textContent = t('title'); $('ge-sub').textContent = t('sub'); $('ge-note').textContent = t('saved');
        $('ge-visual').textContent = t('visualNote'); $('ge-keys').textContent = t('keysNote');
        const names = t('bandNames').split(',');
        chips('ge-bands', t('ageLabel'), DATA.BANDS.map((b, i) => [b, names[i]]), S.band, v => { S.band = v; if (window.AgeLevel && AgeLevel.set) AgeLevel.set(v); renderHome(); });
        chips('ge-modes', t('modeLabel'), [['round', t('modeRound')], ['endless', t('modeEndless')]], S.mode, v => { S.mode = v; renderHome(); });
        $('ge-play').textContent = t('play'); $('ge-play').onclick = () => choose();
        $('ge-basque').hidden = uiLang() !== 'eu'; $('ge-basque').textContent = t('basqueNote');
    }

    // ---- lesson (learn first) ----
    function newSession() {
        const seed = seedFromUrl(), rec = S.prog.bands[S.band] || {};
        S.session = E.createSession({ data: DATA, band: S.band, sub: rec.sub || 1, seed: seed == null ? undefined : seed });
    }
    function choose() {
        newSession();
        const id = topicOf(S.session.dim);
        S.lessonEx = []; S.lessonTopic = null;
        if (!S.prog.lessons[id]) { S.lessonEx = S.session.examples(3); S.lessonTopic = id; return showLesson(id, 'start'); }
        startRound();
    }
    function showLesson(id, from) {
        const info = topicInfo(id), dim = id === 'turn2d' ? 2 : 3;
        S.from = from;
        $('ge-lesson-h').textContent = info.title;
        $('ge-lesson-body').textContent = info.body;
        $('ge-lesson-ex-h').textContent = t('lessonExamples'); $('ge-lesson-ex-h').hidden = !S.lessonEx.length;
        const ul = $('ge-lesson-ex'); ul.textContent = '';
        S.lessonEx.forEach(ex => {
            const li = el('li'), ans = ex.answer, ey = E.explain(ex);
            const stage = el('div', 'ge-stage');
            const fw = figure(ex.target, dim, TARGET_LOOK, { label: t('target') + '. ' + describeFig(ex.target, dim) }); fw.setAttribute('role', 'group');
            stage.append(el('span', 'ge-label', t('target')), fw);
            const opts = el('div', 'ge-ex-opts');
            ex.options.forEach((o, i) => {
                const d = el('div', 'ge-ex-opt' + (i === ans ? ' right' : ''));
                const f = figure(o.cells, dim, LOOK[i], { label: t('option', { l: letter(i) }) + (i === ans ? ' (' + t('ok') + ')' : '') + '. ' + describeFig(o.cells, dim) });
                d.append(el('strong', '', (i === ans ? '✓ ' : '') + t('option', { l: letter(i) })), f); opts.appendChild(d);
            });
            li.append(el('p', 'ge-ex-q', t('q_' + topicOf(dim))), stage, opts, el('p', 'ge-ex-a', t('exampleAnswer', { l: letter(ans) })),
                el('p', 'ge-ex-work', t('explainSteps', { steps: I.steps(uiLang(), dim, ey.turns) })));
            ul.appendChild(li);
        });
        $('ge-lesson-back').textContent = from === 'play' ? t('backToGame') : t('quit');
        $('ge-lesson-go').textContent = from === 'play' ? t('backToGame') : t('lessonStart');
        show('ge-lesson'); focusOn($('ge-lesson-h'));
    }
    function leaveLesson() {
        if (S.from === 'play') { show('ge-play-screen'); return; }
        if (S.lessonTopic) { S.prog.lessons[S.lessonTopic] = 1; saveProg(); }
        startRound();
    }

    // ---- round ----
    function startRound() {
        S.total = S.mode === 'round' ? ROUND : 0;
        Object.assign(S, { done: 0, points: 0, right: 0, streak: 0, best: 0, missed: [], t0: Date.now(), q: null, note: '' });
        $('ge-finish').hidden = S.mode !== 'endless';
        show('ge-play-screen'); nextQuestion();
    }
    function progress() {
        const pct = S.mode === 'round' && S.total ? Math.round(S.done / S.total * 100) : Math.min(95, S.done * 5);
        $('ge-barfill').style.width = pct + '%';
        $('ge-barfill').parentNode.setAttribute('aria-valuenow', String(pct));
        $('ge-count').textContent = S.mode === 'round' ? `${S.done}/${S.total}` : String(S.done);
        $('ge-streak').textContent = S.streak >= 2 ? t('streak', { n: S.streak }) : '';
        $('ge-level').textContent = t('levelOf', { n: S.session.sub });
    }
    function nextQuestion() {
        clearTimer();
        if (S.mode === 'round' && S.done >= S.total) return finish();
        const q = S.session.next();
        if (!q) return finish(true);
        S.q = q; S.answered = false; S.hints = 0; S.result = null; S.view = q.target; S.hi = []; S.crossed = []; S.sel = -1;
        const hb = $('ge-helpbox'); hb.hidden = !S.note; hb.textContent = S.note; S.note = '';
        progress(); renderQuestion(q);
    }

    function targetLabel() { return t('target') + '. ' + describeFig(S.view, S.q.dim); }
    function paintTarget() {
        const box = $('ge-target'); if (!box) return;
        box.textContent = '';
        const fw = figure(S.view, S.q.dim, TARGET_LOOK, { hi: S.hi });
        box.setAttribute('aria-label', targetLabel());
        box.appendChild(fw);
    }
    function renderQuestion(q) {
        const card = $('ge-card'); card.textContent = '';
        $('ge-hint').textContent = '💡 ' + t('hint'); $('ge-rule').textContent = '📖 ' + t('rule'); $('ge-finish').textContent = t('finish');
        const num = S.mode === 'round' ? t('count', { n: S.done + 1, m: S.total }) : t('countEndless', { n: S.done + 1 });
        card.appendChild(el('span', 'ge-kind', num + ' · ' + t('kind_' + q.tipTopic)));
        const h = el('h2', 'ge-q', t('q_' + q.tipTopic)); h.id = 'ge-q'; card.appendChild(h);

        const stage = el('div', 'ge-stage');
        stage.appendChild(el('span', 'ge-label', t('target')));
        const tg = el('div', 'ge-target'); tg.id = 'ge-target'; tg.setAttribute('role', 'img'); stage.appendChild(tg);
        const vb = el('div', 'ge-viewbtns');
        const rot = el('button', 'ge-tool', '↻ ' + t('rotate')); rot.type = 'button'; rot.id = 'ge-rot'; rot.onclick = () => rotate('z');
        vb.appendChild(rot);
        if (q.dim === 3) { const tl = el('button', 'ge-tool', '⤵ ' + t('tilt')); tl.type = 'button'; tl.id = 'ge-tilt'; tl.onclick = () => rotate('x'); vb.appendChild(tl); }
        const rs = el('button', 'ge-tool', '↺ ' + t('viewReset')); rs.type = 'button'; rs.id = 'ge-reset'; rs.onclick = resetView; vb.appendChild(rs);
        stage.appendChild(vb); card.appendChild(stage);

        const ol = el('p', 'ge-label', t('optionsLabel')); ol.id = 'ge-opts-label'; card.appendChild(ol);
        const box = el('div', 'ge-options n' + q.options.length); box.id = 'ge-options'; box.setAttribute('role', 'radiogroup'); box.setAttribute('aria-labelledby', 'ge-opts-label');
        q.options.forEach((o, i) => {
            const b = el('button', 'ge-opt'); b.type = 'button'; b.dataset.index = String(i); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false');
            b.tabIndex = i === 0 ? 0 : -1;
            b.setAttribute('aria-label', t('option', { l: letter(i) }) + '. ' + describeFig(o.cells, q.dim));
            b.append(el('span', 'ge-opt-letter', letter(i)), figure(o.cells, q.dim, LOOK[i]));
            b.onclick = () => select(i); box.appendChild(b);
        });
        card.appendChild(box);
        const acts = el('div', 'ge-actions');
        const go = el('button', 'ge-btn', t('check')); go.type = 'button'; go.id = 'ge-check'; go.disabled = true; go.onclick = confirm;
        acts.appendChild(go); card.appendChild(acts);
        const fb = el('div', 'ge-fb'); fb.id = 'ge-fb'; fb.setAttribute('role', 'status'); fb.setAttribute('aria-live', 'polite'); card.appendChild(fb);
        const ex = el('div', 'ge-expl'); ex.id = 'ge-expl'; ex.hidden = true; card.appendChild(ex);
        const nx = el('button', 'ge-btn', t('next')); nx.type = 'button'; nx.id = 'ge-next'; nx.hidden = true; nx.onclick = nextQuestion; card.appendChild(nx);
        paintTarget();
        box.querySelector('.ge-opt').focus({ preventScroll: true });
    }

    // ---- preview and choice ----
    function rotate(axis) {
        if (!S.q || S.answered) return;
        if (axis !== 'z' && S.q.dim !== 3) return;
        S.view = E.turnKeep(S.view, axis); paintTarget(); say(t('viewTurned') + ' ' + describeFig(S.view, S.q.dim));
    }
    function resetView() { if (!S.q) return; S.view = S.q.target; paintTarget(); say(t('viewReseted')); }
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
    function confirm() {
        if (S.answered || !S.q || S.sel < 0) return;
        const q = S.q, r = E.check(q, S.sel), fb = $('ge-fb');
        S.answered = true; S.done++; S.result = r;
        S.points += E.points(r.ok, S.hints);
        if (r.ok) { S.right++; S.streak++; S.best = Math.max(S.best, S.streak); } else S.streak = 0;
        S.prog.answered = (S.prog.answered || 0) + 1;
        const moved = S.session.report(r.ok);
        if (moved) S.note = t(moved > 0 ? 'up' : 'down', { n: S.session.sub });
        fb.className = 'ge-fb ' + (r.ok ? 'ok' : 'bad'); fb.textContent = '';
        const head = r.ok ? '✓ ' + t('ok') + '. ' + t('okMsg') : '✗ ' + t('ko') + '. ' + t(r.why === 'mirror' ? 'koMirror' : 'koDifferent');
        fb.appendChild(el('strong', '', head));
        if (!r.ok) fb.appendChild(el('span', 'ge-fb-work', t('koRight', { l: letter(r.answer) })));
        document.querySelectorAll('#ge-options .ge-opt').forEach((b, j) => {
            b.disabled = true;
            if (j === r.answer) b.classList.add('right'); else if (j === S.sel) b.classList.add('wrong');
        });
        $('ge-check').disabled = true;
        if (!r.ok) { S.missed.push({ text: t('q_' + q.tipTopic) + ' ' + t('option', { l: letter(r.answer) }), work: explainText(q) }); showExplanation(q); }
        const j = J(), target = $('ge-card');
        if (j) { if (r.ok) j.correct(target, { streak: S.streak }); else j.wrong(target); }
        progress();
        const nx = $('ge-next'); nx.hidden = false; nx.textContent = (S.mode === 'round' && S.done >= S.total) ? t('finish') : t('next'); nx.focus();
    }
    const explainText = q => t('explainSteps', { steps: I.steps(uiLang(), q.dim, E.explain(q).turns) });

    /** After a wrong answer: the turns that lead to the right option, step by step (one picture at the end when motion is reduced). */
    function showExplanation(q) {
        const box = $('ge-expl'), ey = E.explain(q);
        box.hidden = false; box.textContent = '';
        box.append(el('strong', '', t('explainTitle')), el('p', 'ge-ex-work', explainText(q)));
        const slot = el('div', 'ge-slot'); box.appendChild(slot);
        const caption = el('p', 'ge-ex-work'); caption.setAttribute('aria-live', 'polite'); box.appendChild(caption);
        const paint = (cells, text) => {
            slot.textContent = '';
            slot.appendChild(figure(cells, q.dim, TARGET_LOOK, { label: text.replace(/\.$/, '') + '. ' + describeFig(cells, q.dim) }));
            slot.firstChild.setAttribute('role', 'group');
            caption.textContent = text;
        };
        const done = t('shownTurned', { l: letter(ey.answer) });
        const play = () => {
            clearTimer();
            if (reduced() || !ey.states.length) { paint(q.options[ey.answer].cells, done); return; }
            let n = 0;
            paint(q.target, t('target'));
            const tick = () => {
                n++;
                paint(ey.states[n - 1], n < ey.states.length ? t('turnsStep', { n, m: ey.states.length }) : done);
                S.timer = n < ey.states.length ? setTimeout(tick, STEP_MS) : null;
            };
            S.timer = setTimeout(tick, STEP_MS);
        };
        if (!reduced()) { const again = el('button', 'ge-tool', '▶ ' + t('play_again_turn')); again.type = 'button'; again.onclick = play; box.appendChild(again); }
        play();
    }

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
        } else box.textContent = t('noMoreHints');
    }

    // ---- end ----
    const NAMES = { ge_first: '🥇', ge_perfect: '💯', ge_streak10: '🔥', ge_100: '📚', ge_explorer: '🧊' };
    function finish(exhausted) {
        clearTimer();
        const answered = S.done, st = E.stars(S.points, answered);
        const rec = S.prog.bands[S.band] || { played: 0, stars: 0, sub: 1 };
        if (answered) { rec.played++; rec.stars = Math.max(rec.stars, st); rec.sub = S.session.sub; S.prog.bands[S.band] = rec; saveProg(); }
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
        if (answered) saveStats();
    }
    async function saveStats() {
        if (!S.user || typeof PlatformFirestore === 'undefined') return;
        try {
            await PlatformFirestore.updateGameStats(S.user.uid, GAME_ID, {
                correctAnswers: S.right, totalQuestions: S.done, totalAttempts: S.done, bestStreak: S.best,
                elapsedSeconds: Math.round((Date.now() - S.t0) / 1000), level: DATA.BANDS.indexOf(S.band) * 3 + S.session.sub, operation: S.band });
        } catch (e) { console.warn('[GiraEncaja] stats not saved', e); }
        achieve();
    }
    async function achieve() {
        if (!PlatformFirestore.unlockAchievement) return;
        const got = ['ge_first'];
        if (S.done >= ROUND && S.points === S.done) got.push('ge_perfect');
        if (S.best >= 10) got.push('ge_streak10');
        if (S.prog.answered >= 100) got.push('ge_100');
        if (Object.keys(S.prog.bands).some(b => bandDim(b) === 3)) got.push('ge_explorer');
        try {
            const have = (await PlatformFirestore.getAchievements(S.user.uid, GAME_ID)).unlockedAchievements || [];
            for (const id of got.filter(i => !have.includes(i))) {
                await PlatformFirestore.unlockAchievement(S.user.uid, GAME_ID, id);
                if (window.PlatformHeader && PlatformHeader.showToast) PlatformHeader.showToast(NAMES[id] + ' ' + t('ach_' + id), 'success', 4500);
            }
        } catch (e) { console.warn('[GiraEncaja] achievements not saved', e); }
    }

    function toHome() { clearTimer(); renderHome(); show('ge-home'); }
    function onKey(e) {
        if ($('ge-play-screen').hidden || e.ctrlKey || e.metaKey || e.altKey || !S.q) return;
        const k = e.key, onButton = e.target && e.target.tagName === 'BUTTON' && !e.target.classList.contains('ge-opt');
        if (k === 'Escape') { e.preventDefault(); $('ge-quit').click(); return; }
        if (S.answered) return;
        if (k === 'ArrowRight' || k === 'ArrowDown') { e.preventDefault(); move(1); }
        else if (k === 'ArrowLeft' || k === 'ArrowUp') { e.preventDefault(); move(-1); }
        else if (k === 'r' || k === 'R') { e.preventDefault(); rotate('z'); }
        else if (k === 't' || k === 'T') { e.preventDefault(); rotate('x'); }
        else if (k === 'h' || k === 'H') { e.preventDefault(); hint(); }
        else if (k === 'Enter' && !onButton && S.sel >= 0) { e.preventDefault(); confirm(); }
    }
    function paintStatic() {
        $('ge-quit').textContent = t('quit'); $('ge-lesson-back').textContent = t('quit');
        $('ge-hint').textContent = '💡 ' + t('hint'); $('ge-rule').textContent = '📖 ' + t('rule'); $('ge-finish').textContent = t('finish');
    }

    function init() {
        if (!DATA || !ISO) { $('ge-sub').textContent = t('loadError'); return; }
        $('ge-quit').onclick = toHome;
        $('ge-lesson-back').onclick = () => { if (S.from === 'play') show('ge-play-screen'); else toHome(); };
        $('ge-lesson-go').onclick = leaveLesson;
        $('ge-hint').onclick = hint;
        $('ge-rule').onclick = () => { const id = topicOf(S.q.dim); S.lessonEx = S.lessonTopic === id ? S.lessonEx : []; showLesson(id, 'play'); };
        $('ge-finish').onclick = () => finish();
        $('ge-again').onclick = () => choose();
        $('ge-home-btn').onclick = toHome;
        const j = J(); if (j && j.mountSoundToggle) j.mountSoundToggle($('ge-tools'));
        document.addEventListener('keydown', onKey);
        paintStatic(); loadProg(); loadBand(); renderHome(); show('ge-home');
        if (window.PlatformAuth && PlatformAuth.onAuthStateChanged) PlatformAuth.onAuthStateChanged(u => { S.user = u || null; loadProg(); loadBand(); if (!$('ge-home').hidden) renderHome(); });
        window.addEventListener('platformLanguageChanged', () => {
            paintStatic();
            if (!$('ge-home').hidden) renderHome();
            else if (S.q && !S.answered && !$('ge-play-screen').hidden) { const sel = S.sel; renderQuestion(S.q); if (sel >= 0) select(sel); }
        });
    }
    return { init, _S: S };
})();
