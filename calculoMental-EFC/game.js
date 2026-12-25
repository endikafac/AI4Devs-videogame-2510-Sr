/**
 * Cálculo mental: endless mental calculation practice, learn first.
 * Flow: home (age band, mode, trick) > the idea with solved examples (first time per trick) > exercises (type the answer, pick an option
 * or place a mark on a number line) > round end with stars. Nothing repeats inside a session; inside the age band the level (1 to 3)
 * follows the answers, and tricks the child missed come back more often. Two players on one device take turns and score together.
 * Questions come from engine.js (pure, seeded). Lessons are a help, never a gate.
 * Progress is stored per player on this device (guest, adult or child profile). Stats go to the platform (updateGameStats with
 * numeric fields) when somebody is signed in.
 * Keys: type + Enter answers, arrows choose an option or move the mark, H asks for a hint, Esc leaves.
 * Test hooks: ?seed=123 makes the session reproducible; CalculoMentalGame._S exposes the state.
 */
const CalculoMentalGame = (() => {
    'use strict';
    const E = (typeof CalculoMentalEngine !== 'undefined') ? CalculoMentalEngine : require('./engine.js');
    const I = (typeof CalculoMentalI18n !== 'undefined') ? CalculoMentalI18n : require('./i18n.js');
    const DATA = (typeof CalculoMentalData !== 'undefined') ? CalculoMentalData : null;

    const ROUND = 10, GAME_ID = 'calculoMental';
    /** Questions whose heading already says every number: the big expression is hidden from screen readers to avoid reading it twice. */
    const SAYS = new Set(['add', 'sub', 'mul', 'div', 'double', 'near', 'half', 'gap', 'estAdd', 'estSub', 'estMul', 'place']);
    const S = { band: 'b78', mode: 'round', topic: 'mix', user: null, prog: { bands: {}, lessons: {}, answered: 0, weak: {} }, session: null, q: null, sel: -1, crossed: [],
                total: 0, done: 0, points: 0, right: 0, streak: 0, best: 0, hints: 0, answered: false, missed: [], t0: 0, lessonEx: [], lessonTopic: null, exCache: {}, from: 'home', player: 0, note: '' };
    const $ = id => document.getElementById(id);
    const uiLang = () => ((window.PlatformI18n && PlatformI18n.currentLanguage) || 'es').slice(0, 2);
    const t = (k, v) => I.t(uiLang(), k, v);
    const topicInfo = id => I.topic(uiLang(), id);
    function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
    const J = () => (typeof window !== 'undefined' && window.Juice) || null;
    const seedFromUrl = () => { const v = new URLSearchParams(location.search).get('seed'); return v !== null && /^\d+$/.test(v) ? Number(v) : null; };
    const say = msg => { $('cm-live').textContent = ''; $('cm-live').textContent = msg; };
    const bandTopics = () => E.topicsOf(DATA, S.band);

    // ---- storage (per player, device-local) ----
    function owner() {
        const u = S.user; if (!u) return 'guest';
        let pid = null; try { pid = PlatformFirestore._pid(u.uid); } catch (e) { /* no profile */ }
        return u.uid + (pid ? '_' + pid : '');
    }
    const key = () => 'calculoMental_prog_' + owner();
    function loadProg() {
        let p; try { p = JSON.parse(localStorage.getItem(key())); } catch (e) { p = null; }
        S.prog = Object.assign({ bands: {}, lessons: {}, answered: 0, weak: {} }, p || {});
    }
    function saveProg() { try { localStorage.setItem(key(), JSON.stringify(S.prog)); } catch (e) { /* storage full or blocked */ } }
    function loadBand() {
        const b = (window.AgeLevel && AgeLevel.get && AgeLevel.get()) || null;
        if (b && DATA.BANDS.includes(b)) S.band = b;
    }

    // ---- screens ----
    const SCREENS = ['cm-home', 'cm-lesson', 'cm-play-screen', 'cm-end'];
    function show(id) { SCREENS.forEach(s => { $(s).hidden = s !== id; }); window.scrollTo(0, 0); }
    function focusOn(node) { if (node) { node.setAttribute('tabindex', '-1'); node.focus({ preventScroll: true }); } }

    function chips(boxId, label, entries, current, onPick) {
        const box = $(boxId); box.textContent = '';
        box.setAttribute('aria-label', label);
        box.appendChild(el('span', 'cm-rowlabel', label));
        entries.forEach(([val, text]) => {
            const b = el('button', 'cm-chip', text); b.type = 'button'; b.dataset.value = val;
            b.setAttribute('aria-pressed', String(val === current));
            b.onclick = () => onPick(val); box.appendChild(b);
        });
    }

    function renderHome() {
        $('cm-h1').textContent = t('title'); $('cm-sub').textContent = t('sub'); $('cm-note').textContent = t('saved');
        $('cm-help').textContent = t('noteHelp'); $('cm-keys').textContent = t('keysNote');
        const names = t('bandNames').split(',');
        chips('cm-bands', t('ageLabel'), DATA.BANDS.map((b, i) => [b, names[i]]), S.band, v => { S.band = v; S.topic = 'mix'; if (window.AgeLevel && AgeLevel.set) AgeLevel.set(v); renderHome(); });
        chips('cm-modes', t('modeLabel'), [['round', t('modeRound')], ['endless', t('modeEndless')], ['coop', t('modeCoop')]], S.mode, v => { S.mode = v; renderHome(); });
        const topics = bandTopics();
        chips('cm-topics', t('topicLabel'), [['mix', t('topicAll')]].concat(topics.map(id => [id, topicInfo(id).ico + ' ' + topicInfo(id).name])), S.topic, v => { S.topic = v; renderHome(); });
        $('cm-play').textContent = t('play'); $('cm-play').onclick = () => choose();
        $('cm-basque').hidden = uiLang() !== 'eu'; $('cm-basque').textContent = t('basqueNote');
    }

    // ---- ten frame: a visual help for the friends of 10 and 20 ----
    function tenFrame(a, total) {
        const frames = el('div', 'cm-frames'); frames.setAttribute('aria-hidden', 'true');
        for (let f = 0; f < Math.ceil(total / 10); f++) {
            const grid = el('div', 'cm-frame');
            for (let i = 0; i < 10; i++) {
                const n = f * 10 + i;
                grid.appendChild(el('span', 'cm-cell' + (n < a ? ' full' : n < total ? ' gap' : '')));
            }
            frames.appendChild(grid);
        }
        return frames;
    }
    const wantsFrame = q => q.topic === 'make10' && q.spec.t <= 20;

    // ---- lesson (learn first) ----
    function newSession() {
        const seed = seedFromUrl(), rec = S.prog.bands[S.band] || {};
        S.session = E.createSession({ data: DATA, band: S.band, sub: rec.sub || 1, seed: seed == null ? undefined : seed, topic: S.topic, weak: S.prog.weak });
        S.exCache = {};
    }
    function choose() {
        newSession();
        S.lessonEx = []; S.lessonTopic = null;
        const next = S.session.topics.find(id => !S.prog.lessons[id]);
        if (next) { S.lessonEx = S.session.examples(3, next); S.exCache[next] = S.lessonEx; S.lessonTopic = next; return showLesson(next, 'start'); }
        startRound();
    }
    function exampleItem(ex) {
        const li = el('li'), h = ex.how, shows = !SAYS.has(ex.ask);
        li.appendChild(el('p', 'cm-ex-q', I.question(uiLang(), ex)));
        if (ex.expr) { const big = el('p', 'cm-expr', ex.expr); if (!shows) big.setAttribute('aria-hidden', 'true'); li.appendChild(big); }
        if (ex.kind === 'choice') li.appendChild(el('p', 'cm-ex-opts', ex.options.join('   ·   ')));
        if (wantsFrame(ex)) li.appendChild(tenFrame(ex.spec.a, ex.spec.t));
        li.append(el('p', 'cm-ex-a', t('exampleAnswer', { a: ex.answer })), el('p', 'cm-ex-work', I.how(uiLang(), h)));
        return li;
    }
    function showLesson(id, from) {
        const info = topicInfo(id);
        S.from = from;
        $('cm-lesson-h').textContent = info.title;
        $('cm-lesson-body').textContent = info.body;
        $('cm-lesson-ex-h').textContent = t('lessonExamples'); $('cm-lesson-ex-h').hidden = !S.lessonEx.length;
        const ul = $('cm-lesson-ex'); ul.textContent = '';
        S.lessonEx.forEach(ex => ul.appendChild(exampleItem(ex)));
        $('cm-lesson-back').textContent = from === 'play' ? t('backToGame') : t('quit');
        $('cm-lesson-go').textContent = from === 'play' ? t('backToGame') : t('lessonStart');
        show('cm-lesson'); focusOn($('cm-lesson-h'));
    }
    function leaveLesson() {
        if (S.from === 'play') { show('cm-play-screen'); return; }
        if (S.lessonTopic) { S.prog.lessons[S.lessonTopic] = 1; saveProg(); }
        startRound();
    }

    // ---- round ----
    function startRound() {
        S.total = S.mode === 'endless' ? 0 : ROUND;
        Object.assign(S, { done: 0, points: 0, right: 0, streak: 0, best: 0, missed: [], t0: Date.now(), q: null, note: '', player: 0 });
        $('cm-finish').hidden = S.mode !== 'endless';
        show('cm-play-screen'); nextQuestion();
    }
    function progress() {
        const pct = S.total ? Math.round(S.done / S.total * 100) : Math.min(95, S.done * 5);
        $('cm-barfill').style.width = pct + '%';
        $('cm-barfill').parentNode.setAttribute('aria-valuenow', String(pct));
        $('cm-count').textContent = S.total ? `${S.done}/${S.total}` : String(S.done);
        $('cm-streak').textContent = S.streak >= 2 ? t('streak', { n: S.streak }) : '';
        $('cm-level').textContent = t('levelOf', { n: S.session.sub });
        const turn = $('cm-turn');
        turn.hidden = S.mode !== 'coop';
        if (S.mode === 'coop') turn.textContent = t('coopTurn', { p: t('player', { n: S.player + 1 }) }) + ' · ' + t('coopBar') + ': ' + S.right + '/' + S.total;
    }
    function nextQuestion() {
        if (S.total && S.done >= S.total) return finish();
        const q = S.session.next();
        if (!q) return finish(true);
        S.q = q; S.answered = false; S.hints = 0; S.sel = -1; S.crossed = [];
        const hb = $('cm-helpbox'); hb.hidden = !S.note; hb.textContent = S.note; S.note = '';
        progress(); renderQuestion(q);
    }

    // ---- question screen ----
    function renderQuestion(q) {
        const card = $('cm-card'); card.textContent = '';
        $('cm-hint').textContent = '💡 ' + t('hint'); $('cm-rule').textContent = '📖 ' + t('rule'); $('cm-finish').textContent = t('finish');
        const num = S.total ? t('count', { n: S.done + 1, m: S.total }) : t('countEndless', { n: S.done + 1 });
        card.appendChild(el('span', 'cm-kind', num + ' · ' + topicInfo(q.topic).name));
        const h = el('h2', 'cm-q', I.question(uiLang(), q)); h.id = 'cm-q'; card.appendChild(h);
        if (q.expr) { const big = el('p', 'cm-expr', q.expr); if (SAYS.has(q.ask)) big.setAttribute('aria-hidden', 'true'); card.appendChild(big); }
        if (wantsFrame(q)) { const f = tenFrame(q.spec.a, q.spec.t); f.id = 'cm-frame'; card.appendChild(f); }
        if (q.kind === 'input') renderInput(card, q);
        else if (q.kind === 'choice') renderChoice(card, q);
        else renderLine(card, q);
        const acts = el('div', 'cm-actions');
        const go = el('button', 'cm-btn', t('check')); go.type = 'button'; go.id = 'cm-check'; go.disabled = q.kind === 'choice'; go.onclick = confirm;
        acts.appendChild(go); card.appendChild(acts);
        const fb = el('div', 'cm-fb'); fb.id = 'cm-fb'; fb.setAttribute('role', 'status'); fb.setAttribute('aria-live', 'polite'); card.appendChild(fb);
        const ex = el('div', 'cm-expl'); ex.id = 'cm-expl'; ex.hidden = true; card.appendChild(ex);
        const nx = el('button', 'cm-btn', t('next')); nx.type = 'button'; nx.id = 'cm-next'; nx.hidden = true; nx.onclick = nextQuestion; card.appendChild(nx);
        const first = q.kind === 'input' ? $('cm-input') : q.kind === 'line' ? $('cm-range') : card.querySelector('.cm-opt');
        if (first) first.focus({ preventScroll: true });
    }
    function renderInput(card, q) {
        const row = el('div', 'cm-inputrow');
        const lab = el('label', 'cm-label', t('answerLabel')); lab.htmlFor = 'cm-input';
        const inp = el('input', 'cm-input'); inp.id = 'cm-input'; inp.type = 'text'; inp.inputMode = 'numeric'; inp.autocomplete = 'off'; inp.maxLength = 9;
        inp.setAttribute('aria-describedby', 'cm-q'); inp.setAttribute('autocapitalize', 'off'); inp.spellcheck = false;
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); confirm(); } });
        row.append(lab, inp); card.appendChild(row);
    }
    function renderChoice(card, q) {
        const ol = el('p', 'cm-label', t('optionsLabel')); ol.id = 'cm-opts-label'; card.appendChild(ol);
        const box = el('div', 'cm-options'); box.id = 'cm-options'; box.setAttribute('role', 'radiogroup'); box.setAttribute('aria-labelledby', 'cm-opts-label');
        q.options.forEach((v, i) => {
            const b = el('button', 'cm-opt'); b.type = 'button'; b.dataset.index = String(i); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false');
            b.tabIndex = i === 0 ? 0 : -1; b.setAttribute('aria-label', t('option', { l: I.letter(i) }) + ': ' + v);
            b.append(el('span', 'cm-opt-letter', I.letter(i)), el('span', 'cm-opt-num', String(v)));
            b.onclick = () => select(i); box.appendChild(b);
        });
        card.appendChild(box);
    }
    const lineStep = q => Math.max(1, q.spec.span / 100);
    function renderLine(card, q) {
        const step = lineStep(q), span = q.spec.span;
        const wrap = el('div', 'cm-line'); wrap.id = 'cm-line'; wrap.setAttribute('role', 'group'); wrap.setAttribute('aria-label', t('lineGroup', { max: span }));
        const track = el('div', 'cm-track');
        const rng = el('input', 'cm-range'); rng.id = 'cm-range'; rng.type = 'range'; rng.min = '0'; rng.max = String(span); rng.step = String(step); rng.value = '0';
        rng.setAttribute('aria-label', t('lineGroup', { max: span }) + '. ' + I.question(uiLang(), q));
        const mark = el('div', 'cm-target'); mark.id = 'cm-target'; mark.hidden = true; mark.setAttribute('aria-hidden', 'true');
        track.append(rng, mark);
        const ends = el('div', 'cm-ends'); ends.append(el('span', '', '0'), el('span', '', String(span)));
        const now = el('p', 'cm-now', t('lineNow', { g: 0 })); now.id = 'cm-now'; now.setAttribute('aria-hidden', 'true');
        const setNow = () => { now.textContent = t('lineNow', { g: rng.value }); };
        rng.addEventListener('input', setNow);
        const btns = el('div', 'cm-linebtns');
        [[-10 * step, 'lineBack'], [-step, 'lineBack'], [step, 'lineFwd'], [10 * step, 'lineFwd']].forEach(([d, k]) => {
            const b = el('button', 'cm-tool', (d < 0 ? '− ' : '+ ') + Math.abs(d)); b.type = 'button'; b.setAttribute('aria-label', t(k, { n: Math.abs(d) }));
            b.onclick = () => { if (S.answered) return; rng.value = String(Math.max(0, Math.min(span, Number(rng.value) + d))); setNow(); say(t('lineNow', { g: rng.value })); };
            btns.appendChild(b);
        });
        wrap.append(track, ends, now, btns); card.appendChild(wrap);
    }

    // ---- choice ----
    const usable = i => !S.crossed.includes(i);
    function select(i) {
        if (S.answered || !S.q || !usable(i)) return;
        S.sel = i;
        document.querySelectorAll('#cm-options .cm-opt').forEach((b, j) => { b.setAttribute('aria-checked', String(j === i)); b.tabIndex = j === i ? 0 : -1; });
        const b = document.querySelector(`#cm-options .cm-opt[data-index="${i}"]`); if (b) b.focus({ preventScroll: true });
        $('cm-check').disabled = false;
        say(t('selected', { l: I.letter(i) }));
    }
    function move(step) {
        const n = S.q.options.length;
        let i = S.sel < 0 ? (step > 0 ? -1 : 0) : S.sel;
        for (let k = 0; k < n; k++) { i = (i + step + n) % n; if (usable(i)) return select(i); }
    }

    // ---- check ----
    function givenValue() {
        const q = S.q;
        if (q.kind === 'choice') return S.sel;
        return q.kind === 'line' ? $('cm-range').value : $('cm-input').value;
    }
    function confirm() {
        if (S.answered || !S.q) return;
        const q = S.q, fb = $('cm-fb');
        if (q.kind === 'choice' && S.sel < 0) return;
        const r = E.check(q, givenValue());
        if (r.invalid) { fb.className = 'cm-fb warn'; fb.textContent = t('invalid'); return; }
        S.answered = true; S.done++;
        S.points += E.points(r, S.hints);
        if (r.ok) { S.right++; S.streak++; S.best = Math.max(S.best, S.streak); } else S.streak = 0;
        S.prog.answered = (S.prog.answered || 0) + 1;
        const w = S.prog.weak[q.topic] || 0; S.prog.weak[q.topic] = r.ok ? Math.max(0, w - 1) : Math.min(5, w + 1);
        saveProg();
        const moved = S.session.report(r.ok);
        if (moved) S.note = t(moved > 0 ? 'up' : 'down', { n: S.session.sub });
        showResult(q, r, fb);
        if (S.mode === 'coop') S.player = 1 - S.player;
        const j = J(), target = $('cm-card');
        if (j) { if (r.ok) j.correct(target, { streak: S.streak }); else j.wrong(target); }
        progress();
        const nx = $('cm-next'); nx.hidden = false; nx.textContent = (S.total && S.done >= S.total) ? t('finish') : t('next'); nx.focus();
    }
    function showResult(q, r, fb) {
        const kind = r.ok ? 'ok' : r.partial ? 'warn' : 'bad', work = I.how(uiLang(), q.how);
        fb.className = 'cm-fb ' + kind; fb.textContent = '';
        let head;
        if (q.kind === 'line') head = (r.ok ? '✓ ' + t('lineGood') : r.partial ? '≈ ' + t('lineNear') : '✗ ' + t('lineFar'));
        else head = r.ok ? '✓ ' + t('ok') + '. ' + t('okMsg') : '✗ ' + t('ko') + '.';
        fb.appendChild(el('strong', '', head));
        if (q.kind === 'line') fb.appendChild(el('span', 'cm-fb-work', t('lineTrue', { v: q.answer, g: $('cm-range').value })));
        if (!r.ok && q.kind !== 'line') {
            fb.appendChild(el('span', 'cm-fb-work', t('koRight', { a: q.answer })));
            if (r.slip) fb.appendChild(el('span', 'cm-fb-work', t('slip_' + r.slip)));
        }
        if (q.kind === 'choice') {
            document.querySelectorAll('#cm-options .cm-opt').forEach((b, j) => {
                b.disabled = true;
                if (E.correctOptions(q).includes(j)) b.classList.add('right'); else if (j === S.sel) b.classList.add('wrong');
            });
        } else if (q.kind === 'input') $('cm-input').disabled = true;
        else { $('cm-range').disabled = true; const m = $('cm-target'); m.hidden = false; m.style.left = (q.answer / q.spec.span * 100) + '%'; }
        $('cm-check').disabled = true;
        if (wantsFrame(q) && !r.ok) { const f = $('cm-frame'); if (f) f.classList.add('revealed'); }
        if (!r.ok) {
            S.missed.push({ text: I.question(uiLang(), q) + ' ' + t('koRight', { a: q.answer }), work });
            const box = $('cm-expl'); box.hidden = false; box.textContent = '';
            box.append(el('strong', '', t('explainTitle')), el('p', 'cm-ex-work', work));
        }
    }

    function hint() {
        if (!S.q || S.answered) return;
        const box = $('cm-helpbox');
        if (S.hints >= 2) { box.hidden = false; box.textContent = t('noMoreHints'); return; }
        S.hints++;
        const h = E.hint(S.q, S.hints, S.crossed);
        box.hidden = false;
        if (h.kind === 'idea') box.textContent = t('hintIdea', { text: I.idea(uiLang(), h.strategy) });
        else if (h.kind === 'step') box.textContent = t('hintStep', { text: h.text });
        else if (h.kind === 'range') box.textContent = t('hintRange', { from: h.from, to: h.to });
        else if (h.kind === 'cross') {
            S.crossed.push(h.index);
            const b = document.querySelector(`#cm-options .cm-opt[data-index="${h.index}"]`);
            if (b) { b.classList.add('crossed'); b.dataset.crossed = t('crossedOut'); b.disabled = true; b.setAttribute('aria-label', b.getAttribute('aria-label') + ' (' + t('crossedOut') + ')'); }
            if (S.sel === h.index) { S.sel = -1; $('cm-check').disabled = true; }
            box.textContent = t('hintCross', { l: I.letter(h.index) });
        } else box.textContent = t('noMoreHints');
    }

    // ---- end ----
    const NAMES = { cm_first: '🥇', cm_perfect: '💯', cm_streak10: '🔥', cm_100: '📚', cm_tricks: '🧠' };
    function finish(exhausted) {
        const answered = S.done, st = E.stars(S.points, answered);
        const rec = S.prog.bands[S.band] || { played: 0, stars: 0, sub: 1 };
        if (answered) { rec.played++; rec.stars = Math.max(rec.stars, st); rec.sub = S.session.sub; S.prog.bands[S.band] = rec; saveProg(); }
        $('cm-trophy').textContent = st >= 3 ? '🏆' : st === 2 ? '⭐' : '💪';
        const box = $('cm-stars'); box.textContent = '';
        for (let i = 0; i < 3; i++) box.appendChild(el('span', 'cm-star' + (i < st ? ' on' : ''), '★'));
        $('cm-endtitle').textContent = exhausted ? t('exhaustedTitle') : t(S.mode === 'endless' ? 'endEndless' : 'endTitle');
        $('cm-endtext').textContent = S.mode === 'coop' ? t('coopEnd', { a: S.right, b: answered }) : t('endScore', { a: S.points, b: answered, m: answered });
        const note = $('cm-endnote'); note.hidden = !exhausted; note.textContent = exhausted ? t('exhaustedText') : '';
        const list = $('cm-endlist'); list.textContent = '';
        if (S.missed.length) S.missed.forEach(m => { const li = el('li'); li.append(el('strong', '', m.text), el('span', 'cm-fb-work', m.work)); list.appendChild(li); });
        else if (answered) list.appendChild(el('li', '', t('noMistakes')));
        $('cm-again').textContent = t('again'); $('cm-home-btn').textContent = t('home');
        show('cm-end'); focusOn($('cm-endtitle'));
        const j = J(); if (j && st >= 3) j.levelUp($('cm-trophy'));
        if (answered) saveStats();
    }
    async function saveStats() {
        if (!S.user || typeof PlatformFirestore === 'undefined') return;
        try {
            await PlatformFirestore.updateGameStats(S.user.uid, GAME_ID, {
                correctAnswers: S.right, totalQuestions: S.done, totalAttempts: S.done, bestStreak: S.best,
                elapsedSeconds: Math.round((Date.now() - S.t0) / 1000), level: DATA.BANDS.indexOf(S.band) * 3 + S.session.sub });
        } catch (e) { console.warn('[CalculoMental] stats not saved', e); }
        achieve();
    }
    async function achieve() {
        if (!PlatformFirestore.unlockAchievement) return;
        const got = ['cm_first'];
        if (S.done >= ROUND && S.points === S.done) got.push('cm_perfect');
        if (S.best >= 10) got.push('cm_streak10');
        if (S.prog.answered >= 100) got.push('cm_100');
        if (Object.keys(S.prog.lessons).length >= 6) got.push('cm_tricks');
        try {
            const have = (await PlatformFirestore.getAchievements(S.user.uid, GAME_ID)).unlockedAchievements || [];
            for (const id of got.filter(i => !have.includes(i))) {
                await PlatformFirestore.unlockAchievement(S.user.uid, GAME_ID, id);
                if (window.PlatformHeader && PlatformHeader.showToast) PlatformHeader.showToast(NAMES[id] + ' ' + t('ach_' + id), 'success', 4500);
            }
        } catch (e) { console.warn('[CalculoMental] achievements not saved', e); }
    }

    function toHome() { renderHome(); show('cm-home'); }
    function onKey(e) {
        if ($('cm-play-screen').hidden || e.ctrlKey || e.metaKey || e.altKey || !S.q) return;
        const k = e.key, typing = e.target && e.target.tagName === 'INPUT';
        if (k === 'Escape') { e.preventDefault(); $('cm-quit').click(); return; }
        if (S.answered || typing || S.q.kind === 'line') { if (!S.answered && !typing && (k === 'h' || k === 'H')) { e.preventDefault(); hint(); } return; }
        const onButton = e.target && e.target.tagName === 'BUTTON' && !e.target.classList.contains('cm-opt');
        if (S.q.kind === 'choice' && (k === 'ArrowRight' || k === 'ArrowDown')) { e.preventDefault(); move(1); }
        else if (S.q.kind === 'choice' && (k === 'ArrowLeft' || k === 'ArrowUp')) { e.preventDefault(); move(-1); }
        else if (k === 'h' || k === 'H') { e.preventDefault(); hint(); }
        else if (k === 'Enter' && !onButton && S.sel >= 0) { e.preventDefault(); confirm(); }
    }
    function paintStatic() {
        $('cm-quit').textContent = t('quit'); $('cm-lesson-back').textContent = t('quit');
        $('cm-hint').textContent = '💡 ' + t('hint'); $('cm-rule').textContent = '📖 ' + t('rule'); $('cm-finish').textContent = t('finish');
    }
    function openLesson() {
        const id = S.q.topic;
        if (!S.exCache[id]) S.exCache[id] = S.session.examples(2, id);
        S.lessonEx = S.exCache[id]; S.lessonTopic = null;
        showLesson(id, 'play');
    }

    function init() {
        if (!DATA) { $('cm-sub').textContent = t('loadError'); return; }
        $('cm-quit').onclick = toHome;
        $('cm-lesson-back').onclick = () => { if (S.from === 'play') show('cm-play-screen'); else toHome(); };
        $('cm-lesson-go').onclick = leaveLesson;
        $('cm-hint').onclick = hint;
        $('cm-rule').onclick = openLesson;
        $('cm-finish').onclick = () => finish();
        $('cm-again').onclick = () => choose();
        $('cm-home-btn').onclick = toHome;
        const j = J(); if (j && j.mountSoundToggle) j.mountSoundToggle($('cm-tools'));
        document.addEventListener('keydown', onKey);
        paintStatic(); loadProg(); loadBand(); renderHome(); show('cm-home');
        if (window.PlatformAuth && PlatformAuth.onAuthStateChanged) PlatformAuth.onAuthStateChanged(u => { S.user = u || null; loadProg(); loadBand(); if (!$('cm-home').hidden) renderHome(); });
        window.addEventListener('platformLanguageChanged', () => {
            paintStatic();
            if (!$('cm-home').hidden) renderHome();
            else if (S.q && !S.answered && !$('cm-play-screen').hidden) { const sel = S.sel; renderQuestion(S.q); if (sel >= 0) select(sel); progress(); }
        });
    }
    return { init, _S: S };
})();
