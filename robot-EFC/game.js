/**
 * Programa al robot: build a program with blocks to guide a robot to the goal, learn first.
 * Flow: home (age band, challenges or endless) > the idea of the concept with examples (first time) > level (tap blocks, run, step,
 * reset) > end with stars. Levels come from data.js (hand designed) or from the seeded generators of engine.js (endless, no repeats).
 * The program is a plain AST that engine.js interprets (no eval, hard step and depth limits). Strings live in i18n.js.
 * Every block has an icon AND a text. The map has a text description; each executed step is written in an aria-live log.
 * Progress is stored per player on this device; stats go to the platform (updateGameStats, numeric fields) when somebody is signed in.
 * Test hooks: ?seed=123 makes the endless session reproducible; RobotGame._S exposes the state.
 */
const RobotGame = (() => {
    'use strict';
    const E = (typeof RobotEngine !== 'undefined') ? RobotEngine : require('./engine.js');
    const I = (typeof RobotI18n !== 'undefined') ? RobotI18n : require('./i18n.js');
    const DATA = (typeof RobotData !== 'undefined') ? RobotData : null;

    const GAME_ID = 'robot', MAX_SHOW = 400, DELAY = { slow: 900, normal: 450, fast: 120 };
    const ICON = { fwd: '⬆', left: '↶', right: '↷', repeat: '🔁', if: '❓', call: '📦' };
    const SYM = { r: '●', b: '■', y: '▲' };
    const ARROW = ['▲', '▶', '▼', '◀'];
    const LESSON_OF = { seq: 'seq', collect: 'collect', repeat: 'repeat', if: 'if', nest: 'nest', fn: 'fn', loop: 'repeat', cond: 'if', func: 'fn' };
    const NAMES = { ro_first: '🥇', ro_stars3: '⭐', ro_repeat: '🔁', ro_if: '🎨', ro_fn: '📦', ro_endless5: '♾️' };
    const F = { t: 'fwd' }, L = { t: 'left' }, R = { t: 'right' }, CALL = { t: 'call' };
    const rep = (n, body) => ({ t: 'repeat', n, body });
    const cond = (c, a, b) => ({ t: 'if', c, then: a, else: b || [] });
    const EXAMPLES = {
        seq: [{ main: [F, F] }, { main: [F, R, F] }],
        collect: [{ main: [F] }, { main: [L, F, R, F] }],
        repeat: [{ main: [rep(4, [F])] }, { main: [rep(3, [F, R])] }],
        if: [{ main: [rep(6, [F, cond('r', [R])])] }, { main: [rep(6, [F, cond('r', [R], [L])])] }],
        nest: [{ main: [rep(3, [rep(3, [F]), R])] }, { main: [rep(3, [rep(2, [F]), R])] }],
        fn: [{ main: [CALL, CALL, CALL], fn: [F, F, R] }, { main: [CALL, L, CALL], fn: [F, F] }],
    };

    const S = { band: 'b56', mode: 'ladder', user: null, prog: { levels: {}, lessons: {}, solved: 0, endless: 0 }, levels: [], level: null, session: null,
                program: { main: [], fn: [] }, target: 'main', sel: null, focusKey: null, res: null, trace: [], k: 0, timer: null, speed: 'normal',
                runs: 0, hints: 0, streak: 0, best: 0, t0: 0, finished: false, from: 'home', lessonId: null, lastWin: null, flash: null };
    const $ = id => document.getElementById(id);
    const uiLang = () => ((window.PlatformI18n && PlatformI18n.currentLanguage) || 'es').slice(0, 2);
    const t = (k, v) => I.t(uiLang(), k, v);
    const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
    const J = () => (typeof window !== 'undefined' && window.Juice) || null;
    const reduced = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const seedFromUrl = () => { const v = new URLSearchParams(location.search).get('seed'); return v !== null && /^\d+$/.test(v) ? Number(v) : null; };
    const say = msg => { $('ro-live').textContent = ''; $('ro-live').textContent = msg; };
    const bandIndex = () => E.BANDS.indexOf(S.band);

    // ---- storage (per player, device-local) ----
    function owner() {
        const u = S.user; if (!u) return 'guest';
        let pid = null; try { pid = PlatformFirestore._pid(u.uid); } catch (e) { /* no profile */ }
        return u.uid + (pid ? '_' + pid : '');
    }
    const key = () => 'robot_prog_' + owner();
    function loadProg() {
        let p; try { p = JSON.parse(localStorage.getItem(key())); } catch (e) { p = null; }
        S.prog = Object.assign({ levels: {}, lessons: {}, solved: 0, endless: 0 }, p || {});
    }
    function saveProg() { try { localStorage.setItem(key(), JSON.stringify(S.prog)); } catch (e) { /* storage full or blocked */ } }
    function defaultBand() {
        const b = (window.AgeLevel && AgeLevel.get()) || null, i = b ? AgeLevel.BANDS.indexOf(b) : -1;
        return i < 0 ? 'b56' : E.BANDS[Math.min(i, E.BANDS.length - 1)];
    }

    // ---- program tree helpers (list names are the paths of the interpreter: 'main', 'fn', 'main.1.body') ----
    function listAt(name) {
        const seg = name.split('.');
        let cur = S.program[seg[0]];
        for (let i = 1; i < seg.length && cur; i += 2) { const b = cur[Number(seg[i])]; cur = b ? b[seg[i + 1]] : null; }
        return cur || null;
    }
    const parentOf = path => { const i = path.lastIndexOf('.'); return { list: path.slice(0, i), index: Number(path.slice(i + 1)) }; };
    function blockAt(path) { const p = parentOf(path), l = listAt(p.list); return l ? l[p.index] || null : null; }
    const lastSeg = name => { const s = name.split('.'); return s.length === 1 ? s[0] : s[s.length - 1]; };
    const whereText = name => t('where_' + lastSeg(name));
    const blockName = b => I.blockName(uiLang(), b);

    // ---- screens ----
    const SCREENS = ['ro-home', 'ro-lesson', 'ro-play', 'ro-end'];
    function show(id) { SCREENS.forEach(s => { $(s).hidden = s !== id; }); window.scrollTo(0, 0); }
    function focusOn(node) { if (node) { node.setAttribute('tabindex', '-1'); node.focus({ preventScroll: true }); } }

    function chips(boxId, label, entries, current, onPick) {
        const box = $(boxId); box.textContent = '';
        box.setAttribute('aria-label', label);
        box.appendChild(el('span', 'ro-rowlabel', label));
        entries.forEach(([val, text]) => {
            const b = el('button', 'ro-chip', text); b.type = 'button'; b.dataset.value = val;
            b.setAttribute('aria-pressed', String(val === current));
            b.onclick = () => { onPick(val); const n = [...$(boxId).querySelectorAll('.ro-chip')].find(x => x.dataset.value === val); if (n) n.focus(); }; box.appendChild(b);
        });
    }
    const bandLevels = band => S.levels.filter(l => l.band === band);

    function renderHome() {
        $('ro-h1').textContent = t('title'); $('ro-sub').textContent = t('sub'); $('ro-note').textContent = t('saved'); $('ro-soon').textContent = t('debugOpen');
        chips('ro-bands', t('ageLabel'), [['b56', '5-6'], ['b78', '7-8'], ['b910', '9-10']], S.band, v => { S.band = v; renderHome(); });
        chips('ro-modes', t('modeLabel'), [['ladder', t('modeLadder')], ['endless', t('modeEndless')]], S.mode, v => { S.mode = v; renderHome(); });
        $('ro-ladder-box').hidden = S.mode !== 'ladder'; $('ro-endless-box').hidden = S.mode !== 'endless';
        $('ro-ladder-h').textContent = t('ladderTitle');
        const box = $('ro-ladder'); box.textContent = '';
        bandLevels(S.band).forEach((lv, i) => {
            const best = (S.prog.levels[lv.id] || {}).stars || 0;
            const li = el('li'), b = el('button', 'ro-lv'); b.type = 'button'; b.dataset.level = lv.id;
            b.setAttribute('aria-label', best ? t('levelStars', { n: i + 1, s: best }) : t('levelNone', { n: i + 1 }));
            b.append(el('span', 'ro-lv-n', String(i + 1)));
            const st = el('span', 'ro-lv-s'); st.setAttribute('aria-hidden', 'true');
            for (let k = 0; k < 3; k++) st.appendChild(el('span', k < best ? '' : 'off', k < best ? '★' : '☆'));
            b.appendChild(st);
            b.onclick = () => startLevel(lv); li.appendChild(b); box.appendChild(li);
        });
        $('ro-endless-note').textContent = t('endlessNote'); $('ro-endless-go').textContent = t('endlessStart');
        $('ro-basque').hidden = uiLang() !== 'eu'; $('ro-basque').textContent = t('basqueNote');
    }

    // ---- lesson ----
    function staticList(list) {
        const ol = el('ol');
        list.forEach(b => {
            const li = el('li', '', ICON[b.t] + ' ' + blockName(b));
            if (b.t === 'repeat') li.appendChild(staticList(b.body));
            if (b.t === 'if') { li.appendChild(staticList(b.then)); if (b.else.length) { li.appendChild(el('span', '', t('elseLabel') + ':')); li.appendChild(staticList(b.else)); } }
            ol.appendChild(li);
        });
        return ol;
    }
    function showLesson(id, from) {
        S.lessonId = id; S.from = from;
        const l = I.lesson(uiLang(), id);
        $('ro-lesson-h').textContent = l.title; $('ro-lesson-body').textContent = l.body; $('ro-lesson-ex-h').textContent = t('lessonExamples');
        const ul = $('ro-lesson-ex'); ul.textContent = '';
        EXAMPLES[id].forEach((p, i) => {
            const li = el('li');
            li.appendChild(el('p', '', l['ex' + (i + 1)]));
            const box = el('div', 'ro-ex-prog');
            box.appendChild(el('span', '', t('program') + ':')); box.appendChild(staticList(p.main));
            if (p.fn) { box.appendChild(el('span', '', t('fnTitle') + ':')); box.appendChild(staticList(p.fn)); }
            li.appendChild(box); ul.appendChild(li);
        });
        $('ro-lesson-go').textContent = t('lessonGo'); $('ro-lesson-back').textContent = t('quit');
        show('ro-lesson'); focusOn($('ro-lesson-h'));
    }
    function leaveLesson() {
        S.prog.lessons[S.lessonId] = true; saveProg();
        if (S.from === 'play') { show('ro-play'); focusOn($('ro-play-h')); } else enterPlay();
    }

    // ---- level ----
    const conceptId = level => LESSON_OF[level.concept] || 'seq';
    function startLevel(level) {
        abandon();
        S.level = level; S.program = { main: [], fn: [] }; S.target = 'main'; S.sel = null; S.runs = 0; S.hints = 0; S.t0 = Date.now(); S.finished = false; S.flash = null;
        clearRun();
        const c = conceptId(level);
        if (!S.prog.lessons[c]) showLesson(c, 'level'); else enterPlay();
    }
    function paintStatic() {
        const lv = S.level, i = bandLevels(lv.band).indexOf(lv);
        $('ro-play-h').textContent = lv.id.startsWith('g-') ? t('endlessNext') : t('level', { n: i + 1 });
        $('ro-grid').setAttribute('aria-label', t('mapLabel') + '. ' + I.describe(uiLang(), E.facts(lv)));
        $('ro-play').classList.toggle('ro-big', lv.band === 'b56');
        $('ro-quit').textContent = t('quit'); $('ro-hint').textContent = '💡 ' + t('hint'); $('ro-rule').textContent = '📖 ' + t('rule');
        $('ro-run').textContent = '▶ ' + t('run'); $('ro-step').textContent = '⏭ ' + t('step'); $('ro-reset').textContent = '⟲ ' + t('reset');
        $('ro-palette-h').textContent = t('paletteLabel'); $('ro-palette-help').textContent = t('paletteHelp'); $('ro-trace-h').textContent = t('tr_title');
        $('ro-up').textContent = '⬆ ' + t('moveUp'); $('ro-down').textContent = '⬇ ' + t('moveDown'); $('ro-del').textContent = '🗑 ' + t('remove');
        $('ro-edit').setAttribute('aria-label', t('editLabel'));
        enterSpeed(); renderPalette(); renderProgram(); updateCounters(); updateWhere();
    }
    function enterPlay() {
        const lv = S.level;
        $('ro-helpbox').hidden = true;
        paintStatic(); paintGrid();
        msg('');
        show('ro-play'); focusOn($('ro-play-h'));
        if (lv.id === 'b56-01' && !(S.prog.levels[lv.id] || {}).stars) hint();
    }
    function enterSpeed() {
        chips('ro-speed', t('speed'), [['slow', '🐢 ' + t('speedSlow')], ['normal', '🚶 ' + t('speedNormal')], ['fast', '🐇 ' + t('speedFast')]], S.speed, v => { S.speed = v; enterSpeed(); });
    }

    // ---- palette ----
    function paletteSpecs() {
        const a = S.level.allow, out = [];
        for (const b of a.blocks) {
            if (b === 'if') a.colors.forEach(c => out.push({ t: 'if', c }));
            else out.push({ t: b });
        }
        return out;
    }
    const specKey = s => (s.t === 'if' ? 'if:' + s.c : s.t);
    function newBlock(s) {
        if (s.t === 'repeat') return { t: 'repeat', n: 2, body: [] };
        if (s.t === 'if') return { t: 'if', c: s.c, then: [], else: [] };
        return { t: s.t };
    }
    function renderPalette() {
        const box = $('ro-palette'); box.textContent = ''; box.setAttribute('aria-label', t('paletteLabel'));
        paletteSpecs().forEach(s => {
            const sample = s.t === 'repeat' ? { t: 'repeat', n: 2 } : s;
            const b = el('button', 'ro-pal'); b.type = 'button'; b.dataset.block = specKey(s);
            const ic = el('span', 'ro-ico', ICON[s.t]); ic.setAttribute('aria-hidden', 'true');
            b.append(ic, el('span', '', s.t === 'repeat' ? t('b_repeat', { n: '…' }) : blockName(sample)));
            b.onclick = () => add(s); box.appendChild(b);
        });
        updateCounters();
    }
    function updateCounters() {
        const n = E.cost(S.program), full = n >= S.level.budget;
        $('ro-count').textContent = t('blocksCount', { n, m: S.level.budget });
        document.querySelectorAll('.ro-pal').forEach(b => b.setAttribute('aria-disabled', String(full)));
        ['ro-up', 'ro-down', 'ro-del'].forEach(id => $(id).setAttribute('aria-disabled', String(!S.sel)));
    }
    function updateWhere() {
        const b = S.sel && blockAt(S.sel);
        $('ro-where').textContent = b ? t('selected', { b: blockName(b) }) : t('noSelection', { where: whereText(S.target) });
    }
    function msg(text, cls) { const m = $('ro-msg'); m.textContent = text; m.className = 'ro-msg' + (cls ? ' ' + cls : ''); }

    // ---- editing ----
    function add(spec) {
        resetRun();
        if (E.cost(S.program) >= S.level.budget) { msg(t('r_budget', { n: S.level.budget }), 'bad'); return; }
        clearFlash();
        const b = newBlock(spec);
        let name = S.target, index;
        if (S.sel && blockAt(S.sel)) { const p = parentOf(S.sel); name = p.list; index = p.index + 1; }
        let list = listAt(name);
        if (!list) { name = 'main'; list = S.program.main; }
        if (index === undefined) index = list.length;
        list.splice(index, 0, b);
        const path = name + '.' + index;
        S.sel = null; S.target = b.t === 'repeat' ? path + '.body' : b.t === 'if' ? path + '.then' : name;
        renderProgram(); updateCounters(); updateWhere();
        say(t('where_' + lastSeg(name)) + ': ' + blockName(b));
    }
    function select(path) { S.sel = S.sel === path ? null : path; S.focusKey = 'blk:' + path; renderProgram(); updateCounters(); updateWhere(); }
    function removeSel() {
        if (!S.sel) return;
        resetRun();
        const p = parentOf(S.sel), list = listAt(p.list);
        if (!list) return;
        list.splice(p.index, 1);
        S.sel = null; S.target = p.list;
        S.focusKey = list[p.index] ? 'blk:' + p.list + '.' + p.index : 'tgt:' + p.list;
        renderProgram(); updateCounters(); updateWhere();
    }
    function move(dir) {
        if (!S.sel) return;
        resetRun();
        const p = parentOf(S.sel), list = listAt(p.list), j = p.index + dir;
        if (!list || j < 0 || j >= list.length) return;
        [list[p.index], list[j]] = [list[j], list[p.index]];
        S.sel = p.list + '.' + j; S.target = p.list; S.focusKey = 'blk:' + S.sel;
        renderProgram(); updateWhere();
    }
    function stepRepeat(path, delta) {
        resetRun();
        const b = blockAt(path); if (!b) return;
        const n = b.n + delta;
        if (n < 2) { msg(t('r_minRepeat'), 'bad'); return; }
        if (n > S.level.allow.maxRepeat) { msg(t('r_maxRepeat', { n: S.level.allow.maxRepeat }), 'bad'); return; }
        b.n = n; S.focusKey = (delta > 0 ? 'inc:' : 'dec:') + path;
        renderProgram();
    }
    function blockKeys(path, e) {
        if (e.ctrlKey || e.metaKey) return;
        if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); S.sel = path; removeSel(); }
        else if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); S.sel = path; move(e.key === 'ArrowUp' ? -1 : 1); }
        else if (!e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
            const all = [...$('ro-prog').querySelectorAll('.ro-b')], i = all.indexOf(e.currentTarget), n = all[i + (e.key === 'ArrowUp' ? -1 : 1)];
            if (n) { e.preventDefault(); n.focus(); }
        }
    }

    // ---- program view ----
    function tgtBtn(name) {
        const b = el('button', 'ro-tgt', '＋ ' + t('addHere')); b.type = 'button'; b.dataset.key = 'tgt:' + name;
        b.setAttribute('aria-pressed', String(S.target === name && !S.sel));
        b.setAttribute('aria-label', t('addHereTo', { where: whereText(name) }));
        b.onclick = () => { S.target = name; S.sel = null; S.focusKey = 'tgt:' + name; renderProgram(); updateCounters(); updateWhere(); };
        return b;
    }
    function listView(name, label, nested) {
        const wrap = el(nested ? 'div' : 'section', nested ? 'ro-subl' : 'ro-sec' + (S.target === name && !S.sel ? ' target' : ''));
        const h = el('div', nested ? 'ro-sub-h' : 'ro-sec-h');
        if (label) h.appendChild(el('span', '', label));
        h.appendChild(tgtBtn(name)); wrap.appendChild(h);
        const list = listAt(name) || [], ol = el('ol', 'ro-list'); ol.dataset.list = name;
        list.forEach((b, i) => ol.appendChild(blockView(b, name + '.' + i)));
        if (!list.length && !nested) ol.appendChild(el('li', 'ro-empty', t('emptyList')));
        wrap.appendChild(ol);
        return wrap;
    }
    function blockView(b, path) {
        const li = el('li', 'ro-blk'); li.dataset.path = path;
        const row = el('div', 'ro-row-b');
        const btn = el('button', 'ro-b'); btn.type = 'button'; btn.dataset.key = 'blk:' + path;
        btn.setAttribute('aria-pressed', String(S.sel === path));
        const ic = el('span', 'ro-ico', ICON[b.t]); ic.setAttribute('aria-hidden', 'true');
        btn.append(ic, el('span', '', blockName(b)));
        btn.onclick = () => select(path); btn.onkeydown = e => blockKeys(path, e);
        row.appendChild(btn);
        if (b.t === 'repeat') {
            const dec = el('button', 'ro-step', '−'), inc = el('button', 'ro-step', '+');
            dec.type = inc.type = 'button'; dec.dataset.key = 'dec:' + path; inc.dataset.key = 'inc:' + path;
            dec.setAttribute('aria-label', t('fewerTimes')); inc.setAttribute('aria-label', t('moreTimes'));
            dec.onclick = () => stepRepeat(path, -1); inc.onclick = () => stepRepeat(path, 1);
            row.append(dec, inc);
        }
        li.appendChild(row);
        if (b.t === 'repeat') li.appendChild(listView(path + '.body', '', true));
        if (b.t === 'if') { li.appendChild(listView(path + '.then', t('thenLabel'), true)); li.appendChild(listView(path + '.else', t('elseLabel'), true)); }
        return li;
    }
    function renderProgram() {
        const box = $('ro-prog');
        const fk = S.focusKey || (document.activeElement && document.activeElement.dataset && box.contains(document.activeElement) ? document.activeElement.dataset.key : null);
        S.focusKey = null;
        box.textContent = '';
        box.appendChild(listView('main', t('program'), false));
        if (S.level.allow.blocks.includes('call')) box.appendChild(listView('fn', t('fnTitle'), false));
        if (fk) { const n = [...box.querySelectorAll('[data-key]')].find(x => x.dataset.key === fk); if (n) n.focus(); }
    }

    // ---- the map ----
    function robotState() {
        const L0 = S.level, ev = S.k ? S.trace[S.k - 1] : null;
        const got = new Set();
        for (let i = 0; i < S.k; i++) if (S.trace[i].star) got.add(S.trace[i].y * L0.w + S.trace[i].x);
        return ev ? { x: ev.x, y: ev.y, d: ev.d, crash: !ev.ok, got } : { x: L0.start.x, y: L0.start.y, d: L0.start.d, crash: false, got };
    }
    function paintGrid() {
        const lv = S.level, g = $('ro-grid'), st = robotState();
        g.textContent = ''; g.style.setProperty('--cols', lv.w); g.style.gridTemplateColumns = `repeat(${lv.w}, minmax(0, 1fr))`;
        for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) {
            const ch = lv.tiles[y][x], c = el('div', 'ro-cell');
            const isStar = lv.stars.some(s => s[0] === x && s[1] === y) && !st.got.has(y * lv.w + x);
            let glyph = '';
            if (ch === '#') { c.classList.add('wall'); glyph = '▦'; }
            else if (ch === 'G') { c.classList.add('goal'); glyph = '🏁'; }
            else if (SYM[ch]) { c.classList.add(ch); const s = el('span', 'sym', SYM[ch]); c.appendChild(s); }
            if (isStar) glyph = '⭐';
            if (x === st.x && y === st.y) {
                c.classList.add('robot'); if (st.crash) c.classList.add('crash');
                c.appendChild(el('span', 'bot', '🤖')); c.appendChild(el('span', 'dir', ARROW[st.d]));
            } else if (glyph) c.appendChild(el('span', '', glyph));
            g.appendChild(c);
        }
    }

    // ---- running ----
    function clearRun() {
        if (S.timer) { clearTimeout(S.timer); S.timer = null; }
        S.res = null; S.trace = []; S.k = 0;
        $('ro-trace').textContent = '';
        document.querySelectorAll('#ro-prog .ro-blk.running, #ro-prog .ro-blk.fail').forEach(n => { n.classList.remove('running', 'fail'); });
        document.querySelectorAll('#ro-prog [aria-current]').forEach(n => n.removeAttribute('aria-current'));
    }
    function resetRun() { if (S.res || S.timer) { clearRun(); paintGrid(); msg(''); } }
    function prepare() {
        if (S.res && S.k < S.trace.length) return true;
        clearRun();
        if (!E.cost(S.program)) { msg(t('r_empty'), 'bad'); return false; }
        const v = E.validate(S.level, S.program);
        if (!v.ok) { msg(v.errors.includes('budget') ? t('r_budget', { n: S.level.budget }) : t('r_invalid'), 'bad'); return false; }
        S.res = E.run(S.level, S.program); S.trace = S.res.trace; S.k = 0; S.runs++;
        msg(''); paintGrid();
        say(t('ready', { c: S.level.start.x + 1, r: S.level.start.y + 1, dir: t('dir_' + S.level.start.d) }));
        return true;
    }
    function logLine(text) { const li = el('li', '', text), box = $('ro-trace'); box.appendChild(li); box.scrollTop = box.scrollHeight; }
    /** Shows the next executed block. Returns true while there are more. */
    function advance() {
        if (S.k >= S.trace.length) return false;
        const ev = S.trace[S.k++];
        const more = S.trace.length > MAX_SHOW && S.k >= MAX_SHOW;
        if (S.k <= MAX_SHOW) logLine(I.traceLine(uiLang(), ev, blockAt(ev.path)));
        document.querySelectorAll('#ro-prog .ro-blk.running, #ro-prog .ro-blk.fail').forEach(n => n.classList.remove('running', 'fail'));
        document.querySelectorAll('#ro-prog [aria-current]').forEach(n => n.removeAttribute('aria-current'));
        const li = [...document.querySelectorAll('#ro-prog .ro-blk')].find(n => n.dataset.path === ev.path);
        if (li) { li.classList.add(ev.ok ? 'running' : 'fail'); const b = li.querySelector('.ro-b'); if (b) b.setAttribute('aria-current', 'step'); }
        if (more) { S.k = S.trace.length; logLine('…'); }
        paintGrid();
        return S.k < S.trace.length;
    }
    function tick() {
        S.timer = null;
        if (reduced()) { while (advance()) { /* all at once */ } finishRun(); return; }
        if (advance()) S.timer = setTimeout(tick, DELAY[S.speed]); else finishRun();
    }
    function run() {
        if (S.timer) { clearTimeout(S.timer); S.timer = null; }
        if (S.res && S.k >= S.trace.length) clearRun();
        if (!prepare()) return;
        tick();
    }
    function step() {
        if (S.timer) { clearTimeout(S.timer); S.timer = null; }
        if (S.res && S.k >= S.trace.length) clearRun();
        if (!prepare()) return;
        if (!S.trace.length) { finishRun(); return; }
        if (!advance()) finishRun();
    }
    function finishRun() {
        const r = S.res; if (!r) return;
        const last = S.trace[S.trace.length - 1];
        if (r.status === 'won') { logLine(t('tr_end')); win(); return; }
        S.streak = 0;
        let text;
        if (r.status === 'crash') text = t(last && last.reason === 'edge' ? 'r_edge' : 'r_wall', { n: last ? last.step : 0 });
        else if (r.status === 'limit') text = t('r_limit', { n: r.steps });
        else if (r.status === 'depth') text = t('r_depth');
        else if (r.atGoal) text = t('r_stars', { a: r.collected, b: r.total });
        else text = t('r_lost', { c: r.x + 1, r: r.y + 1 });
        if (r.status === 'lost') logLine(t('tr_end'));
        msg(text, 'bad');
    }

    // ---- hint ----
    function clearFlash() { document.querySelectorAll('.ro-pal.flash, .ro-b.flash, .ro-step.flash').forEach(n => n.classList.remove('flash')); }
    function hint() {
        const box = $('ro-helpbox'); clearFlash(); S.hints++;
        const h = S.level.sol ? E.hint(S.program, S.level.sol) : null;
        box.hidden = false;
        if (!S.level.sol) box.textContent = t('h_none');
        else if (!h) box.textContent = t('h_done');
        else if (h.kind === 'add') {
            box.textContent = t('h_add', { b: blockName(h.block), where: t('hw_' + lastSeg(h.list)) });
            const k = h.block.t === 'if' ? 'if:' + h.block.c : h.block.t, p = [...document.querySelectorAll('.ro-pal')].find(n => n.dataset.block === k);
            if (p) p.classList.add('flash');
        } else if (h.kind === 'times') {
            box.textContent = t('h_times', { n: h.index + 1, where: t('hw_' + lastSeg(h.list)), m: h.n });
            const b = [...document.querySelectorAll('#ro-prog .ro-step')].find(n => n.dataset.key === 'inc:' + h.list + '.' + h.index);
            if (b) b.classList.add('flash');
        } else {
            box.textContent = t('h_remove', { n: h.index + 1, where: t('hw_' + lastSeg(h.list)) });
            const b = [...document.querySelectorAll('#ro-prog .ro-b')].find(n => n.dataset.key === 'blk:' + h.list + '.' + h.index);
            if (b) b.classList.add('flash');
        }
    }

    // ---- end ----
    function win() {
        const lv = S.level, used = E.cost(S.program), st = E.stars(used, lv.min);
        S.finished = true; S.streak = S.runs === 1 ? S.streak + 1 : 0; S.best = Math.max(S.best, S.streak);
        const first = !(S.prog.levels[lv.id] && S.prog.levels[lv.id].stars);
        if (!lv.id.startsWith('g-')) {
            const rec = S.prog.levels[lv.id] || { stars: 0, best: used };
            rec.stars = Math.max(rec.stars, st); rec.best = Math.min(rec.best || used, used); S.prog.levels[lv.id] = rec;
        } else S.prog.endless++;
        S.prog.solved++; saveProg();
        S.lastWin = { used, stars: st, first };
        $('ro-trophy').textContent = st >= 3 ? '🏆' : st === 2 ? '⭐' : '💪';
        const box = $('ro-stars'); box.textContent = '';
        for (let i = 0; i < 3; i++) box.appendChild(el('span', 'ro-star' + (i < st ? ' on' : ''), '★'));
        $('ro-endtitle').textContent = t('endTitle');
        $('ro-endtext').textContent = used <= lv.min ? t('endPerfect', { n: used }) : t('endText', { n: used, m: lv.min });
        const endless = lv.id.startsWith('g-'), idx = bandLevels(lv.band).indexOf(lv), hasNext = endless || idx + 1 < bandLevels(lv.band).length;
        $('ro-next').textContent = endless ? t('endlessNext') : t('next'); $('ro-next').hidden = !hasNext;
        if (!hasNext) $('ro-endtext').textContent += ' ' + t('noMore');
        $('ro-again').textContent = used > lv.min ? t('improve') : t('again'); $('ro-home-btn').textContent = t('home');
        show('ro-end'); focusOn($('ro-endtitle'));
        const j = J(); if (j && st >= 3) j.levelUp($('ro-trophy'));
        saveStats(true);
    }
    function abandon() { if (S.level && !S.finished && S.runs > 0) { S.finished = true; saveStats(false); } }
    async function saveStats(solved) {
        if (!S.user || typeof PlatformFirestore === 'undefined') return;
        try {
            await PlatformFirestore.updateGameStats(S.user.uid, GAME_ID, {
                correctAnswers: solved ? 1 : 0, totalQuestions: 1, totalAttempts: Math.max(1, S.runs), bestStreak: S.best,
                elapsedSeconds: Math.round((Date.now() - S.t0) / 1000), level: bandIndex() + 1, operation: conceptId(S.level) });
        } catch (e) { console.warn('[Robot] stats not saved', e); }
        if (solved) achieve();
    }
    async function achieve() {
        if (!PlatformFirestore.unlockAchievement) return;
        const c = conceptId(S.level), got = ['ro_first'];
        if (S.lastWin && S.lastWin.stars >= 3) got.push('ro_stars3');
        if (c === 'repeat' || c === 'nest') got.push('ro_repeat');
        if (c === 'if') got.push('ro_if');
        if (c === 'fn') got.push('ro_fn');
        if (S.prog.endless >= 5) got.push('ro_endless5');
        try {
            const have = (await PlatformFirestore.getAchievements(S.user.uid, GAME_ID)).unlockedAchievements || [];
            for (const id of got.filter(i => !have.includes(i))) {
                await PlatformFirestore.unlockAchievement(S.user.uid, GAME_ID, id);
                if (window.PlatformHeader && PlatformHeader.showToast) PlatformHeader.showToast(NAMES[id] + ' ' + t('ach_' + id), 'success', 4500);
            }
        } catch (e) { console.warn('[Robot] achievements not saved', e); }
    }

    // ---- navigation ----
    function toHome() { abandon(); clearRun(); renderHome(); show('ro-home'); focusOn($('ro-h1')); }
    function nextLevel() {
        const lv = S.level;
        if (lv.id.startsWith('g-')) { const n = S.session && S.session.next(); if (n) startLevel(n); else { toHome(); } return; }
        const list = bandLevels(lv.band), i = list.indexOf(lv);
        if (list[i + 1]) startLevel(list[i + 1]); else toHome();
    }
    function startEndless() {
        const seed = seedFromUrl(); S.session = E.createSession(S.band, seed !== null ? seed : Math.floor(Math.random() * 2147483647), bandLevels(S.band));
        const first = S.session.next();
        if (first) startLevel(first);
    }
    function onKey(e) {
        if ($('ro-play').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === 'Escape') { e.preventDefault(); $('ro-quit').click(); }
    }
    function guard(btn, fn) { btn.onclick = () => { if (btn.getAttribute('aria-disabled') === 'true') return; fn(); }; }

    function init() {
        if (!DATA) { $('ro-sub').textContent = t('loadError'); return; }
        try { S.levels = DATA.LEVELS.map(d => E.parseLevel(d)); } catch (e) { $('ro-sub').textContent = t('loadError'); return; }
        S.band = defaultBand();
        $('ro-quit').onclick = toHome; $('ro-lesson-back').onclick = () => { if (S.from === 'play') { show('ro-play'); } else toHome(); };
        $('ro-lesson-go').onclick = leaveLesson; $('ro-hint').onclick = hint;
        $('ro-rule').onclick = () => showLesson(conceptId(S.level), 'play');
        $('ro-run').onclick = run; $('ro-step').onclick = step; $('ro-reset').onclick = () => { resetRun(); msg(''); };
        guard($('ro-up'), () => move(-1)); guard($('ro-down'), () => move(1)); guard($('ro-del'), removeSel);
        $('ro-endless-go').onclick = startEndless;
        $('ro-next').onclick = nextLevel; $('ro-again').onclick = () => startLevel(S.level); $('ro-home-btn').onclick = toHome;
        document.addEventListener('keydown', onKey);
        loadProg(); renderHome(); show('ro-home');
        if (window.PlatformAuth && PlatformAuth.onAuthStateChanged) PlatformAuth.onAuthStateChanged(u => { S.user = u || null; loadProg(); if (!$('ro-home').hidden) renderHome(); });
        window.addEventListener('platformLanguageChanged', () => {
            if (!$('ro-home').hidden) renderHome();
            else if (!$('ro-play').hidden) paintStatic();
        });
        const j = J(); if (j && j.mountSoundToggle) j.mountSoundToggle($('ro-tools'));
    }
    return { init, _S: S };
})();
