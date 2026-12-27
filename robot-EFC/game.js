/**
 * Programa al robot v2: build a program with blocks to guide a robot to the goal, learn first.
 * The game opens on a playable level (where the child left off, or the first level without stars): no home screen.
 * A compact bar (levels drawer, previous and next) replaces the menu. Modes (PRIMM and Use-Modify-Create): challenges (make),
 * predict (where does the robot stop), fix (a program with one bug), complete (blocks missing), create (draw a maze, prove it, share a
 * code) and endless (seeded levels). The robot on the map is a button (tap = run). A read-only code view shows the same program as text.
 * The program is a plain AST that engine.js interprets (no eval, hard step and depth limits). Strings live in i18n.js.
 * Progress is stored per player on this device; stats go to the platform (updateGameStats, numeric fields) when somebody is signed in.
 * Test hooks: ?seed=123 makes endless levels and tasks reproducible; ?lvl=CODE opens a shared maze; RobotGame._S exposes the state.
 */
const RobotGame = (() => {
    'use strict';
    const E = (typeof RobotEngine !== 'undefined') ? RobotEngine : require('./engine.js');
    const I = (typeof RobotI18n !== 'undefined') ? RobotI18n : require('./i18n.js');
    const DATA = (typeof RobotData !== 'undefined') ? RobotData : null;

    const GAME_ID = 'robot', MAX_SHOW = 400, DELAY = { slow: 900, normal: 450, fast: 120 }, MAX_HIST = 50, MAX_MINE = 12;
    const ICON = { fwd: '⬆', left: '↶', right: '↷', repeat: '🔁', if: '❓', while: '🔄', call: '📦' };
    const SYM = { r: '●', b: '■', y: '▲' };
    const ARROW = ['▲', '▶', '▼', '◀'];
    const MODES = ['ladder', 'predict', 'fix', 'complete', 'create', 'endless'];
    const TASK_MODES = ['predict', 'fix', 'complete'];
    const MODE_KEY = { ladder: 'modeLadder', predict: 'modePredict', fix: 'modeFix', complete: 'modeComplete', create: 'modeCreate', endless: 'modeEndless' };
    const LESSON_OF = { seq: 'seq', collect: 'collect', repeat: 'repeat', if: 'if', nest: 'nest', fn: 'fn', loop: 'repeat', cond: 'if', func: 'fn', stairs: 'repeat', while: 'while', sense: 'sense', corridor: 'while' };
    const NAMES = { ro_first: '🥇', ro_stars3: '⭐', ro_repeat: '🔁', ro_if: '🎨', ro_fn: '📦', ro_endless5: '♾️' };
    const F = { t: 'fwd' }, L = { t: 'left' }, R = { t: 'right' }, CALL = { t: 'call' };
    const rep = (n, body) => ({ t: 'repeat', n, body });
    const cond = (c, a, b) => ({ t: 'if', c, then: a, else: b || [] });
    const wh = (c, body) => ({ t: 'while', c, body });
    const EXAMPLES = {
        seq: [{ main: [F, F] }, { main: [F, R, F] }],
        collect: [{ main: [F] }, { main: [L, F, R, F] }],
        repeat: [{ main: [rep(4, [F])] }, { main: [rep(3, [F, R])] }],
        if: [{ main: [rep(6, [F, cond('r', [R])])] }, { main: [rep(6, [F, cond('r', [R], [L])])] }],
        nest: [{ main: [rep(3, [rep(3, [F]), R])] }, { main: [rep(3, [rep(2, [F]), R])] }],
        fn: [{ main: [CALL, CALL, CALL], fn: [F, F, R] }, { main: [CALL, L, CALL], fn: [F, F] }],
        while: [{ main: [wh('f', [F])] }, { main: [wh('n', [F])] }],
        sense: [{ main: [rep(6, [F, cond('w', [R])])] }, { main: [rep(6, [cond('w', [R], [F])])] }],
    };
    const TOOLS = [['start', 'S'], ['goal', 'G'], ['wall', '#'], ['floor', '.'], ['star', '*'], ['r', 'r'], ['b', 'b'], ['y', 'y']];
    const TOOL_ICON = { start: '🤖', goal: '🏁', wall: '▦', floor: '·', star: '⭐', r: '●', b: '■', y: '▲' };

    const S = { band: 'b56', mode: 'ladder', user: null, prog: null, levels: [], level: null, session: null, tsession: null, task: null, taskN: 0, program: { main: [], fn: [] },
                target: 'main', sel: null, hist: [], focusKey: null, res: null, trace: [], k: 0, timer: null, speed: 'normal', runs: 0, hints: 0, streak: 0, best: 0, t0: 0,
                finished: false, lastWin: null, picked: null, edit: null, code: '', codeOpen: null, drawer: false, lessonOpen: false, readonly: false };
    const $ = id => document.getElementById(id);
    const uiLang = () => ((window.PlatformI18n && PlatformI18n.currentLanguage) || 'es').slice(0, 2);
    const t = (k, v) => I.t(uiLang(), k, v);
    const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
    const J = () => (typeof window !== 'undefined' && window.Juice) || null;
    const reduced = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const seedFromUrl = () => { const v = new URLSearchParams(location.search).get('seed'); return v !== null && /^\d+$/.test(v) ? Number(v) : null; };
    const newSeed = () => { const s = seedFromUrl(); return s !== null ? s : Math.floor(Math.random() * 2147483647); };
    const say = msg => { $('ro-live').textContent = ''; $('ro-live').textContent = msg; };
    const bandIndex = () => E.BANDS.indexOf(S.band);
    const clone = o => JSON.parse(JSON.stringify(o));
    const bandLevels = band => S.levels.filter(l => l.band === band);
    const isTask = () => TASK_MODES.includes(S.mode);
    const playsLevel = () => S.mode !== 'create';

    // ---- storage (per player, device-local) ----
    function owner() {
        const u = S.user; if (!u) return 'guest';
        let pid = null; try { pid = PlatformFirestore._pid(u.uid); } catch (e) { /* no profile */ }
        return u.uid + (pid ? '_' + pid : '');
    }
    const key = () => 'robot_prog_' + owner();
    const freshProg = () => ({ levels: {}, lessons: {}, solved: 0, endless: 0, last: null, modes: { predict: { n: 0, right: 0 }, fix: { n: 0 }, complete: { n: 0 }, create: { n: 0 } }, mine: [] });
    function loadProg() {
        S.progKey = key();
        let p; try { p = JSON.parse(localStorage.getItem(S.progKey)); } catch (e) { p = null; }
        const base = freshProg();
        S.prog = Object.assign(base, p && typeof p === 'object' ? p : {});
        S.prog.modes = Object.assign(base.modes, S.prog.modes || {});
        if (!Array.isArray(S.prog.mine)) S.prog.mine = [];
    }
    // Never write progress loaded for another owner (guest or account before the profile is known) over this owner's.
    function saveProg() { if (key() !== S.progKey) return; try { localStorage.setItem(key(), JSON.stringify(S.prog)); } catch (e) { /* storage full or blocked */ } }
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
    const ownerBlock = name => (lastSeg(name) === 'body' ? blockAt(name.slice(0, name.lastIndexOf('.'))) : null);
    const whereKey = (prefix, name) => { const b = ownerBlock(name); return prefix + (b && b.t === 'while' ? 'while' : lastSeg(name)); };
    const whereText = name => t(whereKey('where_', name));
    const blockName = b => I.blockName(uiLang(), b);

    // ---- screens, drawer, chips ----
    const SCREENS = ['ro-play', 'ro-end'];
    function show(id) { SCREENS.forEach(s => { $(s).hidden = s !== id; }); window.scrollTo(0, 0); }
    function focusOn(node) { if (node) { node.setAttribute('tabindex', '-1'); node.focus({ preventScroll: true }); } }
    function chips(boxId, label, entries, current, onPick) {
        const box = $(boxId); box.textContent = '';
        box.setAttribute('aria-label', label);
        box.appendChild(el('span', 'ro-rowlabel', label));
        entries.forEach(([val, text]) => {
            const b = el('button', 'ro-chip', text); b.type = 'button'; b.dataset.value = val;
            b.setAttribute('aria-pressed', String(val === current));
            b.onclick = () => { onPick(val); const n = [...$(boxId).querySelectorAll('.ro-chip')].find(x => x.dataset.value === val); if (n) n.focus(); };
            box.appendChild(b);
        });
    }
    function toggleDrawer(open) {
        S.drawer = open; $('ro-drawer').hidden = !open; $('ro-levels-btn').setAttribute('aria-expanded', String(open));
        if (open) renderDrawer();
    }
    function renderDrawer() {
        $('ro-drawer-h').textContent = t('drawerTitle'); $('ro-drawer-close').textContent = t('drawerClose'); $('ro-drawer').setAttribute('aria-label', t('drawerTitle'));
        $('ro-note').textContent = t('saved');
        chips('ro-bands', t('ageLabel'), [['b56', '5-6'], ['b78', '7-8'], ['b910', '9-10'], ['b1112', '11-12']], S.band, v => { S.band = v; startMode(S.mode); renderDrawer(); });
        chips('ro-modes', t('modeLabel'), MODES.map(m => [m, t(MODE_KEY[m])]), S.mode, v => { toggleDrawer(false); startMode(v); });
        $('ro-ladder-box').hidden = S.mode !== 'ladder';
        $('ro-ladder-h').textContent = t('ladderTitle');
        const box = $('ro-ladder'); box.textContent = '';
        bandLevels(S.band).forEach((lv, i) => {
            const best = (S.prog.levels[lv.id] || {}).stars || 0;
            const li = el('li'), b = el('button', 'ro-lv'); b.type = 'button'; b.dataset.level = lv.id;
            b.setAttribute('aria-label', best ? t('levelStars', { n: i + 1, s: best }) : t('levelNone', { n: i + 1 }));
            if (S.level && S.level.id === lv.id && S.mode === 'ladder') b.setAttribute('aria-current', 'true');
            b.append(el('span', 'ro-lv-n', String(i + 1)));
            const st = el('span', 'ro-lv-s'); st.setAttribute('aria-hidden', 'true');
            for (let k = 0; k < 3; k++) st.appendChild(el('span', k < best ? '' : 'off', k < best ? '★' : '☆'));
            b.appendChild(st);
            b.onclick = () => { toggleDrawer(false); S.mode = 'ladder'; startLevel(lv); };
            li.appendChild(b); box.appendChild(li);
        });
        $('ro-basque').hidden = uiLang() !== 'eu'; $('ro-basque').textContent = t('basqueNote');
    }

    // ---- idea card (lesson) ----
    function staticList(list) {
        const ol = el('ol');
        list.forEach(b => {
            const li = el('li', '', ICON[b.t] + ' ' + blockName(b));
            if (b.t === 'repeat' || b.t === 'while') li.appendChild(staticList(b.body));
            if (b.t === 'if') { li.appendChild(staticList(b.then)); if (b.else.length) { li.appendChild(el('span', '', t('elseLabel') + ':')); li.appendChild(staticList(b.else)); } }
            ol.appendChild(li);
        });
        return ol;
    }
    const conceptId = level => LESSON_OF[level && level.concept] || 'seq';
    function showLesson(id, focus) {
        const l = I.lesson(uiLang(), id);
        S.lessonOpen = id; $('ro-lesson').hidden = false;
        $('ro-lesson-h').textContent = l.title; $('ro-lesson-body').textContent = l.body; $('ro-lesson-ex-h').textContent = t('lessonExamples');
        $('ro-lesson-more').open = false;
        const ul = $('ro-lesson-ex'); ul.textContent = '';
        EXAMPLES[id].forEach((p, i) => {
            const li = el('li');
            li.appendChild(el('p', '', l['ex' + (i + 1)]));
            const box = el('div', 'ro-ex-prog');
            box.appendChild(el('span', '', t('program') + ':')); box.appendChild(staticList(p.main));
            if (p.fn) { box.appendChild(el('span', '', t('fnTitle') + ':')); box.appendChild(staticList(p.fn)); }
            li.appendChild(box);
            const prog = { main: clone(p.main), fn: clone(p.fn || []) };
            if (playsLevel() && !S.readonly && S.level && E.validate(S.level, prog).ok) {
                const b = el('button', 'ro-tool ro-try-ex', t('tryExample')); b.type = 'button';
                b.onclick = () => tryExample(prog);
                li.appendChild(b);
            }
            ul.appendChild(li);
        });
        $('ro-lesson-go').textContent = t('hideIdea');
        if (focus) focusOn($('ro-lesson-h'));
    }
    function hideLesson() {
        if (S.lessonOpen) { S.prog.lessons[S.lessonOpen] = true; saveProg(); }
        S.lessonOpen = false; $('ro-lesson').hidden = true;
    }
    function tryExample(prog) {
        snap(); resetRun(); S.program = clone(prog); S.sel = null; S.target = 'main';
        hideLesson(); renderProgram(); updateCounters(); updateWhere(); msg(t('exampleLoaded'), 'ok');
        const b = $('ro-run'); if (b) b.focus();
    }

    // ---- starting things ----
    function pickLevel() {
        const list = bandLevels(S.band), last = S.prog.last;
        const byId = last && last.band === S.band && list.find(l => l.id === last.id);
        const st = l => (S.prog.levels[l.id] || {}).stars || 0;
        if (byId && st(byId) === 0) return byId;
        return list.find(l => st(l) === 0) || byId || list[0];
    }
    function begin(level, program) {
        abandon();
        S.level = level; S.program = program || { main: [], fn: [] }; S.target = 'main'; S.sel = null; S.hist = []; S.runs = 0; S.hints = 0; S.t0 = Date.now();
        S.finished = false; S.picked = null; S.lastWin = null;
        S.readonly = S.mode === 'predict';
        clearRun();
        const c = conceptId(level);
        enterPlay();
        if (['ladder', 'endless', 'fix', 'complete'].includes(S.mode) && !S.prog.lessons[c]) showLesson(c, false);
        else { S.lessonOpen = false; $('ro-lesson').hidden = true; }
    }
    function startLevel(level) { S.task = null; S.mode = 'ladder'; begin(level); }
    function startMode(mode) {
        abandon(); S.mode = mode; S.task = null; S.edit = null; clearRun();
        if (mode === 'ladder') { S.task = null; begin(pickLevel()); }
        else if (mode === 'endless') startEndless();
        else if (mode === 'create') startCreate();
        else { S.taskN = 0; S.tsession = E.createTaskSession(mode, S.band, newSeed(), bandLevels(S.band)); nextTask(); }
    }
    function nextTask() {
        msg(t('preparing')); $('ro-nexttask').hidden = true;
        setTimeout(() => {
            const task = S.tsession && S.tsession.next();
            if (!task) { msg(t('noTask'), 'bad'); return; }
            S.taskN++;
            S.task = { kind: S.mode, sol: task.sol, answer: task.answer || null, start: clone(task.program), tries: 0, revealed: false };
            begin(task.level, S.mode === 'predict' || S.mode === 'fix' || S.mode === 'complete' ? { main: clone(task.program.main), fn: clone(task.program.fn || []) } : null);
        }, 20);
    }
    function startEndless() {
        S.mode = 'endless'; S.session = E.createSession(S.band, newSeed(), bandLevels(S.band));
        msg(t('preparing'));
        setTimeout(() => { const first = S.session.next(); if (first) begin(first); else msg(t('noTask'), 'bad'); }, 20);
    }

    // ---- level screen ----
    function levelTitle() {
        if (S.mode === 'ladder') { const list = bandLevels(S.band); return t('levelOf', { n: list.indexOf(S.level) + 1, m: list.length }); }
        if (S.mode === 'create') return t('modeCreate');
        if (S.mode === 'mine') return t('modeCreate');
        return t(MODE_KEY[S.mode]) + (S.taskN && isTask() ? ' ' + S.taskN : '');
    }
    function paintStatic() {
        const lv = S.level;
        $('ro-play-h').textContent = levelTitle();
        $('ro-levels-btn').textContent = '☰ ' + t('levelsBtn');
        $('ro-prev').setAttribute('aria-label', t('prevLevel')); $('ro-nextlv').setAttribute('aria-label', t('nextLevel'));
        const nav = S.mode === 'ladder';
        $('ro-prev').setAttribute('aria-disabled', String(!(nav && bandLevels(S.band).indexOf(lv) > 0)));
        $('ro-nextlv').setAttribute('aria-disabled', String(!(nav || S.mode === 'endless' || isTask())));
        const taskKey = { predict: 'task_predict', fix: 'task_fix', complete: 'task_complete', create: 'task_create', mine: 'task_mine' }[S.mode];
        $('ro-task').textContent = taskKey ? t(taskKey) : '';
        if (lv) $('ro-grid').setAttribute('aria-label', t('mapLabel') + '. ' + I.describe(uiLang(), E.facts(lv)));
        else $('ro-grid').setAttribute('aria-label', t('task_create'));
        $('ro-play').classList.toggle('ro-big', S.band === 'b56');
        $('ro-hint').textContent = '💡 ' + t('hint'); $('ro-rule').textContent = '📖 ' + t('rule'); $('ro-undo').textContent = '↩ ' + t('undo');
        $('ro-run').textContent = S.mode === 'predict' ? '✔ ' + t('check') : '▶ ' + t('run'); $('ro-step').textContent = '⏭ ' + t('step'); $('ro-reset').textContent = '⟲ ' + t('reset');
        $('ro-nexttask').textContent = S.mode === 'mine' ? t('editMaze') : t('nextTask');
        $('ro-palette-h').textContent = t('paletteLabel'); $('ro-trace-h').textContent = t('tr_title'); $('ro-trace').setAttribute('aria-label', t('tr_title'));
        $('ro-up').textContent = '⬆ ' + t('moveUp'); $('ro-down').textContent = '⬇ ' + t('moveDown'); $('ro-del').textContent = '🗑 ' + t('remove');
        $('ro-edit').setAttribute('aria-label', t('editLabel'));
        $('ro-code-sum').textContent = t('codeView'); $('ro-code').setAttribute('aria-label', t('codeLabel'));
        $('ro-share-help').textContent = t('shareHelp'); $('ro-codelabel').textContent = t('codeFieldLabel'); $('ro-copy').textContent = t('copyLink'); $('ro-load').textContent = t('loadCode');
        const editing = S.mode === 'create';
        $('ro-editor').hidden = !editing; $('ro-share').hidden = !(editing || S.mode === 'mine'); $('ro-controls').hidden = editing;
        $('ro-right').hidden = editing; $('ro-count').hidden = editing;
        $('ro-build').hidden = S.readonly; $('ro-hint').hidden = S.readonly || editing; $('ro-undo').hidden = S.readonly;
        $('ro-rule').hidden = S.readonly || editing || S.mode === 'mine';
        $('ro-nexttask').hidden = !(S.mode === 'mine' || (S.task && S.task.revealed));
        $('ro-reset').hidden = S.readonly && !(S.task && S.task.revealed);
        enterSpeed(); renderPalette(); renderProgram(); updateCounters(); updateWhere();
    }
    function enterPlay() {
        const lv = S.level;
        $('ro-helpbox').hidden = true;
        if (S.mode !== 'mine' && S.mode !== 'create') { S.prog.last = { mode: S.mode, band: S.band, id: lv.id }; saveProg(); }
        if (S.codeOpen === null) $('ro-codebox').open = S.band === 'b1112';
        paintStatic(); paintGrid();
        msg('');
        show('ro-play'); focusOn($('ro-play-h'));
        if (S.mode === 'ladder' && lv.id === 'b56-01' && !(S.prog.levels[lv.id] || {}).stars) hint(true);
    }
    function enterSpeed() {
        chips('ro-speed', t('speed'), [['slow', '🐢 ' + t('speedSlow')], ['normal', '🚶 ' + t('speedNormal')], ['fast', '🐇 ' + t('speedFast')]], S.speed, v => { S.speed = v; enterSpeed(); });
    }

    // ---- palette ----
    function paletteSpecs() {
        const a = S.level.allow, out = [];
        for (const b of a.blocks) {
            if (b === 'sense') continue;
            if (b === 'if') a.colors.forEach(c => out.push({ t: 'if', c }));
            else if (b === 'while') E.WHILE_CONDS.forEach(c => out.push({ t: 'while', c }));
            else out.push({ t: b });
        }
        return out;
    }
    const specKey = s => (s.t === 'if' ? 'if:' + s.c : s.t === 'while' ? 'while:' + s.c : s.t);
    function newBlock(s) {
        if (s.t === 'repeat') return { t: 'repeat', n: 2, body: [] };
        if (s.t === 'if') return { t: 'if', c: s.c, then: [], else: [] };
        if (s.t === 'while') return { t: 'while', c: s.c, body: [] };
        return { t: s.t };
    }
    function renderPalette() {
        const box = $('ro-palette'); box.textContent = ''; box.setAttribute('aria-label', t('paletteLabel'));
        if (!S.level || S.readonly) return;
        paletteSpecs().forEach(s => {
            const sample = s.t === 'repeat' ? { t: 'repeat', n: 2 } : s;
            const b = el('button', 'ro-pal'); b.type = 'button'; b.dataset.block = specKey(s);
            const ic = el('span', 'ro-ico', ICON[s.t]); ic.setAttribute('aria-hidden', 'true');
            b.append(ic, el('span', '', s.t === 'repeat' ? t('b_repeat', { n: '…' }) : blockName(sample)));
            b.onclick = () => add(s); box.appendChild(b);
        });
    }
    function updateCounters() {
        if (!S.level) return;
        const n = E.cost(S.program), full = n >= S.level.budget;
        $('ro-count').textContent = t('blocksCount', { n, m: S.level.budget });
        document.querySelectorAll('.ro-pal').forEach(b => b.setAttribute('aria-disabled', String(full)));
        ['ro-up', 'ro-down', 'ro-del'].forEach(id => $(id).setAttribute('aria-disabled', String(!S.sel)));
        $('ro-undo').setAttribute('aria-disabled', String(!S.hist.length));
    }
    function updateWhere() {
        const b = S.sel && blockAt(S.sel);
        $('ro-where').textContent = b ? t('selected', { b: blockName(b) }) : t('noSelection', { where: whereText(S.target) });
    }
    function msg(text, cls) { const m = $('ro-msg'); m.textContent = text; m.className = 'ro-msg' + (cls ? ' ' + cls : ''); }

    // ---- editing (every edit can be undone) ----
    function snap() { S.hist.push(JSON.stringify(S.program)); if (S.hist.length > MAX_HIST) S.hist.shift(); }
    function undo() {
        if (!S.hist.length || S.readonly) return;
        resetRun(); S.program = JSON.parse(S.hist.pop()); S.sel = null; S.target = 'main';
        renderProgram(); updateCounters(); updateWhere();
    }
    function add(spec) {
        if (S.readonly) return;
        resetRun();
        if (E.cost(S.program) >= S.level.budget) { msg(t('r_budget', { n: S.level.budget }), 'bad'); return; }
        clearFlash(); snap();
        const b = newBlock(spec);
        let name = S.target, index;
        if (S.sel && blockAt(S.sel)) { const p = parentOf(S.sel); name = p.list; index = p.index + 1; }
        let list = listAt(name);
        if (!list) { name = 'main'; list = S.program.main; }
        if (index === undefined) index = list.length;
        list.splice(index, 0, b);
        const path = name + '.' + index;
        S.sel = null; S.target = (b.t === 'repeat' || b.t === 'while') ? path + '.body' : b.t === 'if' ? path + '.then' : name;
        renderProgram(); updateCounters(); updateWhere();
        say(whereText(name) + ': ' + blockName(b));
    }
    function select(path) { S.sel = S.sel === path ? null : path; S.focusKey = 'blk:' + path; renderProgram(); updateCounters(); updateWhere(); }
    function removeSel() {
        if (!S.sel) return;
        resetRun(); snap();
        const p = parentOf(S.sel), list = listAt(p.list);
        if (!list) return;
        list.splice(p.index, 1);
        S.sel = null; S.target = p.list;
        S.focusKey = list[p.index] ? 'blk:' + p.list + '.' + p.index : 'tgt:' + p.list;
        renderProgram(); updateCounters(); updateWhere();
    }
    function move(dir) {
        if (!S.sel) return;
        const p = parentOf(S.sel), list = listAt(p.list), j = p.index + dir;
        if (!list || j < 0 || j >= list.length) return;
        resetRun(); snap();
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
        snap(); b.n = n; S.focusKey = (delta > 0 ? 'inc:' : 'dec:') + path;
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
        const wrap = el(nested ? 'div' : 'section', nested ? 'ro-subl' : 'ro-sec' + (S.target === name && !S.sel && !S.readonly ? ' target' : ''));
        const h = el('div', nested ? 'ro-sub-h' : 'ro-sec-h');
        if (label) h.appendChild(el('span', '', label));
        if (!S.readonly) h.appendChild(tgtBtn(name));
        if (label || !S.readonly) wrap.appendChild(h);
        const list = listAt(name) || [], ol = el('ol', 'ro-list'); ol.dataset.list = name;
        list.forEach((b, i) => ol.appendChild(blockView(b, name + '.' + i)));
        if (!list.length && !nested) ol.appendChild(el('li', 'ro-empty', S.readonly ? '' : t('emptyList')));
        wrap.appendChild(ol);
        return wrap;
    }
    function blockView(b, path) {
        const li = el('li', 'ro-blk'); li.dataset.path = path;
        const row = el('div', 'ro-row-b');
        const btn = el(S.readonly ? 'div' : 'button', 'ro-b' + (S.readonly ? ' static' : ''));
        const ic = el('span', 'ro-ico', ICON[b.t]); ic.setAttribute('aria-hidden', 'true');
        btn.append(ic, el('span', '', blockName(b)));
        if (!S.readonly) {
            btn.type = 'button'; btn.dataset.key = 'blk:' + path; btn.setAttribute('aria-pressed', String(S.sel === path));
            btn.onclick = () => select(path); btn.onkeydown = e => blockKeys(path, e);
        }
        row.appendChild(btn);
        if (b.t === 'repeat' && !S.readonly) {
            const dec = el('button', 'ro-step', '−'), inc = el('button', 'ro-step', '+');
            dec.type = inc.type = 'button'; dec.dataset.key = 'dec:' + path; inc.dataset.key = 'inc:' + path;
            dec.setAttribute('aria-label', t('fewerTimes')); inc.setAttribute('aria-label', t('moreTimes'));
            dec.onclick = () => stepRepeat(path, -1); inc.onclick = () => stepRepeat(path, 1);
            row.append(dec, inc);
        }
        li.appendChild(row);
        if (b.t === 'repeat' || b.t === 'while') li.appendChild(listView(path + '.body', '', true));
        if (b.t === 'if') { li.appendChild(listView(path + '.then', t('thenLabel'), true)); li.appendChild(listView(path + '.else', t('elseLabel'), true)); }
        return li;
    }
    function renderProgram() {
        const box = $('ro-prog');
        const fk = S.focusKey || (document.activeElement && document.activeElement.dataset && box.contains(document.activeElement) ? document.activeElement.dataset.key : null);
        S.focusKey = null;
        box.textContent = '';
        box.appendChild(listView('main', t('program'), false));
        if (S.level && (S.level.allow.blocks.includes('call') || (S.program.fn && S.program.fn.length))) box.appendChild(listView('fn', t('fnTitle'), false));
        if (fk) { const n = [...box.querySelectorAll('[data-key]')].find(x => x.dataset.key === fk); if (n) n.focus(); }
        renderCode();
    }
    function renderCode() {
        const box = $('ro-code'); box.textContent = '';
        E.toCode(S.program, I.codeWords(uiLang())).forEach(line => {
            const s = el('span', 'ro-cl', line.text || ' '); if (line.path) s.dataset.path = line.path; box.appendChild(s);
        });
    }

    // ---- the map ----
    function robotState() {
        const L0 = S.level, ev = S.k ? S.trace[S.k - 1] : null;
        const got = new Set();
        for (let i = 0; i < S.k; i++) if (S.trace[i].star) got.add(S.trace[i].y * L0.w + S.trace[i].x);
        return ev ? { x: ev.x, y: ev.y, d: ev.d, crash: !ev.ok, got } : { x: L0.start.x, y: L0.start.y, d: L0.start.d, crash: false, got };
    }
    function paintGrid() {
        if (S.mode === 'create' && S.edit) { paintEditor(); return; }
        const lv = S.level, g = $('ro-grid'), st = robotState();
        g.textContent = ''; g.style.setProperty('--cols', lv.w); g.style.gridTemplateColumns = `repeat(${lv.w}, minmax(0, 1fr))`;
        const pick = S.mode === 'predict';
        for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) {
            const ch = lv.tiles[y][x];
            const isRobot = x === st.x && y === st.y;
            const asButton = pick ? ch !== '#' : isRobot;
            const c = el(asButton ? 'button' : 'div', 'ro-cell');
            const isStar = lv.stars.some(s => s[0] === x && s[1] === y) && !st.got.has(y * lv.w + x);
            let glyph = '';
            if (ch === '#') { c.classList.add('wall'); glyph = '▦'; }
            else if (ch === 'G') { c.classList.add('goal'); glyph = '🏁'; }
            else if (SYM[ch]) { c.classList.add(ch); c.appendChild(el('span', 'sym', SYM[ch])); }
            if (isStar) glyph = '⭐';
            if (isRobot) {
                c.classList.add('robot'); if (st.crash) c.classList.add('crash');
                c.appendChild(el('span', 'bot', '🤖')); c.appendChild(el('span', 'dir', ARROW[st.d]));
            } else if (glyph) c.appendChild(el('span', '', glyph));
            if (asButton) {
                c.type = 'button'; c.dataset.cell = x + ',' + y;
                if (pick) {
                    c.setAttribute('aria-label', t('cellLabel', { c: x + 1, r: y + 1 }) + (isRobot ? ', ' + t('tile_start') : ''));
                    if (S.picked && S.picked.x === x && S.picked.y === y) { c.classList.add('picked'); c.setAttribute('aria-pressed', 'true'); } else c.setAttribute('aria-pressed', 'false');
                    if (S.task && S.task.revealed && S.task.answer.x === x && S.task.answer.y === y) c.classList.add('answer');
                    c.onclick = () => pickCell(x, y);
                } else {
                    c.classList.add('bot-btn'); c.id = 'ro-robot';
                    c.setAttribute('aria-label', t(S.res && S.k >= S.trace.length && S.trace.length ? 'robotBtnReplay' : 'robotBtn'));
                    c.onclick = () => run();
                }
            } else c.setAttribute('aria-hidden', 'true');
            g.appendChild(c);
        }
    }
    function pickCell(x, y) {
        if (S.task && S.task.revealed) return;
        S.picked = { x, y }; paintGrid(); msg(t('pickedCell', { c: x + 1, r: y + 1 }), 'ok');
        const n = document.querySelector(`[data-cell="${x},${y}"]`); if (n) n.focus();
    }

    // ---- running ----
    function clearRun() {
        if (S.timer) { clearTimeout(S.timer); S.timer = null; }
        S.res = null; S.trace = []; S.k = 0;
        $('ro-trace').textContent = '';
        document.querySelectorAll('#ro-prog .ro-blk.running, #ro-prog .ro-blk.fail, #ro-code .cur, #ro-code .fail').forEach(n => { n.classList.remove('running', 'fail', 'cur'); });
        document.querySelectorAll('#ro-prog [aria-current]').forEach(n => n.removeAttribute('aria-current'));
    }
    function resetRun() { if (S.res || S.timer) { clearRun(); if (S.level && S.mode !== 'create') paintGrid(); msg(''); } }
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
        document.querySelectorAll('#ro-prog .ro-blk.running, #ro-prog .ro-blk.fail, #ro-code .cur, #ro-code .fail').forEach(n => n.classList.remove('running', 'fail', 'cur'));
        document.querySelectorAll('#ro-prog [aria-current]').forEach(n => n.removeAttribute('aria-current'));
        const li = [...document.querySelectorAll('#ro-prog .ro-blk')].find(n => n.dataset.path === ev.path);
        if (li) { li.classList.add(ev.ok ? 'running' : 'fail'); const b = li.querySelector('.ro-b'); if (b) b.setAttribute('aria-current', 'step'); }
        const cl = [...document.querySelectorAll('#ro-code .ro-cl')].find(n => n.dataset.path === ev.path);
        if (cl) cl.classList.add(ev.ok ? 'cur' : 'fail');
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
        if (S.mode === 'create') return;
        if (S.mode === 'predict' && !S.picked && !(S.task && S.task.revealed)) { msg(t('pickCell'), 'bad'); return; }
        if (S.timer) return;
        if (S.res && S.k >= S.trace.length) clearRun();
        if (!prepare()) return;
        tick();
    }
    function step() {
        if (S.mode === 'create') return;
        if (S.timer) { clearTimeout(S.timer); S.timer = null; }
        if (S.res && S.k >= S.trace.length) clearRun();
        if (!prepare()) return;
        if (!S.trace.length) { finishRun(); return; }
        if (!advance()) finishRun();
    }
    function finishRun() {
        const r = S.res; if (!r) return;
        const last = S.trace[S.trace.length - 1];
        if (S.mode === 'predict') { finishPredict(r, last); return; }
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
        paintGrid();
    }
    function finishPredict(r, last) {
        const k = S.task, first = !k.revealed;
        if (!k.revealed) {
            k.revealed = true; k.tries = 1;
            const ok = S.picked && S.picked.x === k.answer.x && S.picked.y === k.answer.y;
            k.right = !!ok; S.prog.modes.predict.n++; if (ok) S.prog.modes.predict.right++; saveProg();
            S.t0 = S.t0 || Date.now();
        }
        if (r.status === 'won' || r.status === 'lost') logLine(t('tr_end'));
        if (k.right) { msg(t('p_right'), 'ok'); if (first) { win(); return; } }
        else msg(t('p_wrong', { c: k.answer.x + 1, r: k.answer.y + 1 }) + (r.status === 'crash' ? t('p_crash') : ''), 'bad');
        if (first && !k.right) saveStats(false);
        $('ro-nexttask').hidden = false; $('ro-nexttask').textContent = t('nextTask'); $('ro-reset').hidden = false;
        paintGrid();
    }

    // ---- hint ladder: a question, then the structure, then the block ----
    function clearFlash() { document.querySelectorAll('.ro-pal.flash, .ro-b.flash, .ro-step.flash').forEach(n => n.classList.remove('flash')); }
    function hint(exact) {
        if (S.readonly) return;
        const box = $('ro-helpbox'); clearFlash(); S.hints++;
        const sol = S.task ? S.task.sol : S.level.sol, n = S.hints;
        box.hidden = false;
        if (!sol) { box.textContent = t('h_none'); return; }
        if (!exact && n === 1) { box.textContent = t(S.mode === 'fix' ? 'hint_fix' : 'hint_look'); return; }
        if (!exact && n === 2) { box.textContent = t(E.idea(S.level, S.program, sol, S.res)); return; }
        const h = E.hint(S.program, sol);
        if (!h) box.textContent = t('h_done');
        else if (h.kind === 'add') {
            box.textContent = t('h_add', { b: blockName(h.block), where: t(whereKey('hw_', h.list)) });
            const k = specKey(h.block), p = [...document.querySelectorAll('.ro-pal')].find(x => x.dataset.block === k);
            if (p) p.classList.add('flash');
        } else if (h.kind === 'times') {
            box.textContent = t('h_times', { n: h.index + 1, where: t(whereKey('hw_', h.list)), m: h.n });
            const b = [...document.querySelectorAll('#ro-prog .ro-step')].find(x => x.dataset.key === 'inc:' + h.list + '.' + h.index);
            if (b) b.classList.add('flash');
        } else {
            box.textContent = t('h_remove', { n: h.index + 1, where: t(whereKey('hw_', h.list)) });
            const b = [...document.querySelectorAll('#ro-prog .ro-b')].find(x => x.dataset.key === 'blk:' + h.list + '.' + h.index);
            if (b) b.classList.add('flash');
        }
    }

    // ---- end ----
    function win() {
        const lv = S.level, used = E.cost(S.program);
        let st = E.stars(used, lv.min || used), title = t('endTitle'), text;
        S.finished = true; S.streak = S.runs === 1 ? S.streak + 1 : 0; S.best = Math.max(S.best, S.streak);
        const first = !(S.prog.levels[lv.id] && S.prog.levels[lv.id].stars);
        if (S.mode === 'ladder') {
            const rec = S.prog.levels[lv.id] || { stars: 0, best: used };
            rec.stars = Math.max(rec.stars, st); rec.best = Math.min(rec.best || used, used); S.prog.levels[lv.id] = rec;
        } else if (S.mode === 'endless') S.prog.endless++;
        else if (S.mode === 'fix' || S.mode === 'complete') S.prog.modes[S.mode].n++;
        else if (S.mode === 'predict') st = 3;
        S.prog.solved++; saveProg();
        S.lastWin = { used, stars: st, first };
        text = used <= (lv.min || used) ? t('endPerfect', { n: used }) : t('endText', { n: used, m: lv.min });
        if (S.mode === 'fix') { title = t('endTitleFix'); text = t('endFixText', { n: used }); }
        else if (S.mode === 'complete') { title = t('endTitleDone'); text = t('endFixText', { n: used }); }
        else if (S.mode === 'predict') { title = t('endTitleRight'); text = t('p_right'); }
        else if (S.mode === 'mine') title = t('endTitleMine');
        $('ro-trophy').textContent = st >= 3 ? '🏆' : st === 2 ? '⭐' : '💪';
        const box = $('ro-stars'); box.textContent = '';
        for (let i = 0; i < 3; i++) box.appendChild(el('span', 'ro-star' + (i < st ? ' on' : ''), '★'));
        $('ro-endtitle').textContent = title; $('ro-endtext').textContent = text;
        const list = bandLevels(lv.band), idx = list.indexOf(lv);
        const hasNext = S.mode !== 'ladder' || idx + 1 < list.length;
        $('ro-next').textContent = S.mode === 'mine' ? t('editMaze') : S.mode === 'ladder' ? t('next') : S.mode === 'endless' ? t('endlessNext') : t('nextTask');
        $('ro-next').hidden = !hasNext;
        if (!hasNext) $('ro-endtext').textContent += ' ' + t('noMore');
        $('ro-again').textContent = used > (lv.min || used) && S.mode !== 'predict' ? t('improve') : t('again'); $('ro-home-btn').textContent = t('levelsBtn');
        show('ro-end'); focusOn($('ro-endtitle'));
        const j = J(); if (j && st >= 3) j.levelUp($('ro-trophy'));
        saveStats(true);
    }
    function abandon() { if (S.level && !S.finished && S.runs > 0 && playsLevel()) { S.finished = true; saveStats(false); } }
    async function saveStats(solved) {
        if (!S.user || typeof PlatformFirestore === 'undefined') return;
        try {
            await PlatformFirestore.updateGameStats(S.user.uid, GAME_ID, {
                correctAnswers: solved ? 1 : 0, totalQuestions: 1, totalAttempts: Math.max(1, S.runs), bestStreak: S.best,
                elapsedSeconds: Math.round((Date.now() - S.t0) / 1000), level: bandIndex() + 1, operation: isTask() ? S.mode : conceptId(S.level) });
        } catch (e) { console.warn('[Robot] stats not saved', e); }
        if (solved) achieve();
    }
    async function achieve() {
        if (!PlatformFirestore.unlockAchievement) return;
        const c = conceptId(S.level), got = ['ro_first'];
        if (S.lastWin && S.lastWin.stars >= 3) got.push('ro_stars3');
        if (c === 'repeat' || c === 'nest' || c === 'while') got.push('ro_repeat');
        if (c === 'if' || c === 'sense') got.push('ro_if');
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
    function openLevels() { abandon(); clearRun(); show('ro-play'); toggleDrawer(true); focusOn($('ro-drawer-h')); }
    function goLevel(delta) {
        if (S.mode === 'ladder') {
            const list = bandLevels(S.band), i = list.indexOf(S.level) + delta;
            if (list[i]) begin(list[i]);
        } else if (delta > 0) skipOn();
    }
    function skipOn() {
        if (S.mode === 'endless') { const n = S.session && S.session.next(); if (n) begin(n); else startMode('ladder'); }
        else if (isTask()) nextTask();
        else if (S.mode === 'mine') backToEditor();
    }
    function afterEnd() {
        if (S.mode === 'ladder') { const list = bandLevels(S.band), i = list.indexOf(S.level); if (list[i + 1]) begin(list[i + 1]); else openLevels(); }
        else skipOn();
    }
    function onKey(e) {
        if ($('ro-play').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === 'Escape' && S.drawer) { e.preventDefault(); toggleDrawer(false); $('ro-levels-btn').focus(); }
    }
    function guard(btn, fn) { btn.onclick = () => { if (btn.getAttribute('aria-disabled') === 'true') return; fn(); }; }

    // ---- create: draw a maze, prove it, share a code ----
    function blankEdit() {
        const cap = E.BAND_GRID[S.band], n = Math.min(5, cap);
        const rows = Array.from({ length: n }, () => Array(n).fill('.'));
        rows[n - 1][0] = '^'; rows[0][n - 1] = 'G';
        return { rows, tool: 'wall', w: n, h: n };
    }
    function editFrom(def) {
        const rows = def.rows.map(r => r.split(''));
        S.edit = { rows, tool: 'wall', w: rows[0].length, h: rows.length };
    }
    const editCode = () => E.encodeLevel({ band: S.band, rows: S.edit.rows.map(r => r.join('')) });
    function startCreate() {
        abandon(); S.mode = 'create'; S.task = null; S.readonly = false; S.finished = true;
        if (!S.edit) S.edit = blankEdit();
        S.level = null; S.lessonOpen = false; $('ro-lesson').hidden = true; $('ro-helpbox').hidden = true;
        S.program = { main: [], fn: [] }; clearRun();
        paintStatic(); paintGrid(); msg(''); renderEditorTools();
        show('ro-play'); focusOn($('ro-play-h'));
        $('ro-codefield').value = editCode();
    }
    function renderEditorTools() {
        const colour = bandIndex() >= 2;
        const entries = TOOLS.filter(([n]) => colour || !['r', 'b', 'y'].includes(n)).map(([n]) => [n, TOOL_ICON[n] + ' ' + t('tool_' + n)]);
        chips('ro-tools-edit', t('toolLabel'), entries, S.edit.tool, v => { S.edit.tool = v; renderEditorTools(); });
        const cap = E.BAND_GRID[S.band], sizes = []; for (let n = 3; n <= cap; n++) sizes.push([String(n), t('sizeOpt', { n })]);
        chips('ro-sizes', t('sizeLabel'), sizes, String(S.edit.w), v => resize(Number(v)));
        $('ro-try').textContent = t('tryMaze'); $('ro-clear').textContent = t('clearAll');
    }
    function resize(n) {
        const old = S.edit.rows, rows = Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => (old[y] && old[y][x]) || '.'));
        S.edit.rows = rows; S.edit.w = S.edit.h = n; S.level = null; startCreate();
    }
    function tileName(ch) {
        if (ch === '#') return t('tile_wall'); if (ch === 'G') return t('tile_goal'); if (ch === '*') return t('tile_star');
        if ('^>v<'.includes(ch)) return t('tile_start') + ', ' + t('dir_' + '^>v<'.indexOf(ch));
        return ['r', 'b', 'y'].includes(ch) ? t('tile_' + ch) : t('tile_floor');
    }
    function paintEditor() {
        const g = $('ro-grid'), ed = S.edit;
        g.textContent = ''; g.style.setProperty('--cols', ed.w); g.style.gridTemplateColumns = `repeat(${ed.w}, minmax(0, 1fr))`;
        ed.rows.forEach((row, y) => row.forEach((ch, x) => {
            const c = el('button', 'ro-cell'); c.type = 'button'; c.dataset.cell = x + ',' + y;
            if (ch === '#') { c.classList.add('wall'); c.appendChild(el('span', '', '▦')); }
            else if (ch === 'G') { c.classList.add('goal'); c.appendChild(el('span', '', '🏁')); }
            else if (ch === '*') c.appendChild(el('span', '', '⭐'));
            else if (SYM[ch]) { c.classList.add(ch); c.appendChild(el('span', 'sym', SYM[ch])); }
            else if ('^>v<'.includes(ch)) { c.classList.add('robot'); c.appendChild(el('span', 'bot', '🤖')); c.appendChild(el('span', 'dir', ARROW['^>v<'.indexOf(ch)])); }
            c.setAttribute('aria-label', t('editCell', { c: x + 1, r: y + 1, what: tileName(ch) }));
            c.onclick = () => paint(x, y);
            g.appendChild(c);
        }));
    }
    function paint(x, y) {
        const ed = S.edit, tool = ed.tool, cur = ed.rows[y][x];
        const clearOf = ch => ed.rows.forEach(r => r.forEach((v, i) => { if (ch === 'start' ? '^>v<'.includes(v) : v === ch) r[i] = '.'; }));
        if (tool === 'start') {
            if ('^>v<'.includes(cur)) ed.rows[y][x] = '^>v<'[('^>v<'.indexOf(cur) + 1) % 4];
            else { clearOf('start'); ed.rows[y][x] = '^'; }
        } else if (tool === 'goal') { clearOf('G'); ed.rows[y][x] = 'G'; }
        else ed.rows[y][x] = { wall: '#', floor: '.', star: '*', r: 'r', b: 'b', y: 'y' }[tool];
        paintEditor(); $('ro-codefield').value = editCode(); msg('');
        const n = document.querySelector(`[data-cell="${x},${y}"]`); if (n) n.focus();
    }
    function tryMaze() { playCode(editCode(), false); }
    /** Checks a code with the solver and starts playing it. fromLoad: the code came from the code field or the URL. */
    function playCode(code, fromLoad) {
        let r; try { r = E.checkCustom(code); } catch (e) { r = { ok: false, error: 'hard' }; }
        if (!r.ok) { msg(t('e_' + r.error), 'bad'); return false; }
        const def = E.decodeLevel(code).def;
        S.band = def.band; if (fromLoad || !S.edit) editFrom(def);
        S.mode = 'mine'; S.task = null; S.level = r.level; S.level.id = 'mine';
        const key = E.encodeLevel(def);
        if (!S.prog.mine.includes(key)) { S.prog.mine.unshift(key); S.prog.mine.length = Math.min(S.prog.mine.length, MAX_MINE); S.prog.modes.create.n++; saveProg(); }
        begin(r.level); $('ro-codefield').value = code;
        msg(t(fromLoad ? 'loaded' : 'mazeOk', { n: r.level.min }), 'ok');
        return true;
    }
    function backToEditor() { abandon(); S.mode = 'create'; S.level = null; startCreate(); toggleDrawer(false); }
    function loadField() {
        let v = String($('ro-codefield').value || '').trim();
        const m = /[?&]lvl=([^&#\s]+)/.exec(v); if (m) { try { v = decodeURIComponent(m[1]); } catch (e) { v = ''; } }
        if (S.mode === 'create') { const d = E.decodeLevel(v); if (!d.ok) { msg(t('e_' + d.error), 'bad'); return; } S.band = d.def.band; editFrom(d.def); S.level = null; startCreate(); msg(t('loaded'), 'ok'); return; }
        playCode(v, true);
    }
    function copyLink() {
        const link = location.origin + location.pathname + '?lvl=' + encodeURIComponent($('ro-codefield').value);
        const done = () => msg(t('copied'), 'ok');
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(done, () => { $('ro-codefield').value = link; $('ro-codefield').select(); });
        else { $('ro-codefield').value = link; $('ro-codefield').select(); }
    }

    // ---- init ----
    function repaint() { if (!S.level && S.mode !== 'create') return; paintStatic(); if (S.lessonOpen) showLesson(S.lessonOpen, false); if (S.drawer) renderDrawer(); if (S.mode === 'create') renderEditorTools(); }
    function init() {
        if (!DATA) { $('ro-task').textContent = t('loadError'); return; }
        try { S.levels = DATA.LEVELS.map(d => E.parseLevel(d)); } catch (e) { $('ro-task').textContent = t('loadError'); return; }
        S.band = defaultBand();
        $('ro-levels-btn').onclick = () => toggleDrawer(!S.drawer); $('ro-drawer-close').onclick = () => { toggleDrawer(false); $('ro-levels-btn').focus(); };
        guard($('ro-prev'), () => goLevel(-1)); guard($('ro-nextlv'), () => goLevel(1));
        $('ro-lesson-go').onclick = () => { hideLesson(); $('ro-play-h').focus(); };
        $('ro-hint').onclick = () => hint(false);
        $('ro-rule').onclick = () => { if (S.lessonOpen) hideLesson(); else showLesson(conceptId(S.level), true); };
        $('ro-run').onclick = run; $('ro-step').onclick = step; $('ro-reset').onclick = () => { resetRun(); msg(''); };
        $('ro-nexttask').onclick = skipOn;
        guard($('ro-undo'), undo); guard($('ro-up'), () => move(-1)); guard($('ro-down'), () => move(1)); guard($('ro-del'), removeSel);
        $('ro-try').onclick = tryMaze; $('ro-clear').onclick = () => { S.edit = blankEdit(); S.level = null; startCreate(); };
        $('ro-copy').onclick = copyLink; $('ro-load').onclick = loadField;
        $('ro-codebox').addEventListener('toggle', () => { S.codeOpen = $('ro-codebox').open; });
        $('ro-next').onclick = afterEnd; $('ro-again').onclick = replay;
        $('ro-home-btn').onclick = openLevels;
        document.addEventListener('keydown', onKey);
        loadProg();
        const shared = new URLSearchParams(location.search).get('lvl');
        if (!(shared && playCode(shared, true))) resume();
        if (window.PlatformAuth && PlatformAuth.onAuthStateChanged) PlatformAuth.onAuthStateChanged(u => { S.user = u || null; loadProg(); if (S.drawer) renderDrawer(); });
        // The child's profile id arrives after the first auth state: reload the progress stored for it (UC-GH-660).
        document.addEventListener('platformProfileReady', () => { if (key() !== S.progKey) { loadProg(); if (S.drawer) renderDrawer(); } });
        window.addEventListener('platformLanguageChanged', repaint);
        const j = J(); if (j && j.mountSoundToggle) j.mountSoundToggle($('ro-tools'));
    }
    function replay() {
        if (S.task) { S.task.revealed = false; S.task.tries = 0; S.task.right = false; begin(S.level, { main: clone(S.task.start.main), fn: clone(S.task.start.fn || []) }); }
        else begin(S.level);
    }
    function resume() {
        const last = S.prog.last;
        if (last && E.BANDS.includes(last.band)) S.band = last.band;
        const mode = last && MODES.includes(last.mode) && last.mode !== 'create' ? last.mode : 'ladder';
        S.mode = mode; startMode(mode);
    }
    return { init, _S: S };
})();
