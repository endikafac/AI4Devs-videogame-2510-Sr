/**
 * Ordena la frase: endless word order practice, learn first.
 * Flow: home (language, level, mode, topic) > the idea of the topic with examples (first time) > sentences cut in
 * word tiles to put in order (tap, drag, or keyboard) > round end with stars. Nothing repeats inside a session.
 * Questions come from engine.js (pure, seeded); sentences live in data.js; strings live in i18n.js.
 * Progress is stored per player on this device (guest, adult or child profile). Stats go to the platform
 * (updateGameStats with numeric fields) when somebody is signed in.
 * Moving a word: tap or Enter puts it on the line or takes it back; drag it to a place of the line; with a word of the
 * line focused, the left and right arrows move it one place.
 * Test hooks: ?seed=123 makes the session reproducible; OrdenaFraseGame._S exposes the state.
 */
const OrdenaFraseGame = (() => {
    'use strict';
    const E = (typeof OrdenaFraseEngine !== 'undefined') ? OrdenaFraseEngine : require('./engine.js');
    const I = (typeof OrdenaFraseI18n !== 'undefined') ? OrdenaFraseI18n : require('./i18n.js');
    const DATA = (typeof OrdenaFraseData !== 'undefined') ? OrdenaFraseData : null;

    const ROUND = 10, GAME_ID = 'ordenaFrase', DRAG_PX = 8;
    const S = { lang: 'es', level: 1, mode: 'round', topic: null, items: null, user: null, prog: { topics: {}, lessons: {}, answered: 0 },
                session: null, q: null, placed: [], result: null, total: 0, done: 0, points: 0, right: 0, streak: 0, best: 0, hints: 0, answered: false,
                missed: [], t0: 0, lessonEx: [], lessonTopic: null, from: 'home', suppressClick: false };
    const $ = id => document.getElementById(id);
    const uiLang = () => ((window.PlatformI18n && PlatformI18n.currentLanguage) || 'es').slice(0, 2);
    const t = (k, v) => I.t(uiLang(), k, v);
    const topicInfo = id => (id === 'mix') ? { name: t('mixed'), ico: '★', tip: '', title: t('mixed'), body: '' } : I.topic(uiLang(), id);
    function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
    const J = () => (typeof window !== 'undefined' && window.Juice) || null;
    const seedFromUrl = () => { const v = new URLSearchParams(location.search).get('seed'); return v !== null && /^\d+$/.test(v) ? Number(v) : null; };
    const say = msg => { $('of-live').textContent = ''; $('of-live').textContent = msg; };
    const tileById = id => S.q.tiles.find(x => x.id === id);

    // ---- storage (per player, device-local) ----
    function owner() {
        const u = S.user; if (!u) return 'guest';
        let pid = null; try { pid = PlatformFirestore._pid(u.uid); } catch (e) { /* no profile */ }
        return u.uid + (pid ? '_' + pid : '');
    }
    const key = () => 'ordenafrase_prog_' + owner();
    function loadProg() {
        let p; try { p = JSON.parse(localStorage.getItem(key())); } catch (e) { p = null; }
        S.prog = Object.assign({ topics: {}, lessons: {}, answered: 0 }, p || {});
    }
    function saveProg() { try { localStorage.setItem(key(), JSON.stringify(S.prog)); } catch (e) { /* storage full or blocked */ } }
    const tkey = id => S.lang + ':' + id;

    // ---- screens ----
    const SCREENS = ['of-home', 'of-lesson', 'of-play', 'of-end'];
    function show(id) { SCREENS.forEach(s => { $(s).hidden = s !== id; }); window.scrollTo(0, 0); }
    function focusOn(node) { if (node) { node.setAttribute('tabindex', '-1'); node.focus({ preventScroll: true }); } }

    function chips(boxId, label, entries, current, onPick) {
        const box = $(boxId); box.textContent = '';
        box.setAttribute('aria-label', label);
        box.appendChild(el('span', 'of-rowlabel', label));
        entries.forEach(([val, text]) => {
            const b = el('button', 'of-chip', text); b.type = 'button'; b.dataset.value = val;
            b.setAttribute('aria-pressed', String(val === current));
            b.onclick = () => onPick(val); box.appendChild(b);
        });
    }

    function renderHome() {
        $('of-h1').textContent = t('title'); $('of-sub').textContent = t('sub'); $('of-note').textContent = t('saved');
        const names = t('levelNames').split(',');
        chips('of-langs', t('contentLang'), [['es', t('langEs')], ['en', t('langEn')], ['eu', t('langEu')]], S.lang, v => { S.lang = v; renderHome(); });
        chips('of-levels', t('level'), [1, 2, 3, 4, 5, 6].map(n => [String(n), `${n} · ${names[n - 1]}`]), String(S.level), v => { S.level = Number(v); renderHome(); });
        chips('of-modes', t('modeLabel'), [['round', t('modeRound')], ['endless', t('modeEndless')]], S.mode, v => { S.mode = v; renderHome(); });
        $('of-topics-h').textContent = t('topicsTitle');
        const box = $('of-topics'); box.textContent = '';
        const avail = E.topicsAvailable(S.items, S.lang, S.level);
        avail.concat(avail.length > 1 ? ['mix'] : []).forEach(id => {
            const info = topicInfo(id), best = (S.prog.topics[tkey(id)] || {}).stars || 0;
            const b = el('button', 'of-topic'); b.type = 'button'; b.dataset.topic = id;
            const txt = el('span'); txt.append(el('span', 'of-topic-name', info.name), el('span', 'of-topic-meta', best ? t('learned', { n: best }) : t('noStars')));
            b.append(el('span', 'of-topic-ico', info.ico), txt);
            b.onclick = () => chooseTopic(id); box.appendChild(b);
        });
        $('of-basque').hidden = S.lang !== 'eu'; $('of-basque').textContent = t('basqueNote');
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
        $('of-lesson-h').textContent = info.title;
        $('of-lesson-body').textContent = info.body;
        $('of-lesson-ex-h').textContent = t('lessonExamples'); $('of-lesson-ex-h').hidden = !S.lessonEx.length;
        const ul = $('of-lesson-ex'); ul.textContent = '';
        S.lessonEx.forEach(ex => {
            const li = el('li'); li.lang = S.lang;
            ex.words.forEach(w => li.appendChild(el('span', 'of-ex-word', w)));
            if (ex.end) li.appendChild(el('span', 'of-end-mark', ex.end));
            ul.appendChild(li);
        });
        $('of-lesson-back').textContent = from === 'play' ? t('backToGame') : t('quit');
        $('of-lesson-go').textContent = from === 'play' ? t('backToGame') : t('lessonStart');
        show('of-lesson'); focusOn($('of-lesson-h'));
    }
    function leaveLesson() {
        if (S.from === 'play') { show('of-play'); return; }
        if (S.lessonTopic) { S.prog.lessons[tkey(S.lessonTopic)] = 1; saveProg(); }
        startRound();
    }

    // ---- round ----
    function startRound() {
        const left = S.session.remaining();
        S.total = S.mode === 'round' ? Math.min(ROUND, left) : 0;
        Object.assign(S, { done: 0, points: 0, right: 0, streak: 0, best: 0, missed: [], t0: Date.now(), q: null });
        $('of-finish').hidden = S.mode !== 'endless';
        show('of-play'); nextQuestion();
    }
    function progress() {
        const pct = S.mode === 'round' && S.total ? Math.round(S.done / S.total * 100) : Math.round(S.done / Math.max(1, S.done + S.session.remaining()) * 100);
        $('of-barfill').style.width = pct + '%';
        $('of-barfill').parentNode.setAttribute('aria-valuenow', String(pct));
        $('of-count').textContent = S.mode === 'round' ? `${S.done}/${S.total}` : String(S.done);
        const st = $('of-streak'); st.textContent = S.streak >= 2 ? t('streak', { n: S.streak }) : '';
    }
    function nextQuestion() {
        if (S.mode === 'round' && S.done >= S.total) return finish();
        const q = S.session.next();
        if (!q) return finish(true);
        S.q = q; S.answered = false; S.hints = 0; S.placed = []; S.result = null;
        const hb = $('of-helpbox'); hb.hidden = true; hb.textContent = '';
        progress(); renderQuestion(q);
    }

    function renderQuestion(q) {
        const card = $('of-card'); card.textContent = '';
        $('of-hint').textContent = '💡 ' + t('hint'); $('of-rule').textContent = '📖 ' + t('rule'); $('of-finish').textContent = t('finish');
        const num = S.mode === 'round' ? t('count', { n: S.done + 1, m: S.total }) : t('countEndless', { n: S.done + 1 });
        card.appendChild(el('span', 'of-kind', num + ' · ' + t('kind')));
        const h = el('h2', 'of-q', t('question')); h.id = 'of-q'; card.appendChild(h);
        card.appendChild(el('p', 'of-howto', t('howTo')));
        const l1 = el('p', 'of-label', t('lineLabel')); l1.id = 'of-line-label'; card.appendChild(l1);
        const line = el('div', 'of-line'); line.id = 'of-line'; line.setAttribute('role', 'group'); line.setAttribute('aria-labelledby', 'of-line-label'); line.lang = q.lang;
        card.appendChild(line);
        const l2 = el('p', 'of-label', t('bankLabel')); l2.id = 'of-bank-label'; card.appendChild(l2);
        const bank = el('div', 'of-bank'); bank.id = 'of-bank'; bank.setAttribute('role', 'group'); bank.setAttribute('aria-labelledby', 'of-bank-label'); bank.lang = q.lang;
        card.appendChild(bank);
        const acts = el('div', 'of-actions');
        const go = el('button', 'of-btn', t('check')); go.type = 'button'; go.id = 'of-check'; go.onclick = checkAnswer;
        const clr = el('button', 'of-btn ghost', t('clear')); clr.type = 'button'; clr.id = 'of-clear';
        clr.onclick = () => { if (S.answered) return; S.placed = []; paintTiles(); say(t('cleared')); };
        acts.append(go, clr); card.appendChild(acts);
        const fb = el('div', 'of-fb'); fb.id = 'of-fb'; fb.setAttribute('role', 'status'); fb.setAttribute('aria-live', 'polite'); card.appendChild(fb);
        const nx = el('button', 'of-btn', t('next')); nx.type = 'button'; nx.id = 'of-next'; nx.hidden = true; nx.onclick = nextQuestion; card.appendChild(nx);
        paintTiles();
        const first = card.querySelector('#of-bank .of-tile'); if (first) first.focus({ preventScroll: true });
    }

    /** Draws the answer line and the bank from S.placed. `focusId` keeps the keyboard focus on a tile that moved. */
    function paintTiles(focusId, flashId) {
        const q = S.q, line = $('of-line'), bank = $('of-bank');
        line.textContent = ''; bank.textContent = '';
        if (!S.placed.length) line.appendChild(el('span', 'of-empty', t('emptyLine')));
        S.placed.forEach((id, i) => {
            const tile = tileById(id), b = makeTile(tile, 'line');
            let label = `${tile.text}, ${i + 1}/${q.tiles.length}`;
            if (S.result) {
                const ok = S.result.marks[i];
                b.classList.add(ok ? 'right' : 'wrong'); b.textContent = (ok ? '✓ ' : '✗ ') + tile.text;
                label += ', ' + t(ok ? 'tileOk' : 'tileKo');
            }
            b.setAttribute('aria-label', label);
            line.appendChild(b);
        });
        if (q.end) { const m = el('span', 'of-end-mark', q.end); m.setAttribute('aria-hidden', 'true'); line.appendChild(m); }
        E.bank(q, S.placed).forEach(tile => bank.appendChild(makeTile(tile, 'bank')));
        $('of-check').disabled = S.answered || S.placed.length !== q.tiles.length;
        $('of-clear').disabled = S.answered || !S.placed.length;
        if (flashId != null) { const f = $('of-card').querySelector(`.of-tile[data-id="${flashId}"]`); if (f) f.classList.add('flash'); }
        if (focusId != null) { const f = $('of-card').querySelector(`.of-tile[data-id="${focusId}"]`); if (f) f.focus({ preventScroll: true }); }
    }

    function makeTile(tile, zone) {
        const b = el('button', 'of-tile', tile.text); b.type = 'button'; b.dataset.id = String(tile.id); b.dataset.zone = zone;
        b.disabled = S.answered;
        b.onclick = () => { if (S.suppressClick) return; toggle(tile.id); };
        b.onkeydown = ev => {
            if (S.answered || zone !== 'line' || (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight')) return;
            ev.preventDefault();
            const from = S.placed.indexOf(tile.id), next = E.shift(S.placed, from, ev.key === 'ArrowLeft' ? -1 : 1);
            S.placed = next; paintTiles(tile.id);
            say(t('movedMsg', { w: tile.text, n: S.placed.indexOf(tile.id) + 1 }));
        };
        b.onpointerdown = ev => startDrag(ev, tile.id, b);
        return b;
    }

    /** Tap or Enter: a word of the bank goes to the end of the line, a word of the line goes back to the bank. */
    function toggle(id) {
        if (S.answered) return;
        const tile = tileById(id);
        if (S.placed.includes(id)) {
            S.placed = E.remove(S.placed, id); paintTiles(); say(t('removedMsg', { w: tile.text }));
            const back = $('of-card').querySelector(`#of-bank .of-tile[data-id="${id}"]`); if (back) back.focus({ preventScroll: true });
        } else {
            S.placed = E.place(S.placed, id); paintTiles();
            say(t('placedMsg', { w: tile.text, n: S.placed.length, m: S.q.tiles.length }));
            const first = $('of-card').querySelector('#of-bank .of-tile');
            if (first) first.focus({ preventScroll: true }); else $('of-check').focus({ preventScroll: true });
        }
    }

    // ---- drag and drop (pointer events: mouse, touch and pen) ----
    function insertIndex(x, y, skipId) {
        let idx = 0;
        $('of-line').querySelectorAll('.of-tile').forEach(n => {
            if (Number(n.dataset.id) === skipId) return;
            const r = n.getBoundingClientRect();
            if (y > r.bottom || (y >= r.top && x > r.left + r.width / 2)) idx++;
        });
        return idx;
    }
    function startDrag(ev, id, node) {
        if (S.answered || (ev.button != null && ev.button > 0)) return;
        const x0 = ev.clientX, y0 = ev.clientY;
        let ghost = null;
        const over = (x, y) => { const e = document.elementFromPoint(x, y); return e && e.closest ? e.closest('#of-line') : null; };
        function move(e) {
            if (!ghost) {
                if (Math.hypot(e.clientX - x0, e.clientY - y0) < DRAG_PX) return;
                ghost = node.cloneNode(true); ghost.className = 'of-tile of-ghost'; ghost.removeAttribute('id'); ghost.style.width = node.offsetWidth + 'px';
                document.body.appendChild(ghost); node.classList.add('dragging');
            }
            ghost.style.left = e.clientX + 'px'; ghost.style.top = e.clientY + 'px';
            $('of-line').classList.toggle('drop', !!over(e.clientX, e.clientY));
        }
        function end(e) {
            document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', end); document.removeEventListener('pointercancel', end);
            if (!ghost) return;
            ghost.remove(); node.classList.remove('dragging'); $('of-line').classList.remove('drop');
            S.suppressClick = true; setTimeout(() => { S.suppressClick = false; }, 0);
            if (e.type === 'pointercancel') return;
            const tile = tileById(id);
            if (over(e.clientX, e.clientY)) {
                S.placed = E.place(S.placed, id, insertIndex(e.clientX, e.clientY, id));
                paintTiles(id); say(t('placedMsg', { w: tile.text, n: S.placed.indexOf(id) + 1, m: S.q.tiles.length }));
            } else if (S.placed.includes(id)) {
                S.placed = E.remove(S.placed, id); paintTiles(id); say(t('removedMsg', { w: tile.text }));
            }
        }
        document.addEventListener('pointermove', move); document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
    }

    // ---- check ----
    function checkAnswer() {
        if (S.answered || S.placed.length !== S.q.tiles.length) return;
        const q = S.q, r = E.check(q, S.placed);
        S.answered = true; S.done++; S.result = r;
        const pts = E.points(r.ok, S.hints);
        S.points += pts; if (r.ok) { S.right++; S.streak++; S.best = Math.max(S.best, S.streak); } else S.streak = 0;
        S.prog.answered = (S.prog.answered || 0) + 1;
        const full = q.answer + q.end;
        const mine = S.placed.map(id => tileById(id).text).join(' ');
        const fb = $('of-fb');
        fb.className = 'of-fb ' + (r.ok ? 'ok' : 'bad'); fb.textContent = '';
        fb.append(el('strong', '', (r.ok ? '✓ ' + t('ok') + '. ' : '✗ ' + t('ko') + '. ') + (r.ok ? t('okMsg') : t('koMsg', { w: full }))));
        if (r.ok && E.canon(mine) !== E.canon(q.answer)) fb.appendChild(el('span', 'of-fb-rule', t('altMsg', { w: full })));
        if (!r.ok) S.missed.push({ answer: full, shown: mine });
        paintTiles();
        const j = J(), target = $('of-card');
        if (j) { if (r.ok) j.correct(target, { streak: S.streak }); else j.wrong(target); }
        progress();
        const nx = $('of-next'); nx.hidden = false; nx.textContent = (S.mode === 'round' && S.done >= S.total) ? t('finish') : t('next'); nx.focus();
    }

    function hint() {
        if (!S.q || S.answered) return;
        const box = $('of-helpbox');
        if (S.hints >= 2) { box.hidden = false; box.textContent = t('noMoreHints'); return; }
        S.hints++;
        const h = E.hint(S.q, S.hints, S.placed);
        box.hidden = false;
        if (h.kind === 'tip') { box.textContent = t('hintTip', { tip: topicInfo(S.q.tipTopic).tip }); return; }
        if (h.tile == null) { box.textContent = t('hintDone'); return; }
        box.textContent = t(h.wrongAt ? 'hintNextFix' : 'hintNext', { n: h.position + 1, w: h.text });
        paintTiles(null, h.tile);
    }

    // ---- end ----
    const NAMES = { of_first: '🥇', of_perfect: '💯', of_streak10: '🔥', of_100: '📚', of_explorer: '🧭' };
    function finish(exhausted) {
        const answered = S.done, st = E.stars(S.points, answered);
        const rec = S.prog.topics[tkey(S.topic)] || { played: 0, stars: 0 };
        if (answered) { rec.played++; rec.stars = Math.max(rec.stars, st); S.prog.topics[tkey(S.topic)] = rec; saveProg(); }
        $('of-trophy').textContent = st >= 3 ? '🏆' : st === 2 ? '⭐' : '💪';
        const box = $('of-stars'); box.textContent = '';
        for (let i = 0; i < 3; i++) box.appendChild(el('span', 'of-star' + (i < st ? ' on' : ''), '★'));
        $('of-endtitle').textContent = exhausted ? t('exhaustedTitle') : t(S.mode === 'round' ? 'endTitle' : 'endEndless');
        $('of-endtext').textContent = t('endScore', { a: S.points, b: answered, m: answered });
        const note = $('of-endnote'); note.hidden = !exhausted; note.textContent = exhausted ? t('exhaustedText') : '';
        const list = $('of-endlist'); list.textContent = '';
        if (S.missed.length) S.missed.forEach(m => { const li = el('li'); li.lang = S.lang; li.appendChild(el('strong', '', m.answer)); list.appendChild(li); });
        else if (answered) list.appendChild(el('li', '', t('noMistakes')));
        $('of-again').textContent = t('again'); $('of-home-btn').textContent = t('home');
        show('of-end'); focusOn($('of-endtitle'));
        const j = J(); if (j && st >= 3) j.levelUp($('of-trophy'));
        if (answered) saveStats();
    }
    async function saveStats() {
        if (!S.user || typeof PlatformFirestore === 'undefined') return;
        try {
            await PlatformFirestore.updateGameStats(S.user.uid, GAME_ID, {
                correctAnswers: S.right, totalQuestions: S.done, totalAttempts: S.done, bestStreak: S.best,
                elapsedSeconds: Math.round((Date.now() - S.t0) / 1000), level: S.level, operation: S.topic || 'mix' });
        } catch (e) { console.warn('[OrdenaFrase] stats not saved', e); }
        achieve();
    }
    async function achieve() {
        if (!PlatformFirestore.unlockAchievement) return;
        const got = ['of_first'];
        if (S.done >= ROUND && S.points === S.done) got.push('of_perfect');
        if (S.best >= 10) got.push('of_streak10');
        if (S.prog.answered >= 100) got.push('of_100');
        if (Object.keys(S.prog.topics).length >= 3) got.push('of_explorer');
        try {
            const have = (await PlatformFirestore.getAchievements(S.user.uid, GAME_ID)).unlockedAchievements || [];
            for (const id of got.filter(i => !have.includes(i))) {
                await PlatformFirestore.unlockAchievement(S.user.uid, GAME_ID, id);
                if (window.PlatformHeader && PlatformHeader.showToast) PlatformHeader.showToast(NAMES[id] + ' ' + t('ach_' + id), 'success', 4500);
            }
        } catch (e) { console.warn('[OrdenaFrase] achievements not saved', e); }
    }

    function toHome() { renderHome(); show('of-home'); }
    function onKey(e) {
        if ($('of-play').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === 'Escape') { e.preventDefault(); $('of-quit').click(); }
    }
    function paintStatic() {
        $('of-quit').textContent = t('quit'); $('of-lesson-back').textContent = t('quit');
        $('of-hint').textContent = '💡 ' + t('hint'); $('of-rule').textContent = '📖 ' + t('rule'); $('of-finish').textContent = t('finish');
    }

    function init() {
        if (!DATA) { $('of-sub').textContent = t('loadError'); return; }
        S.items = E.prepare(DATA);
        if (E.LANGS.includes(uiLang())) S.lang = uiLang();
        $('of-quit').onclick = toHome;
        $('of-lesson-back').onclick = () => { if (S.from === 'play') show('of-play'); else toHome(); };
        $('of-lesson-go').onclick = leaveLesson;
        $('of-hint').onclick = hint;
        $('of-rule').onclick = () => { S.lessonEx = S.lessonTopic === S.q.tipTopic ? S.lessonEx : []; showLesson(S.q.tipTopic, 'play'); };
        $('of-finish').onclick = () => finish();
        $('of-again').onclick = () => chooseTopic(S.topic);
        $('of-home-btn').onclick = toHome;
        const j = J(); if (j && j.mountSoundToggle) j.mountSoundToggle($('of-tools'));
        document.addEventListener('keydown', onKey);
        paintStatic(); loadProg(); renderHome(); show('of-home');
        if (window.PlatformAuth && PlatformAuth.onAuthStateChanged) PlatformAuth.onAuthStateChanged(u => { S.user = u || null; loadProg(); if (!$('of-home').hidden) renderHome(); });
        window.addEventListener('platformLanguageChanged', () => { paintStatic(); if (!$('of-home').hidden) renderHome(); else if (S.q && !S.answered && !$('of-play').hidden) renderQuestion(S.q); });
    }
    return { init, _S: S };
})();
