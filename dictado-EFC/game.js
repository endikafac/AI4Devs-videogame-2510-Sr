/**
 * Dictado: endless dictation of words and short sentences, learn first.
 * Flow: home (language, level, what to dictate, mode) > how it works (first time) > listen (speechSynthesis, no audio
 * files, no requests) > type > word by word correction with text markers > next. Nothing repeats inside a session.
 * Without a voice for the language the text is shown so the child can still practise (copy mode, worth half).
 * Logic lives in engine.js (pure, seeded), content in data.js (generated from Jakin-mina), strings in i18n.js.
 * Test hook: ?seed=123 makes the session reproducible.
 */
const DictadoGame = (() => {
    'use strict';
    const E = (typeof DictadoEngine !== 'undefined') ? DictadoEngine : require('./engine.js');
    const I = (typeof DictadoI18n !== 'undefined') ? DictadoI18n : require('./i18n.js');
    const DATA = (typeof DictadoData !== 'undefined') ? DictadoData : null;

    const ROUND = 8, GAME_ID = 'dictado';
    const S = { lang: 'es', level: 1, kind: 'mixed', mode: 'round', user: null, prog: { lessons: 0, played: 0, langs: {} }, session: null, item: null,
                total: 0, done: 0, scores: [], passed: 0, streak: 0, best: 0, hints: 0, revealed: false, checked: false, missed: [], t0: 0, from: 'home',
                voice: null, speaking: false, timers: [], assisted: false };
    const $ = id => document.getElementById(id);
    const uiLang = () => ((window.PlatformI18n && PlatformI18n.currentLanguage) || 'es').slice(0, 2);
    const t = (k, v) => I.t(uiLang(), k, v);
    function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
    const J = () => (typeof window !== 'undefined' && window.Juice) || null;
    const seedFromUrl = () => { const v = new URLSearchParams(location.search).get('seed'); return v !== null && /^\d+$/.test(v) ? Number(v) : null; };

    // ---- storage (per player, device-local) ----
    function owner() {
        const u = S.user; if (!u) return 'guest';
        let pid = null; try { pid = PlatformFirestore._pid(u.uid); } catch (e) { /* no profile */ }
        return u.uid + (pid ? '_' + pid : '');
    }
    const key = () => 'dictado_prog_' + owner();
    function loadProg() {
        let p; try { p = JSON.parse(localStorage.getItem(key())); } catch (e) { p = null; }
        S.prog = Object.assign({ lessons: 0, played: 0, langs: {} }, p || {});
    }
    function saveProg() { try { localStorage.setItem(key(), JSON.stringify(S.prog)); } catch (e) { /* storage full or blocked */ } }

    // ---- screens ----
    const SCREENS = ['dc-home', 'dc-lesson', 'dc-play', 'dc-end'];
    function show(id) { stopSpeech(); SCREENS.forEach(s => { $(s).hidden = s !== id; }); window.scrollTo(0, 0); }
    function focusOn(node) { if (node) { node.setAttribute('tabindex', '-1'); node.focus({ preventScroll: true }); } }
    const later = (fn, ms) => { const id = window.setTimeout(fn, ms); S.timers.push(id); return id; };

    // ---- speech (Web Speech API, the voice of the device) ----
    const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';
    function refreshVoice() { S.voice = canSpeak() ? E.pickVoice(window.speechSynthesis.getVoices(), S.lang) : null; return S.voice; }
    function stopSpeech() { S.timers.forEach(id => clearTimeout(id)); S.timers = []; S.speaking = false; if (canSpeak()) try { window.speechSynthesis.cancel(); } catch (e) { /* ignore */ } const b = document.getElementById('dc-listen'); if (b) b.setAttribute('aria-pressed', 'false'); }
    function speak(text, slow) {
        if (!S.voice || !canSpeak()) return;
        stopSpeech();
        const parts = slow ? E.chunks(text) : [text];
        S.speaking = true;
        const b = $('dc-listen'); if (b) b.setAttribute('aria-pressed', 'true');
        const run = i => {
            if (i >= parts.length) { S.speaking = false; if (b) b.setAttribute('aria-pressed', 'false'); return; }
            const u = new window.SpeechSynthesisUtterance(parts[i]);
            u.voice = S.voice; u.lang = S.voice.lang; u.rate = slow ? 0.6 : 0.9;
            u.onend = () => later(() => run(i + 1), slow ? 700 : 0);
            u.onerror = () => { S.speaking = false; };
            window.speechSynthesis.speak(u);
        };
        run(0);
    }

    // ---- home ----
    function chips(boxId, label, entries, current, onPick) {
        const box = $(boxId); box.textContent = '';
        box.setAttribute('aria-label', label);
        box.appendChild(el('span', 'dc-rowlabel', label));
        entries.forEach(([val, text]) => {
            const b = el('button', 'dc-chip', text); b.type = 'button'; b.dataset.value = val;
            b.setAttribute('aria-pressed', String(val === current));
            b.onclick = () => onPick(val); box.appendChild(b);
        });
    }
    function renderHome() {
        $('dc-h1').textContent = t('title'); $('dc-sub').textContent = t('sub'); $('dc-note').textContent = t('saved');
        const names = t('levelNames').split(',');
        chips('dc-langs', t('contentLang'), [['es', t('langEs')], ['eu', t('langEu')]], S.lang, v => { S.lang = v; renderHome(); });
        chips('dc-levels', t('level'), [1, 2, 3, 4, 5, 6].map(n => [String(n), `${n} · ${names[n - 1]}`]), String(S.level), v => { S.level = Number(v); renderHome(); });
        chips('dc-kinds', t('kindLabel'), [['words', t('kindWords')], ['sentences', t('kindSentences')], ['mixed', t('kindMixed')]], S.kind, v => { S.kind = v; renderHome(); });
        chips('dc-modes', t('modeLabel'), [['round', t('modeRound')], ['endless', t('modeEndless')]], S.mode, v => { S.mode = v; renderHome(); });
        $('dc-start').textContent = t('start');
        $('dc-basque').hidden = S.lang !== 'eu'; $('dc-basque').textContent = t('basqueNote');
    }

    // ---- lesson (learn first) ----
    function showLesson(from) {
        S.from = from;
        const mode = E.modeForLevel(S.level);
        $('dc-lesson-h').textContent = t('lessonTitle');
        $('dc-lesson-steps').textContent = t('lessonSteps');
        $('dc-lesson-mode').textContent = t({ easy: 'lessonEasy', normal: 'lessonNormal', strict: 'lessonStrict' }[mode]);
        $('dc-lesson-marks').textContent = t('lessonMarks');
        $('dc-lesson-back').textContent = from === 'play' ? t('backToGame') : t('quit');
        $('dc-lesson-go').textContent = from === 'play' ? t('backToGame') : t('lessonStart');
        show('dc-lesson'); focusOn($('dc-lesson-h'));
    }
    function leaveLesson() {
        if (S.from === 'play') { show('dc-play'); return; }
        S.prog.lessons = 1; saveProg(); startRound();
    }

    // ---- round ----
    function start() {
        const seed = seedFromUrl();
        S.session = E.createSession({ data: DATA, lang: S.lang, level: S.level, kind: S.kind, seed: seed == null ? undefined : seed });
        refreshVoice();
        if (!S.prog.lessons) return showLesson('start');
        startRound();
    }
    function startRound() {
        S.total = S.mode === 'round' ? Math.min(ROUND, S.session.remaining()) : 0;
        Object.assign(S, { done: 0, scores: [], passed: 0, streak: 0, best: 0, missed: [], t0: Date.now(), item: null });
        $('dc-finish').hidden = S.mode !== 'endless';
        show('dc-play'); nextItem();
    }
    function progress() {
        const pct = S.mode === 'round' && S.total ? Math.round(S.done / S.total * 100) : Math.round(S.done / Math.max(1, S.done + S.session.remaining()) * 100);
        $('dc-barfill').style.width = pct + '%';
        $('dc-barfill').parentNode.setAttribute('aria-valuenow', String(pct));
        $('dc-count').textContent = S.mode === 'round' ? `${S.done}/${S.total}` : String(S.done);
        $('dc-streak').textContent = S.streak >= 2 ? t('streak', { n: S.streak }) : '';
    }
    function nextItem() {
        if (S.mode === 'round' && S.done >= S.total) return finish();
        const item = S.session.next();
        if (!item) return finish(true);
        S.item = item; S.hints = 0; S.checked = false;
        S.revealed = !S.voice; S.assisted = S.revealed; // no voice: the text is shown (copy mode)
        progress(); renderItem(item);
        if (S.voice) later(() => speak(item.text, false), 250);
    }

    function renderItem(item) {
        const card = $('dc-card'); card.textContent = '';
        $('dc-rule').textContent = '📖 ' + t('rule'); $('dc-finish').textContent = t('finish');
        const num = S.mode === 'round' ? t('count', { n: S.done + 1, m: S.total }) : t('countEndless', { n: S.done + 1 });
        card.appendChild(el('span', 'dc-kind', num));
        const h = el('h2', 'dc-q', t(item.kind === 'word' ? 'qWord' : 'qSentence')); h.id = 'dc-q'; card.appendChild(h);

        const ctr = el('div', 'dc-controls'); ctr.setAttribute('role', 'group'); ctr.setAttribute('aria-labelledby', 'dc-q');
        const lis = el('button', 'dc-btn', '🔊 ' + t('listen')); lis.type = 'button'; lis.id = 'dc-listen'; lis.setAttribute('aria-pressed', 'false'); lis.disabled = !S.voice;
        lis.onclick = () => speak(S.item.text, false);
        const slo = el('button', 'dc-btn ghost', '🐢 ' + t('slow')); slo.type = 'button'; slo.id = 'dc-slow'; slo.disabled = !S.voice;
        slo.onclick = () => speak(S.item.text, true);
        const rev = el('button', 'dc-btn ghost', t('reveal')); rev.type = 'button'; rev.id = 'dc-reveal'; rev.setAttribute('aria-expanded', 'false'); rev.setAttribute('aria-controls', 'dc-revealed');
        rev.onclick = () => { S.revealed = !S.revealed; if (S.revealed) S.assisted = true; paintReveal(); };
        const hin = el('button', 'dc-btn ghost', '💡 ' + t('hint')); hin.type = 'button'; hin.id = 'dc-hint'; hin.onclick = hint;
        ctr.append(lis, slo, rev, hin); card.appendChild(ctr);

        const vs = el('p', 'dc-voice'); vs.id = 'dc-voice'; vs.setAttribute('role', 'status'); vs.hidden = true; card.appendChild(vs);
        const rv = el('p', 'dc-revealed'); rv.id = 'dc-revealed'; rv.hidden = true; rv.lang = S.lang; card.appendChild(rv);

        const form = el('form'); form.id = 'dc-form'; form.noValidate = true;
        let field;
        if (item.kind === 'word') { field = el('input', 'dc-input'); field.type = 'text'; }
        else { field = el('textarea', 'dc-area'); field.rows = 3; }
        field.id = 'dc-input'; field.lang = S.lang; field.placeholder = t('typeHere'); field.setAttribute('aria-label', t('typeHere'));
        field.autocomplete = 'off'; field.autocapitalize = 'off'; field.spellcheck = false; field.setAttribute('autocorrect', 'off');
        field.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); form.requestSubmit(); } });
        const go = el('button', 'dc-btn', t('check')); go.type = 'submit'; go.id = 'dc-check';
        form.append(field, el('br'), go);
        form.onsubmit = ev => { ev.preventDefault(); if (!S.checked) check(field.value); };
        card.appendChild(form);

        const hb = el('p', 'dc-voice'); hb.id = 'dc-helpbox'; hb.setAttribute('role', 'status'); hb.hidden = true; card.appendChild(hb);
        const res = el('div', 'dc-result'); res.id = 'dc-result'; res.hidden = true; res.setAttribute('tabindex', '-1'); card.appendChild(res);
        const nx = el('button', 'dc-btn', t('next')); nx.type = 'button'; nx.id = 'dc-next'; nx.hidden = true; nx.onclick = nextItem; card.appendChild(nx);
        paintReveal();
        field.focus({ preventScroll: true });
    }
    function paintReveal() {
        const rv = $('dc-revealed'), vs = $('dc-voice'), btn = $('dc-reveal');
        if (!rv) return;
        rv.hidden = !S.revealed; rv.textContent = '';
        if (S.revealed) { rv.append(el('small', '', t('textIs')), document.createTextNode(S.item.text)); }
        btn.textContent = t(S.revealed ? 'hide' : 'reveal'); btn.setAttribute('aria-expanded', String(S.revealed));
        btn.disabled = !S.voice || S.checked; // without a voice the text stays visible
        vs.hidden = !(S.revealed || !S.voice); vs.textContent = !S.voice ? t('noVoice') : (S.revealed ? t('revealedNote') : '');
    }

    function hint() {
        if (!S.item || S.checked) return;
        const box = $('dc-helpbox'); box.hidden = false;
        if (S.hints >= 2) { box.textContent = t('noMoreHints'); return; }
        S.hints++;
        const h = E.hint(S.item, S.hints);
        box.textContent = h.kind === 'count' ? t('hintCount', { n: h.words, l: h.letter }) : t('hintFirst', { w: h.text });
    }

    // ---- correction ----
    const MARK = { ok: ['✓', 'mOk'], accent: ['≈', 'mAccent'], case: ['≈', 'mCase'], wrong: ['✗', 'mWrong'], missing: ['+', 'mMissing'], extra: ['−', 'mExtra'] };
    function renderOp(op) {
        const li = el('li', 'dc-w ' + op.type); const [sym, tag] = MARK[op.type];
        const word = el('span', 'dc-word'); word.lang = S.lang;
        if (op.type === 'wrong') {
            op.letters.forEach(seg => {
                if (seg.kind === 'same') word.appendChild(document.createTextNode(seg.s));
                else if (seg.kind === 'extra') word.appendChild(el('del', '', seg.s));
                else word.appendChild(el('ins', '', '[' + seg.s + ']'));
            });
        } else word.textContent = op.type === 'missing' ? op.expected : op.typed;
        const top = el('span'); top.append(el('span', 'dc-mark', sym), word);
        li.appendChild(top);
        const tagText = t(tag) + (op.type === 'accent' || op.type === 'case' || op.type === 'wrong' ? ' · ' + t('shouldBe', { w: op.expected }) : '');
        li.appendChild(el('span', 'dc-tag', tagText));
        return li;
    }
    function check(typed) {
        const item = S.item;
        const r = E.evaluate(item.text, typed, { mode: E.modeForLevel(S.level), revealed: S.assisted, hints: S.hints });
        S.checked = true; S.done++;
        S.scores.push(r.score);
        const passed = r.score >= E.PASS;
        if (passed) { S.passed++; S.streak++; S.best = Math.max(S.best, S.streak); } else S.streak = 0;
        if (!passed) S.missed.push(item.text);
        S.prog.played = (S.prog.played || 0) + 1; S.prog.langs[S.lang] = 1; saveProg();
        stopSpeech(); paintReveal();
        const res = $('dc-result'); res.hidden = false; res.textContent = '';
        res.appendChild(el('h3', 'dc-resulttitle', t('resultTitle') + ' · ' + t('score', { n: Math.round(r.score * 100) })));
        res.appendChild(el('p', 'dc-voice', r.exact ? '✓ ' + t('resultPerfect') : t('resultSome', { n: r.counts.ok, m: r.total })));
        if (!E.tokenize(typed).length) res.appendChild(el('p', 'dc-voice', t('emptyTyped')));
        const ol = el('ol', 'dc-diff'); ol.setAttribute('aria-label', t('resultTitle'));
        r.ops.forEach(op => ol.appendChild(renderOp(op))); res.appendChild(ol);
        res.appendChild(el('p', 'dc-righttext', t('rightText') + ': ' + item.text));
        const lg = el('ul', 'dc-legend'); lg.setAttribute('aria-label', t('legend'));
        ['ok', 'accent', 'case', 'wrong', 'missing', 'extra'].forEach(k => lg.appendChild(el('li', '', MARK[k][0] + ' ' + t(MARK[k][1]))));
        res.appendChild(lg);
        $('dc-input').readOnly = true; $('dc-check').disabled = true;
        const j = J(), card = $('dc-card'); if (j) { if (passed) j.correct(card, { streak: S.streak }); else j.wrong(card); }
        progress();
        const nx = $('dc-next'); nx.hidden = false; nx.textContent = (S.mode === 'round' && S.done >= S.total) ? t('finish') : t('next');
        focusOn(res);
    }

    // ---- end ----
    const NAMES = { dc_first: '🥇', dc_perfect: '💯', dc_streak5: '🔥', dc_50: '📚', dc_bilingual: '🌍' };
    function finish(exhausted) {
        const answered = S.done, st = E.roundStars(S.scores);
        const avg = answered ? Math.round(S.scores.reduce((a, b) => a + b, 0) / answered * 100) : 0;
        $('dc-trophy').textContent = st >= 3 ? '🏆' : st === 2 ? '⭐' : '💪';
        const box = $('dc-stars'); box.textContent = '';
        for (let i = 0; i < 3; i++) box.appendChild(el('span', 'dc-star' + (i < st ? ' on' : ''), '★'));
        $('dc-endtitle').textContent = exhausted ? t('exhaustedTitle') : t(S.mode === 'round' ? 'endTitle' : 'endEndless');
        $('dc-endtext').textContent = t('endScore', { a: avg, m: answered });
        const note = $('dc-endnote'); note.hidden = !exhausted; note.textContent = exhausted ? t('exhaustedText') : '';
        const list = $('dc-endlist'); list.textContent = '';
        if (S.missed.length) S.missed.forEach(m => { const li = el('li', '', m); li.lang = S.lang; list.appendChild(li); });
        else if (answered) list.appendChild(el('li', '', t('noMistakes')));
        $('dc-again').textContent = t('again'); $('dc-home-btn').textContent = t('home');
        show('dc-end'); focusOn($('dc-endtitle'));
        const j = J(); if (j && st >= 3) j.levelUp($('dc-trophy'));
        if (answered) saveStats();
    }
    async function saveStats() {
        if (!S.user || typeof PlatformFirestore === 'undefined') return;
        try {
            await PlatformFirestore.updateGameStats(S.user.uid, GAME_ID, {
                correctAnswers: S.passed, totalQuestions: S.done, totalAttempts: S.done, bestStreak: S.best,
                elapsedSeconds: Math.round((Date.now() - S.t0) / 1000), level: S.level, operation: S.kind });
        } catch (e) { console.warn('[Dictado] stats not saved', e); }
        achieve();
    }
    async function achieve() {
        if (!PlatformFirestore.unlockAchievement) return;
        const got = ['dc_first'];
        if (S.done >= ROUND && S.scores.every(s => s >= 0.999)) got.push('dc_perfect');
        if (S.best >= 5) got.push('dc_streak5');
        if (S.prog.played >= 50) got.push('dc_50');
        if (S.prog.langs.es && S.prog.langs.eu) got.push('dc_bilingual');
        try {
            const have = (await PlatformFirestore.getAchievements(S.user.uid, GAME_ID)).unlockedAchievements || [];
            for (const id of got.filter(i => !have.includes(i))) {
                await PlatformFirestore.unlockAchievement(S.user.uid, GAME_ID, id);
                if (window.PlatformHeader && PlatformHeader.showToast) PlatformHeader.showToast(NAMES[id] + ' ' + t('ach_' + id), 'success', 4500);
            }
        } catch (e) { console.warn('[Dictado] achievements not saved', e); }
    }

    function toHome() { renderHome(); show('dc-home'); }
    function onKey(e) {
        if ($('dc-play').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === 'Escape') { e.preventDefault(); $('dc-quit').click(); }
    }
    function paintStatic() { $('dc-quit').textContent = t('quit'); $('dc-lesson-back').textContent = t('quit'); $('dc-rule').textContent = '📖 ' + t('rule'); $('dc-finish').textContent = t('finish'); }

    function init() {
        if (!DATA) { $('dc-sub').textContent = t('loadError'); return; }
        $('dc-start').onclick = start;
        $('dc-quit').onclick = toHome;
        $('dc-lesson-back').onclick = () => { if (S.from === 'play') show('dc-play'); else toHome(); };
        $('dc-lesson-go').onclick = leaveLesson;
        $('dc-rule').onclick = () => showLesson('play');
        $('dc-finish').onclick = () => finish();
        $('dc-again').onclick = start;
        $('dc-home-btn').onclick = toHome;
        const j = J(); if (j && j.mountSoundToggle) j.mountSoundToggle($('dc-tools'));
        document.addEventListener('keydown', onKey);
        if (canSpeak()) window.speechSynthesis.addEventListener('voiceschanged', () => { const had = !!S.voice; refreshVoice(); if (!had && S.voice && S.item && !S.checked && !$('dc-play').hidden) { S.revealed = false; S.assisted = false; renderItem(S.item); } });
        paintStatic(); loadProg(); renderHome(); show('dc-home');
        if (window.PlatformAuth && PlatformAuth.onAuthStateChanged) PlatformAuth.onAuthStateChanged(u => { S.user = u || null; loadProg(); });
        window.addEventListener('platformLanguageChanged', () => { paintStatic(); if (!$('dc-home').hidden) renderHome(); });
    }
    return { init, _S: S };
})();
