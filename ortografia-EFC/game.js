/**
 * Ortografia: endless spelling practice, learn first.
 * Flow: home (language, level, mode, topic) > the rule of the topic with examples (first time) > questions
 * mixed from three types (choose, gap, fix) > round end with stars. Nothing repeats inside a session.
 * Questions come from engine.js (pure, seeded); data.js is generated from Jakin-mina; strings live in i18n.js.
 * Progress is stored per player on this device (guest, adult or child profile). Stats go to the platform
 * (updateGameStats with numeric fields) when somebody is signed in.
 * Test hooks: ?seed=123 makes the session reproducible.
 */
const OrtografiaGame = (() => {
    'use strict';
    const E = (typeof OrtografiaEngine !== 'undefined') ? OrtografiaEngine : require('./engine.js');
    const I = (typeof OrtografiaI18n !== 'undefined') ? OrtografiaI18n : require('./i18n.js');
    const DATA = (typeof OrtografiaData !== 'undefined') ? OrtografiaData : null;

    const ROUND = 10, GAME_ID = 'ortografia';
    const S = { lang: 'es', level: 1, mode: 'round', topic: null, items: null, user: null, prog: { topics: {}, lessons: {}, answered: 0 },
                session: null, q: null, total: 0, done: 0, points: 0, right: 0, streak: 0, best: 0, hints: 0, answered: false,
                missed: [], t0: 0, lessonEx: [], lessonTopic: null, from: 'home' };
    const $ = id => document.getElementById(id);
    const uiLang = () => ((window.PlatformI18n && PlatformI18n.currentLanguage) || 'es').slice(0, 2);
    const t = (k, v) => I.t(uiLang(), k, v);
    const topicInfo = id => (id === 'mix') ? { name: t('mixed'), ico: '★', tip: '', title: t('mixed'), body: '' } : I.topic(uiLang(), id);
    function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
    const J = () => (typeof window !== 'undefined' && window.Juice) || null;
    const seedFromUrl = () => { const v = new URLSearchParams(location.search).get('seed'); return v !== null && /^\d+$/.test(v) ? Number(v) : null; };

    // ---- storage (per player, device-local) ----
    function owner() {
        const u = S.user; if (!u) return 'guest';
        let pid = null; try { pid = PlatformFirestore._pid(u.uid); } catch (e) { /* no profile */ }
        return u.uid + (pid ? '_' + pid : '');
    }
    const key = () => 'ortografia_prog_' + owner();
    function loadProg() {
        let p; try { p = JSON.parse(localStorage.getItem(key())); } catch (e) { p = null; }
        S.prog = Object.assign({ topics: {}, lessons: {}, answered: 0 }, p || {});
    }
    function saveProg() { try { localStorage.setItem(key(), JSON.stringify(S.prog)); } catch (e) { /* storage full or blocked */ } }
    const tkey = id => S.lang + ':' + id;

    // ---- screens ----
    const SCREENS = ['or-home', 'or-lesson', 'or-play', 'or-end'];
    function show(id) { SCREENS.forEach(s => { $(s).hidden = s !== id; }); window.scrollTo(0, 0); }
    function focusOn(node) { if (node) { node.setAttribute('tabindex', '-1'); node.focus({ preventScroll: true }); } }

    function chips(boxId, label, entries, current, onPick) {
        const box = $(boxId); box.textContent = '';
        box.setAttribute('aria-label', label);
        box.appendChild(el('span', 'or-rowlabel', label));
        entries.forEach(([val, text]) => {
            const b = el('button', 'or-chip', text); b.type = 'button'; b.dataset.value = val;
            b.setAttribute('aria-pressed', String(val === current));
            b.onclick = () => onPick(val); box.appendChild(b);
        });
    }

    function renderHome() {
        $('or-h1').textContent = t('title'); $('or-sub').textContent = t('sub'); $('or-note').textContent = t('saved');
        const names = t('levelNames').split(',');
        chips('or-langs', t('contentLang'), [['es', t('langEs')], ['eu', t('langEu')]], S.lang, v => { S.lang = v; renderHome(); });
        chips('or-levels', t('level'), [1, 2, 3, 4, 5, 6].map(n => [String(n), `${n} · ${names[n - 1]}`]), String(S.level), v => { S.level = Number(v); renderHome(); });
        chips('or-modes', t('modeLabel'), [['round', t('modeRound')], ['endless', t('modeEndless')]], S.mode, v => { S.mode = v; renderHome(); });
        $('or-topics-h').textContent = t('topicsTitle');
        const box = $('or-topics'); box.textContent = '';
        const avail = E.topicsAvailable(S.items, S.lang, S.level);
        avail.concat(avail.length > 1 ? ['mix'] : []).forEach(id => {
            const info = topicInfo(id), best = (S.prog.topics[tkey(id)] || {}).stars || 0;
            const b = el('button', 'or-topic'); b.type = 'button'; b.dataset.topic = id;
            const txt = el('span'); txt.append(el('span', 'or-topic-name', info.name), el('span', 'or-topic-meta', best ? t('learned', { n: best }) : t('noStars')));
            b.append(el('span', 'or-topic-ico', info.ico), txt);
            b.onclick = () => chooseTopic(id); box.appendChild(b);
        });
        $('or-basque').hidden = S.lang !== 'eu'; $('or-basque').textContent = t('basqueNote');
    }

    // ---- lesson (learn first) ----
    function newSession(topics) {
        const seed = seedFromUrl();
        S.session = E.createSession({ items: S.items, lang: S.lang, level: S.level, topics, seed: seed == null ? undefined : seed });
    }
    function chooseTopic(id) {
        S.topic = id;
        const ids = id === 'mix' ? E.topicsAvailable(S.items, S.lang, S.level) : [id];
        newSession(ids);
        S.lessonEx = []; S.lessonTopic = null;
        if (id !== 'mix' && !S.prog.lessons[tkey(id)]) {
            S.lessonEx = S.session.examples(id, 3); S.lessonTopic = id;
            return showLesson(id, 'start');
        }
        startRound();
    }
    function showLesson(id, from) {
        const info = topicInfo(id);
        S.from = from;
        $('or-lesson-h').textContent = info.title;
        $('or-lesson-body').textContent = info.body;
        $('or-lesson-ex-h').textContent = t('lessonExamples'); $('or-lesson-ex-h').hidden = !S.lessonEx.length;
        const ul = $('or-lesson-ex'); ul.textContent = '';
        const lang = uiLang() === 'eu' ? 'eu' : 'es';
        S.lessonEx.forEach(ex => {
            const li = el('li');
            li.append(el('span', 'or-ex-right', ex.right), document.createElement('br'));
            if (ex.wrong) li.append(el('span', 'or-ex-wrong', ex.wrong), el('span', 'or-note', ' (' + t('lessonWrong') + ')'));
            li.append(el('span', 'or-fb-rule', ex.rule[lang] || ex.rule.es));
            ul.appendChild(li);
        });
        $('or-lesson-back').textContent = from === 'play' ? t('backToGame') : t('quit');
        $('or-lesson-go').textContent = from === 'play' ? t('backToGame') : t('lessonStart');
        show('or-lesson'); focusOn($('or-lesson-h'));
    }
    function leaveLesson() {
        if (S.from === 'play') { show('or-play'); return; }
        if (S.lessonTopic) { S.prog.lessons[tkey(S.lessonTopic)] = 1; saveProg(); }
        startRound();
    }

    // ---- round ----
    function startRound() {
        const left = S.session.remaining();
        S.total = S.mode === 'round' ? Math.min(ROUND, left) : 0;
        Object.assign(S, { done: 0, points: 0, right: 0, streak: 0, best: 0, missed: [], t0: Date.now(), q: null });
        $('or-finish').hidden = S.mode !== 'endless';
        show('or-play'); nextQuestion();
    }
    function progress() {
        const pct = S.mode === 'round' && S.total ? Math.round(S.done / S.total * 100) : Math.round(S.done / Math.max(1, S.done + S.session.remaining()) * 100);
        $('or-barfill').style.width = pct + '%';
        $('or-barfill').parentNode.setAttribute('aria-valuenow', String(pct));
        $('or-count').textContent = S.mode === 'round' ? `${S.done}/${S.total}` : String(S.done);
        const st = $('or-streak'); st.textContent = S.streak >= 2 ? t('streak', { n: S.streak }) : '';
    }
    function nextQuestion() {
        if (S.mode === 'round' && S.done >= S.total) return finish();
        const q = S.session.next();
        if (!q) return finish(true);
        S.q = q; S.answered = false; S.hints = 0;
        const hb = $('or-helpbox'); hb.hidden = true; hb.textContent = '';
        progress(); renderQuestion(q);
    }

    function renderQuestion(q) {
        const card = $('or-card'); card.textContent = '';
        $('or-hint').textContent = '💡 ' + t('hint'); $('or-rule').textContent = '📖 ' + t('rule'); $('or-finish').textContent = t('finish');
        const kind = { choose: 'kChoose', gap: 'kGap', fix: 'kFix' }[q.type];
        const num = S.mode === 'round' ? t('count', { n: S.done + 1, m: S.total }) : t('countEndless', { n: S.done + 1 });
        card.appendChild(el('span', 'or-kind', num + ' · ' + t(kind)));
        const prompt = q.type === 'choose' ? 'qChoose' : q.type === 'fix' ? 'qFix' : (q.display.includes('___') ? 'qGapSentence' : 'qGapWord');
        const h = el('h2', 'or-q', t(prompt)); h.id = 'or-q'; card.appendChild(h);
        if (q.display) {
            const p = el('p', 'or-shown'); p.id = 'or-shown'; p.lang = q.lang;
            if (q.type === 'fix') {
                p.append(el('span', '', '✗ '), el('span', 'or-badmark', q.display));
            } else {
                q.display.split(/(_+)/).forEach(part => {
                    if (/^_+$/.test(part)) { const hole = el('span', 'or-hole', '  '); hole.setAttribute('role', 'img'); hole.setAttribute('aria-label', '?'); p.appendChild(hole); }
                    else if (part) p.appendChild(document.createTextNode(part));
                });
            }
            card.appendChild(p);
        }
        if (q.type === 'fix') {
            const form = el('form'); form.id = 'or-form'; form.noValidate = true;
            const input = el('input', 'or-input'); input.id = 'or-input'; input.type = 'text'; input.lang = q.lang; input.setAttribute('aria-label', t('typeHere'));
            input.placeholder = t('typeHere'); input.autocomplete = 'off'; input.autocapitalize = 'off'; input.spellcheck = false; input.setAttribute('autocorrect', 'off');
            const go = el('button', 'or-btn', t('check')); go.type = 'submit'; go.id = 'or-check';
            form.append(input, el('br'), go);
            form.onsubmit = ev => { ev.preventDefault(); if (!S.answered && input.value.trim()) answer(input.value); };
            card.appendChild(form);
        } else {
            const box = el('div', 'or-opts'); box.id = 'or-opts'; box.setAttribute('role', 'group'); box.setAttribute('aria-labelledby', 'or-q');
            q.options.forEach((o, i) => {
                const b = el('button', 'or-opt'); b.type = 'button'; b.dataset.i = String(i); b.dataset.v = o; b.lang = q.lang;
                b.append(el('span', 'or-num', String(i + 1)), el('span', 'or-opt-t', o));
                b.onclick = () => { if (!S.answered) answer(o); }; box.appendChild(b);
            });
            card.appendChild(box);
        }
        const fb = el('div', 'or-fb'); fb.id = 'or-fb'; fb.setAttribute('role', 'status'); fb.setAttribute('aria-live', 'polite'); card.appendChild(fb);
        const nx = el('button', 'or-btn', t('next')); nx.type = 'button'; nx.id = 'or-next'; nx.hidden = true; nx.onclick = nextQuestion; card.appendChild(nx);
        const first = q.type === 'fix' ? $('or-input') : card.querySelector('.or-opt');
        if (first) first.focus({ preventScroll: true });
    }

    function answer(input) {
        const q = S.q, r = E.check(q, input);
        S.answered = true; S.done++;
        const pts = E.points(r.ok, S.hints);
        S.points += pts; if (r.ok) { S.right++; S.streak++; S.best = Math.max(S.best, S.streak); } else S.streak = 0;
        S.prog.answered = (S.prog.answered || 0) + 1;
        const lang = uiLang() === 'eu' ? 'eu' : 'es';
        const rule = q.rule[lang] || q.rule.es;
        const fb = $('or-fb');
        fb.className = 'or-fb ' + (r.ok ? 'ok' : 'bad'); fb.textContent = '';
        fb.append(el('strong', '', (r.ok ? '✓ ' + t('ok') + '. ' : '✗ ' + t('ko') + '. ') + (r.ok ? t('okMsg') : t(r.almost ? 'almostMsg' : 'koMsg', { w: q.answer }))));
        if (rule) fb.appendChild(el('span', 'or-fb-rule', rule));
        if (q.type !== 'fix') {
            document.querySelectorAll('#or-opts .or-opt').forEach(b => {
                b.disabled = true;
                if (b.dataset.v === q.answer) { b.classList.add('right'); b.firstChild.textContent = '✓'; }
                else if (b.dataset.v === input) { b.classList.add('wrong'); b.firstChild.textContent = '✗'; }
            });
        } else { $('or-input').readOnly = true; $('or-check').disabled = true; }
        if (!r.ok) S.missed.push({ answer: q.answer, shown: q.display, rule });
        const j = J(), target = $('or-card');
        if (j) { if (r.ok) j.correct(target, { streak: S.streak }); else j.wrong(target); }
        progress();
        const nx = $('or-next'); nx.hidden = false; nx.textContent = (S.mode === 'round' && S.done >= S.total) ? t('finish') : t('next'); nx.focus();
    }

    function hint() {
        if (!S.q || S.answered) return;
        const step = Math.min(3, S.hints + 1), box = $('or-helpbox');
        if (S.hints >= 2) { box.hidden = false; box.textContent = t('noMoreHints'); return; }
        S.hints = step;
        const h = E.hint(S.q, step);
        box.hidden = false;
        if (h.kind === 'tip') box.textContent = t('hintTip', { tip: topicInfo(S.q.tipTopic).tip });
        else if (h.kind === 'letters') box.textContent = t('hintLetters', { l: h.text, n: h.length });
        else {
            box.textContent = h.option ? t('hintEliminate', { o: h.option }) : t('noMoreHints');
            document.querySelectorAll('#or-opts .or-opt').forEach(b => { if (b.dataset.v === h.option) { b.disabled = true; b.classList.add('gone'); } });
        }
    }

    // ---- end ----
    const NAMES = { or_first: '🥇', or_perfect: '💯', or_streak10: '🔥', or_100: '📚', or_explorer: '🧭' };
    function finish(exhausted) {
        const answered = S.done, st = E.stars(S.points, answered);
        const rec = S.prog.topics[tkey(S.topic)] || { played: 0, stars: 0 };
        if (answered) { rec.played++; rec.stars = Math.max(rec.stars, st); S.prog.topics[tkey(S.topic)] = rec; saveProg(); }
        $('or-trophy').textContent = st >= 3 ? '🏆' : st === 2 ? '⭐' : '💪';
        const box = $('or-stars'); box.textContent = '';
        for (let i = 0; i < 3; i++) box.appendChild(el('span', 'or-star' + (i < st ? ' on' : ''), '★'));
        $('or-endtitle').textContent = exhausted ? t('exhaustedTitle') : t(S.mode === 'round' ? 'endTitle' : 'endEndless');
        $('or-endtext').textContent = t('endScore', { a: S.points, b: answered, m: answered });
        const note = $('or-endnote'); note.hidden = !exhausted; note.textContent = exhausted ? t('exhaustedText') : '';
        const list = $('or-endlist'); list.textContent = '';
        if (S.missed.length) S.missed.forEach(m => { const li = el('li'); li.append(el('strong', '', m.answer), el('span', 'or-fb-rule', m.rule)); list.appendChild(li); });
        else if (answered) list.appendChild(el('li', '', t('noMistakes')));
        $('or-again').textContent = t('again'); $('or-home-btn').textContent = t('home');
        show('or-end'); focusOn($('or-endtitle'));
        const j = J(); if (j && st >= 3) j.levelUp($('or-trophy'));
        if (answered) saveStats();
    }
    async function saveStats() {
        if (!S.user || typeof PlatformFirestore === 'undefined') return;
        try {
            await PlatformFirestore.updateGameStats(S.user.uid, GAME_ID, {
                correctAnswers: S.right, totalQuestions: S.done, totalAttempts: S.done, bestStreak: S.best,
                elapsedSeconds: Math.round((Date.now() - S.t0) / 1000), level: S.level, operation: S.topic || 'mix' });
        } catch (e) { console.warn('[Ortografia] stats not saved', e); }
        achieve();
    }
    async function achieve() {
        if (!PlatformFirestore.unlockAchievement) return;
        const got = ['or_first'];
        if (S.done >= ROUND && S.points === S.done) got.push('or_perfect');
        if (S.best >= 10) got.push('or_streak10');
        if (S.prog.answered >= 100) got.push('or_100');
        if (Object.keys(S.prog.topics).length >= 3) got.push('or_explorer');
        try {
            const have = (await PlatformFirestore.getAchievements(S.user.uid, GAME_ID)).unlockedAchievements || [];
            for (const id of got.filter(i => !have.includes(i))) {
                await PlatformFirestore.unlockAchievement(S.user.uid, GAME_ID, id);
                if (window.PlatformHeader && PlatformHeader.showToast) PlatformHeader.showToast(NAMES[id] + ' ' + t('ach_' + id), 'success', 4500);
            }
        } catch (e) { console.warn('[Ortografia] achievements not saved', e); }
    }

    function toHome() { renderHome(); show('or-home'); }
    function onKey(e) {
        if ($('or-play').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === 'Escape') { e.preventDefault(); $('or-quit').click(); return; }
        if (/^[1-9]$/.test(e.key) && !(e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName))) {
            const b = document.querySelector(`#or-opts .or-opt[data-i="${Number(e.key) - 1}"]`);
            if (b && !b.disabled) { e.preventDefault(); b.click(); }
        }
    }
    function paintStatic() {
        $('or-quit').textContent = t('quit'); $('or-lesson-back').textContent = t('quit');
        $('or-hint').textContent = '💡 ' + t('hint'); $('or-rule').textContent = '📖 ' + t('rule'); $('or-finish').textContent = t('finish');
    }

    function init() {
        if (!DATA) { $('or-sub').textContent = t('loadError'); return; }
        S.items = E.prepare(DATA);
        $('or-quit').onclick = toHome;
        $('or-lesson-back').onclick = () => { if (S.from === 'play') show('or-play'); else toHome(); };
        $('or-lesson-go').onclick = leaveLesson;
        $('or-hint').onclick = hint;
        $('or-rule').onclick = () => { S.lessonEx = S.lessonTopic === S.q.tipTopic ? S.lessonEx : []; showLesson(S.q.tipTopic, 'play'); };
        $('or-finish').onclick = () => finish();
        $('or-again').onclick = () => chooseTopic(S.topic);
        $('or-home-btn').onclick = toHome;
        const j = J(); if (j && j.mountSoundToggle) j.mountSoundToggle($('or-tools'));
        document.addEventListener('keydown', onKey);
        paintStatic(); loadProg(); renderHome(); show('or-home');
        if (window.PlatformAuth && PlatformAuth.onAuthStateChanged) PlatformAuth.onAuthStateChanged(u => { S.user = u || null; loadProg(); if (!$('or-home').hidden) renderHome(); });
        window.addEventListener('platformLanguageChanged', () => { paintStatic(); if (!$('or-home').hidden) renderHome(); else if (S.q && !S.answered && !$('or-play').hidden) renderQuestion(S.q); });
    }
    return { init, _S: S };
})();
