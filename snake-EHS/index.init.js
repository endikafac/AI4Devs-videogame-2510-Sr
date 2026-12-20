'use strict';

/* ── i18n ─────────────────────────────────────────────────────────── */
const I18N = {
    'es-ES': { score:'Puntuación', best:'Récord', over:'¡Juego terminado!',
               again:'Jugar de nuevo', hub:'← Games Hub', paused:'⏸ Pausado',
               pauseHint:'Pulsa P o Escape para continuar',
               hint:'Controles: flechas o WASD · P / Escape = pausa',
               final:'Puntuación final:' },
    'en-US': { score:'Score', best:'High Score', over:'Game Over!',
               again:'Play Again', hub:'← Games Hub', paused:'⏸ Paused',
               pauseHint:'Press P or Escape to continue',
               hint:'Controls: arrow keys or WASD · P / Escape = pause',
               final:'Final score:' },
    'eu-ES': { score:'Puntuazioa', best:'Errekorra', over:'Jokoa bukatu da!',
               again:'Berriro jolastu', hub:'← Games Hub', paused:'⏸ Geldituta',
               pauseHint:'Sakatu P edo Escape jarraitzeko',
               hint:'Kontrolak: geziak edo WASD · P / Escape = pausa',
               final:'Azken puntuazioa:' }
};

function getLang() {
    if (typeof PlatformI18n !== 'undefined' && PlatformI18n.currentLanguage) return PlatformI18n.currentLanguage;
    const s = localStorage.getItem('games_hub_language');
    if (s && I18N[s]) return s;
    const n = navigator.language || '';
    if (n.startsWith('eu')) return 'eu-ES';
    if (n.startsWith('en')) return 'en-US';
    return 'es-ES';
}

function t(k) { return (I18N[getLang()] || I18N['es-ES'])[k] ?? k; }

function applyI18n() {
    $('lbl-score').textContent     = t('score');
    $('lbl-best').textContent      = t('best');
    $('ov-go-title').textContent   = t('over');
    $('btn-again').textContent     = t('again');
    $('btn-hub').textContent       = t('hub');
    $('ov-pause-title').textContent = t('paused');
    $('ov-pause-hint').textContent  = t('pauseHint');
    $('hint').textContent          = t('hint');
    document.documentElement.lang  = getLang().split('-')[0];
}

/* ── DOM helpers ─────────────────────────────────────────────────── */
function $(id) { return document.getElementById(id); }

/* ── Constants ───────────────────────────────────────────────────── */
let GRID = 20;
const COLS = 20, ROWS = 20;
const BASE_MS = 150, SPEED_FACTOR = 0.92, SPEED_STEP = 5;

/* ── Canvas ──────────────────────────────────────────────────────── */
const canvas = $('c');
const ctx    = canvas.getContext('2d');

/* ── Background theme ────────────────────────────────────────────── */
let bgTheme = localStorage.getItem('snake_bg') || 'dark';

/* ── Game state ──────────────────────────────────────────────────── */
let snake, dir, nextDir, food;
let score, best, maxStreak, streak;
let running, paused;
let lastTick, tickInterval, startTime, foodTime;
let rafId = null;

function loadBest() { return parseInt(localStorage.getItem('snake_best') || '0', 10); }
function saveBest(v) { localStorage.setItem('snake_best', String(v)); }

/* ── Game logic ──────────────────────────────────────────────────── */
function startGame() {
    snake  = [{x:10,y:10},{x:9,y:10},{x:8,y:10}];
    dir    = {x:1, y:0};
    nextDir= {x:1, y:0};
    score  = 0;
    best   = loadBest();
    maxStreak = 0;
    streak    = 0;
    running   = true;
    paused    = false;
    startTime = performance.now();
    foodTime  = performance.now();
    lastTick  = performance.now();
    tickInterval = BASE_MS;

    $('sv-score').textContent = '0';
    $('sv-best').textContent  = String(best);
    $('ov-gameover').classList.remove('show');
    $('ov-pause').classList.remove('show');
    $('ov-go-pts').classList.add('hidden');

    placeFood();
    draw();

    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
}

function loop(now) {
    if (!running) return;
    rafId = requestAnimationFrame(loop);
    if (paused) return;
    if (now - lastTick >= tickInterval) {
        lastTick = now;
        tick();
    }
}

function tick() {
    dir = {...nextDir};
    const nx = snake[0].x + dir.x;
    const ny = snake[0].y + dir.y;

    // Wall collision
    if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) { endGame(); return; }

    // Self collision
    for (let i = 1; i < snake.length; i++) {
        if (snake[i].x === nx && snake[i].y === ny) { endGame(); return; }
    }

    snake.unshift({x: nx, y: ny});

    if (nx === food.x && ny === food.y) {
        const dt = (performance.now() - foodTime) / 1000;
        const bonus = Math.max(0, Math.floor(10 - dt));
        score += 10 + bonus;
        streak++;
        if (streak > maxStreak) maxStreak = streak;
        foodTime = performance.now();

        if (score > best) { best = score; saveBest(best); }
        $('sv-score').textContent = String(score);
        $('sv-best').textContent  = String(best);
        canvas.setAttribute('aria-label', `Snake — ${t('score')}: ${score}`);

        placeFood();
        const steps = Math.floor(score / (10 * SPEED_STEP));
        tickInterval = BASE_MS;
        for (let i = 0; i < steps; i++) tickInterval *= SPEED_FACTOR;
        tickInterval = Math.max(60, Math.round(tickInterval));
    } else {
        snake.pop();
        streak = 0;
    }

    draw();
}

function placeFood() {
    let p;
    do {
        p = {x: Math.floor(Math.random()*COLS), y: Math.floor(Math.random()*ROWS)};
    } while (snake.some(s => s.x===p.x && s.y===p.y));
    food = p;
}

function endGame() {
    running = false;
    cancelAnimationFrame(rafId);

    const elapsed = Math.round((performance.now() - startTime) / 1000);
    $('ov-go-score').textContent = `${t('final')} ${score}`;
    $('ov-gameover').classList.add('show');

    const liveEl = $('snake-live');
    if (liveEl) liveEl.textContent = `${t('over')} ${t('final')} ${score}`;

    // Save to platform
    if (typeof PlatformAuth !== 'undefined' && PlatformAuth.currentUser &&
        typeof PlatformFirestore !== 'undefined') {
        const uid = PlatformAuth.currentUser.uid;
        const result = { correctAnswers: Math.floor(score/10), totalQuestions: Math.floor(score/10),
                         totalAttempts: Math.floor(score/10), bestStreak: maxStreak,
                         elapsedSeconds: elapsed, level: 1 };
        const pts = PlatformFirestore.calculatePoints(result);
        $('ov-go-pts').textContent = `+${pts.points} pts · +${pts.xp} XP`;
        $('ov-go-pts').classList.remove('hidden');
        PlatformFirestore.updateGameStats(uid, 'snake', result).catch(()=>{});
    }
}

/* ── Draw ────────────────────────────────────────────────────────── */
function draw() {
    const W = canvas.width, H = canvas.height;
    const hc = document.documentElement.getAttribute('data-high-contrast') === 'true';

    // Background
    const bgColors = { dark: '#0d1f0d', light: '#f0fdf4', blue: '#0c1a2e' };
    ctx.fillStyle = bgColors[bgTheme] || '#0d1f0d';
    ctx.fillRect(0, 0, W, H);

    // Subtle grid
    const isLight = bgTheme === 'light';
    ctx.strokeStyle = hc ? 'rgba(255,255,255,0.08)' : (isLight ? 'rgba(0,100,0,0.08)' : 'rgba(34,197,94,0.04)');
    ctx.lineWidth = 0.5;
    for (let x = 0; x <= COLS; x++) {
        ctx.beginPath(); ctx.moveTo(x*GRID,0); ctx.lineTo(x*GRID,H); ctx.stroke();
    }
    for (let y = 0; y <= ROWS; y++) {
        ctx.beginPath(); ctx.moveTo(0,y*GRID); ctx.lineTo(W,y*GRID); ctx.stroke();
    }

    // Food — circulo con gradiente y brillo
    if (hc) {
        ctx.fillStyle = '#ff5555';
        ctx.fillRect(food.x*GRID+3, food.y*GRID+3, GRID-6, GRID-6);
        ctx.strokeStyle='#fff'; ctx.lineWidth=1.5; ctx.strokeRect(food.x*GRID+3,food.y*GRID+3,GRID-6,GRID-6);
    } else {
        const cx = food.x*GRID + GRID/2;
        const cy = food.y*GRID + GRID/2;
        const r  = GRID/2 - 2;
        const grad = ctx.createRadialGradient(cx-r*0.3, cy-r*0.3, 1, cx, cy, r);
        grad.addColorStop(0, '#ff6b6b');
        grad.addColorStop(0.6, '#ef4444');
        grad.addColorStop(1, '#b91c1c');
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI*2);
        ctx.fillStyle = grad;
        ctx.fill();
        // Brillo
        ctx.beginPath();
        ctx.arc(cx - r*0.3, cy - r*0.3, r*0.2, 0, Math.PI*2);
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.fill();
    }

    // Snake — segmentos con roundRect y gradiente cabeza→cola
    snake.forEach((seg, i) => {
        if (hc) {
            ctx.fillStyle = i === 0 ? '#00ff88' : '#16a34a';
            const pad = i === 0 ? 1 : 2;
            ctx.fillRect(seg.x*GRID+pad, seg.y*GRID+pad, GRID-pad*2, GRID-pad*2);
            if (i === 0) { ctx.strokeStyle='#fff'; ctx.lineWidth=1.5; ctx.strokeRect(seg.x*GRID+1,seg.y*GRID+1,GRID-2,GRID-2); }
        } else {
            const ratio = i / Math.max(snake.length - 1, 1);
            const rC = Math.round(34 + ratio * 5);
            const gC = Math.round(197 - ratio * 100);
            const bC = Math.round(94 - ratio * 60);
            ctx.fillStyle = i === 0 ? (isLight ? '#16a34a' : '#4ade80') : `rgb(${rC},${gC},${bC})`;
            const pad = 1;
            const x = seg.x*GRID+pad, y = seg.y*GRID+pad;
            const w = GRID-pad*2, h = GRID-pad*2;
            if (ctx.roundRect) {
                ctx.beginPath();
                ctx.roundRect(x, y, w, h, 3);
                ctx.fill();
            } else {
                ctx.fillRect(x, y, w, h);
            }
            // Borde sutil
            ctx.strokeStyle = 'rgba(0,0,0,0.2)';
            ctx.lineWidth = 0.5;
            if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x, y, w, h, 3); ctx.stroke(); }
            else { ctx.strokeRect(x, y, w, h); }
        }
    });

    // Eyes on head (solo modo normal)
    if (!hc && snake.length > 0) {
        const head = snake[0];
        const eyeSize   = 2.5;
        const eyeOffset = 4;
        let eye1x, eye1y, eye2x, eye2y;
        const hcx = head.x*GRID + GRID/2;
        const hcy = head.y*GRID + GRID/2;
        if      (dir.x ===  1) { eye1x=hcx+2; eye1y=hcy-eyeOffset; eye2x=hcx+2; eye2y=hcy+eyeOffset; }
        else if (dir.x === -1) { eye1x=hcx-2; eye1y=hcy-eyeOffset; eye2x=hcx-2; eye2y=hcy+eyeOffset; }
        else if (dir.y === -1) { eye1x=hcx-eyeOffset; eye1y=hcy-2; eye2x=hcx+eyeOffset; eye2y=hcy-2; }
        else                   { eye1x=hcx-eyeOffset; eye1y=hcy+2; eye2x=hcx+eyeOffset; eye2y=hcy+2; }
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(eye1x, eye1y, eyeSize, 0, Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.arc(eye2x, eye2y, eyeSize, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = '#000';
        ctx.beginPath(); ctx.arc(eye1x+0.5, eye1y+0.5, eyeSize*0.5, 0, Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.arc(eye2x+0.5, eye2y+0.5, eyeSize*0.5, 0, Math.PI*2); ctx.fill();
    }
}

/* ── Controls ────────────────────────────────────────────────────── */
function tryDir(nd) {
    if (!running || paused) return;
    if (nd.x !== 0 && nd.x === -dir.x) return;
    if (nd.y !== 0 && nd.y === -dir.y) return;
    nextDir = nd;
}

const KEYS = {
    ArrowLeft:{x:-1,y:0}, ArrowRight:{x:1,y:0}, ArrowUp:{x:0,y:-1}, ArrowDown:{x:0,y:1},
    a:{x:-1,y:0}, d:{x:1,y:0}, w:{x:0,y:-1}, s:{x:0,y:1},
    A:{x:-1,y:0}, D:{x:1,y:0}, W:{x:0,y:-1}, S:{x:0,y:1},
};

document.addEventListener('keydown', e => {
    if (e.key==='Escape'||e.key==='p'||e.key==='P') {
        if (!running) return;
        e.preventDefault();
        paused = !paused;
        if (paused) $('ov-pause').classList.add('show');
        else { $('ov-pause').classList.remove('show'); lastTick = performance.now(); }
        return;
    }
    const nd = KEYS[e.key];
    if (nd) { e.preventDefault(); tryDir(nd); }
});

// Buttons
$('btn-again').addEventListener('click', startGame);
$('btn-hub').addEventListener('click', () => { window.location.href = '../index.html'; });
$('tup').addEventListener('click',    () => tryDir({x:0,y:-1}));
$('tdown').addEventListener('click',  () => tryDir({x:0,y:1}));
$('tleft').addEventListener('click',  () => tryDir({x:-1,y:0}));
$('tright').addEventListener('click', () => tryDir({x:1,y:0}));
$('tpause')?.addEventListener('click', () => {
    if (!running) return;
    paused = !paused;
    if (paused) $('ov-pause').classList.add('show');
    else { $('ov-pause').classList.remove('show'); lastTick = performance.now(); }
});

// Swipe
let tx=null,ty=null;
canvas.addEventListener('touchstart', e=>{ tx=e.touches[0].clientX; ty=e.touches[0].clientY; },{passive:true});
canvas.addEventListener('touchend', e=>{
    if(tx===null) return;
    const dx=e.changedTouches[0].clientX-tx, dy=e.changedTouches[0].clientY-ty;
    tx=null; ty=null;
    if(Math.abs(dx)<10&&Math.abs(dy)<10) return;
    if(Math.abs(dx)>Math.abs(dy)) tryDir(dx>0?{x:1,y:0}:{x:-1,y:0});
    else                           tryDir(dy>0?{x:0,y:1}:{x:0,y:-1});
},{passive:true});

// Language change
document.addEventListener('platformLanguageChanged', applyI18n);

/* ── Background selector ─────────────────────────────────────────── */
document.querySelectorAll('.bg-opt').forEach(btn => {
    btn.addEventListener('click', () => {
        bgTheme = btn.dataset.bg;
        localStorage.setItem('snake_bg', bgTheme);
        document.querySelectorAll('.bg-opt').forEach(b => { const dot = b.querySelector('.bg-opt-dot'); if (dot) dot.style.borderColor = '#334155'; });
        const dot = btn.querySelector('.bg-opt-dot'); if (dot) dot.style.borderColor = '#7c3aed';
        draw(); // redraw immediately
    });
});
// Set initial active state
{
    const initBtn = document.querySelector(`.bg-opt[data-bg="${bgTheme}"]`);
    if (initBtn) { const dot = initBtn.querySelector('.bg-opt-dot'); if (dot) dot.style.borderColor = '#7c3aed'; }
}

/* ── Responsive canvas ───────────────────────────────────────────── */
function resizeCanvas() {
    const size = canvas.offsetWidth;
    if (size > 0 && size !== canvas.width) {
        canvas.width  = size;
        canvas.height = size;
        GRID = Math.floor(size / COLS);
        if (running) draw();
    }
}

/* ── Bootstrap ───────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
    PlatformHeader.init({ gameName:'Snake', gameIcon:'🐍', rootPath:'../' });
    applyI18n();
    // Set initial bg selector state after DOM is ready
    document.querySelectorAll('.bg-opt').forEach(b => { const dot = b.querySelector('.bg-opt-dot'); if (dot) dot.style.borderColor = '#334155'; });
    const activeBgBtn = document.querySelector(`.bg-opt[data-bg="${bgTheme}"]`);
    if (activeBgBtn) { const dot = activeBgBtn.querySelector('.bg-opt-dot'); if (dot) dot.style.borderColor = '#7c3aed'; }
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    const L = { es: ['Jugar', 'Come, crece y no te choques'], en: ['Play', 'Eat, grow and do not crash'], eu: ['Jolastu', 'Jan, hazi eta ez talka egin'],
                gl: ['Xogar', 'Come, medra e non te choques'], ca: ['Jugar', 'Menja, creix i no et xoquis'], fr: ['Jouer', 'Mange, grandis et évite les murs'] };
    const lg = (getLang().split('-')[0]); const [play, hint] = L[lg] || L.es;
    $('btn-start').textContent = play; $('ov-start-hint').textContent = hint;
    snake = [{x:10,y:10},{x:9,y:10},{x:8,y:10}]; food = {x:15,y:10}; try { draw(); } catch (e) {}
    const go = () => { if ($('ov-start').classList.contains('show')) { $('ov-start').classList.remove('show'); startGame(); } };
    $('btn-start').addEventListener('click', go);
    document.addEventListener('keydown', e => { if (KEYS[e.key]) go(); });
    $('btn-start').focus();
});
