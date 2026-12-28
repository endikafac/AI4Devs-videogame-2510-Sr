/**
 * Monedas y compras: endless money practice in euros, learn first.
 * Flow: home (level, mode, topic) > the idea of the topic with worked examples (first time) > exercises (count the money, pay the
 * exact price, add a shopping list, give change) > round end with stars. Nothing repeats inside a session.
 * Exercises come from engine.js (pure, seeded, every amount in cents); data in data.js; strings in i18n.js.
 * Coins and notes are SVG pictures that always carry their value as text (never color only) and a spoken name.
 * Progress is stored per player on this device (guest, adult or child profile). Stats go to the platform
 * (updateGameStats with numeric fields) when somebody is signed in.
 * Test hooks: ?seed=123 makes the session reproducible; MonedasGame._S exposes the state.
 */
const MonedasGame = (() => {
    'use strict';
    const E = (typeof MonedasEngine !== 'undefined') ? MonedasEngine : require('./engine.js');
    const I = (typeof MonedasI18n !== 'undefined') ? MonedasI18n : require('./i18n.js');
    const DATA = (typeof MonedasData !== 'undefined') ? MonedasData : null;

    const ROUND = 10, GAME_ID = 'monedas', SVGNS = 'http://www.w3.org/2000/svg';
    const S = { level: 1, mode: 'round', topic: null, user: null, prog: { topics: {}, lessons: {}, answered: 0 },
                session: null, q: null, placed: [], result: null, total: 0, done: 0, points: 0, right: 0, streak: 0, best: 0, hints: 0, answered: false,
                missed: [], t0: 0, lessonEx: [], lessonTopic: null, from: 'home' };
    const $ = id => document.getElementById(id);
    const uiLang = () => ((window.PlatformI18n && PlatformI18n.currentLanguage) || 'es').slice(0, 2);
    const t = (k, v) => I.t(uiLang(), k, v);
    const money = c => E.format(c, uiLang(), S.level >= 3);
    const dname = c => I.denom(uiLang(), c);
    const topicInfo = id => (id === 'mix') ? { name: t('mixed'), ico: '★', tip: '', title: t('mixed'), body: '' } : I.topic(uiLang(), id);
    function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
    const J = () => (typeof window !== 'undefined' && window.Juice) || null;
    const seedFromUrl = () => { const v = new URLSearchParams(location.search).get('seed'); return v !== null && /^\d+$/.test(v) ? Number(v) : null; };
    const say = msg => { $('mo-live').textContent = ''; $('mo-live').textContent = msg; };

    // ---- storage (per player, device-local) ----
    function owner() {
        const u = S.user; if (!u) return 'guest';
        let pid = null; try { pid = PlatformFirestore._pid(u.uid); } catch (e) { /* no profile */ }
        return u.uid + (pid ? '_' + pid : '');
    }
    const key = () => 'monedas_prog_' + owner();
    function loadProg() {
        let p; try { p = JSON.parse(localStorage.getItem(key())); } catch (e) { p = null; }
        S.prog = Object.assign({ topics: {}, lessons: {}, answered: 0 }, p || {});
    }
    function saveProg() { try { localStorage.setItem(key(), JSON.stringify(S.prog)); } catch (e) { /* storage full or blocked */ } }

    // ---- pictures of coins and notes (SVG, the value is always written on them) ----
    const FILL = { copper: ['#f3c9a5', '#8a4b1f'], gold: ['#f7e08a', '#8a6a00'], bimetal: ['#e5e7eb', '#8a6a00'], paper: ['#e7f1e4', '#2f5d2b'] };
    function svgEl(tag, attrs) { const n = document.createElementNS(SVGNS, tag); Object.keys(attrs).forEach(k => n.setAttribute(k, attrs[k])); return n; }
    /** The picture of one piece. `hidden` when a button around it already carries the spoken name. */
    function pieceSvg(cents, hidden) {
        const info = E.denomInfo(cents), [fill, line] = FILL[info.metal], note = info.kind === 'note';
        const svg = svgEl('svg', note ? { viewBox: '0 0 100 56', width: '100', height: '56', class: 'mo-piece note' } : { viewBox: '0 0 56 56', width: '56', height: '56', class: 'mo-piece coin' });
        if (hidden) svg.setAttribute('aria-hidden', 'true'); else { svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', dname(cents)); }
        if (note) {
            svg.append(svgEl('rect', { x: 2, y: 2, width: 96, height: 52, rx: 6, fill, stroke: line, 'stroke-width': 3 }),
                svgEl('rect', { x: 8, y: 8, width: 84, height: 40, rx: 4, fill: 'none', stroke: line, 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }));
        } else {
            const r = Math.min(27, 11 + Math.min(15, Math.round(Math.log2(cents + 1) * 2)));
            svg.append(svgEl('circle', { cx: 28, cy: 28, r, fill: info.metal === 'bimetal' ? '#f7e08a' : fill, stroke: line, 'stroke-width': 3 }));
            if (info.metal === 'bimetal') svg.append(svgEl('circle', { cx: 28, cy: 28, r: r - 7, fill, stroke: line, 'stroke-width': 1.5 }));
        }
        const tx = svgEl('text', { x: note ? 50 : 28, y: note ? 36 : 33, 'text-anchor': 'middle', 'font-size': note ? 22 : (info.label.length > 3 ? 13 : 15), 'font-weight': 700, fill: '#1f1300', 'font-family': 'sans-serif' });
        tx.textContent = info.label; svg.append(tx);
        return svg;
    }
    const groupsText = items => E.groups(items).map(([c, n]) => n + ' × ' + dname(c)).join(', ');

    // ---- screens ----
    const SCREENS = ['mo-home', 'mo-lesson', 'mo-play', 'mo-end'];
    function show(id) { SCREENS.forEach(s => { $(s).hidden = s !== id; }); window.scrollTo(0, 0); }
    function focusOn(node) { if (node) { node.setAttribute('tabindex', '-1'); node.focus({ preventScroll: true }); } }

    function chips(boxId, label, entries, current, onPick) {
        const box = $(boxId); box.textContent = '';
        box.setAttribute('aria-label', label);
        box.appendChild(el('span', 'mo-rowlabel', label));
        entries.forEach(([val, text]) => {
            const b = el('button', 'mo-chip', text); b.type = 'button'; b.dataset.value = val;
            b.setAttribute('aria-pressed', String(val === current));
            b.onclick = () => onPick(val); box.appendChild(b);
        });
    }

    function renderHome() {
        $('mo-h1').textContent = t('title'); $('mo-sub').textContent = t('sub'); $('mo-note').textContent = t('saved');
        const names = t('levelNames').split(',');
        chips('mo-levels', t('level'), [1, 2, 3, 4, 5, 6].map(n => [String(n), `${n} · ${names[n - 1]}`]), String(S.level), v => { S.level = Number(v); renderHome(); });
        chips('mo-modes', t('modeLabel'), [['round', t('modeRound')], ['endless', t('modeEndless')]], S.mode, v => { S.mode = v; renderHome(); });
        $('mo-topics-h').textContent = t('topicsTitle');
        const box = $('mo-topics'); box.textContent = '';
        E.TOPICS.concat(['mix']).forEach(id => {
            const info = topicInfo(id), best = (S.prog.topics[id] || {}).stars || 0;
            const b = el('button', 'mo-topic'); b.type = 'button'; b.dataset.topic = id;
            const ico = el('span', 'mo-topic-ico', info.ico); ico.setAttribute('aria-hidden', 'true');
            const txt = el('span'); txt.append(el('span', 'mo-topic-name', info.name), el('span', 'mo-topic-meta', best ? t('learned', { n: best }) : t('noStars')));
            b.append(ico, txt);
            b.onclick = () => chooseTopic(id); box.appendChild(b);
        });
        $('mo-basque').hidden = uiLang() !== 'eu'; $('mo-basque').textContent = t('basqueNote');
    }

    // ---- pictures of an exercise (also used by the lesson) ----
    function piecesRow(items) {
        const row = el('div', 'mo-pieces');
        row.setAttribute('role', 'group'); row.setAttribute('aria-label', t('visualLabel', { list: groupsText(items) }));
        items.forEach(c => row.appendChild(pieceSvg(c, false)));
        return row;
    }
    function goodsList(goods) {
        const ul = el('ul', 'mo-goods'); ul.setAttribute('aria-label', t('shopping'));
        goods.forEach(g => {
            const li = el('li'), ico = el('span', 'mo-good-ico', g.ico); ico.setAttribute('aria-hidden', 'true');
            li.append(ico, el('span', 'mo-good-name', t('good_' + g.key)), el('span', 'mo-good-price', money(g.price)));
            ul.appendChild(li);
        });
        return ul;
    }
    const questionText = q => t('q_' + q.topic, { w: money(q.topic === 'change' ? q.paid : q.price), p: q.topic === 'change' ? money(q.price) : '' });
    /** The picture part of an exercise. `solved` shows the way to the answer (lesson examples). */
    function visual(q, solved) {
        const box = el('div', 'mo-visual');
        if (q.topic === 'count') box.appendChild(piecesRow(q.items));
        else if (q.topic === 'sums') box.appendChild(goodsList(q.goods));
        else if (q.topic === 'change') {
            box.append(el('p', 'mo-facts', t('price') + ': ' + money(q.price)), el('p', 'mo-label', t('paidWith') + ':'), piecesRow([q.paid]));
        } else {
            box.appendChild(el('p', 'mo-bigprice', money(q.price)));
            if (solved) box.appendChild(piecesRow(E.solution(q.price, q.denoms)));
        }
        return box;
    }
    /** The working out of an exercise as a sentence: '2 × 50 c + 1 × 1 € = 2 €'. */
    function work(q) {
        const tot = money(q.answer);
        if (q.topic === 'count') return t('workCount', { list: groupsText(q.items) + ' = ' + tot });
        if (q.topic === 'sums') return t('workSums', { list: q.goods.map(g => money(g.price)).join(' + ') + ' = ' + tot });
        if (q.topic === 'change') return t('workChange', { list: money(q.paid) + ' - ' + money(q.price) + ' = ' + tot });
        return t('payHowTo', { list: groupsText(E.solution(q.price, q.denoms)) });
    }

    // ---- lesson (learn first) ----
    function newSession(topics) {
        const seed = seedFromUrl();
        S.session = E.createSession({ data: DATA, level: S.level, topics, seed: seed == null ? undefined : seed });
    }
    function chooseTopic(id) {
        S.topic = id;
        newSession(id === 'mix' ? E.TOPICS : [id]);
        S.lessonEx = []; S.lessonTopic = null;
        if (id !== 'mix' && !S.prog.lessons[id]) {
            S.lessonEx = S.session.examples(id, 3); S.lessonTopic = id;
            return showLesson(id, 'start');
        }
        startRound();
    }
    function showLesson(id, from) {
        const info = topicInfo(id);
        S.from = from;
        $('mo-lesson-h').textContent = info.title;
        $('mo-lesson-body').textContent = info.body;
        $('mo-lesson-ex-h').textContent = t('lessonExamples'); $('mo-lesson-ex-h').hidden = !S.lessonEx.length;
        const ul = $('mo-lesson-ex'); ul.textContent = '';
        S.lessonEx.forEach(ex => {
            const li = el('li');
            li.append(el('p', 'mo-ex-q', questionText(ex)), visual(ex, true),
                el('p', 'mo-ex-a', t('exampleAnswer', { w: money(ex.answer) })), el('p', 'mo-ex-work', work(ex)));
            ul.appendChild(li);
        });
        $('mo-lesson-back').textContent = from === 'play' ? t('backToGame') : t('quit');
        $('mo-lesson-go').textContent = from === 'play' ? t('backToGame') : t('lessonStart');
        show('mo-lesson'); focusOn($('mo-lesson-h'));
    }
    function leaveLesson() {
        if (S.from === 'play') { show('mo-play'); return; }
        if (S.lessonTopic) { S.prog.lessons[S.lessonTopic] = 1; saveProg(); }
        startRound();
    }

    // ---- round ----
    function startRound() {
        S.total = S.mode === 'round' ? ROUND : 0;
        Object.assign(S, { done: 0, points: 0, right: 0, streak: 0, best: 0, missed: [], t0: Date.now(), q: null });
        $('mo-finish').hidden = S.mode !== 'endless';
        show('mo-play'); nextQuestion();
    }
    function progress() {
        const pct = S.mode === 'round' && S.total ? Math.round(S.done / S.total * 100) : Math.min(95, S.done * 5);
        $('mo-barfill').style.width = pct + '%';
        $('mo-barfill').parentNode.setAttribute('aria-valuenow', String(pct));
        $('mo-count').textContent = S.mode === 'round' ? `${S.done}/${S.total}` : String(S.done);
        $('mo-streak').textContent = S.streak >= 2 ? t('streak', { n: S.streak }) : '';
    }
    function nextQuestion() {
        if (S.mode === 'round' && S.done >= S.total) return finish();
        const q = S.session.next();
        if (!q) return finish(true);
        S.q = q; S.answered = false; S.hints = 0; S.placed = []; S.result = null;
        const hb = $('mo-helpbox'); hb.hidden = true; hb.textContent = '';
        progress(); renderQuestion(q);
    }

    function renderQuestion(q) {
        const card = $('mo-card'); card.textContent = '';
        $('mo-hint').textContent = '💡 ' + t('hint'); $('mo-rule').textContent = '📖 ' + t('rule'); $('mo-finish').textContent = t('finish');
        const num = S.mode === 'round' ? t('count', { n: S.done + 1, m: S.total }) : t('countEndless', { n: S.done + 1 });
        card.appendChild(el('span', 'mo-kind', num + ' · ' + t('kind_' + q.topic)));
        const h = el('h2', 'mo-q', questionText(q)); h.id = 'mo-q'; card.appendChild(h);
        card.appendChild(visual(q, false));
        if (q.kind === 'pay') renderPay(card); else renderAnswer(card);
        const fb = el('div', 'mo-fb'); fb.id = 'mo-fb'; fb.setAttribute('role', 'status'); fb.setAttribute('aria-live', 'polite'); card.appendChild(fb);
        const nx = el('button', 'mo-btn', t('next')); nx.type = 'button'; nx.id = 'mo-next'; nx.hidden = true; nx.onclick = nextQuestion; card.appendChild(nx);
        if (q.kind === 'pay') paintTable(); else $('mo-ans').focus({ preventScroll: true });
    }

    function renderAnswer(card) {
        const wrap = el('div', 'mo-answer');
        const lab = el('label', 'mo-label', t('answerLabel')); lab.htmlFor = 'mo-ans';
        const inp = el('input', 'mo-input'); inp.id = 'mo-ans'; inp.type = 'text'; inp.inputMode = 'decimal'; inp.autocomplete = 'off'; inp.maxLength = 12;
        inp.setAttribute('aria-describedby', 'mo-help'); inp.enterKeyHint = 'done';
        inp.oninput = () => { $('mo-check').disabled = S.answered || !inp.value.trim(); };
        inp.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); checkAnswer(); } };
        const help = el('p', 'mo-howto', t('answerHelp')); help.id = 'mo-help';
        const go = el('button', 'mo-btn', t('check')); go.type = 'button'; go.id = 'mo-check'; go.disabled = true; go.onclick = checkAnswer;
        const row = el('div', 'mo-inputrow'); row.append(inp, go);
        wrap.append(lab, row, help); card.appendChild(wrap);
    }

    function renderPay(card) {
        card.appendChild(el('p', 'mo-howto', t('payHow')));
        const l1 = el('p', 'mo-label', t('tableLabel')); l1.id = 'mo-table-label'; card.appendChild(l1);
        const table = el('div', 'mo-table'); table.id = 'mo-table'; table.setAttribute('role', 'group'); table.setAttribute('aria-labelledby', 'mo-table-label'); card.appendChild(table);
        const tot = el('p', 'mo-total'); tot.id = 'mo-total'; card.appendChild(tot);
        const l2 = el('p', 'mo-label', t('bankLabel')); l2.id = 'mo-bank-label'; card.appendChild(l2);
        const bank = el('div', 'mo-bank'); bank.id = 'mo-bank'; bank.setAttribute('role', 'group'); bank.setAttribute('aria-labelledby', 'mo-bank-label'); card.appendChild(bank);
        const acts = el('div', 'mo-actions');
        const go = el('button', 'mo-btn', t('check')); go.type = 'button'; go.id = 'mo-check'; go.onclick = checkAnswer;
        const clr = el('button', 'mo-btn ghost', t('clear')); clr.type = 'button'; clr.id = 'mo-clear';
        clr.onclick = () => { if (S.answered) return; S.placed = []; paintTable(); say(t('cleared')); };
        acts.append(go, clr); card.appendChild(acts);
    }
    function pieceButton(c, label, onclick) {
        const b = el('button', 'mo-piecebtn'); b.type = 'button'; b.dataset.cents = String(c);
        b.setAttribute('aria-label', label); b.disabled = S.answered; b.onclick = onclick;
        b.appendChild(pieceSvg(c, true)); return b;
    }
    /** Draws the table (what is paid) and the bank (what can be used) from S.placed. */
    function paintTable(focusCents) {
        const q = S.q, table = $('mo-table'), bank = $('mo-bank');
        table.textContent = ''; bank.textContent = '';
        if (!S.placed.length) table.appendChild(el('span', 'mo-empty', t('emptyTable')));
        S.placed.forEach(c => table.appendChild(pieceButton(c, t('removeAria', { w: dname(c) }), () => movePiece(c, false))));
        q.denoms.forEach(c => bank.appendChild(pieceButton(c, t('addAria', { w: dname(c) }), () => movePiece(c, true))));
        $('mo-total').textContent = t('tableTotal', { a: money(E.sum(S.placed)), b: money(q.price) });
        $('mo-check').disabled = S.answered || !S.placed.length;
        $('mo-clear').disabled = S.answered || !S.placed.length;
        if (focusCents != null) { const f = bank.querySelector(`[data-cents="${focusCents}"]`); (f || $('mo-check')).focus({ preventScroll: true }); }
    }
    function movePiece(c, add) {
        if (S.answered) return;
        S.placed = add ? E.add(S.placed, c) : E.take(S.placed, c);
        paintTable(c);
        say(t(add ? 'placedMsg' : 'removedMsg', { w: dname(c), a: money(E.sum(S.placed)) }));
    }

    // ---- check ----
    function checkAnswer() {
        if (S.answered || !S.q) return;
        const q = S.q, fb = $('mo-fb');
        const r = E.check(q, q.kind === 'pay' ? S.placed : $('mo-ans').value);
        if (r.invalid) { fb.className = 'mo-fb warn'; fb.textContent = t('invalidAmount'); $('mo-ans').focus(); return; }
        S.answered = true; S.done++; S.result = r;
        S.points += E.points(r.ok, S.hints);
        if (r.ok) { S.right++; S.streak++; S.best = Math.max(S.best, S.streak); } else S.streak = 0;
        S.prog.answered = (S.prog.answered || 0) + 1;
        fb.className = 'mo-fb ' + (r.ok ? 'ok' : 'bad'); fb.textContent = '';
        let head;
        if (r.ok) head = '✓ ' + t('ok') + '. ' + t('okMsg');
        else if (q.kind === 'pay') head = '✗ ' + t('ko') + '. ' + t('koPay', { why: t(r.state, { w: money(Math.abs(r.diff)) }) });
        else head = '✗ ' + t('ko') + '. ' + t('koMsg', { w: money(q.answer) });
        fb.append(el('strong', '', head), el('span', 'mo-fb-work', work(q)));
        if (!r.ok) S.missed.push({ text: questionText(q), work: work(q) });
        const inp = $('mo-ans'); if (inp) inp.disabled = true;
        $('mo-check').disabled = true;
        if (q.kind === 'pay') paintTable();
        const j = J(), target = $('mo-card');
        if (j) { if (r.ok) j.correct(target, { streak: S.streak }); else j.wrong(target); }
        progress();
        const nx = $('mo-next'); nx.hidden = false; nx.textContent = (S.mode === 'round' && S.done >= S.total) ? t('finish') : t('next'); nx.focus();
    }

    function hint() {
        if (!S.q || S.answered) return;
        const box = $('mo-helpbox');
        if (S.hints >= 2) { box.hidden = false; box.textContent = t('noMoreHints'); return; }
        S.hints++;
        const h = E.hint(S.q, S.hints, S.placed);
        box.hidden = false;
        if (h.kind === 'tip') box.textContent = t('hintTip', { tip: topicInfo(S.q.topic).tip });
        else if (h.kind === 'part') box.textContent = t('hintPart', { k: h.k, w: money(h.amount) });
        else if (h.kind === 'upto') box.textContent = t('hintUpto', { a: money(h.from), b: money(h.to), w: money(h.amount) });
        else if (h.kind === 'next') {
            box.textContent = t('hintNext', { w: dname(h.coin), a: money(h.left) });
            const f = $('mo-bank').querySelector(`[data-cents="${h.coin}"]`); if (f) f.classList.add('flash');
        } else if (h.kind === 'over') box.textContent = t('hintOver', { w: money(h.by) });
        else box.textContent = t('hintDone');
    }

    // ---- end ----
    const NAMES = { mo_first: '🥇', mo_perfect: '💯', mo_streak10: '🔥', mo_100: '📚', mo_explorer: '🧭' };
    function finish(exhausted) {
        const answered = S.done, st = E.stars(S.points, answered);
        const rec = S.prog.topics[S.topic] || { played: 0, stars: 0 };
        if (answered) { rec.played++; rec.stars = Math.max(rec.stars, st); S.prog.topics[S.topic] = rec; saveProg(); }
        $('mo-trophy').textContent = st >= 3 ? '🏆' : st === 2 ? '⭐' : '💪';
        const box = $('mo-stars'); box.textContent = '';
        for (let i = 0; i < 3; i++) box.appendChild(el('span', 'mo-star' + (i < st ? ' on' : ''), '★'));
        $('mo-endtitle').textContent = exhausted ? t('exhaustedTitle') : t(S.mode === 'round' ? 'endTitle' : 'endEndless');
        $('mo-endtext').textContent = t('endScore', { a: S.points, b: answered, m: answered });
        const note = $('mo-endnote'); note.hidden = !exhausted; note.textContent = exhausted ? t('exhaustedText') : '';
        const list = $('mo-endlist'); list.textContent = '';
        if (S.missed.length) S.missed.forEach(m => { const li = el('li'); li.append(el('strong', '', m.text), el('span', 'mo-fb-work', m.work)); list.appendChild(li); });
        else if (answered) list.appendChild(el('li', '', t('noMistakes')));
        $('mo-again').textContent = t('again'); $('mo-home-btn').textContent = t('home');
        show('mo-end'); focusOn($('mo-endtitle'));
        const j = J(); if (j && st >= 3) j.levelUp($('mo-trophy'));
        if (answered) saveStats();
    }
    async function saveStats() {
        if (!S.user || typeof PlatformFirestore === 'undefined') return;
        try {
            await PlatformFirestore.updateGameStats(S.user.uid, GAME_ID, {
                correctAnswers: S.right, totalQuestions: S.done, totalAttempts: S.done, bestStreak: S.best,
                elapsedSeconds: Math.round((Date.now() - S.t0) / 1000), level: S.level, operation: S.topic || 'mix' });
        } catch (e) { console.warn('[Monedas] stats not saved', e); }
        achieve();
    }
    async function achieve() {
        if (!PlatformFirestore.unlockAchievement) return;
        const got = ['mo_first'];
        if (S.done >= ROUND && S.points === S.done) got.push('mo_perfect');
        if (S.best >= 10) got.push('mo_streak10');
        if (S.prog.answered >= 100) got.push('mo_100');
        if (Object.keys(S.prog.topics).length >= 3) got.push('mo_explorer');
        try {
            const have = (await PlatformFirestore.getAchievements(S.user.uid, GAME_ID)).unlockedAchievements || [];
            for (const id of got.filter(i => !have.includes(i))) {
                await PlatformFirestore.unlockAchievement(S.user.uid, GAME_ID, id);
                if (window.PlatformHeader && PlatformHeader.showToast) PlatformHeader.showToast(NAMES[id] + ' ' + t('ach_' + id), 'success', 4500);
            }
        } catch (e) { console.warn('[Monedas] achievements not saved', e); }
    }

    function toHome() { renderHome(); show('mo-home'); }
    function onKey(e) {
        if ($('mo-play').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === 'Escape') { e.preventDefault(); $('mo-quit').click(); }
    }
    function paintStatic() {
        $('mo-quit').textContent = t('quit'); $('mo-lesson-back').textContent = t('quit');
        $('mo-hint').textContent = '💡 ' + t('hint'); $('mo-rule').textContent = '📖 ' + t('rule'); $('mo-finish').textContent = t('finish');
    }

    function init() {
        if (!DATA) { $('mo-sub').textContent = t('loadError'); return; }
        $('mo-quit').onclick = toHome;
        $('mo-lesson-back').onclick = () => { if (S.from === 'play') show('mo-play'); else toHome(); };
        $('mo-lesson-go').onclick = leaveLesson;
        $('mo-hint').onclick = hint;
        $('mo-rule').onclick = () => { S.lessonEx = S.lessonTopic === S.q.topic ? S.lessonEx : []; showLesson(S.q.topic, 'play'); };
        $('mo-finish').onclick = () => finish();
        $('mo-again').onclick = () => chooseTopic(S.topic);
        $('mo-home-btn').onclick = toHome;
        const j = J(); if (j && j.mountSoundToggle) j.mountSoundToggle($('mo-tools'));
        document.addEventListener('keydown', onKey);
        paintStatic(); loadProg(); renderHome(); show('mo-home');
        if (window.PlatformAuth && PlatformAuth.onAuthStateChanged) PlatformAuth.onAuthStateChanged(u => { S.user = u || null; loadProg(); if (!$('mo-home').hidden) renderHome(); });
        window.addEventListener('platformLanguageChanged', () => { paintStatic(); if (!$('mo-home').hidden) renderHome(); else if (S.q && !S.answered && !$('mo-play').hidden) renderQuestion(S.q); });
    }
    return { init, _S: S };
})();
