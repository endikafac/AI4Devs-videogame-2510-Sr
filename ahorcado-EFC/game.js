/**
 * Ahorcado (hangman): endless vocabulary practice in Spanish, English and Basque, learn first.
 * Flow: home (language, level, mode, topic) > how to play with tips and example words (first time per language)
 * > words mixed from three types (classic, vowels given, blind) > round end with stars. Nothing repeats in a session.
 * Words come from engine.js (pure, seeded); data.js is generated from the repo vocabulary; strings live in i18n.js.
 * Progress is stored per player on this device (guest, adult or child profile). Stats go to the platform
 * (updateGameStats with numeric fields) when somebody is signed in.
 * Test hooks: ?seed=123 makes the session reproducible.
 */
const AhorcadoGame = (() => {
    'use strict';
    const E = (typeof AhorcadoEngine !== 'undefined') ? AhorcadoEngine : require('./engine.js');
    const I = (typeof AhorcadoI18n !== 'undefined') ? AhorcadoI18n : require('./i18n.js');
    const DATA = (typeof AhorcadoData !== 'undefined') ? AhorcadoData : null;

    const ROUND = 8, GAME_ID = 'ahorcado';
    const S = { lang: 'es', level: 1, mode: 'round', topic: null, items: null, user: null, prog: { topics: {}, lessons: {}, answered: 0 },
                session: null, q: null, g: null, total: 0, done: 0, points: 0, right: 0, streak: 0, best: 0, over: false,
                missed: [], t0: 0, lessonEx: [], from: 'home' };
    const $ = id => document.getElementById(id);
    const uiLang = () => ((window.PlatformI18n && PlatformI18n.currentLanguage) || 'es').slice(0, 2);
    const t = (k, v) => I.t(uiLang(), k, v);
    const topicName = id => (id === 'mix') ? t('mixed') : I.topicName(DATA, uiLang(), id);
    const topicIcon = id => (id === 'mix') ? '★' : (DATA.topics[id] || {}).icon || '';
    function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
    const J = () => (typeof window !== 'undefined' && window.Juice) || null;
    const seedFromUrl = () => { const v = new URLSearchParams(location.search).get('seed'); return v !== null && /^\d+$/.test(v) ? Number(v) : null; };

    // ---- storage (per player, device-local) ----
    function owner() {
        const u = S.user; if (!u) return 'guest';
        let pid = null; try { pid = PlatformFirestore._pid(u.uid); } catch (e) { /* no profile */ }
        return u.uid + (pid ? '_' + pid : '');
    }
    const key = () => 'ahorcado_prog_' + owner();
    function loadProg() {
        let p; try { p = JSON.parse(localStorage.getItem(key())); } catch (e) { p = null; }
        S.prog = Object.assign({ topics: {}, lessons: {}, answered: 0 }, p || {});
    }
    function saveProg() { try { localStorage.setItem(key(), JSON.stringify(S.prog)); } catch (e) { /* storage full or blocked */ } }
    const tkey = id => S.lang + ':' + id;

    // ---- screens ----
    const SCREENS = ['ah-home', 'ah-lesson', 'ah-play', 'ah-end'];
    function show(id) { SCREENS.forEach(s => { $(s).hidden = s !== id; }); window.scrollTo(0, 0); }
    function focusOn(node) { if (node) { node.setAttribute('tabindex', '-1'); node.focus({ preventScroll: true }); } }

    function chips(boxId, label, entries, current, onPick) {
        const box = $(boxId); box.textContent = '';
        box.setAttribute('aria-label', label);
        box.appendChild(el('span', 'ah-rowlabel', label));
        entries.forEach(([val, text]) => {
            const b = el('button', 'ah-chip', text); b.type = 'button'; b.dataset.value = val;
            b.setAttribute('aria-pressed', String(val === current));
            b.onclick = () => onPick(val); box.appendChild(b);
        });
    }

    function renderHome() {
        document.documentElement.lang = uiLang();
        $('ah-h1').textContent = t('title'); $('ah-sub').textContent = t('sub'); $('ah-note').textContent = t('saved');
        const names = t('levelNames').split(',');
        chips('ah-langs', t('contentLang'), [['es', t('langEs')], ['en', t('langEn')], ['eu', t('langEu')]], S.lang, v => { S.lang = v; renderHome(); });
        chips('ah-levels', t('level'), [1, 2, 3].map(n => [String(n), `${n} · ${names[n - 1]}`]), String(S.level), v => { S.level = Number(v); renderHome(); });
        chips('ah-modes', t('modeLabel'), [['round', t('modeRound')], ['endless', t('modeEndless')]], S.mode, v => { S.mode = v; renderHome(); });
        $('ah-topics-h').textContent = t('topicsTitle');
        const box = $('ah-topics'); box.textContent = '';
        const avail = E.topicsAvailable(S.items, S.lang, S.level);
        avail.concat(avail.length > 1 ? ['mix'] : []).forEach(id => {
            const best = (S.prog.topics[tkey(id)] || {}).stars || 0;
            const b = el('button', 'ah-topic'); b.type = 'button'; b.dataset.topic = id;
            const txt = el('span'); txt.append(el('span', 'ah-topic-name', topicName(id)), el('span', 'ah-topic-meta', best ? t('learned', { n: best }) : t('noStars')));
            const ico = el('span', 'ah-topic-ico', topicIcon(id)); ico.setAttribute('aria-hidden', 'true');
            b.append(ico, txt);
            b.onclick = () => chooseTopic(id); box.appendChild(b);
        });
        $('ah-basque').hidden = S.lang !== 'eu'; $('ah-basque').textContent = t('basqueNote');
    }

    // ---- lesson (learn first) ----
    function newSession(topics) {
        const seed = seedFromUrl();
        S.session = E.createSession({ items: S.items, lang: S.lang, level: S.level, topics, seed: seed == null ? undefined : seed });
    }
    function chooseTopic(id) {
        S.topic = id;
        newSession(id === 'mix' ? E.topicsAvailable(S.items, S.lang, S.level) : [id]);
        S.lessonEx = [];
        if (!S.prog.lessons[S.lang]) {
            S.lessonEx = S.session.examples(3);
            return showLesson('start');
        }
        startRound();
    }
    function showLesson(from) {
        S.from = from;
        $('ah-lesson-h').textContent = t('lessonTitle');
        $('ah-lesson-body').textContent = t('lessonBody');
        $('ah-tips-h').textContent = t('tipsTitle');
        const tips = $('ah-tips'); tips.textContent = '';
        [1, 2, 3, 4, 5].forEach(n => { if (n !== 5 || S.lang === 'es') tips.appendChild(el('li', '', t('tip' + n))); });
        $('ah-lesson-ex-h').textContent = t('lessonExamples'); $('ah-lesson-ex-h').hidden = !S.lessonEx.length;
        const ul = $('ah-lesson-ex'); ul.textContent = ''; ul.hidden = !S.lessonEx.length;
        S.lessonEx.forEach(ex => {
            const li = el('li');
            if (ex.emoji) { const em = el('span', 'ah-ex-emoji', ex.emoji); em.setAttribute('aria-hidden', 'true'); li.appendChild(em); }
            const w = el('strong', 'ah-ex-word', ex.word); w.lang = S.lang;
            li.append(w, el('span', 'ah-note', ' · ' + ex.meaning + ' · ' + topicName(ex.topic)));
            ul.appendChild(li);
        });
        $('ah-lesson-back').textContent = from === 'play' ? t('backToGame') : t('quit');
        $('ah-lesson-go').textContent = from === 'play' ? t('backToGame') : t('lessonStart');
        show('ah-lesson'); focusOn($('ah-lesson-h'));
    }
    function leaveLesson() {
        if (S.from === 'play') { show('ah-play'); return; }
        S.prog.lessons[S.lang] = 1; saveProg();
        startRound();
    }

    // ---- round ----
    function startRound() {
        const left = S.session.remaining();
        S.total = S.mode === 'round' ? Math.min(ROUND, left) : 0;
        Object.assign(S, { done: 0, points: 0, right: 0, streak: 0, best: 0, missed: [], t0: Date.now(), q: null, g: null });
        $('ah-finish').hidden = S.mode !== 'endless';
        show('ah-play'); nextWord();
    }
    function progress() {
        const pct = S.mode === 'round' && S.total ? Math.round(S.done / S.total * 100) : Math.round(S.done / Math.max(1, S.done + S.session.remaining()) * 100);
        $('ah-barfill').style.width = pct + '%';
        $('ah-barfill').parentNode.setAttribute('aria-valuenow', String(pct));
        $('ah-count').textContent = S.mode === 'round' ? `${S.done}/${S.total}` : String(S.done);
        $('ah-streak').textContent = S.streak >= 2 ? t('streak', { n: S.streak }) : '';
    }
    function nextWord() {
        if (S.mode === 'round' && S.done >= S.total) return finish();
        const q = S.session.next();
        if (!q) return finish(true);
        S.q = q; S.g = E.newGame(q); S.over = false;
        const hb = $('ah-helpbox'); hb.hidden = true; hb.textContent = '';
        progress(); renderWord(q);
    }

    // hangman drawing: the gallows grows in 8 parts as mistakes pile up
    const SVG = 'http://www.w3.org/2000/svg';
    const PARTS = [['line', { x1: 10, y1: 130, x2: 90, y2: 130 }], ['line', { x1: 30, y1: 130, x2: 30, y2: 10 }], ['line', { x1: 30, y1: 10, x2: 80, y2: 10 }],
        ['line', { x1: 80, y1: 10, x2: 80, y2: 28 }], ['circle', { cx: 80, cy: 38, r: 10 }], ['line', { x1: 80, y1: 48, x2: 80, y2: 85 }],
        ['path', { d: 'M80 58 L64 74 M80 58 L96 74' }], ['path', { d: 'M80 85 L66 112 M80 85 L94 112' }]];
    const partsShown = (wrong, lives) => wrong <= 0 ? 0 : Math.min(8, Math.ceil(wrong * 8 / lives));
    function figure() {
        const svg = document.createElementNS(SVG, 'svg');
        svg.setAttribute('viewBox', '0 0 110 140'); svg.setAttribute('class', 'ah-figure'); svg.id = 'ah-figure'; svg.setAttribute('role', 'img');
        PARTS.forEach(([tag, attrs]) => { const p = document.createElementNS(SVG, tag); Object.keys(attrs).forEach(k => p.setAttribute(k, attrs[k])); svg.appendChild(p); });
        return svg;
    }

    function renderWord(q) {
        const card = $('ah-card'); card.textContent = '';
        $('ah-hint').textContent = '💡 ' + t('hint'); $('ah-howto').textContent = '📖 ' + t('howto'); $('ah-finish').textContent = t('finish');
        const kind = { classic: 'kClassic', vowels: 'kVowels', blind: 'kBlind' }[q.type];
        const num = S.mode === 'round' ? t('count', { n: S.done + 1, m: S.total }) : t('countEndless', { n: S.done + 1 });
        card.appendChild(el('span', 'ah-kind', num + ' · ' + t(kind)));
        const h = el('h2', 'ah-q', t({ classic: 'qClassic', vowels: 'qVowels', blind: 'qBlind' }[q.type])); h.id = 'ah-q'; card.appendChild(h);
        const clue = el('p', 'ah-clue'); clue.id = 'ah-clue'; card.appendChild(clue);
        const stage = el('div', 'ah-stage');
        stage.appendChild(figure());
        const lives = el('p', 'ah-lives'); lives.id = 'ah-lives'; stage.appendChild(lives);
        card.appendChild(stage);
        const word = el('p', 'ah-word'); word.id = 'ah-word'; word.lang = q.lang; word.setAttribute('role', 'img'); card.appendChild(word);
        const keys = el('div', 'ah-keys'); keys.id = 'ah-keys'; keys.setAttribute('role', 'group'); keys.setAttribute('aria-label', t('keyboard'));
        [...E.ALPHABET[q.lang]].forEach(c => {
            const b = el('button', 'ah-key', c); b.type = 'button'; b.dataset.l = c; b.lang = q.lang;
            b.onclick = () => press(c); keys.appendChild(b);
        });
        card.appendChild(keys);
        card.appendChild(el('p', 'ah-note ah-typehint', t('typeHint')));
        const fb = el('div', 'ah-fb'); fb.id = 'ah-fb'; fb.setAttribute('role', 'status'); fb.setAttribute('aria-live', 'polite'); card.appendChild(fb);
        const nx = el('button', 'ah-btn', t('next')); nx.type = 'button'; nx.id = 'ah-next'; nx.hidden = true; nx.onclick = nextWord; card.appendChild(nx);
        update();
        const first = card.querySelector('.ah-key[aria-disabled="false"]') || card.querySelector('.ah-key');
        if (first) first.focus({ preventScroll: true });
    }

    /** Repaints clue, drawing, lives, word and letter keys from the engine state. */
    function update() {
        const q = S.q, g = S.g, mask = E.mask(g), st = E.status(g);
        const clue = $('ah-clue'); clue.textContent = '';
        const pic = q.emoji || (g.hints >= 1 ? q.pic : '');
        if (pic) { const em = el('span', 'ah-emoji', pic); em.setAttribute('aria-hidden', 'true'); clue.appendChild(em); }
        clue.appendChild(el('span', '', t('topicIs', { t: topicName(q.topic) })));
        const left = g.lives - g.wrong.length, shown = partsShown(g.wrong.length, g.lives);
        const fig = $('ah-figure');
        [...fig.children].forEach((p, i) => { p.style.display = i < shown ? '' : 'none'; });
        fig.setAttribute('aria-label', t('figure', { n: g.wrong.length, m: g.lives }));
        $('ah-lives').textContent = t('lives', { n: left, m: g.lives });
        const w = $('ah-word'); w.textContent = '';
        const chars = [...q.word], reveal = i => mask[i] !== null || st === 'lost';
        chars.forEach((c, i) => {
            const cell = el('span', 'ah-cell' + (mask[i] !== null ? ' on' : reveal(i) ? ' ah-miss' : ''), reveal(i) ? c : '');
            cell.setAttribute('aria-hidden', 'true'); w.appendChild(cell);
        });
        w.setAttribute('aria-label', t('wordLabel', { n: chars.length }) + ': ' + chars.map((c, i) => reveal(i) ? c : t('letterMissing')).join(', '));
        document.querySelectorAll('#ah-keys .ah-key').forEach(b => {
            const k = b.dataset.l, hit = g.guessed.includes(k), miss = g.wrong.includes(k), used = hit || miss || st !== 'playing';
            b.setAttribute('aria-disabled', String(used));
            b.classList.toggle('hit', hit); b.classList.toggle('miss', miss);
            b.textContent = '';
            b.append(el('span', 'ah-key-l', k));
            if (hit || miss) { b.append(el('span', 'ah-key-mark', hit ? '✓' : '✗')); const sr = el('span', 'sr-only', ' ' + t(hit ? 'keyHit' : 'keyMiss')); b.append(sr); }
        });
    }

    function say(text, cls) { const fb = $('ah-fb'); fb.className = 'ah-fb ' + (cls || ''); fb.textContent = text; }

    function press(ch) {
        if (!S.g || S.over) return;
        const res = E.guess(S.g, ch);
        if (res.invalid) return;
        const k = E.letterKey(S.q, ch);
        if (res.repeated) { say(t('repeated', { l: k.toUpperCase() }), 'info'); return; }
        update();
        if (E.status(S.g) === 'playing') say(res.hit ? '✓ ' + t('hit', { l: k.toUpperCase() }) : '✗ ' + t('miss', { l: k.toUpperCase() }), res.hit ? 'ok' : 'bad');
        else endWord();
    }

    function hint() {
        if (!S.g || S.over) return;
        const h = E.hint(S.g), box = $('ah-helpbox');
        box.hidden = false;
        if (!h) { box.textContent = t('noMoreHints'); return; }
        if (h.kind === 'meaning') box.textContent = t('hintMeaning', { w: h.text });
        else box.textContent = t('hintLetter', { l: h.letter.toUpperCase() });
        update();
        if (E.status(S.g) === 'won') endWord();
    }

    function endWord() {
        const q = S.q, g = S.g, won = E.status(g) === 'won';
        S.over = true; S.done++;
        S.points += E.points(g);
        if (won) { S.right++; S.streak++; S.best = Math.max(S.best, S.streak); } else { S.streak = 0; S.missed.push({ word: q.word, meaning: q.meaning, lang: q.lang }); }
        S.prog.answered = (S.prog.answered || 0) + 1;
        update();
        say((won ? '✓ ' : '✗ ') + t(won ? 'won' : 'lost', { w: q.word }), won ? 'ok' : 'bad');
        const j = J(), target = $('ah-card');
        if (j) { if (won) j.correct(target, { streak: S.streak }); else j.wrong(target); }
        progress();
        const nx = $('ah-next'); nx.hidden = false; nx.textContent = (S.mode === 'round' && S.done >= S.total) ? t('last') : t('next'); nx.focus();
    }

    // ---- end ----
    const NAMES = { ah_first: '🥇', ah_perfect: '💯', ah_streak5: '🔥', ah_50: '📚', ah_explorer: '🧭' };
    function finish(exhausted) {
        const answered = S.done, st = E.stars(S.points, answered);
        const rec = S.prog.topics[tkey(S.topic)] || { played: 0, stars: 0 };
        if (answered) { rec.played++; rec.stars = Math.max(rec.stars, st); S.prog.topics[tkey(S.topic)] = rec; saveProg(); }
        $('ah-trophy').textContent = st >= 3 ? '🏆' : st === 2 ? '⭐' : '💪';
        const box = $('ah-stars'); box.textContent = '';
        for (let i = 0; i < 3; i++) box.appendChild(el('span', 'ah-star' + (i < st ? ' on' : ''), '★'));
        $('ah-endtitle').textContent = exhausted ? t('exhaustedTitle') : t(S.mode === 'round' ? 'endTitle' : 'endEndless');
        $('ah-endtext').textContent = t('endScore', { a: S.points, b: answered, m: answered });
        const note = $('ah-endnote'); note.hidden = !exhausted; note.textContent = exhausted ? t('exhaustedText') : '';
        $('ah-endlist-h').textContent = t('mistakes'); $('ah-endlist-h').hidden = !S.missed.length;
        const list = $('ah-endlist'); list.textContent = '';
        S.missed.forEach(m => { const li = el('li'); const w = el('strong', '', m.word); w.lang = m.lang; li.append(w, el('span', 'ah-fb-rule', m.meaning)); list.appendChild(li); });
        if (!S.missed.length && answered) list.appendChild(el('li', '', t('noMistakes')));
        $('ah-again').textContent = t('again'); $('ah-home-btn').textContent = t('home');
        show('ah-end'); focusOn($('ah-endtitle'));
        const j = J(); if (j && st >= 3) j.levelUp($('ah-trophy'));
        if (answered) saveStats();
    }
    async function saveStats() {
        if (!S.user || typeof PlatformFirestore === 'undefined') return;
        try {
            await PlatformFirestore.updateGameStats(S.user.uid, GAME_ID, {
                correctAnswers: S.right, totalQuestions: S.done, totalAttempts: S.done, bestStreak: S.best,
                elapsedSeconds: Math.round((Date.now() - S.t0) / 1000), level: S.level, operation: S.topic || 'mix' });
        } catch (e) { console.warn('[Ahorcado] stats not saved', e); }
        achieve();
    }
    async function achieve() {
        if (!PlatformFirestore.unlockAchievement) return;
        const got = ['ah_first'];
        if (S.done >= ROUND && S.points === S.done) got.push('ah_perfect');
        if (S.best >= 5) got.push('ah_streak5');
        if (S.prog.answered >= 50) got.push('ah_50');
        if (Object.keys(S.prog.topics).length >= 3) got.push('ah_explorer');
        try {
            const have = (await PlatformFirestore.getAchievements(S.user.uid, GAME_ID)).unlockedAchievements || [];
            for (const id of got.filter(i => !have.includes(i))) {
                await PlatformFirestore.unlockAchievement(S.user.uid, GAME_ID, id);
                if (window.PlatformHeader && PlatformHeader.showToast) PlatformHeader.showToast(NAMES[id] + ' ' + t('ach_' + id), 'success', 4500);
            }
        } catch (e) { console.warn('[Ahorcado] achievements not saved', e); }
    }

    function toHome() { renderHome(); show('ah-home'); }
    function onKey(e) {
        if ($('ah-play').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === 'Escape') { e.preventDefault(); $('ah-quit').click(); return; }
        if (S.q && !S.over && e.key.length === 1 && E.letterKey(S.q, e.key)) { e.preventDefault(); press(e.key); }
    }
    function paintStatic() {
        $('ah-quit').textContent = t('quit'); $('ah-lesson-back').textContent = t('quit');
        $('ah-hint').textContent = '💡 ' + t('hint'); $('ah-howto').textContent = '📖 ' + t('howto'); $('ah-finish').textContent = t('finish');
    }

    function init() {
        if (!DATA) { $('ah-sub').textContent = t('loadError'); return; }
        S.items = E.prepare(DATA);
        $('ah-quit').onclick = toHome;
        $('ah-lesson-back').onclick = () => { if (S.from === 'play') show('ah-play'); else toHome(); };
        $('ah-lesson-go').onclick = leaveLesson;
        $('ah-hint').onclick = hint;
        $('ah-howto').onclick = () => { S.lessonEx = []; showLesson('play'); };
        $('ah-finish').onclick = () => finish();
        $('ah-again').onclick = () => chooseTopic(S.topic);
        $('ah-home-btn').onclick = toHome;
        const j = J(); if (j && j.mountSoundToggle) j.mountSoundToggle($('ah-tools'));
        document.addEventListener('keydown', onKey);
        paintStatic(); loadProg(); renderHome(); show('ah-home');
        if (window.PlatformAuth && PlatformAuth.onAuthStateChanged) PlatformAuth.onAuthStateChanged(u => { S.user = u || null; loadProg(); if (!$('ah-home').hidden) renderHome(); });
        window.addEventListener('platformLanguageChanged', () => { paintStatic(); if (!$('ah-home').hidden) renderHome(); else if (S.q && !S.over && !$('ah-play').hidden) renderWord(S.q); });
    }
    return { init, _S: S };
})();
