/**
 * Arkanoid: the page opens playable at once in the last mode (Clasico, Multiplos, Cuenta, 60 segundos). A compact bar changes mode, age and level.
 * engine.js holds the rules (pure, seeded); this file draws the board on a canvas, reads the controls and keeps progress.
 * Controls: drag on the board (touch: relative, the thumb never covers the paddle; mouse: the paddle follows the pointer), arrows or A and D,
 * optional on-screen buttons, tap / click / Space / Enter to launch (or release or fire), P or Esc to pause. The tab hiding pauses the run.
 * Progress is stored per player on this device (best score per mode, highest classic level, age, mode); stats go to the platform
 * (updateGameStats, numeric fields only) when somebody is signed in. Test hooks: ?seed=123, ?mode=sum, ArkanoidGame._S (state with the engine game in `g`).
 */
const ArkanoidGame = (() => {
    'use strict';
    const E = (typeof ArkanoidEngine !== 'undefined') ? ArkanoidEngine : require('./engine.js');
    const I = (typeof ArkanoidI18n !== 'undefined') ? ArkanoidI18n : require('./i18n.js');
    const GAME_ID = 'arkanoid';
    const W = E.W, H = E.H;
    const $ = id => document.getElementById(id);
    const J = () => (typeof window !== 'undefined' && window.Juice) || null;
    const uiLang = () => ((window.PlatformI18n && PlatformI18n.currentLanguage) || 'es').slice(0, 2);
    const t = (k, v) => I.t(uiLang(), k, v);
    const reduced = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const seedFromUrl = () => { const v = new URLSearchParams(location.search).get('seed'); return v !== null && /^\d+$/.test(v) ? Number(v) : null; };
    const modeFromUrl = () => { const v = new URLSearchParams(location.search).get('mode'); return E.MODES.includes(v) ? v : null; };
    const COLORS = ['#ef4444', '#f59e0b', '#facc15', '#22c55e', '#38bdf8', '#a78bfa', '#f472b6', '#fb923c'];
    const CAP = { wide: ['W', '#38bdf8'], multi: ['M', '#a78bfa'], slow: ['S', '#22c55e'], catch: ['C', '#facc15'], laser: ['L', '#ef4444'], life: ['+', '#f472b6'] };

    const S = {
        mode: 'classic', band: 'b78', user: null, prog: null, g: null, run: 0, startLevel: 1, particles: [], floats: [], flash: null, flashUntil: 0,
        touch: null, last: 0, scale: 1, cssW: 0, ctx: null, autoPaused: false, saved: false, prevBest: 0, hudKey: '', targetKey: '', buttonsOn: false, raf: 0
    };

    // ---- storage (per player, device-local) ----
    function owner() {
        const u = S.user; if (!u) return 'guest';
        let pid = null; try { pid = PlatformFirestore._pid(u.uid); } catch (e) { /* no profile */ }
        return u.uid + (pid ? '_' + pid : '');
    }
    const key = () => 'arkanoid_prog_' + owner();
    const blank = () => ({ mode: 'classic', best: {}, maxLevel: 1, band: null, buttons: false });
    function loadProg() {
        let p; try { p = JSON.parse(localStorage.getItem(key())); } catch (e) { p = null; }
        S.prog = Object.assign(blank(), p && typeof p === 'object' ? p : {});
        if (!S.prog.best || typeof S.prog.best !== 'object') S.prog.best = {};
        S.mode = E.MODES.includes(S.prog.mode) ? S.prog.mode : 'classic';
        S.band = E.BANDS.includes(S.prog.band) ? S.prog.band : ((window.AgeLevel && AgeLevel.get && AgeLevel.get()) || 'b78');
        if (!E.BANDS.includes(S.band)) S.band = 'b78';
        S.buttonsOn = !!S.prog.buttons;
        const m = modeFromUrl(); if (m) S.mode = m;
    }
    function saveProg() { try { localStorage.setItem(key(), JSON.stringify(S.prog)); } catch (e) { /* storage blocked: play on */ } }
    const bestOf = mode => Number(S.prog.best[mode]) || 0;
    function noteBest() {
        const g = S.g; if (!g) return;
        if (g.score > bestOf(S.mode)) { S.prog.best[S.mode] = g.score; }
        const reached = g.phase === 'levelclear' ? g.level + 1 : g.level;
        if (S.mode === 'classic' && reached > S.prog.maxLevel) { S.prog.maxLevel = reached; renderLevelSelect(); }
        saveProg();
    }

    // ---- small helpers ----
    function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
    const say = msg => { const n = $('ak-live'); n.textContent = ''; n.textContent = msg; };
    function modeHow() { return t('how_' + S.mode); }

    // ---- bar ----
    function renderModes() {
        const box = $('ak-modes'); box.textContent = '';
        box.setAttribute('aria-label', t('modesLabel'));
        for (const m of E.MODES) {
            const b = el('button', 'ak-chip', t('mode_' + m)); b.type = 'button'; b.dataset.value = m;
            b.setAttribute('aria-pressed', String(m === S.mode));
            b.onclick = () => { if (S.mode === m) return; noteBest(); S.mode = m; S.prog.mode = m; saveProg(); S.startLevel = 1; renderBar(); newGame(); const nb = box.querySelector('[data-value="' + m + '"]'); if (nb) nb.focus(); };
            box.appendChild(b);
        }
    }
    function renderAgeSelect() {
        const sel = $('ak-age'); sel.textContent = '';
        I.bandNames(uiLang()).forEach((name, i) => { const o = el('option', '', name); o.value = E.BANDS[i]; sel.appendChild(o); });
        sel.value = S.band;
    }
    function renderLevelSelect() {
        const sel = $('ak-level'); if (!sel) return;
        const max = Math.min(60, Math.max(1, S.prog ? S.prog.maxLevel : 1));
        sel.textContent = '';
        for (let n = 1; n <= max; n++) { const o = el('option', '', String(n)); o.value = String(n); sel.appendChild(o); }
        sel.value = String(Math.min(S.startLevel, max));
        $('ak-level-box').hidden = S.mode !== 'classic';
    }
    function renderBar() {
        renderModes(); renderAgeSelect(); renderLevelSelect();
        $('ak-btns').setAttribute('aria-pressed', String(S.buttonsOn));
        $('ak-pad').hidden = !S.buttonsOn;
        $('ak-how-mode').textContent = modeHow();
        fit();
    }
    function paintStatic() {
        document.title = 'Arkanoid | Games Hub';
        $('ak-age-l').textContent = t('ageLabel'); $('ak-level-l').textContent = t('levelLabel');
        $('ak-l-score').textContent = t('score'); $('ak-l-best').textContent = t('best'); $('ak-l-lives').textContent = t('lives'); $('ak-l-time').textContent = t('time');
        $('ak-l-level').textContent = '';
        $('ak-pause').textContent = t('pause'); $('ak-btns').textContent = t('buttons');
        $('ak-pad-l').textContent = '\u25c0'; $('ak-pad-l').setAttribute('aria-label', t('left'));
        $('ak-pad-r').textContent = '\u25b6'; $('ak-pad-r').setAttribute('aria-label', t('right'));
        $('ak-more-s').textContent = t('how'); $('ak-how-controls').textContent = t('howControls'); $('ak-saved').textContent = t('saved');
        $('ak-canvas').setAttribute('aria-label', t('boardLabel'));
        const eu = uiLang() === 'eu'; $('ak-basque').hidden = !eu; $('ak-basque').textContent = eu ? t('noteEu') : '';
        $('ak-target-l').textContent = t('targetLabel');
        S.hudKey = ''; S.targetKey = '';
    }

    // ---- a new game ----
    function newGame() {
        S.run++;
        const url = seedFromUrl();
        const seed = url !== null ? url + (S.run - 1) * 1000 : Math.floor(Math.random() * 4294967295);
        const lvl = S.mode === 'classic' ? S.startLevel : 1;
        S.g = E.createGame({ mode: S.mode, band: S.band, seed, level: lvl, comma: uiLang() !== 'en' });
        S.particles = []; S.floats = []; S.flash = null; S.saved = false; S.autoPaused = false; S.hudKey = ''; S.targetKey = '';
        S.prevBest = bestOf(S.mode);
        hideOverlay();
        $('ak-how-mode').textContent = modeHow();
        S.g.drain();
        announceTarget(true);
        hud();
    }

    // ---- HUD and target ----
    function hearts(n) { return n === Infinity ? '' : '\u2665'.repeat(Math.max(0, Math.min(n, 6))) + (n > 6 ? '+' : ''); }
    function hud() {
        const g = S.g; if (!g) return;
        const tl = Math.ceil(g.timeLeft);
        const lvTxt = S.mode === 'multiples' ? t('round', { n: g.level }) : t('level', { n: g.level });
        const k = [g.score, bestOf(S.mode), g.lives, tl, lvTxt, g.combo, Object.keys(g.timers).map(k => Math.ceil(g.timers[k])).join(',')].join('|');
        if (k === S.hudKey) return;
        S.hudKey = k;
        $('ak-score').textContent = String(g.score);
        $('ak-best').textContent = String(Math.max(bestOf(S.mode), g.score));
        const live = g.lives === Infinity;
        $('ak-st-lives').hidden = live; $('ak-st-time').hidden = S.mode !== 'challenge';
        const lv = $('ak-lives'); lv.textContent = live ? '' : hearts(g.lives) + ' ' + g.lives; lv.setAttribute('aria-label', live ? '' : t('livesLabel', { n: g.lives }));
        $('ak-time').textContent = String(tl);
        $('ak-level-v').textContent = lvTxt + (g.combo >= 4 ? ' \u00b7 ' + t('combo', { n: 1 + Math.min(3, Math.floor(g.combo / 4)) }) : '');
        // capsule timers as text chips next to the controls
        const chips = $('ak-chips'); chips.textContent = '';
        for (const kind of ['wide', 'slow', 'catch', 'laser']) if (g.timers[kind] > 0) chips.appendChild(el('span', 'ak-chip-t', CAP[kind][0] + ' ' + t('capsule_' + kind) + ' ' + Math.ceil(g.timers[kind]) + 's'));
        chips.hidden = !chips.childNodes.length;
    }
    function targetText() {
        const g = S.g;
        if (S.mode === 'multiples' && g.rule) return I.rule(uiLang(), g.rule);
        if (S.mode === 'sum' && g.question) return t('sumShow', { t: I.sumText(uiLang(), g.question) });
        return '';
    }
    function renderTarget() {
        const box = $('ak-target');
        const show = S.mode === 'multiples' || S.mode === 'sum';
        box.hidden = !show; if (!show) return;
        const txt = targetText();
        const flash = S.flash && performance.now() < S.flashUntil ? S.flash : '';
        const k = txt + '|' + flash; if (k === S.targetKey) return; S.targetKey = k;
        $('ak-target-l').textContent = S.mode === 'sum' ? t('sumLabel') : t('targetLabel');
        $('ak-target-v').textContent = txt; $('ak-flash').textContent = flash;
    }
    function announceTarget(first) {
        const g = S.g; if (!g) return;
        if (S.mode === 'multiples') say(t('ruleLive', { r: targetText() }) + ' ' + t('launchLive'));
        else if (S.mode === 'sum') say(t('sumLive', { t: I.sumText(uiLang(), g.question) }) + (first ? ' ' + t('launchLive') : ''));
        else if (first) say(t('launchLive'));
        renderTarget();
    }

    // ---- overlay ----
    let overlayKind = null;
    function showOverlay(kind, o) {
        overlayKind = kind;
        $('ak-ov-title').textContent = o.title; $('ak-ov-text').textContent = o.text || ''; $('ak-ov-extra').textContent = o.extra || '';
        $('ak-ov-go').textContent = o.button;
        $('ak-overlay').hidden = false;
        $('ak-ov-go').focus({ preventScroll: true });
    }
    function hideOverlay() {
        const was = overlayKind; overlayKind = null; $('ak-overlay').hidden = true;
        if (was) { try { $('ak-wrap').focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    }
    function pauseGame(auto) {
        const g = S.g; if (!g || g.over || g.paused || g.phase === 'levelclear') return;
        g.pause(); S.autoPaused = !!auto;
        showOverlay('pause', { title: t('paused'), text: auto ? t('pausedAuto') : '', button: t('resume') });
        $('ak-pause').textContent = t('resume');
    }
    function resumeGame() {
        const g = S.g; if (!g || !g.paused) return;
        g.resume(); S.last = 0; hideOverlay(); $('ak-pause').textContent = t('pause');
    }
    function togglePause() { if (!S.g) return; if (S.g.paused) resumeGame(); else pauseGame(false); }
    function overlayGo() {
        if (overlayKind === 'pause') resumeGame();
        else if (overlayKind === 'clear') { S.g.advance(); hideOverlay(); announceTarget(false); S.targetKey = ''; }
        else if (overlayKind === 'over') newGame();
    }

    // ---- events from the engine ----
    function onEvents() {
        const g = S.g, j = J();
        for (const e of g.drain()) {
            switch (e.t) {
                case 'wall': if (j && !reduced()) j.tick(); break;
                case 'paddle': if (j) j.sfx('pop'); break;
                case 'dent': case 'steel': if (j) j.tick(); break;
                case 'brick':
                    if (j) j.sfx('pop');
                    burst(e.x, e.y, e.maxHp);
                    break;
                case 'good':
                    if (j) j.sfx(e.streak >= 3 ? 'combo' : 'ok');
                    burst(e.x, e.y, 2); floatText(e.x, e.y, '+' + 20, '#22c55e');
                    break;
                case 'bad':
                    if (j) { j.sfx('bad'); j.vibrate([30, 40, 30]); }
                    floatText(e.x, e.y, '\u221210', '#ef4444');
                    flash(e.answer !== null && e.answer !== undefined ? t('wrongAnswer', { a: e.answer }) : t('wrong_ko'));
                    say(e.answer !== null && e.answer !== undefined ? t('wrongAnswer', { a: e.answer }) : t('wrong_ko'));
                    break;
                case 'life':
                    say(e.why === 'capsule' ? t('lifeUp', { n: e.lives }) : e.lives === 1 ? t('lifeLost', { n: e.lives }) + ' ' + t('lastLife') : t('lifeLost', { n: e.lives }));
                    break;
                case 'lost': if (j) j.sfx('bad'); break;
                case 'capsule': if (j) j.sfx('combo'); say(t('capsule_' + e.kind)); break;
                case 'launch': break;
                case 'laser': if (j) j.tick(); break;
                case 'round': case 'sum': if (g.asked > 1 || g.level > 1 || e.t === 'round') announceTarget(false); break;
                case 'clear':
                    if (e.silent) { S.targetKey = ''; announceTarget(false); break; }
                    if (j) j.sfx('levelup');
                    noteBest();
                    if (g.phase === 'levelclear') {
                        const label = S.mode === 'multiples' ? t('roundClear', { n: e.level }) : t('levelClear', { n: e.level });
                        showOverlay('clear', { title: label, text: t('bonus', { n: e.bonus }), extra: t('scoreLive', { s: g.score }), button: t('next') });
                        say(label + '. ' + t('bonus', { n: e.bonus }));
                    } else say(t('levelClear', { n: e.level }));
                    break;
                case 'over': onOver(e.reason); break;
                default: break;
            }
        }
    }
    function flash(text) { S.flash = text; S.flashUntil = performance.now() + 3500; S.targetKey = ''; }
    function onOver(reason) {
        const g = S.g; if (S.saved) return; S.saved = true;
        const isBest = g.score > S.prevBest && g.score > 0;
        noteBest();
        const numbers = S.mode === 'multiples' || S.mode === 'sum';
        const extra = numbers ? t('resultNumbers', { a: g.right, b: g.mistakes }) : t('resultBricks', { a: g.broken }) + (S.mode === 'classic' ? ' ' + t('resultLevel', { n: g.level }) : '');
        showOverlay('over', { title: reason === 'time' ? t('timeTitle') : t('overTitle'), text: t('overText', { s: g.score }) + (isBest ? ' ' + t('newBest') + '.' : ''), extra, button: t('again') });
        say((reason === 'time' ? t('timeTitle') : t('overTitle')) + '. ' + t('overText', { s: g.score }) + ' ' + extra);
        const j = J(); if (j && isBest) j.levelUp($('ak-wrap'));
        saveStats();
    }
    async function saveStats() {
        const g = S.g;
        if (!S.user || typeof PlatformFirestore === 'undefined' || !g) return;
        const numbers = S.mode === 'multiples' || S.mode === 'sum';
        // Bricks are capped so a long run cannot inflate the points of the platform formula; number modes report real answers.
        const correct = numbers ? g.right : Math.min(30, Math.round(g.broken / 2));
        const total = numbers ? g.right + g.mistakes : correct;
        try {
            await PlatformFirestore.updateGameStats(S.user.uid, GAME_ID, {
                correctAnswers: correct, totalQuestions: total, totalAttempts: total, bestStreak: numbers ? g.bestStreak : Math.min(20, g.bestCombo),
                elapsedSeconds: Math.round(g.elapsed), level: E.BANDS.indexOf(S.band) + 1 });
        } catch (err) { console.warn('[Arkanoid] stats not saved', err); }
    }

    // ---- particles and floating text ----
    function burst(x, y, n) {
        if (reduced()) return;
        for (let i = 0; i < 6 + n * 2; i++) {
            const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 160;
            S.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: 0.6, c: COLORS[i % COLORS.length] });
        }
        if (S.particles.length > 150) S.particles.splice(0, S.particles.length - 150);
    }
    function floatText(x, y, text, color) { S.floats.push({ x, y, text, color, life: 0.9 }); if (S.floats.length > 12) S.floats.shift(); }
    function stepFx(dt) {
        for (const p of S.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt; p.life -= dt; }
        S.particles = S.particles.filter(p => p.life > 0);
        for (const f of S.floats) { if (!reduced()) f.y -= 40 * dt; f.life -= dt; }
        S.floats = S.floats.filter(f => f.life > 0);
    }

    // ---- drawing ----
    function fit() {
        const wrap = $('ak-wrap'), canvas = $('ak-canvas'); if (!wrap || !canvas) return;
        const col = wrap.parentNode, wide = window.innerWidth >= 900;
        const availW = Math.max(240, col.clientWidth || window.innerWidth - 24);
        const top = wrap.getBoundingClientRect().top + window.scrollY;
        const below = wide ? 16 : (($('ak-pad').hidden ? 0 : $('ak-pad').offsetHeight + 8) + 16);
        const availH = Math.max(300, window.innerHeight - top - below);
        const cssW = Math.floor(Math.min(availW, 620, Math.max(availH * W / H, availW * 0.8)));
        const dpr = Math.min(window.devicePixelRatio || 1, 3);
        wrap.style.width = cssW + 'px';
        canvas.style.width = cssW + 'px'; canvas.style.height = Math.round(cssW * H / W) + 'px';
        const pw = Math.round(cssW * dpr), ph = Math.round(cssW * H / W * dpr);
        if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
        S.cssW = cssW; S.scale = canvas.width / W; S.ctx = canvas.getContext('2d');
    }
    function brickColor(b) { return COLORS[(b.r + (b.c >> 1)) % COLORS.length]; }
    function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
    function drawBrick(ctx, b) {
        const x = b.x + 1, y = b.y + 1, w = b.w - 2, h = b.h - 2;
        if (b.type === 'steel') {
            const gr = ctx.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#cbd5e1'); gr.addColorStop(1, '#64748b');
            rrect(ctx, x, y, w, h, 3); ctx.fillStyle = gr; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#1e293b'; ctx.stroke();
            ctx.fillStyle = '#1e293b';
            for (const [dx, dy] of [[5, 5], [w - 5, 5], [5, h - 5], [w - 5, h - 5]]) { ctx.beginPath(); ctx.arc(x + dx, y + dy, 1.8, 0, 6.3); ctx.fill(); }
            return;
        }
        if (b.type === 'good' || b.type === 'bad') {
            const tried = b.hits > 0;
            rrect(ctx, x, y, w, h, 6); ctx.fillStyle = tried ? '#cbd5e1' : '#f8fafc'; ctx.fill();
            ctx.lineWidth = 3; ctx.strokeStyle = '#6366f1'; ctx.stroke();
            let size = b.label.length <= 3 ? 26 : b.label.length <= 5 ? 21 : 15;
            ctx.fillStyle = '#0f172a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            do { ctx.font = '700 ' + size + 'px "Roboto", system-ui, sans-serif'; size -= 1; } while (ctx.measureText(b.label).width > w - 10 && size > 9);
            ctx.fillText(b.label, x + w / 2, y + h / 2 + 1);
            if (tried) { ctx.strokeStyle = '#b91c1c'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + 8, y + 7); ctx.lineTo(x + w - 8, y + h - 7); ctx.moveTo(x + w - 8, y + 7); ctx.lineTo(x + 8, y + h - 7); ctx.stroke(); }
            return;
        }
        const c = brickColor(b);
        rrect(ctx, x, y, w, h, 3); ctx.fillStyle = c; ctx.fill();
        ctx.save(); rrect(ctx, x, y, w, h, 3); ctx.clip();
        ctx.strokeStyle = 'rgba(15,23,42,.55)'; ctx.lineWidth = 2;
        if (b.hp >= 2) { ctx.beginPath(); for (let i = -h; i < w; i += 8) { ctx.moveTo(x + i, y + h); ctx.lineTo(x + i + h, y); } ctx.stroke(); }
        if (b.hp >= 3) { ctx.beginPath(); for (let i = 0; i < w + h; i += 8) { ctx.moveTo(x + i, y + h); ctx.lineTo(x + i - h, y); } ctx.stroke(); }
        ctx.restore();
        ctx.lineWidth = 2; ctx.strokeStyle = '#0f172a'; rrect(ctx, x, y, w, h, 3); ctx.stroke();
    }
    function draw() {
        const ctx = S.ctx, g = S.g; if (!ctx || !g) return;
        ctx.setTransform(S.scale, 0, 0, S.scale, 0, 0);
        const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#111633'); bg.addColorStop(1, '#1f2a5a');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = 'rgba(148,163,184,.12)'; ctx.lineWidth = 1; ctx.beginPath();
        for (let x = 0; x <= W; x += 40) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
        for (let y = 0; y <= H; y += 40) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
        ctx.stroke();
        for (const b of g.bricks) if (!b.dead) drawBrick(ctx, b);
        for (const c of g.capsules) {
            const [ch, col] = CAP[c.kind];
            rrect(ctx, c.x - c.w / 2, c.y - c.h / 2, c.w, c.h, 8); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
            ctx.fillStyle = '#0f172a'; ctx.font = '800 14px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ch, c.x, c.y + 1);
        }
        ctx.strokeStyle = '#fca5a5'; ctx.lineWidth = 3;
        for (const s of g.shots) { ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x, s.y + 12); ctx.stroke(); }
        const p = g.paddle, py = E.PADDLE_Y;
        const pg = ctx.createLinearGradient(0, py, 0, py + E.PADDLE_H); pg.addColorStop(0, '#e0e7ff'); pg.addColorStop(1, '#6366f1');
        rrect(ctx, p.x, py, p.w, E.PADDLE_H, 7); ctx.fillStyle = pg; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
        if (g.timers.catch > 0) { ctx.fillStyle = '#facc15'; ctx.fillRect(p.x + 8, py - 2, p.w - 16, 3); }
        if (g.timers.laser > 0) { ctx.fillStyle = '#ef4444'; ctx.fillRect(p.x + 3, py - 7, 6, 8); ctx.fillRect(p.x + p.w - 9, py - 7, 6, 8); }
        for (const b of g.balls) {
            ctx.beginPath(); ctx.arc(b.x, b.y, E.BALL_R, 0, 6.2832); ctx.fillStyle = '#fff'; ctx.shadowColor = '#a5b4fc'; ctx.shadowBlur = 10; ctx.fill(); ctx.shadowBlur = 0;
        }
        for (const q of S.particles) { ctx.globalAlpha = Math.max(0, q.life / 0.6); ctx.fillStyle = q.c; ctx.fillRect(q.x - 2, q.y - 2, 4, 4); }
        ctx.globalAlpha = 1;
        ctx.font = '800 22px "Roboto", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        for (const f of S.floats) { ctx.globalAlpha = Math.min(1, f.life * 2); ctx.lineWidth = 4; ctx.strokeStyle = '#0f172a'; ctx.strokeText(f.text, f.x, f.y); ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y); }
        ctx.globalAlpha = 1;
        if (g.phase === 'ready' && !g.paused && overlayKind === null) {
            const txt = t('ready'); ctx.font = '700 19px "Roboto", system-ui, sans-serif';
            const tw = Math.min(W - 24, ctx.measureText(txt).width + 32), ty = Math.round(H * 0.66);
            rrect(ctx, W / 2 - tw / 2, ty - 20, tw, 40, 20); ctx.fillStyle = 'rgba(15,23,42,.82)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#a5b4fc'; ctx.stroke();
            ctx.fillStyle = '#fff'; ctx.fillText(txt, W / 2, ty + 1, W - 40);
        }
    }

    // ---- the loop ----
    function frame(now) {
        S.raf = requestAnimationFrame(frame);
        const g = S.g; if (!g) return;
        const dt = S.last ? Math.min(0.1, (now - S.last) / 1000) : 0; S.last = now;
        if (!g.paused) { g.update(dt); onEvents(); stepFx(dt); }
        if (S.flash && performance.now() > S.flashUntil) { S.flash = null; S.targetKey = ''; }
        renderTarget(); hud(); draw();
    }

    // ---- input ----
    const toBoard = ev => { const r = $('ak-canvas').getBoundingClientRect(); return { x: (ev.clientX - r.left) * W / r.width, y: (ev.clientY - r.top) * H / r.height }; };
    function launch() { const g = S.g; if (!g || g.paused || overlayKind) return; g.launch(); onEvents(); }
    function bindPointer() {
        const c = $('ak-canvas');
        c.addEventListener('pointerdown', ev => {
            if (ev.button > 0) return;
            try { c.setPointerCapture(ev.pointerId); } catch (e) { /* not capturable */ }
            const p = toBoard(ev);
            S.touch = { id: ev.pointerId, lastX: ev.clientX, x0: ev.clientX, y0: ev.clientY, t0: performance.now(), moved: 0, type: ev.pointerType };
            if (ev.pointerType === 'mouse' && S.g && !S.g.paused) S.g.dragTo(p.x);
        });
        c.addEventListener('pointermove', ev => {
            const g = S.g; if (!g || g.paused) return;
            const r = c.getBoundingClientRect(), k = W / r.width;
            if (ev.pointerType === 'mouse') { g.dragTo((ev.clientX - r.left) * k); return; }
            if (!S.touch || S.touch.id !== ev.pointerId) return;
            const dx = ev.clientX - S.touch.lastX; S.touch.lastX = ev.clientX; S.touch.moved = Math.max(S.touch.moved, Math.hypot(ev.clientX - S.touch.x0, ev.clientY - S.touch.y0));
            g.dragBy(dx * k * 1.35);
        });
        const up = ev => {
            const tc = S.touch; if (!tc || tc.id !== ev.pointerId) return; S.touch = null;
            if (ev.type === 'pointerup' && tc.moved < 10 && performance.now() - tc.t0 < 500) launch();
        };
        c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
        c.addEventListener('contextmenu', ev => ev.preventDefault());
        const hold = (id, dir) => {
            const b = $(id);
            const on = ev => { ev.preventDefault(); if (S.g && !S.g.paused) S.g.setDir(dir); try { b.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ } };
            const off = () => { if (S.g) S.g.setDir(0); };
            b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off);
        };
        hold('ak-pad-l', -1); hold('ak-pad-r', 1);
    }
    const held = new Set();
    function dirFromKeys() { return (held.has('l') ? -1 : 0) + (held.has('r') ? 1 : 0); }
    function onKey(ev) {
        if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
        const tag = ev.target && ev.target.tagName, g = S.g; if (!g) return;
        if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA') return;
        const k = ev.key, isBtn = tag === 'BUTTON' || (tag === 'SUMMARY');
        if (k === 'p' || k === 'P' || k === 'Escape') {
            if (k === 'Escape' && overlayKind && overlayKind !== 'pause') return;
            ev.preventDefault(); togglePause(); return;
        }
        if (overlayKind) return;
        if (k === 'ArrowLeft' || k === 'a' || k === 'A') { ev.preventDefault(); held.add('l'); g.setDir(dirFromKeys()); }
        else if (k === 'ArrowRight' || k === 'd' || k === 'D') { ev.preventDefault(); held.add('r'); g.setDir(dirFromKeys()); }
        else if ((k === ' ' || k === 'Enter' || k === 'ArrowUp') && !(isBtn && k !== 'ArrowUp')) { ev.preventDefault(); if (!ev.repeat) launch(); }
    }
    function onKeyUp(ev) {
        const k = ev.key;
        if (k === 'ArrowLeft' || k === 'a' || k === 'A') held.delete('l');
        else if (k === 'ArrowRight' || k === 'd' || k === 'D') held.delete('r');
        else return;
        if (S.g) S.g.setDir(dirFromKeys());
    }

    // ---- start ----
    function init() {
        S.ctx = $('ak-canvas').getContext('2d');
        const j = J(); if (j && j.mountSoundToggle) j.mountSoundToggle($('ak-snd'));
        loadProg(); paintStatic(); renderBar(); newGame();
        bindPointer();
        $('ak-age').onchange = ev => { S.band = ev.target.value; S.prog.band = S.band; if (window.AgeLevel && AgeLevel.set) AgeLevel.set(S.band); saveProg(); newGame(); };
        $('ak-level').onchange = ev => { S.startLevel = Number(ev.target.value) || 1; newGame(); };
        $('ak-pause').onclick = togglePause;
        $('ak-ov-go').onclick = overlayGo;
        $('ak-btns').onclick = () => { S.buttonsOn = !S.buttonsOn; S.prog.buttons = S.buttonsOn; saveProg(); $('ak-btns').setAttribute('aria-pressed', String(S.buttonsOn)); $('ak-pad').hidden = !S.buttonsOn; fit(); };
        document.addEventListener('keydown', onKey); document.addEventListener('keyup', onKeyUp);
        document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(true); });
        window.addEventListener('pagehide', () => { noteBest(); });
        window.addEventListener('blur', () => { held.clear(); if (S.g) S.g.setDir(0); });
        window.addEventListener('resize', fit);
        if (window.ResizeObserver) new ResizeObserver(() => fit()).observe($('ak-play'));
        if (window.PlatformAuth && PlatformAuth.onAuthStateChanged) PlatformAuth.onAuthStateChanged(u => {
            const was = owner(); S.user = u || null;
            if (owner() === was) return;
            loadProg(); renderBar(); newGame();
        });
        window.addEventListener('platformLanguageChanged', () => { paintStatic(); renderBar(); hud(); renderTarget(); });
        fit(); S.raf = requestAnimationFrame(frame);
    }
    return { init, _S: S };
})();
