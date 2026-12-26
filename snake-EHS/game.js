/**
 * SnakeGame - the page of Snake: board drawing, input (keyboard, swipe, pad), the game loop, pause, per-profile progress and the platform report.
 * All rules live in engine.js (pure, seeded). This file only reads the engine state and sends it inputs.
 * Test hooks: ?seed=N fixes the seed of the first game (the next ones count up), ?manual=1 stops the clock so a test can call SnakeGame._step(n).
 */
const SnakeGame = (function () {
    'use strict';
    const E = window.SnakeEngine, DATA = window.SnakeData, I = window.SnakeI18n;
    const GAME_ID = 'snake';
    const S = { g: null, mode: 'classic', variant: 'levels', walls: true, band: 'b78', wordLang: null, user: null, prog: blank(), paused: false, ended: false, acc: 0, last: 0, dirty: true,
        seed: null, seedFixed: false, manual: false, bestNow: 0, shielded: false, cell: 24, size: 0, finished: null, answeredAt: 0 };
    const $ = id => document.getElementById(id);
    const uiLang = () => I.lang(((window.PlatformI18n && PlatformI18n.currentLanguage) || 'es').slice(0, 2));
    const t = (k, v) => I.t(uiLang(), k, v);
    const J = () => (typeof window !== 'undefined' && window.Juice) || null;
    function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
    const say = msg => { const n = $('sn-live'); n.textContent = ''; n.textContent = msg; };
    const modeKey = () => S.mode + ':' + S.variant;

    function blank() { return { mode: 'classic', variant: 'levels', walls: true, band: null, wordLang: null, best: {}, levels: {}, games: 0 }; }

    // ---- storage (per player, device-local) ----
    function owner() {
        const u = S.user; if (!u) return 'guest';
        let pid = null; try { pid = PlatformFirestore._pid(u.uid); } catch (e) { /* no profile */ }
        return u.uid + (pid ? '_' + pid : '');
    }
    const key = () => 'snake_prog_' + owner();
    function loadProg() {
        let p; try { p = JSON.parse(localStorage.getItem(key())); } catch (e) { p = null; }
        S.prog = Object.assign(blank(), p && typeof p === 'object' ? p : {});
        S.mode = E.MODES.includes(S.prog.mode) ? S.prog.mode : 'classic';
        S.variant = E.VARIANTS.includes(S.prog.variant) ? S.prog.variant : 'levels';
        S.walls = S.prog.walls !== false;
        const age = (window.AgeLevel && AgeLevel.get && AgeLevel.get()) || null;
        S.band = DATA.BANDS.includes(S.prog.band) ? S.prog.band : DATA.BANDS.includes(age) ? age : 'b78';
        S.wordLang = DATA.LANGS.includes(S.prog.wordLang) ? S.prog.wordLang : null;
    }
    function saveProg() {
        Object.assign(S.prog, { mode: S.mode, variant: S.variant, walls: S.walls, band: S.band, wordLang: S.wordLang });
        try { localStorage.setItem(key(), JSON.stringify(S.prog)); } catch (e) { /* storage full or blocked */ }
    }
    const bestOf = () => Number(S.prog.best[modeKey()]) || 0;

    // ---- a new game ----
    function nextSeed() {
        if (S.seedFixed) { const s = S.seed; S.seed = (S.seed + 1) >>> 0; return s; }
        return Math.floor(Math.random() * 4294967296);
    }
    function newGame() {
        S.g = E.create({ seed: nextSeed(), mode: S.mode, variant: S.variant, walls: S.walls, band: S.band, uiLang: uiLang(), wordLang: S.wordLang || undefined });
        $('sn-end').hidden = true; $('sn-pause').hidden = true; $('sn-endpts').hidden = true; S.finished = null;
        S.paused = false; S.ended = false; S.acc = 0; S.shielded = false; S.finished = null; S.bestNow = bestOf();
        resize(true);
        sync(); markDirty();
        say(t('liveStart', { m: t(S.mode === 'classic' ? 'boardClassic' : S.mode === 'calc' ? 'boardCalc' : 'boardWords'), l: asking() }));
    }
    function asking() {
        const g = S.g;
        if (g.mode === 'calc') return t('qCalcLive', { q: g.question.text });
        if (g.mode === 'words') return t('wordLive', { l: langName(g.word.clueLang), c: g.word.clue, m: g.word.spell.length, a: g.word.spell[0] });
        return g.variant === 'levels' ? t('liveLevel', { n: g.level, r: rocksText() }) : '';
    }
    const rocksText = () => (S.g.obstacles.length ? t('liveRocks', { n: S.g.obstacles.length }) : t('liveNoRocks'));
    function langName(code) { const names = I.list(uiLang(), 'langNames'); return names[DATA.LANGS.indexOf(code)] || code; }

    // ---- the loop ----
    function frame(ts) {
        requestAnimationFrame(frame);
        const g = S.g;
        if (!S.manual && g && g.status === 'playing' && !S.paused) {
            S.acc += Math.min(ts - (S.last || ts), 250);
            let ms = E.tickMs(g), guard = 0;
            while (S.acc >= ms && g.status === 'playing' && guard++ < 6) { S.acc -= ms; tick(); ms = E.tickMs(g); }
        }
        S.last = ts;
        if (S.dirty) { S.dirty = false; draw(); }
    }
    const markDirty = () => { S.dirty = true; };

    function tick() {
        const ev = E.step(S.g);
        if (ev.length) handle(ev);
        sync(); markDirty();
    }

    function handle(events) {
        const g = S.g, j = J(), board = $('sn-c');
        const lives = () => g.lives;
        events.forEach(e => {
            if (e.type === 'eat') { if (j && j.tick) j.tick(); }
            else if (e.type === 'right') { if (j) j.correct(board, { streak: g.streak }); say(t('liveRight', { n: g.score })); }
            else if (e.type === 'letter') { if (j && j.tick) j.tick(); say(t('liveLetter', { a: e.ch }) + '. ' + t('nextLetter', { a: g.word ? g.word.spell[g.word.pos] : '' })); }
            else if (e.type === 'word') { if (j) j.correct(board, { streak: g.words }); say(t('liveWord', { w: e.word })); }
            else if (e.type === 'wrong') { if (j) j.wrong(board); say(t(e.kind === 'num' ? 'liveWrong' : 'liveWrongLetter', { a: e.expected, n: lives() })); }
            else if (e.type === 'crash') { if (j) j.wrong(board); say(t('liveCrash', { n: lives() })); }
            else if (e.type === 'power') { say(t('livePower', { p: t('pow' + e.power[0].toUpperCase() + e.power.slice(1)) })); if (j && j.tick) j.tick(); }
            else if (e.type === 'shield') { S.shielded = true; say(t('liveShield')); }
            else if (e.type === 'level') { if (j) j.levelUp(board); say(t('liveLevel', { n: e.level, r: g.variant === 'levels' ? rocksText() : '' }) + (g.mode === 'calc' ? '. ' + t('qCalcLive', { q: g.question.text }) : '')); }
            else if (e.type === 'over' || e.type === 'won') finish();
        });
        if (g.status === 'playing' || g.status === 'ready') {
            if (events.some(e => e.type === 'right') && g.question) say(t('qCalcLive', { q: g.question.text }));
            if (events.some(e => e.type === 'word') && g.word) say(t('wordLive', { l: langName(g.word.clueLang), c: g.word.clue, m: g.word.spell.length, a: g.word.spell[0] }));
        }
    }

    // ---- end of a game: best, levels, the platform ----
    function finish() {
        if (S.ended) return;
        S.ended = true;
        const g = S.g, sum = E.summary(g);
        const prev = bestOf();
        const newBest = sum.score > prev;
        if (newBest) S.prog.best[modeKey()] = sum.score;
        if (S.variant === 'levels' && sum.level > (Number(S.prog.levels[S.mode]) || 0)) S.prog.levels[S.mode] = sum.level;
        S.prog.games = (Number(S.prog.games) || 0) + 1;
        saveProg();
        S.finished = { sum, newBest };
        renderEnd();
        report(sum);
    }
    function renderEnd() {
        const { sum, newBest } = S.finished;
        $('sn-end-t').textContent = sum.won ? t(sum.reason === 'full' ? 'wonFull' : 'won') : sum.reason === 'time' ? t('overTime') : t('over');
        const list = $('sn-endlist'); list.textContent = '';
        list.appendChild(el('li', '', t(newBest ? 'endBest' : 'endScore', { n: sum.score })));
        if (S.mode === 'classic') { list.appendChild(el('li', '', t('endApples', { n: sum.right }))); list.appendChild(el('li', '', t('endLength', { n: sum.length }))); }
        else list.appendChild(el('li', '', t(S.mode === 'calc' ? 'endRight' : 'endWords', { n: S.mode === 'calc' ? sum.right : sum.words })));
        if (S.variant === 'levels') list.appendChild(el('li', '', t('endLevel', { n: sum.level })));
        if (sum.bestStreak > 1) list.appendChild(el('li', '', t('endStreak', { n: sum.bestStreak })));
        $('sn-again').textContent = t('again'); $('sn-hub').textContent = t('hub');
        $('sn-end').hidden = false; $('sn-pause').hidden = true; $('sn-ready').textContent = '';
        say($('sn-end-t').textContent + '. ' + t('endScore', { n: sum.score }));
        const hb = $('sn-end-t'); try { hb.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }
    async function report(sum) {
        if (!S.user || typeof PlatformFirestore === 'undefined' || sum.right < 1) return;
        const result = { correctAnswers: sum.right, totalQuestions: Math.max(sum.attempts, sum.right), totalAttempts: Math.max(sum.attempts, sum.right), bestStreak: sum.bestStreak,
            elapsedSeconds: sum.seconds, level: sum.level, operation: S.mode, score: sum.score, snakeLength: sum.length };
        try {
            await PlatformFirestore.updateGameStats(S.user.uid, GAME_ID, result);
            if (result.points != null) { const p = $('sn-endpts'); p.textContent = t('endPoints', { p: result.points, x: result.xp }); p.hidden = false; }
        } catch (e) { console.warn('[Snake] stats not saved', e); return; }
        achieve(sum);
    }
    const ACH = { sn2_first: '\ud83d\udc0d', sn2_apples: '\ud83c\udf4e', sn2_calc: '\ud83e\uddee', sn2_words: '\ud83d\udd24', sn2_level: '\ud83e\udea8', sn2_shield: '\ud83d\udee1' };
    async function achieve(sum) {
        if (!PlatformFirestore.unlockAchievement || !PlatformFirestore.getAchievements) return;
        const got = ['sn2_first'];
        if (sum.mode === 'classic' && sum.right >= 20) got.push('sn2_apples');
        if (sum.mode === 'calc' && sum.right >= 10) got.push('sn2_calc');
        if (sum.mode === 'words' && sum.words >= 3) got.push('sn2_words');
        if (sum.mode === 'classic' && sum.variant === 'levels' && sum.level >= 5) got.push('sn2_level');
        if (S.shielded) got.push('sn2_shield');
        try {
            const have = (await PlatformFirestore.getAchievements(S.user.uid, GAME_ID)).unlockedAchievements || [];
            for (const id of got.filter(i => !have.includes(i))) {
                await PlatformFirestore.unlockAchievement(S.user.uid, GAME_ID, id);
                if (window.PlatformHeader && PlatformHeader.showToast) PlatformHeader.showToast(ACH[id] + ' ' + t('ach_' + id), 'success', 4500);
            }
        } catch (e) { console.warn('[Snake] achievements not saved', e); }
    }

    // ---- input ----
    function press(dir) {
        const g = S.g;
        if (!g || S.paused || S.ended || !$('sn-end').hidden) return;
        const was = g.status;
        if (E.turn(g, dir) && was === 'ready') { $('sn-ready').textContent = ''; sync(); }
        markDirty();
    }
    function togglePause(force) {
        const g = S.g;
        if (!g || S.ended) return;
        const want = force == null ? !S.paused : force;
        if (want === S.paused) return;
        if (want && g.status !== 'playing') return;
        S.paused = want; S.acc = 0;
        $('sn-pause').hidden = !want;
        if (want) { try { $('sn-pause-t').focus({ preventScroll: true }); } catch (e) { /* ignore */ } } else { try { $('sn-resume').blur(); } catch (e) { /* ignore */ } }
        say(t(want ? 'livePaused' : 'liveResumed'));
        sync(); markDirty();
    }
    const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', W: 'up', s: 'down', S: 'down', a: 'left', A: 'left', d: 'right', D: 'right' };
    function onKey(e) {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const tag = e.target && e.target.tagName, k = e.key;
        if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA') return;
        if (k === 'p' || k === 'P' || k === 'Escape') { if (!S.ended) { e.preventDefault(); togglePause(); } return; }
        if (S.ended) { if (k === 'Enter' && tag !== 'BUTTON' && tag !== 'A') { e.preventDefault(); newGame(); } return; }
        if (KEYS[k]) { e.preventDefault(); press(KEYS[k]); }
    }
    function bindBoard() {
        const box = $('sn-box');
        let sx = 0, sy = 0, id = null, moved = false;
        box.addEventListener('pointerdown', e => {
            if (e.target.closest('.sn-ov')) return;
            id = e.pointerId; sx = e.clientX; sy = e.clientY; moved = false;
            try { box.setPointerCapture(id); } catch (err) { /* ignore */ }
        });
        box.addEventListener('pointermove', e => {
            if (e.pointerId !== id) return;
            const dx = e.clientX - sx, dy = e.clientY - sy;
            if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
            moved = true; sx = e.clientX; sy = e.clientY;
            press(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
        });
        const up = e => {
            if (e.pointerId !== id) return;
            id = null;
            if (!moved && e.type === 'pointerup' && S.g && S.g.status === 'ready' && !S.paused && !S.ended) { E.start(S.g); $('sn-ready').textContent = ''; sync(); markDirty(); }
        };
        box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
        document.querySelectorAll('.sn-key[data-dir]').forEach(b => {
            const go = e => { e.preventDefault(); press(b.dataset.dir); };
            b.addEventListener('pointerdown', go);
            b.addEventListener('click', e => { if (e.detail === 0) go(e); }); // keyboard activation; touch and mouse use pointerdown
        });
    }

    // ---- the UI around the board ----
    function chips(box, items, current, onPick, cls) {
        box.textContent = '';
        items.forEach(([id, label]) => {
            const b = el('button', 'sn-chip' + (cls ? ' ' + cls : ''), label);
            b.type = 'button'; b.setAttribute('aria-pressed', String(id === current));
            b.dataset.value = id; b.onclick = () => onPick(id);
            box.appendChild(b);
        });
    }
    function renderBar() {
        $('sn-h1').textContent = t('title'); document.title = t('pageTitle'); document.documentElement.lang = uiLang();
        $('sn-modes').setAttribute('aria-label', t('modeLabel')); $('sn-variants').setAttribute('aria-label', t('variantLabel'));
        chips($('sn-modes'), [['classic', t('modeClassic')], ['calc', t('modeCalc')], ['words', t('modeWords')]], S.mode, setMode);
        chips($('sn-variants'), [['levels', t('varLevels')], ['endless', t('varEndless')], ['timed', t('varTimed')]], S.variant, setVariant, 'small');
        $('sn-l-score').textContent = t('score'); $('sn-l-best').textContent = t('best'); $('sn-l-lives').textContent = t('lives');
        $('sn-settings-s').textContent = t('settings'); $('sn-help-s').textContent = t('moreHelp');
        $('sn-walls-l').textContent = t('walls'); $('sn-band-l').textContent = t('bandLabel'); $('sn-wl-l').textContent = t('wordLangLabel'); $('sn-wl-note').textContent = t('wordsNote');
        fillSelect('sn-walls', [['on', t('wallsOn')], ['off', t('wallsOff')]], S.walls ? 'on' : 'off');
        const names = I.list(uiLang(), 'bandNames');
        fillSelect('sn-band', DATA.BANDS.map((b, i) => [b, names[i]]), S.band);
        fillSelect('sn-wl', [['auto', '\u2605 ' + t('wordLangLabel')]].concat(DATA.LANGS.map((l, i) => [l, I.list(uiLang(), 'langNames')[i]])), S.wordLang || 'auto');
        $('sn-set-band').hidden = S.mode !== 'calc'; $('sn-set-wl').hidden = S.mode !== 'words';
        $('sn-help-p').textContent = t('help'); $('sn-keys').textContent = t('keys'); $('sn-saved').textContent = t('saved');
        $('sn-pad').setAttribute('aria-label', t('dpad'));
        ['up', 'down', 'left', 'right'].forEach(d => { $('sn-' + d).setAttribute('aria-label', t(d)); });
        $('sn-pausebtn').textContent = t('pause');
        $('sn-pause-t').textContent = t('paused'); $('sn-pause-p').textContent = t('pausedHint'); $('sn-resume').textContent = t('resume');
        legend();
    }
    function fillSelect(id, opts, value) {
        const s = $(id); s.textContent = '';
        opts.forEach(([v, label]) => { const o = el('option', '', label); o.value = v; if (v === value) o.selected = true; s.appendChild(o); });
    }
    function legend() {
        const ul = $('sn-legend'); ul.textContent = '';
        E.POWERS.forEach(p => {
            const li = el('li'), c = document.createElement('canvas'); c.width = 64; c.height = 64; c.setAttribute('aria-hidden', 'true');
            const cx = c.getContext('2d'), pal = palette();
            cx.fillStyle = pal.board; cx.fillRect(0, 0, 64, 64);
            drawPower(cx, p, 32, 32, 22, pal, false);
            const name = t('pow' + p[0].toUpperCase() + p.slice(1));
            li.append(c, el('span', '', name + ': ' + t('pow' + p[0].toUpperCase() + p.slice(1) + 'D')));
            ul.appendChild(li);
        });
    }
    function setMode(m) { if (m === S.mode) return; S.mode = m; saveProg(); renderBar(); newGame(); }
    function setVariant(v) { if (v === S.variant) return; S.variant = v; saveProg(); renderBar(); newGame(); }

    /** Everything the page shows that depends on the game state. */
    function sync() {
        const g = S.g; if (!g) return;
        $('sn-score').textContent = g.score;
        S.bestNow = Math.max(bestOf(), g.score);
        $('sn-best').textContent = S.bestNow;
        $('sn-lives').textContent = '\u2665 ' + g.lives;
        $('sn-lives').setAttribute('aria-label', t('livesText', { n: g.lives }));
        const left = E.timeLeft(g);
        $('sn-l-level').textContent = left == null ? t('level') : t('time');
        $('sn-level').textContent = left == null ? String(g.level) : Math.ceil(left / 1000) + ' s';
        renderAsk();
        const fx = $('sn-effects'); fx.textContent = '';
        [['slow', 'powSlow'], ['bonus', 'powBonus'], ['shield', 'powShield']].forEach(([k, name]) => { if (g.effects[k] > 0) fx.appendChild(el('span', 'sn-effect', '\u2605 ' + t(name))); });
        const ready = $('sn-ready');
        if (g.status === 'ready' && !S.paused && !S.ended) ready.textContent = t(g.ticks === 0 ? 'readyHint' : 'readyAgain'); else ready.textContent = '';
        const hint = t(g.mode === 'classic' ? 'boardClassic' : g.mode === 'calc' ? 'boardCalc' : 'boardWords');
        $('sn-c').setAttribute('aria-label', t('boardLabel', { m: hint }) + ' ' + t('score') + ': ' + g.score + '. ' + t('livesText', { n: g.lives }) + '.');
        const pb = $('sn-pausebtn'); pb.textContent = S.paused ? t('resume') : t('pause'); pb.onclick = () => togglePause();
        $('sn-resume').onclick = () => togglePause(false);
    }
    let askSig = '';
    function renderAsk() {
        const g = S.g, box = $('sn-ask');
        const sig = g.mode + '|' + (g.question ? g.question.text : '') + '|' + (g.word ? g.word.shown + g.word.pos : '') + '|' + uiLang() + g.level + g.variant;
        if (sig === askSig) return;
        askSig = sig; box.textContent = '';
        if (g.mode === 'calc') {
            box.append(el('span', 'sn-ask-big', g.question.text + ' = ?'), el('span', 'sn-ask-small', t('boardCalc')));
        } else if (g.mode === 'words') {
            box.append(el('span', 'sn-ask-small', t('clue', { l: langName(g.word.clueLang) })), el('span', 'sn-ask-big', g.word.clue));
            const row = el('div', 'sn-letters'); row.setAttribute('aria-hidden', 'true');
            g.word.spell.split('').forEach((ch, i) => row.appendChild(el('span', 'sn-letter' + (i < g.word.pos ? ' done' : i === g.word.pos ? ' next' : ''), i < g.word.pos ? ch : '_')));
            box.appendChild(row);
        } else {
            box.append(el('span', 'sn-ask-big', t('boardClassic')), el('span', 'sn-ask-small', g.variant === 'levels' ? t('levelText', { n: g.level }) + ' \u00b7 ' + rocksText() : t(g.variant === 'timed' ? 'varTimed' : 'varEndless')));
        }
    }

    // ---- drawing ----
    function palette() {
        const root = document.documentElement;
        const hc = root.getAttribute('data-high-contrast') === 'true', dark = root.getAttribute('data-theme') === 'dark' || hc;
        if (hc) return { board: '#000000', grid: 'rgba(255,255,255,.18)', snake: '#ffffff', head: '#ffd700', ink: '#000000', rock: '#ffffff', apple: '#ff4d4d', leaf: '#00e676', item: '#1a1a1a', itemInk: '#ffffff', edge: '#ffffff', pow: '#ffd700', dark: true };
        if (dark) return { board: '#0f1f17', grid: 'rgba(255,255,255,.07)', snake: '#4ade80', head: '#bbf7d0', ink: '#052e16', rock: '#94a3b8', apple: '#f87171', leaf: '#4ade80', item: '#1e293b', itemInk: '#f8fafc', edge: '#e2e8f0', pow: '#fbbf24', dark: true };
        return { board: '#eef7ee', grid: 'rgba(22,101,52,.10)', snake: '#15803d', head: '#166534', ink: '#ffffff', rock: '#475569', apple: '#dc2626', leaf: '#15803d', item: '#ffffff', itemInk: '#0f172a', edge: '#0f172a', pow: '#b45309', dark: false };
    }
    function resize(force) {
        const c = $('sn-c'), box = $('sn-box'), g = S.g; if (!g) return;
        const w = Math.max(160, Math.round(box.clientWidth)), dpr = Math.min(3, window.devicePixelRatio || 1), px = Math.round(w * dpr);
        if (!force && px === S.size) return;
        S.size = px; c.width = px; c.height = px;
        S.cell = w / g.cols; S.dpr = dpr; markDirty();
    }
    function draw() {
        const g = S.g; if (!g) return;
        const c = $('sn-c'), ctx = c.getContext('2d'), pal = palette(), cs = S.cell, dpr = S.dpr || 1;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const W = g.cols * cs;
        ctx.fillStyle = pal.board; ctx.fillRect(0, 0, W, W);
        ctx.strokeStyle = pal.grid; ctx.lineWidth = 1; ctx.beginPath();
        for (let i = 1; i < g.cols; i++) { ctx.moveTo(i * cs, 0); ctx.lineTo(i * cs, W); ctx.moveTo(0, i * cs); ctx.lineTo(W, i * cs); }
        ctx.stroke();
        if (!g.walls) { ctx.setLineDash([6, 6]); ctx.strokeStyle = pal.edge; ctx.lineWidth = 2; ctx.strokeRect(1, 1, W - 2, W - 2); ctx.setLineDash([]); }
        g.obstacles.forEach(o => drawRock(ctx, o.x * cs, o.y * cs, cs, pal));
        g.items.forEach(i => drawItem(ctx, i, cs, pal));
        drawSnake(ctx, g, cs, pal);
    }
    function rr(ctx, x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }
    function drawRock(ctx, x, y, cs, pal) {
        ctx.fillStyle = pal.rock; rr(ctx, x + cs * .08, y + cs * .08, cs * .84, cs * .84, cs * .18); ctx.fill();
        ctx.strokeStyle = pal.board; ctx.lineWidth = Math.max(2, cs * .09); ctx.beginPath();
        ctx.moveTo(x + cs * .28, y + cs * .28); ctx.lineTo(x + cs * .72, y + cs * .72); ctx.moveTo(x + cs * .72, y + cs * .28); ctx.lineTo(x + cs * .28, y + cs * .72); ctx.stroke();
    }
    function drawItem(ctx, it, cs, pal) {
        const cx = it.x * cs + cs / 2, cy = it.y * cs + cs / 2, r = cs * .42;
        if (it.kind === 'apple') { drawApple(ctx, cx, cy, r, pal); return; }
        if (it.kind === 'power') { drawPower(ctx, it.power, cx, cy, r, pal, it.ttl < 16); return; }
        const text = it.label, big = it.kind === 'letter';
        ctx.fillStyle = pal.item; ctx.strokeStyle = pal.edge; ctx.lineWidth = Math.max(2, cs * .07);
        if (big) rr(ctx, cx - r, cy - r, r * 2, r * 2, r * .35); else { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); }
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = pal.itemInk; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const size = text.length <= 1 ? cs * .62 : text.length === 2 ? cs * .5 : text.length === 3 ? cs * .4 : cs * .32;
        ctx.font = `800 ${Math.round(size)}px system-ui, sans-serif`; ctx.fillText(text, cx, cy + cs * .02, cs * .9);
    }
    function drawApple(ctx, cx, cy, r, pal) {
        ctx.fillStyle = pal.apple; ctx.beginPath(); ctx.arc(cx, cy + r * .08, r * .9, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = pal.edge; ctx.lineWidth = Math.max(1.5, r * .12); ctx.stroke();
        ctx.fillStyle = pal.leaf; ctx.beginPath(); ctx.ellipse(cx + r * .35, cy - r * .85, r * .38, r * .2, -0.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = pal.edge; ctx.lineWidth = Math.max(1.5, r * .12); ctx.beginPath(); ctx.moveTo(cx, cy - r * .7); ctx.lineTo(cx - r * .05, cy - r * 1.05); ctx.stroke();
    }
    /** Four power-ups, four different shapes (never colour alone): clock (slow), star (double), down triangle (shrink), shield. */
    function drawPower(ctx, kind, cx, cy, r, pal, fading) {
        ctx.save();
        ctx.fillStyle = pal.item; ctx.strokeStyle = pal.pow; ctx.lineWidth = Math.max(2, r * .16); if (fading) ctx.setLineDash([r * .3, r * .3]);
        ctx.beginPath();
        if (kind === 'slow') ctx.arc(cx, cy, r, 0, Math.PI * 2);
        else if (kind === 'bonus') { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * .5 : r * 1.05; ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad); } ctx.closePath(); }
        else if (kind === 'shrink') { ctx.moveTo(cx - r, cy - r * .8); ctx.lineTo(cx + r, cy - r * .8); ctx.lineTo(cx, cy + r); ctx.closePath(); }
        else { ctx.moveTo(cx - r * .85, cy - r * .85); ctx.lineTo(cx + r * .85, cy - r * .85); ctx.lineTo(cx + r * .85, cy + r * .1); ctx.quadraticCurveTo(cx + r * .8, cy + r * .75, cx, cy + r); ctx.quadraticCurveTo(cx - r * .8, cy + r * .75, cx - r * .85, cy + r * .1); ctx.closePath(); }
        ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = pal.itemInk; ctx.fillStyle = pal.itemInk; ctx.lineWidth = Math.max(1.5, r * .14); ctx.lineCap = 'round';
        ctx.beginPath();
        if (kind === 'slow') { ctx.moveTo(cx, cy - r * .55); ctx.lineTo(cx, cy); ctx.lineTo(cx + r * .4, cy + r * .2); ctx.stroke(); }
        else if (kind === 'bonus') { ctx.font = `800 ${Math.round(r * .8)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('2x', cx, cy + r * .05); }
        else if (kind === 'shrink') { ctx.moveTo(cx - r * .4, cy - r * .35); ctx.lineTo(cx + r * .4, cy - r * .35); ctx.stroke(); }
        else { ctx.moveTo(cx - r * .35, cy - r * .1); ctx.lineTo(cx - r * .05, cy + r * .25); ctx.lineTo(cx + r * .4, cy - r * .35); ctx.stroke(); }
        ctx.restore();
    }
    function drawSnake(ctx, g, cs, pal) {
        const n = g.snake.length;
        for (let i = n - 1; i >= 1; i--) {
            const s = g.snake[i], taper = 1 - Math.min(.28, (i / n) * .3), sz = cs * .86 * taper, x = s.x * cs + (cs - sz) / 2, y = s.y * cs + (cs - sz) / 2;
            ctx.fillStyle = pal.snake; rr(ctx, x, y, sz, sz, sz * .3); ctx.fill();
            if (i % 2 === 0) { ctx.fillStyle = pal.ink; ctx.globalAlpha = .55; ctx.beginPath(); ctx.arc(s.x * cs + cs / 2, s.y * cs + cs / 2, cs * .12, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
        }
        const h = g.snake[0], cx = h.x * cs + cs / 2, cy = h.y * cs + cs / 2, r = cs * .5;
        ctx.fillStyle = pal.head; ctx.strokeStyle = pal.edge; ctx.lineWidth = Math.max(2, cs * .08);
        ctx.beginPath(); ctx.arc(cx, cy, r * .92, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        const d = E.DIRS[g.dir], px = -d.y, py = d.x;
        ctx.fillStyle = pal.dark ? '#052e16' : '#ffffff';
        [-1, 1].forEach(sgn => { ctx.beginPath(); ctx.arc(cx + d.x * r * .3 + px * sgn * r * .38, cy + d.y * r * .3 + py * sgn * r * .38, r * .2, 0, Math.PI * 2); ctx.fill(); });
        ctx.fillStyle = pal.dark ? '#bbf7d0' : '#052e16';
        [-1, 1].forEach(sgn => { ctx.beginPath(); ctx.arc(cx + d.x * r * .38 + px * sgn * r * .38, cy + d.y * r * .38 + py * sgn * r * .38, r * .09, 0, Math.PI * 2); ctx.fill(); });
        // a nose triangle shows the heading even without colour
        ctx.fillStyle = pal.edge; ctx.beginPath();
        ctx.moveTo(cx + d.x * r * 1.0, cy + d.y * r * 1.0); ctx.lineTo(cx + d.x * r * .62 + px * r * .22, cy + d.y * r * .62 + py * r * .22); ctx.lineTo(cx + d.x * r * .62 - px * r * .22, cy + d.y * r * .62 - py * r * .22); ctx.fill();
        if (g.effects.shield > 0) { ctx.strokeStyle = pal.pow; ctx.lineWidth = Math.max(2, cs * .1); ctx.setLineDash([cs * .18, cs * .12]); ctx.beginPath(); ctx.arc(cx, cy, r * 1.12, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); }
    }

    // ---- start ----
    function init() {
        const q = new URLSearchParams(location.search), sd = q.get('seed');
        if (sd !== null && /^\d+$/.test(sd)) { S.seed = Number(sd) >>> 0; S.seedFixed = true; }
        S.manual = q.get('manual') === '1';
        loadProg();
        $('sn-again').onclick = () => newGame();
        $('sn-walls').onchange = e => { S.walls = e.target.value === 'on'; saveProg(); newGame(); };
        $('sn-band').onchange = e => { S.band = e.target.value; saveProg(); newGame(); };
        $('sn-wl').onchange = e => { S.wordLang = e.target.value === 'auto' ? null : e.target.value; saveProg(); newGame(); };
        const jj = J(); if (jj && jj.mountSoundToggle) jj.mountSoundToggle($('sn-tools'));
        document.addEventListener('keydown', onKey);
        document.addEventListener('visibilitychange', () => { if (document.hidden) togglePause(true); });
        bindBoard();
        if (window.ResizeObserver) new ResizeObserver(() => resize(false)).observe($('sn-box'));
        window.addEventListener('resize', () => resize(false));
        if (window.MutationObserver) new MutationObserver(() => { legend(); markDirty(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-high-contrast'] });
        renderBar(); newGame();
        requestAnimationFrame(frame);
        if (window.PlatformAuth && PlatformAuth.onAuthStateChanged) PlatformAuth.onAuthStateChanged(u => {
            const was = owner(); S.user = u || null;
            if (owner() === was) return;
            loadProg(); renderBar(); newGame();
        });
        window.addEventListener('platformLanguageChanged', () => { askSig = ''; renderBar(); if (S.mode === 'words' && !S.ended) newGame(); else { sync(); if (S.finished) renderEnd(); markDirty(); } });
    }
    return {
        init, _S: S,
        _step(n) { for (let i = 0; i < (n || 1) && S.g.status === 'playing'; i++) tick(); },
        _render() { sync(); markDirty(); draw(); },
        _new: newGame,
    };
})();
if (typeof window !== 'undefined') window.SnakeGame = SnakeGame;
