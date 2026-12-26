/**
 * TableMaster - "Ver las tablas" (interactive 12x12 chart, one table view, patterns, mastery map),
 * guided lessons and the table ladder (Calentamiento, Practica, Reto) with spaced repetition.
 * Own saved data lives in the new key games_hub_tablemaster_tables_v1 (existing progress is never touched).
 * The chart is an overlay, so it can be opened from practice and from the feedback after a miss without leaving the exercise.
 */
const TMTables = (() => {
    'use strict';
    const TL = TMTablesLogic;
    const KEY = 'games_hub_tablemaster_tables_v1';
    const SIZES = [36, 46, 60];
    const EMOJI = ['🍎', '🐞', '⭐', '🍪', '🌸', '🐟', '⚽', '🍓', '🦋', '🎈', '🍩', '🐥'];
    const SHAPES = ['▲', '◆', '●', '■', '★'];
    const SYM = { 'new': '○', learning: '◔', growing: '◑', strong: '★' };
    const ZONES = ['new', 'learning', 'growing', 'strong'];
    const ZKEY = { 'new': 'zNew', learning: 'zLearning', growing: 'zGrowing', strong: 'zStrong' };
    const MODES = ['all', 'nines', 'fives', 'doubles', 'squares', 'evenodd', 'mine'];
    const MODEKEY = { all: 'modeAll', nines: 'modeNines', fives: 'modeFives', doubles: 'modeDoubles', squares: 'modeSquares', evenodd: 'modeEvenOdd', mine: 'modeMine' };
    const INFOKEY = { all: 'infoAll', nines: 'infoNines', fives: 'infoFives', doubles: 'infoDoubles', squares: 'infoSquares', evenodd: 'infoEvenOdd', mine: 'infoMine' };

    const $ = id => document.getElementById(id);
    const SVGNS = 'http://www.w3.org/2000/svg';
    function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
    function sv(tag, attrs) { const e = document.createElementNS(SVGNS, tag); Object.keys(attrs || {}).forEach(k => e.setAttribute(k, attrs[k])); return e; }
    const J = () => (typeof Juice !== 'undefined' ? Juice : null);
    const G = () => (typeof TableMasterGame !== 'undefined' ? TableMasterGame : null);
    const lang = () => { let l = 'es'; try { l = String((typeof TableMasterI18n !== 'undefined' && TableMasterI18n.currentLanguage) || (window.PlatformI18n && PlatformI18n.currentLanguage) || 'es').slice(0, 2); } catch (e) { /* default */ } return TablesI18n[l] ? l : 'es'; };
    function t(k, p) {
        let v = (TablesI18n[lang()] || {})[k];
        if (v == null) v = TablesI18n.es[k];
        if (v == null) v = k;
        if (p) Object.keys(p).forEach(x => { v = v.split('{' + x + '}').join(p[x]); });
        return v;
    }
    /** Sets text from a key and remembers the key so a language change can relabel it. */
    function L(node, key, params, attr) {
        if (attr) { node.dataset.tta = key; node.setAttribute(attr, t(key, params)); } else { node.dataset.tt = key; node.textContent = t(key, params); }
        if (params) node.dataset.ttp = JSON.stringify(params);
        return node;
    }
    function relabel(root) {
        root.querySelectorAll('[data-tt],[data-tta]').forEach(n => {
            const p = n.dataset.ttp ? JSON.parse(n.dataset.ttp) : undefined;
            if (n.dataset.tt) n.textContent = t(n.dataset.tt, p);
            if (n.dataset.tta) { n.setAttribute(n.dataset.ttaAttr || 'aria-label', t(n.dataset.tta, p)); }
        });
    }
    function La(node, key, params, attr) { node.dataset.ttaAttr = attr || 'aria-label'; return L(node, key, params, attr || 'aria-label'); }

    // ---------------------------------------------------------------- saved data
    function load() {
        try {
            const o = JSON.parse(localStorage.getItem(KEY) || 'null');
            if (o && typeof o === 'object') return { cards: o.cards || {}, lessons: o.lessons || {}, stages: o.stages || {}, soft: !!o.soft, free: o.free || { stars: 0, best: 0, series: 0 } };
        } catch (e) { /* storage unavailable */ }
        return { cards: {}, lessons: {}, stages: {}, soft: false, free: { stars: 0, best: 0, series: 0 } };
    }
    let st = load();
    function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* storage unavailable */ } }
    function band() { try { return (window.AgeLevel && typeof AgeLevel.get === 'function' && AgeLevel.get()) || null; } catch (e) { return null; } }
    function cardsNow() { st = load(); return st.cards; }

    // ---------------------------------------------------------------- shared drawing helpers
    function arraySvg(rows, cols, opt) {
        opt = opt || {}; const gap = 16, r = 6, pad = 4;
        const svg = sv('svg', { viewBox: `0 0 ${cols * gap + pad * 2} ${rows * gap + pad * 2}`, class: 'tbl-array', role: 'img', width: cols * gap + pad * 2, height: rows * gap + pad * 2 });
        svg.setAttribute('aria-label', t('dArray', { a: rows, b: cols }));
        const x1 = opt.split ? opt.split[0] : Math.min(5, cols);
        for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
            const hollow = opt.minus && j >= cols - opt.minus;
            const c = sv('circle', { cx: pad + gap / 2 + j * gap, cy: pad + gap / 2 + i * gap, r, class: 'tbl-dot ' + (j < x1 ? 'da' : 'db') + (hollow ? ' hollow' : '') });
            svg.appendChild(c);
        }
        return svg;
    }
    function groupsBox(a, b) {
        const box = el('div', 'tbl-groups'); box.setAttribute('role', 'img'); box.setAttribute('aria-label', t('dGroups', { a, b }));
        const em = EMOJI[(a - 1) % EMOJI.length];
        for (let i = 0; i < a; i++) {
            const g = el('div', 'tbl-group'); g.setAttribute('aria-hidden', 'true');
            for (let j = 0; j < b; j++) g.appendChild(el('span', null, em));
            box.appendChild(g);
        }
        return box;
    }
    function numberLine(n) {
        const sp = 60, w = 12 * sp + 40, wrap = el('div', 'tbl-nl-wrap'); wrap.tabIndex = 0;
        const prods = []; for (let k = 0; k <= 12; k++) prods.push(n * k);
        wrap.setAttribute('role', 'img'); wrap.setAttribute('aria-label', t('oneLine') + ': ' + prods.join(', '));
        const svg = sv('svg', { viewBox: `0 0 ${w} 100`, width: w, height: 100, class: 'tbl-nl' });
        svg.setAttribute('aria-hidden', 'true');
        svg.appendChild(sv('line', { x1: 20, y1: 62, x2: 20 + 12 * sp, y2: 62, class: 'nl-axis' }));
        for (let k = 0; k <= 12; k++) {
            const x = 20 + k * sp;
            svg.appendChild(sv('line', { x1: x, y1: 56, x2: x, y2: 68, class: 'nl-tick' }));
            const lab = sv('text', { x, y: 88, 'text-anchor': 'middle', class: 'nl-lab' }); lab.textContent = String(n * k); svg.appendChild(lab);
            if (k > 0) {
                const hue = (k * 30) % 360;
                svg.appendChild(sv('path', { d: `M${x - sp} 58 Q${x - sp / 2} 14 ${x} 58`, class: 'nl-arc', style: `stroke:hsl(${hue},70%,45%)` }));
                const pl = sv('text', { x: x - sp / 2, y: 24, 'text-anchor': 'middle', class: 'nl-plus' }); pl.textContent = '+' + n; svg.appendChild(pl);
            }
        }
        wrap.appendChild(svg); return wrap;
    }
    function skipChips(n) {
        const box = el('div', 'tbl-skip'); box.setAttribute('role', 'list');
        for (let k = 1; k <= 12; k++) { const c = el('span', 'tbl-skipc', String(n * k)); c.setAttribute('role', 'listitem'); c.style.setProperty('--h', (k * 30) % 360); box.appendChild(c); }
        return box;
    }
    function stars(n) { return '★'.repeat(n) + '☆'.repeat(3 - n); }
    function hintText(a, b) {
        const d = TL.decompose(a, b);
        if (d.kind === 'one') return t('sOne');
        if (d.kind === 'ten') return t('sTen');
        if (d.kind === 'five') return t('sFive');
        if (d.kind === 'two') return t('sTwo');
        if (d.kind === 'double2') return t('sDouble2') + ' ' + d.kept + ' × 2 × 2';
        const expr = d.kept + ' × ' + d.parts[0] + ' ' + d.sign + ' ' + d.kept + ' × ' + d.parts[1];
        return t(d.kind === 'splitPlus' ? 'sSplitPlus' : 'sSplitMinus', { s: d.split, x: d.parts[0], y: d.parts[1] }) + ' ' + expr;
    }
    function factVisual(d) {
        if (d.kind === 'splitPlus') return arraySvg(d.kept, d.split, { split: [d.parts[0], d.parts[1]] });
        if (d.kind === 'splitMinus') return arraySvg(d.kept, d.parts[0], { split: [d.parts[0], 0], minus: d.parts[1] });
        return arraySvg(d.kept, d.split);
    }
    function fingersSvg(n) {
        const svg = sv('svg', { viewBox: '0 0 260 70', width: 260, height: 70, class: 'tbl-fingers', role: 'img' });
        svg.setAttribute('aria-label', t('dFingers', { n, t: n - 1, u: 10 - n, p: 9 * n }));
        for (let i = 1; i <= 10; i++) {
            const x = 8 + (i - 1) * 25 + (i > 5 ? 12 : 0), folded = i === n, h = folded ? 20 : 48;
            svg.appendChild(sv('rect', { x, y: 62 - h, width: 18, height: h, rx: 9, class: 'fg' + (folded ? ' folded' : (i < n ? ' left' : ' right')) }));
        }
        return svg;
    }

    // ---------------------------------------------------------------- the "see the tables" overlay
    const S = { zoom: window.innerWidth >= 900 ? 1 : 0, mode: 'all', tab: 'chart', sel: null, one: 7, opener: null, open: false };

    function buildSee() {
        const ov = el('div', 'tbl-overlay'); ov.id = 'tbl-see'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); La(ov, 'seeTitle');
        const head = el('div', 'tbl-head');
        head.appendChild(L(el('h2', 'tbl-title'), 'seeTitle'));
        const close = el('button', 'tbl-btn tbl-close'); close.type = 'button'; close.id = 'tbl-close'; close.appendChild(el('span', null, '✕')); close.lastChild.setAttribute('aria-hidden', 'true'); La(close, 'close'); close.appendChild(L(el('span', 'tbl-btn-txt'), 'close'));
        close.onclick = closeSee; head.appendChild(close); ov.appendChild(head);
        const body = el('div', 'tbl-body'); ov.appendChild(body);
        const tabs = el('div', 'tbl-tabs'); tabs.setAttribute('role', 'tablist'); La(tabs, 'tabsAria');
        [['chart', 'tabChart'], ['one', 'tabOne']].forEach(([id, key]) => {
            const b = el('button', 'tbl-tab'); b.type = 'button'; b.id = 'tbl-tab-' + id; b.dataset.tab = id; b.setAttribute('role', 'tab'); L(b, key);
            b.onclick = () => setTab(id); tabs.appendChild(b);
        });
        body.appendChild(tabs);
        const cols = el('div', 'tbl-cols'); body.appendChild(cols);
        const left = el('div', 'tbl-left'); cols.appendChild(left);
        // chart pane
        const chart = el('div', 'tbl-pane'); chart.id = 'tbl-pane-chart';
        const bar = el('div', 'tbl-bar');
        const modes = el('div', 'tbl-modes'); modes.setAttribute('role', 'group'); La(modes, 'modesAria');
        MODES.forEach(m => { const b = el('button', 'tbl-chip'); b.type = 'button'; b.dataset.mode = m; L(b, MODEKEY[m]); b.onclick = () => { S.mode = m; renderChart(); renderInfo(); }; modes.appendChild(b); });
        bar.appendChild(modes);
        const zoom = el('div', 'tbl-zoom'); zoom.setAttribute('role', 'group'); La(zoom, 'zoom');
        const zo = el('button', 'tbl-btn tbl-sq', '−'); zo.type = 'button'; zo.id = 'tbl-zoom-out'; La(zo, 'zoomOut'); zo.onclick = () => setZoom(S.zoom - 1);
        const zi = el('button', 'tbl-btn tbl-sq', '+'); zi.type = 'button'; zi.id = 'tbl-zoom-in'; La(zi, 'zoomIn'); zi.onclick = () => setZoom(S.zoom + 1);
        zoom.appendChild(L(el('span', 'tbl-zl'), 'zoom')); zoom.appendChild(zo); zoom.appendChild(zi); bar.appendChild(zoom);
        chart.appendChild(bar);
        const info = el('p', 'tbl-info'); info.id = 'tbl-info'; info.setAttribute('role', 'status'); chart.appendChild(info);
        const legend = el('div', 'tbl-legend'); legend.id = 'tbl-legend'; legend.setAttribute('role', 'group'); La(legend, 'legend');
        ZONES.forEach(z => { const s = el('span', 'tbl-lg z-' + z); s.appendChild(el('b', null, SYM[z])); s.lastChild.setAttribute('aria-hidden', 'true'); s.appendChild(L(el('span'), ZKEY[z])); legend.appendChild(s); });
        chart.appendChild(legend);
        const sc = el('div', 'tbl-scroll'); sc.id = 'tbl-scroll'; const grid = el('div', 'tbl-grid'); grid.id = 'tbl-grid'; grid.setAttribute('role', 'grid'); La(grid, 'chartAria');
        grid.addEventListener('keydown', onGridKey); sc.appendChild(grid); chart.appendChild(sc);
        left.appendChild(chart);
        // one table pane
        const one = el('div', 'tbl-pane'); one.id = 'tbl-pane-one';
        one.appendChild(L(el('h3', 'tbl-sub'), 'oneChoose'));
        const chips = el('div', 'tbl-chips'); chips.id = 'tbl-one-chips'; chips.setAttribute('role', 'group'); La(chips, 'oneChoose'); one.appendChild(chips);
        const ohead = el('div', 'tbl-onehead'); ohead.id = 'tbl-one-head'; one.appendChild(ohead);
        const rows = el('div', 'tbl-rows'); rows.id = 'tbl-one-rows'; one.appendChild(rows);
        const skip = el('div'); skip.id = 'tbl-one-skip'; one.appendChild(skip);
        left.appendChild(one);
        // detail
        const det = el('div', 'tbl-detail'); det.id = 'tbl-detail'; det.setAttribute('aria-live', 'polite'); cols.appendChild(det);
        ov.addEventListener('keydown', e => {
            if (e.key === 'Escape') { e.preventDefault(); closeSee(); return; }
            if (e.key === 'Tab') { // keep focus inside the dialog
                const f = [...ov.querySelectorAll('button, [tabindex="0"]')].filter(n => n.offsetParent !== null && !n.disabled);
                if (!f.length) return;
                const first = f[0], last = f[f.length - 1];
                if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
                else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
            }
        });
        document.body.appendChild(ov);
    }
    function setZoom(z) {
        S.zoom = Math.max(0, Math.min(SIZES.length - 1, z));
        $('tbl-grid').style.setProperty('--cs', SIZES[S.zoom] + 'px');
        $('tbl-zoom-out').disabled = S.zoom === 0; $('tbl-zoom-in').disabled = S.zoom === SIZES.length - 1;
    }
    function setTab(id) {
        S.tab = id;
        $('tbl-pane-chart').hidden = id !== 'chart'; $('tbl-pane-one').hidden = id !== 'one';
        document.querySelectorAll('#tbl-see .tbl-tab').forEach(b => { const on = b.dataset.tab === id; b.setAttribute('aria-selected', String(on)); b.classList.toggle('on', on); b.tabIndex = on ? 0 : -1; });
        if (id === 'one') renderOne(); else renderChart();
        renderInfo(); renderDetail();
    }
    function renderInfo() {
        const i = $('tbl-info'); if (!i) return;
        L(i, INFOKEY[S.mode]); i.hidden = S.tab !== 'chart';
        $('tbl-legend').hidden = !(S.tab === 'chart' && S.mode === 'mine');
        document.querySelectorAll('#tbl-see .tbl-chip[data-mode]').forEach(b => { const on = b.dataset.mode === S.mode; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    }
    function cellAt(a, b) { return document.querySelector(`#tbl-grid .tbl-c[data-a="${a}"][data-b="${b}"]`); }
    function renderChart() {
        const g = $('tbl-grid'); if (!g) return;
        const cards = cardsNow();
        g.textContent = ''; setZoom(S.zoom);
        g.dataset.mode = S.mode;
        const mkRow = () => { const r = el('div', 'tbl-row'); r.setAttribute('role', 'row'); g.appendChild(r); return r; };
        let r = mkRow();
        const corner = el('div', 'tbl-h tbl-corner', '×'); corner.setAttribute('role', 'columnheader'); corner.setAttribute('aria-hidden', 'true'); r.appendChild(corner);
        for (let b = 1; b <= 12; b++) { const h = el('div', 'tbl-h tbl-hc', String(b)); h.setAttribute('role', 'columnheader'); La(h, 'headAria', { n: b }); r.appendChild(h); }
        const start = S.sel || [1, 1];
        for (let a = 1; a <= 12; a++) {
            r = mkRow();
            const h = el('div', 'tbl-h tbl-hr', String(a)); h.setAttribute('role', 'rowheader'); La(h, 'headAria', { n: a }); r.appendChild(h);
            for (let b = 1; b <= 12; b++) {
                const p = a * b, z = TL.zone(cards[TL.key(a, b)]);
                const c = el('div', 'tbl-c ' + TL.pattern(S.mode, a, b)); c.setAttribute('role', 'gridcell'); c.dataset.a = a; c.dataset.b = b;
                c.tabIndex = (a === start[0] && b === start[1]) ? 0 : -1;
                c.appendChild(el('span', 'tbl-n', String(p)));
                let label = t('cellAria', { a, b, p });
                if (S.mode === 'mine') { c.classList.add('z-' + z); const sy = el('i', 'tbl-sy', SYM[z]); sy.setAttribute('aria-hidden', 'true'); c.appendChild(sy); label += ', ' + t(ZKEY[z]); }
                c.setAttribute('aria-label', label);
                c.onclick = () => selectFact(a, b, true);
                r.appendChild(c);
            }
        }
        markSel();
    }
    function markSel() {
        const s = S.sel;
        document.querySelectorAll('#tbl-grid .tbl-c').forEach(c => {
            const a = +c.dataset.a, b = +c.dataset.b, on = s && a === s[0] && b === s[1];
            c.classList.toggle('sel', !!on);
            c.classList.toggle('hl', !!s && !on && (a === s[0] || b === s[1]));
            c.classList.toggle('twin', !!s && !on && a === s[1] && b === s[0]);
            c.setAttribute('aria-selected', String(!!on));
        });
        document.querySelectorAll('#tbl-grid .tbl-h').forEach(h => {
            const n = +h.textContent; h.classList.toggle('hl', !!s && (h.classList.contains('tbl-hr') ? n === s[0] : h.classList.contains('tbl-hc') ? n === s[1] : false));
        });
    }
    function selectFact(a, b, tap) {
        S.sel = [a, b];
        if (S.tab === 'chart') {
            document.querySelectorAll('#tbl-grid .tbl-c').forEach(c => { c.tabIndex = -1; });
            const c = cellAt(a, b); if (c) { c.tabIndex = 0; if (tap) c.focus({ preventScroll: true }); }
            markSel();
        } else renderOne();
        renderDetail();
        const j = J(); if (j && tap) j.tick();
    }
    function onGridKey(e) {
        const c = e.target.closest ? e.target.closest('.tbl-c') : null; if (!c) return;
        let a = +c.dataset.a, b = +c.dataset.b;
        if (e.key === 'ArrowRight') b = Math.min(12, b + 1); else if (e.key === 'ArrowLeft') b = Math.max(1, b - 1);
        else if (e.key === 'ArrowDown') a = Math.min(12, a + 1); else if (e.key === 'ArrowUp') a = Math.max(1, a - 1);
        else if (e.key === 'Home') b = 1; else if (e.key === 'End') b = 12;
        else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectFact(a, b, true); return; }
        else return;
        e.preventDefault();
        document.querySelectorAll('#tbl-grid .tbl-c').forEach(x => { x.tabIndex = -1; });
        const n = cellAt(a, b); if (n) { n.tabIndex = 0; n.focus(); }
    }
    function renderOne() {
        const n = S.one, cards = cardsNow();
        const chips = $('tbl-one-chips'); chips.textContent = '';
        for (let k = 1; k <= 12; k++) { const b = el('button', 'tbl-chip tbl-num' + (k === n ? ' on' : ''), String(k)); b.type = 'button'; b.setAttribute('aria-pressed', String(k === n)); La(b, 'tableHeading', { n: k }); b.onclick = () => { S.one = k; S.sel = null; renderOne(); renderDetail(); }; chips.appendChild(b); }
        const head = $('tbl-one-head'); head.textContent = '';
        head.appendChild(L(el('h3', 'tbl-sub'), 'tableHeading', { n }));
        if (n >= 2) { const s = TL.tableStars(n, cards); const sp = el('span', 'tbl-stars', stars(s)); sp.setAttribute('role', 'img'); La(sp, 'tileAria', { n, s }); head.appendChild(sp); }
        const rows = $('tbl-one-rows'); rows.textContent = '';
        for (let k = 1; k <= 12; k++) {
            const p = n * k, z = TL.zone(cards[TL.key(n, k)]);
            const b = el('button', 'tbl-orow' + (S.sel && S.sel[0] === n && S.sel[1] === k ? ' sel' : '')); b.type = 'button'; b.style.setProperty('--h', (k * 30) % 360);
            b.appendChild(el('span', 'tbl-oeq', `${n} × ${k} = ${p}`));
            if (S.mode === 'mine' || true) { const sy = el('i', 'tbl-sy z-' + z, SYM[z]); sy.setAttribute('aria-hidden', 'true'); b.appendChild(sy); }
            La(b, 'oneRowAria', { a: n, b: k, p }); b.setAttribute('aria-label', t('oneRowAria', { a: n, b: k, p }) + ', ' + t(ZKEY[z]));
            b.onclick = () => selectFact(n, k, true);
            rows.appendChild(b);
        }
        const skip = $('tbl-one-skip'); skip.textContent = '';
        skip.appendChild(L(el('h3', 'tbl-sub'), 'oneSkip', { n }));
        skip.appendChild(skipChips(n));
        skip.appendChild(L(el('h3', 'tbl-sub'), 'oneLine'));
        skip.appendChild(numberLine(n));
    }
    function stateLine(a, b) {
        const z = TL.zone(cardsNow()[TL.key(a, b)]);
        const s = el('p', 'tbl-state z-' + z); s.appendChild(el('b', null, SYM[z])); s.lastChild.setAttribute('aria-hidden', 'true'); s.appendChild(el('span', null, ' ' + t(ZKEY[z])));
        return s;
    }
    function renderDetail() {
        const d = $('tbl-detail'); if (!d) return; d.textContent = '';
        const s = S.sel;
        if (!s) { d.appendChild(L(el('p', 'tbl-hint'), 'infoAll')); return; }
        const [a, b] = s, p = a * b;
        d.appendChild(el('h3', 'tbl-eq', `${a} × ${b} = ${p}`));
        d.appendChild(L(el('p', 'tbl-cap'), 'dGroups', { a, b }));
        d.appendChild(groupsBox(a, b));
        d.appendChild(L(el('p', 'tbl-cap'), 'dArray', { a, b }));
        d.appendChild(arraySvg(a, b));
        d.appendChild(a === b ? L(el('p', 'tbl-twin'), 'dSquare', { a }) : L(el('p', 'tbl-twin'), 'dTwin', { a, b, p }));
        if (a !== b) { const tb = el('button', 'tbl-btn'); tb.type = 'button'; tb.textContent = `${b} × ${a}`; tb.setAttribute('aria-label', `${b} × ${a} = ${p}`); tb.onclick = () => selectFact(b, a, true); d.appendChild(tb); }
        d.appendChild(L(el('h4', 'tbl-sub'), 'dHow'));
        const dec = TL.decompose(a, b);
        d.appendChild(el('p', 'tbl-how', hintText(a, b).replace(/ [\d]+ × [\d]+ [+-] [\d]+ × [\d]+$/, '')));
        d.appendChild(el('p', 'tbl-worked', dec.eq));
        d.appendChild(factVisual(dec));
        if ((a === 9 && b <= 10) || (b === 9 && a <= 10)) {
            const n = a === 9 ? b : a; d.appendChild(fingersSvg(n));
            d.appendChild(L(el('p', 'tbl-cap'), 'dFingers', { n, t: n - 1, u: 10 - n, p: 9 * n }));
            d.appendChild(L(el('p', 'tbl-cap'), 'dDigits', { p, s: TL.digitSum(p) }));
        }
        d.appendChild(L(el('p', 'tbl-cap'), p % 2 === 0 ? 'dEven' : 'dOdd'));
        d.appendChild(L(el('h4', 'tbl-sub'), 'dState'));
        d.appendChild(stateLine(a, b));
        const acts = el('div', 'tbl-acts');
        [...new Set([a, b])].filter(n => n >= 1).forEach(n => {
            const v = el('button', 'tbl-btn'); v.type = 'button'; L(v, 'dTable', { n }); v.onclick = () => { S.one = n; S.sel = [n, n === a ? b : a]; setTab('one'); }; acts.appendChild(v);
            if (n >= 2) { const l = el('button', 'tbl-btn tbl-prim'); l.type = 'button'; L(l, 'dLearn', { n }); l.onclick = () => { closeSee(true); openLesson(n); }; acts.appendChild(l); }
        });
        d.appendChild(acts);
    }
    function openSee(o) {
        o = o || {};
        if (!$('tbl-see')) return;
        S.opener = document.activeElement;
        if (o.mode) S.mode = o.mode;
        if (o.table) S.one = o.table;
        if (o.sel) S.sel = o.sel;
        const ov = $('tbl-see'); ov.classList.add('open'); S.open = true; document.documentElement.classList.add('tbl-lock');
        setTab(o.tab || 'chart');
        if (o.sel && S.tab === 'chart') { const c = cellAt(o.sel[0], o.sel[1]); if (c) { c.tabIndex = 0; } }
        $('tbl-close').focus();
    }
    function closeSee(noFocus) {
        $('tbl-see').classList.remove('open'); S.open = false; document.documentElement.classList.remove('tbl-lock');
        if (noFocus !== true && S.opener && S.opener.focus && document.body.contains(S.opener)) { try { S.opener.focus(); } catch (e) { /* ignore */ } }
        // the mastery map and the ladder may have changed colour
        if (G() && G().state.currentScreen === 'screen-tbl-train') renderTrain();
    }

    // ---------------------------------------------------------------- lessons
    const LS = { n: 2, step: 0, cards: [], ci: 0, right: 0, done: false, back: 'screen-home' };
    function screenSection(id, labelKey) {
        const s = el('section', 'tm-screen'); s.id = id; s.setAttribute('role', 'main'); La(s, labelKey);
        return s;
    }
    function buildScreens() {
        const main = $('screen-home').parentNode;
        // lesson
        const ls = screenSection('screen-tbl-lesson', 'ladderBtn'); const lc = el('div', 'tm-container tbl-wrap');
        ls.appendChild(lc); lc.id = 'tbl-lesson-c'; main.appendChild(ls);
        // train
        const tr = screenSection('screen-tbl-train', 'trainTitle'); const tc = el('div', 'tm-container tbl-wrap'); tc.id = 'tbl-train-c'; tr.appendChild(tc); main.appendChild(tr);
        const fr = screenSection('screen-tbl-free', 'freeTitle'); const fc = el('div', 'tm-container tbl-wrap'); fc.id = 'tbl-free-c'; fr.appendChild(fc); main.appendChild(fr);
        // session
        const se = screenSection('screen-tbl-session', 'trainTitle'); const sc = el('div', 'tm-container tbl-wrap'); sc.id = 'tbl-sess-c'; se.appendChild(sc); main.appendChild(se);
    }
    function backBtn(target, key) {
        const b = el('button', 'tm-back-btn'); b.type = 'button'; b.appendChild(el('span', null, '←')); b.lastChild.setAttribute('aria-hidden', 'true'); b.appendChild(L(el('span'), key || 'back')); La(b, key || 'back');
        b.onclick = () => go(target); return b;
    }
    function go(id) { if (id === 'screen-tbl-train') renderTrain(); if (id === 'screen-tbl-free') renderFree(); const g = G(); if (g) g._showScreen(id); }
    function hard(n) { // facts of table n that are worth practising in a lesson
        return [6, 7, 8, 9, 12, 3, 4, 11, 5].filter(k => k !== 1 && k !== 2 && k !== 10).slice(0, 9);
    }
    function openLesson(n, back) {
        LS.n = n; LS.step = 0; LS.ci = 0; LS.right = 0; LS.done = false; LS.back = back || 'screen-tbl-train';
        const ks = hard(n).slice(); const mine = TL.tableKeys(n).filter(k => { const o = TL.parseKey(k); const f = o[0] === n ? o[1] : o[0]; return ks.indexOf(f) >= 0; });
        const pick = TL.chooseFacts(mine, cardsNow(), 3, Date.now(), 3);
        LS.cards = pick.map(k => { const q = TL.parseKey(k); const o = q[0] === n ? q[1] : q[0]; return { a: n, b: o, p: n * o, key: k }; });
        renderLesson();
        const g = G(); if (g) g._showScreen('screen-tbl-lesson');
    }
    const LSTEPS = ['stTrick', 'stSkip', 'stBuild', 'stCheck'];
    function renderLesson() {
        const c = $('tbl-lesson-c'); c.textContent = '';
        const n = LS.n;
        c.appendChild(headerRow('lessonTitle', { n }, LS.back));
        const prog = el('p', 'tbl-step'); L(prog, 'lessonStep', { i: LS.step + 1, n: 4 }); c.appendChild(prog);
        c.appendChild(L(el('h3', 'tbl-sub'), LSTEPS[LS.step], { n }));
        const body = el('div', 'tbl-lbody'); c.appendChild(body);
        if (LS.step === 0) {
            const card = el('div', 'tbl-trick'); card.appendChild(el('span', 'tbl-trick-i', '💡')); card.lastChild.setAttribute('aria-hidden', 'true'); card.appendChild(L(el('p'), 'trick' + n)); body.appendChild(card);
            if (n === 9) { body.appendChild(fingersSvg(7)); body.appendChild(L(el('p', 'tbl-cap'), 'dFingers', { n: 7, t: 6, u: 3, p: 63 })); }
        } else if (LS.step === 1) {
            body.appendChild(skipChips(n)); body.appendChild(numberLine(n));
        } else if (LS.step === 2) {
            body.appendChild(L(el('p', 'tbl-cap'), 'buildIntro'));
            LS.cards.forEach(q => {
                const d = TL.decompose(q.a, q.b), box = el('div', 'tbl-build');
                box.appendChild(el('p', 'tbl-eq2', `${q.a} × ${q.b} = ${q.p}`));
                box.appendChild(el('p', 'tbl-how', hintText(q.a, q.b)));
                box.appendChild(el('p', 'tbl-worked', d.eq)); box.appendChild(factVisual(d)); body.appendChild(box);
            });
        } else renderCheck(body);
        const nav = el('div', 'tbl-nav');
        if (LS.step > 0 && !LS.done) { const b = el('button', 'tbl-btn'); b.type = 'button'; L(b, 'back'); b.onclick = () => { LS.step--; renderLesson(); }; nav.appendChild(b); }
        if (LS.step < 3) { const b = el('button', 'tbl-btn tbl-prim'); b.type = 'button'; b.id = 'tbl-l-next'; L(b, 'next'); b.onclick = () => { LS.step++; LS.ci = 0; LS.right = 0; renderLesson(); }; nav.appendChild(b); }
        c.appendChild(nav);
        const see = el('button', 'tbl-btn tbl-see'); see.type = 'button'; see.id = 'tbl-l-see'; L(see, 'dTable', { n }); see.onclick = () => openSee({ tab: 'one', table: n }); c.appendChild(see);
        const nb = $('tbl-l-next') || c.querySelector('.tbl-nav .tbl-prim'); if (nb) nb.focus({ preventScroll: true });
    }
    function headerRow(titleKey, params, backId) {
        const h = el('div', 'tm-learn-header'); h.appendChild(backBtn(backId)); h.appendChild(L(el('h2', 'tm-learn-title'), titleKey, params)); return h;
    }
    function renderCheck(body) {
        if (LS.done) {
            body.appendChild(L(el('p', 'tbl-done'), 'lessonDone'));
            const go1 = el('button', 'tbl-btn tbl-prim'); go1.type = 'button'; go1.id = 'tbl-l-go'; L(go1, 'lessonGo'); go1.onclick = () => startSession('warm', LS.n); body.appendChild(go1);
            return;
        }
        const q = LS.cards[LS.ci];
        body.appendChild(L(el('p', 'tbl-cap'), 'checkQ', { i: LS.ci + 1, a: q.a, b: q.b }));
        const opts = el('div', 'tbl-opts three'); opts.setAttribute('role', 'group');
        const fb = el('p', 'tbl-fb'); fb.setAttribute('role', 'status');
        TL.options(q.a, q.b, 3).forEach((v, i) => {
            const b = el('button', 'tbl-opt h' + i); b.type = 'button'; b.dataset.v = v; b.appendChild(el('i', 'tbl-sh', SHAPES[i])); b.lastChild.setAttribute('aria-hidden', 'true'); b.appendChild(el('span', null, String(v)));
            b.onclick = () => {
                const ok = v === q.p; opts.querySelectorAll('button').forEach(x => { x.disabled = true; if (+x.dataset.v === q.p) x.classList.add('ok'); });
                TL.applyAnswer(st, q.key, ok, Date.now()); save();
                const j = J();
                if (ok) { LS.right++; b.classList.add('ok'); if (j) j.correct(b, { streak: LS.right }); L(fb, 'checkRight'); }
                else { b.classList.add('bad'); if (j) j.wrong(b); L(fb, 'checkWrong', { eq: TL.decompose(q.a, q.b).eq }); }
                const nx = el('button', 'tbl-btn tbl-prim'); nx.type = 'button'; nx.id = 'tbl-l-card-next'; L(nx, 'next');
                nx.onclick = () => { LS.ci++; if (LS.ci >= 3) { LS.done = true; st.lessons[LS.n] = true; save(); const jj = J(); if (jj) jj.levelUp(nx); } renderLesson(); };
                body.appendChild(nx); nx.focus();
            };
            opts.appendChild(b);
        });
        body.appendChild(opts); body.appendChild(fb);
    }

    // ---------------------------------------------------------------- ladder: board and choosing
    const T = { table: null };
    function renderTrain() {
        const c = $('tbl-train-c'); if (!c) return; c.textContent = '';
        const cards = cardsNow(), bnd = band(), rec = TL.recommend(bnd, cards), open = TL.unlocked(bnd, cards);
        c.appendChild(headerRow('trainTitle', null, 'screen-home'));
        c.appendChild(L(el('p', 'tm-section-intro'), 'trainIntro'));
        const top = el('div', 'tbl-toprow');
        const finished = open.every(n => TL.tableStars(n, cards) === 3);
        const auto = el('button', 'tbl-btn' + (finished ? '' : ' tbl-prim')); auto.type = 'button'; auto.id = 'tbl-auto'; L(auto, 'autoBtn');
        auto.onclick = () => { const r = TL.recommend(band(), cardsNow()); if (r == null) { T.table = null; renderTrain(); return; } T.table = r; T.auto = true; renderTrain(); const p = $('tbl-stages'); if (p) p.scrollIntoView({ block: 'nearest' }); };
        const mixed = el('button', 'tbl-btn'); mixed.type = 'button'; mixed.id = 'tbl-mixed'; L(mixed, 'mixedBtn'); mixed.onclick = () => startSession('practice', null);
        const see = el('button', 'tbl-btn tbl-seebtn'); see.type = 'button'; see.id = 'tbl-train-see'; see.appendChild(el('span', null, '📊')); see.firstChild.setAttribute('aria-hidden', 'true'); see.appendChild(L(el('span'), 'seeBtn')); see.onclick = () => openSee({});
        const fr = el('button', 'tbl-btn' + (finished ? ' tbl-prim' : '')); fr.type = 'button'; fr.id = 'tbl-free-btn'; fr.appendChild(el('span', null, '♾️')); fr.firstChild.setAttribute('aria-hidden', 'true'); fr.appendChild(L(el('span'), 'freeBtn')); fr.onclick = () => go('screen-tbl-free');
        top.appendChild(auto); top.appendChild(mixed); top.appendChild(fr); top.appendChild(see); c.appendChild(top);
        const done = TL.masteredCount(cards);
        const bh = el('div', 'tbl-boardhead'); bh.appendChild(L(el('h3', 'tbl-sub'), 'boardTitle')); const bc = L(el('span', 'tbl-count'), 'boardCount', { n: done }); bc.id = 'tbl-count'; bh.appendChild(bc); c.appendChild(bh);
        const board = el('div', 'tbl-board'); board.id = 'tbl-board'; board.setAttribute('role', 'group'); La(board, 'boardTitle');
        TL.TABLES.forEach(n => {
            const s = TL.tableStars(n, cards);
            const b = el('button', 'tbl-tile s' + s + (open.indexOf(n) < 0 ? ' later' : '') + (T.table === n ? ' sel' : '')); b.type = 'button'; b.dataset.n = n;
            b.appendChild(el('span', 'tbl-tn', String(n))); b.appendChild(el('span', 'tbl-ts', stars(s))); b.lastChild.setAttribute('aria-hidden', 'true');
            if (rec === n) b.appendChild(L(el('span', 'tbl-rec'), 'recommended'));
            La(b, 'tileAria', { n, s }); b.setAttribute('aria-pressed', String(T.table === n));
            b.onclick = () => { T.table = n; T.auto = false; renderTrain(); const p = $('tbl-stages'); if (p) p.scrollIntoView({ block: 'nearest' }); };
            board.appendChild(b);
        });
        c.appendChild(board);
        if (finished) { c.appendChild(L(el('p', 'tbl-done'), 'allDone')); c.appendChild(L(el('p', 'tbl-done tbl-nextstep'), 'freeNext')); }
        if (T.table != null) {
            const n = T.table, panel = el('div', 'tbl-stages'); panel.id = 'tbl-stages';
            if (T.auto) panel.appendChild(L(el('p', 'tbl-cap'), 'autoChose', { n }));
            panel.appendChild(L(el('h3', 'tbl-sub'), 'tableHeading', { n }));
            const lb = el('button', 'tbl-btn tbl-wide'); lb.type = 'button'; lb.id = 'tbl-learn'; lb.appendChild(el('span', null, st.lessons[n] ? '✓ ' : '📖 ')); lb.firstChild.setAttribute('aria-hidden', 'true'); lb.appendChild(L(el('span'), 'learnTable', { n })); lb.onclick = () => openLesson(n, 'screen-tbl-train'); panel.appendChild(lb);
            const rungs = el('div', 'tbl-rungs'); rungs.setAttribute('role', 'group'); La(rungs, 'stagesAria');
            [['warm', 'stWarm', 'stWarmD', '🔥'], ['practice', 'stPractice', 'stPracticeD', '💪'], ['challenge', 'stChallenge', 'stChallengeD', '🏆'], ['master', 'stMaster', 'stMasterD', '👑']].forEach(([id, nk, dk, ic], i) => {
                const b = el('button', 'tbl-rung'); b.type = 'button'; b.id = 'tbl-st-' + id; b.dataset.stage = id;
                const cnt = (st.stages[n] && st.stages[n][id]) || 0;
                b.appendChild(el('span', 'tbl-ri', cnt ? '✓' : String(i + 1))); b.lastChild.setAttribute('aria-hidden', 'true');
                const tx = el('span', 'tbl-rt'); tx.appendChild(L(el('b'), nk)); tx.appendChild(L(el('small'), dk)); b.appendChild(tx);
                b.onclick = () => startSession(id, n); rungs.appendChild(b);
            });
            panel.appendChild(rungs);
            const lab = el('label', 'tbl-soft'); const cb = el('input'); cb.type = 'checkbox'; cb.id = 'tbl-soft'; cb.checked = !!st.soft; cb.onchange = () => { st.soft = cb.checked; save(); };
            lab.appendChild(cb); lab.appendChild(L(el('span'), 'softTimer')); lab.appendChild(L(el('small'), 'softTimerHelp')); panel.appendChild(lab);
            c.appendChild(panel);
        }
    }

    // ---------------------------------------------------------------- free mode (endless random practice)
    const LVKEY = { easy: 'lvEasy', medium: 'lvMedium', hard: 'lvHard', expert: 'lvExpert' };
    const LVD = { easy: 'lvEasyD', medium: 'lvMediumD', hard: 'lvHardD', expert: 'lvExpertD' };
    const FS = { level: 'easy', tables: 'level', div: false };
    function renderFree() {
        const c = $('tbl-free-c'); if (!c) return; c.textContent = '';
        st = load();
        c.appendChild(headerRow('freeTitle', null, 'screen-tbl-train'));
        c.appendChild(L(el('p', 'tm-section-intro'), 'freeDesc'));
        c.appendChild(L(el('p', 'tbl-cap tbl-fstats'), 'freeStats', { s: st.free.stars, r: st.free.best }));
        c.appendChild(L(el('h3', 'tbl-sub'), 'levelAria'));
        const lvs = el('div', 'tbl-levels'); lvs.setAttribute('role', 'group'); La(lvs, 'levelAria');
        Object.keys(TL.LEVELS).forEach(k => {
            const b = el('button', 'tbl-lv' + (FS.level === k ? ' on' : '')); b.type = 'button'; b.dataset.level = k; b.setAttribute('aria-pressed', String(FS.level === k));
            b.appendChild(L(el('b'), LVKEY[k])); b.appendChild(L(el('small'), LVD[k]));
            b.onclick = () => { FS.level = k; FS.div = TL.LEVELS[k].div; renderFree(); const n = $('tbl-free-c').querySelector('.tbl-lv.on'); if (n) n.focus({ preventScroll: true }); };
            lvs.appendChild(b);
        });
        c.appendChild(lvs);
        c.appendChild(L(el('h3', 'tbl-sub'), 'freeTables'));
        const chips = el('div', 'tbl-chips'); chips.setAttribute('role', 'group'); La(chips, 'freeTables');
        const chip = (val, label, key) => { const on = FS.tables === val; const b = el('button', 'tbl-chip' + (on ? ' on' : '')); b.type = 'button'; b.dataset.tables = String(val); b.setAttribute('aria-pressed', String(on)); if (key) L(b, key); else b.textContent = label; b.onclick = () => { FS.tables = val; renderFree(); const n = $('tbl-free-c').querySelector('.tbl-chip.on'); if (n) n.focus({ preventScroll: true }); }; chips.appendChild(b); };
        chip('level', '', 'tblMix'); chip('open', '', 'tblOpen');
        for (let n = 1; n <= 12; n++) chip(n, String(n));
        c.appendChild(chips);
        const opt = (id, key, checked, fn) => { const lab = el('label', 'tbl-soft'); const cb = el('input'); cb.type = 'checkbox'; cb.id = id; cb.checked = checked; cb.onchange = () => fn(cb.checked); lab.appendChild(cb); lab.appendChild(L(el('span'), key)); c.appendChild(lab); };
        opt('tbl-free-div', 'freeDiv', FS.div, v => { FS.div = v; });
        opt('tbl-free-soft', 'softTimer', !!st.soft, v => { st.soft = v; save(); });
        c.appendChild(L(el('small', 'tbl-fsoft'), 'softTimerHelp'));
        const go1 = el('button', 'tbl-btn tbl-prim tbl-wide tbl-start'); go1.type = 'button'; go1.id = 'tbl-free-start'; L(go1, 'freeStart');
        go1.onclick = () => { const lv = TL.LEVELS[FS.level]; startSession('free', null, { level: FS.level, tables: FS.tables === 'level' || FS.tables === 'open' ? FS.tables : Number(FS.tables), div: FS.div, options: lv.options, typed: lv.typed, seconds: lv.seconds, soft: !!st.soft }); };
        c.appendChild(go1);
        const see = el('button', 'tbl-btn tbl-seebtn'); see.type = 'button'; see.appendChild(el('span', null, '📊')); see.firstChild.setAttribute('aria-hidden', 'true'); see.appendChild(L(el('span'), 'seeBtn')); see.onclick = () => openSee({}); c.appendChild(see);
    }

    // ---------------------------------------------------------------- ladder: a rung
    const Q = { stage: 'practice', table: null, qs: [], i: 0, right: 0, missed: [], locked: false, timer: null, hint: false, streak: 0, best: 0, cfg: null, used: [] };
    function curQ() {
        if (!Q.qs[Q.i] && Q.stage === 'free') { const q = TL.freeQuestion(Object.assign({ band: band() }, Q.cfg), cardsNow(), Q.used, Date.now()); Q.used.push(q.key); Q.qs[Q.i] = q; }
        return Q.qs[Q.i];
    }
    function startSession(stage, table, cfg) {
        const cards = cardsNow();
        Q.stage = stage; Q.table = table; Q.i = 0; Q.right = 0; Q.missed = []; Q.locked = false; Q.streak = 0; Q.best = 0; Q.cfg = cfg || null; Q.used = [];
        Q.qs = stage === 'free' ? new Array(TL.SERIES).fill(null) : TL.buildSession(stage, table, cards, band(), Date.now());
        Q.before = table != null ? TL.tableStars(table, cards) : 0;
        renderQuestion();
        const g = G(); if (g) g._showScreen('screen-tbl-session');
        const f = $('tbl-sess-c').querySelector('.tbl-opt, #tbl-in'); if (f) f.focus({ preventScroll: true });
    }
    function stopTimers() { if (Q.timer) { clearTimeout(Q.timer); Q.timer = null; } }
    function sessionTitle() { return Q.table != null ? [Q.table, Q.stage] : null; }
    function renderQuestion() {
        stopTimers();
        const c = $('tbl-sess-c'); c.textContent = '';
        const q = curQ(), n = Q.qs.length, stage = Q.stage, typed = stage === 'challenge' || stage === 'master' || (stage === 'free' && Q.cfg.typed);
        const hd = el('div', 'tbl-shead');
        const ex = el('button', 'tbl-btn tbl-exit'); ex.type = 'button'; ex.id = 'tbl-exit'; ex.appendChild(el('span', null, '✕')); ex.firstChild.setAttribute('aria-hidden', 'true'); La(ex, 'exit'); ex.onclick = () => { stopTimers(); go('screen-tbl-train'); };
        hd.appendChild(ex);
        const mid = el('div', 'tbl-smid');
        mid.appendChild(L(el('b', 'tbl-qn'), 'qn', { i: Q.i + 1, n })); mid.lastChild.id = 'tbl-qn';
        const sub = el('small', 'tbl-sname'); sub.textContent = stage === 'free' ? t('freeTitle') + ' · ' + t(LVKEY[Q.cfg.level]) : (Q.table != null ? t('tableHeading', { n: Q.table }) + ' · ' : t('mixedTitle') + ' · ') + t(stage === 'warm' ? 'stWarm' : stage === 'challenge' ? 'stChallenge' : stage === 'master' ? 'stMaster' : 'stPractice'); mid.appendChild(sub);
        if (stage === 'free') { const sk = L(el('small', 'tbl-streak'), 'streakLbl', { n: Q.streak }); sk.id = 'tbl-streak'; mid.appendChild(sk); }
        hd.appendChild(mid);
        const sb = el('button', 'tbl-btn tbl-seebtn tbl-iconbtn'); sb.type = 'button'; sb.id = 'tbl-sess-see'; sb.appendChild(el('span', null, '📊')); sb.firstChild.setAttribute('aria-hidden', 'true'); La(sb, 'seeBtn'); sb.onclick = () => openSee({ tab: 'one', table: Q.table || Math.max(q.a, q.b), sel: [Q.table || Math.max(q.a, q.b), Q.table ? (q.a === Q.table ? q.b : q.a) : Math.min(q.a, q.b)] });
        hd.appendChild(sb); const snd = el('span', 'tbl-snd'); hd.appendChild(snd); c.appendChild(hd);
        const j = J(); if (j && j.mountSoundToggle) j.mountSoundToggle(snd);
        const bar = el('div', 'tbl-pbar'); bar.setAttribute('aria-hidden', 'true'); const fill = el('i'); fill.style.width = (Q.i / n * 100) + '%'; bar.appendChild(fill); c.appendChild(bar);
        c.appendChild(L(el('div', 'tbl-zone'), 'zoneQ')); c.lastChild.dataset.ico = '❓';
        const card = el('div', 'tbl-qcard'); card.id = 'tbl-qcard'; card.appendChild(el('div', 'tbl-qtext', q.text)); c.appendChild(card);
        const hint = el('p', 'tbl-hintline'); hint.id = 'tbl-hintline'; hint.setAttribute('role', 'note'); hint.hidden = stage !== 'warm'; hint.textContent = '💡 ' + hintText(q.a, q.b); c.appendChild(hint);
        const hb = el('button', 'tbl-btn tbl-helpbtn'); hb.type = 'button'; hb.id = 'tbl-help'; hb.textContent = '💡 ' + t('help'); hb.hidden = stage === 'warm'; hb.onclick = () => { hint.hidden = false; }; c.appendChild(hb);
        c.appendChild(L(el('div', 'tbl-zone'), typed ? 'zoneType' : 'zoneChoose')); c.lastChild.dataset.ico = typed ? '✍️' : '🟦';
        if (typed) {
            const row = el('div', 'tbl-typerow'); const inp = el('input', 'tbl-in'); inp.id = 'tbl-in'; inp.type = 'text'; inp.inputMode = 'numeric'; inp.pattern = '[0-9]*'; inp.autocomplete = 'off'; La(inp, 'answerLabel');
            const ok = el('button', 'tbl-btn tbl-prim'); ok.type = 'button'; ok.id = 'tbl-check'; L(ok, 'check');
            const submit = () => { if (Q.locked || inp.value.trim() === '') return; answer(parseInt(inp.value, 10), inp); };
            ok.onclick = submit; inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
            row.appendChild(inp); row.appendChild(ok); c.appendChild(row);
        } else {
            const cnt = stage === 'warm' ? 3 : stage === 'free' ? Q.cfg.options : 4; const opts = el('div', 'tbl-opts c' + cnt); opts.id = 'tbl-opts'; opts.setAttribute('role', 'group');
            TL.answerOptions(q, cnt).forEach((v, i) => {
                const b = el('button', 'tbl-opt h' + i); b.type = 'button'; b.dataset.v = v; b.style.setProperty('--i', i);
                b.appendChild(el('i', 'tbl-sh', SHAPES[i])); b.lastChild.setAttribute('aria-hidden', 'true'); b.appendChild(el('span', null, String(v)));
                b.onclick = () => answer(v, b); opts.appendChild(b);
            });
            c.appendChild(opts);
        }
        if (st.soft || (stage === 'free' && Q.cfg.soft)) { const sf = el('div', 'tbl-soft-bar'); sf.setAttribute('aria-hidden', 'true'); const si = el('i'); if (stage === 'free') si.style.animationDuration = Q.cfg.seconds + 's'; sf.appendChild(si); c.appendChild(sf); }
        const fb = el('div', 'tbl-sfb'); fb.id = 'tbl-sfb'; fb.setAttribute('aria-live', 'polite'); c.appendChild(fb);
        Q.locked = false;
    }
    function answer(v, target) {
        if (Q.locked) return; Q.locked = true; stopTimers();
        const q = Q.qs[Q.i], ok = v === q.answer, c = $('tbl-sess-c'), fb = $('tbl-sfb');
        TL.applyAnswer(st, q.key, ok, Date.now()); save();
        c.querySelectorAll('.tbl-opt').forEach(b => { b.disabled = true; if (+b.dataset.v === q.answer) b.classList.add('ok'); });
        const inp = $('tbl-in'); if (inp) inp.disabled = true; const ck = $('tbl-check'); if (ck) ck.disabled = true;
        const sbar = c.querySelector('.tbl-soft-bar'); if (sbar) sbar.classList.add('stop');
        const j = J(), card = $('tbl-qcard');
        if (ok) {
            Q.right++; Q.streak++; Q.best = Math.max(Q.best, Q.streak); { const sl = $('tbl-streak'); if (sl) L(sl, 'streakLbl', { n: Q.streak }); } card.classList.add('ok'); if (target && target.classList) target.classList.add('ok');
            if (j) j.correct(target || card, { streak: Q.streak });
            Q.timer = setTimeout(nextQuestion, 900);
        } else {
            Q.missed.push(q); Q.streak = 0; { const sl = $('tbl-streak'); if (sl) L(sl, 'streakLbl', { n: 0 }); } card.classList.add('bad'); if (target && target.classList && target.classList.contains('tbl-opt')) target.classList.add('bad');
            if (j) j.wrong(target || card);
            fb.textContent = '';
            fb.appendChild(el('p', 'tbl-fbline', '✗ ' + t('missMsg', { p: q.answer })));
            fb.appendChild(el('p', 'tbl-fbline tbl-worked', TL.decompose(q.a, q.b).eq));
            const n = Q.table || Math.max(q.a, q.b);
            const sb = el('button', 'tbl-btn'); sb.type = 'button'; sb.id = 'tbl-miss-see'; L(sb, 'seeTableMiss', { n });
            sb.onclick = () => openSee({ tab: 'one', table: n, sel: [n, n === q.a ? q.b : q.a] }); fb.appendChild(sb);
            const nx = el('button', 'tbl-btn tbl-prim'); nx.type = 'button'; nx.id = 'tbl-next'; L(nx, 'next'); nx.onclick = nextQuestion; fb.appendChild(nx); nx.focus();
        }
    }
    function nextQuestion() {
        stopTimers();
        if (!$('screen-tbl-session').classList.contains('active')) return;
        Q.i++;
        if (Q.i >= Q.qs.length) { renderResult(); return; }
        renderQuestion();
        const f = $('tbl-sess-c').querySelector('.tbl-opt, #tbl-in'); if (f) f.focus({ preventScroll: true });
    }
    function renderResult() {
        const c = $('tbl-sess-c'); c.textContent = '';
        const n = Q.qs.length, cards = cardsNow(), table = Q.table;
        if (table != null) { st.stages[table] = st.stages[table] || {}; st.stages[table][Q.stage] = (st.stages[table][Q.stage] || 0) + 1; save(); }
        const fs = Q.stage === 'free' ? (Q.right >= 10 ? 3 : Q.right >= 8 ? 2 : Q.right >= 5 ? 1 : 0) : 0;
        if (Q.stage === 'free') { st.free = st.free || { stars: 0, best: 0, series: 0 }; st.free.stars += fs; st.free.best = Math.max(st.free.best, Q.best); st.free.series++; save(); }
        c.appendChild(L(el('h2', 'tbl-rtitle'), 'resTitle'));
        const s = table != null ? TL.tableStars(table, cards) : 0;
        if (table != null) { const sp = el('p', 'tbl-rstars', stars(s)); sp.setAttribute('role', 'img'); La(sp, 'tileAria', { n: table, s }); sp.id = 'tbl-rstars'; c.appendChild(sp); }
        if (Q.stage === 'free') { const sp = el('p', 'tbl-rstars', stars(fs)); sp.id = 'tbl-rstars'; sp.setAttribute('role', 'img'); sp.setAttribute('aria-label', fs + ' / 3'); c.appendChild(sp); }
        c.appendChild(L(el('p', 'tbl-rline'), 'resLine', { r: Q.right, n }));
        if (Q.stage === 'free') c.appendChild(L(el('p', 'tbl-cap'), 'resStreak', { r: Q.best }));
        if (table != null && s === 3 && Q.before < 3) c.appendChild(L(el('p', 'tbl-done'), 'masteredMsg', { n: table }));
        if (Q.missed.length) {
            c.appendChild(L(el('p', 'tbl-cap'), 'resWeak'));
            const ul = el('ul', 'tbl-weak'); Q.missed.forEach(q => ul.appendChild(el('li', null, TL.decompose(q.a, q.b).eq))); c.appendChild(ul);
        } else c.appendChild(L(el('p', 'tbl-cap'), 'resNoWeak'));
        const acts = el('div', 'tbl-acts');
        const order = ['warm', 'practice', 'challenge', 'master'], nxt = order[order.indexOf(Q.stage) + 1];
        if (table != null && nxt) { const b = el('button', 'tbl-btn tbl-prim'); b.type = 'button'; b.id = 'tbl-r-next'; L(b, 'resNext'); b.onclick = () => startSession(nxt, table); acts.appendChild(b); }
        if (Q.stage === 'free') {
            const mo = el('button', 'tbl-btn tbl-prim'); mo.type = 'button'; mo.id = 'tbl-r-more'; L(mo, 'resMore'); mo.onclick = () => startSession('free', null, Q.cfg); acts.appendChild(mo);
            const lv = el('button', 'tbl-btn'); lv.type = 'button'; lv.id = 'tbl-r-level'; L(lv, 'resLevel'); lv.onclick = () => go('screen-tbl-free'); acts.appendChild(lv);
        } else {
            if (table != null && Q.stage === 'master') { const fr = el('button', 'tbl-btn tbl-prim'); fr.type = 'button'; fr.id = 'tbl-r-free'; L(fr, 'freeBtn'); fr.onclick = () => go('screen-tbl-free'); acts.appendChild(fr); }
            const ag = el('button', 'tbl-btn'); ag.type = 'button'; ag.id = 'tbl-r-again'; L(ag, 'resAgain'); ag.onclick = () => startSession(Q.stage, table); acts.appendChild(ag);
        }
        const bk = el('button', 'tbl-btn'); bk.type = 'button'; bk.id = 'tbl-r-back'; L(bk, 'resBack'); bk.onclick = () => go('screen-tbl-train'); acts.appendChild(bk);
        const sb = el('button', 'tbl-btn'); sb.type = 'button'; sb.id = 'tbl-r-see'; L(sb, 'seeBtn'); sb.onclick = () => openSee({ mode: 'mine' }); acts.appendChild(sb);
        c.appendChild(acts);
        const j = J(); if (j) { if (Q.right / n >= 0.8) setTimeout(() => j.levelUp(c.querySelector('.tbl-rtitle')), 250); }
        (c.querySelector('#tbl-r-next') || c.querySelector('#tbl-r-more') || bk).focus();
    }

    // ---------------------------------------------------------------- entry points injected into the existing game
    function injectEntries() {
        const home = $('screen-home'); if (!home) return;
        const anchor = home.querySelector('.tm-drills-title');
        const sec = el('section', 'tbl-home'); sec.id = 'tbl-home';
        sec.appendChild(L(el('h2', 'tm-drills-title'), 'secTitle'));
        const grid = el('div', 'tm-mode-grid');
        const mk = (id, icon, tk, dk, fn) => {
            const b = el('button', 'tm-mode-card tm-mode-table'); b.type = 'button'; b.id = id;
            b.appendChild(el('div', 'tm-mode-icon', icon)); b.firstChild.setAttribute('aria-hidden', 'true');
            b.appendChild(L(el('div', 'tm-mode-title'), tk)); b.appendChild(L(el('div', 'tm-mode-desc'), dk)); b.onclick = fn; return b;
        };
        grid.appendChild(mk('btn-tbl-see', '👀', 'seeBtn', 'seeDesc', () => openSee({})));
        grid.appendChild(mk('btn-tbl-ladder', '🪜', 'ladderBtn', 'ladderDesc', () => { T.table = null; T.auto = false; go('screen-tbl-train'); }));
        const fcard = mk('btn-tbl-free', '♾️', 'freeBtn', 'freeDesc', () => go('screen-tbl-free')); fcard.classList.add('tbl-wide-card'); grid.appendChild(fcard);
        sec.appendChild(grid);
        if (anchor) anchor.parentNode.insertBefore(sec, anchor); else home.querySelector('.tm-container').appendChild(sec);
        // practice and challenge menus: a visible "Ver las tablas" button
        ['screen-practice-select', 'screen-drill-select'].forEach(id => {
            const s = $(id); if (!s) return; const hd = s.querySelector('.tm-learn-header'); if (!hd) return;
            const b = el('button', 'tbl-btn tbl-seebtn tbl-inline'); b.type = 'button'; b.appendChild(el('span', null, '📊')); b.firstChild.setAttribute('aria-hidden', 'true'); b.appendChild(L(el('span'), 'seeBtn')); b.onclick = () => openSee({});
            hd.parentNode.insertBefore(b, hd.nextSibling);
        });
        // inside an exercise: icon button in the zone bar (not in the timed round)
        ['screen-drill', 'screen-practice'].forEach(id => {
            const zb = document.querySelector('#' + id + ' .tmd-zonebar'); if (!zb) return;
            const b = el('button', 'tbl-btn tbl-seebtn tbl-iconbtn tbl-zb'); b.type = 'button'; b.id = 'tbl-see-' + id.replace('screen-', ''); b.appendChild(el('span', null, '📊')); b.firstChild.setAttribute('aria-hidden', 'true'); La(b, 'seeBtn'); b.title = t('seeBtn');
            b.onclick = () => openSee({}); zb.insertBefore(b, zb.querySelector('.tmd-helpbtn'));
        });
    }
    /** Called by the drill after a wrong answer: "mira la tabla del 7". Not offered in the timed round. */
    function onDrillMiss(cur, fb) {
        try {
            const g = G(), d = g && g._drill; if (!d || d.timed || !fb || !cur) return;
            const n = cur.tbl && cur.tbl >= 1 && cur.tbl <= 12 ? cur.tbl : (cur.a >= 1 && cur.a <= 12 ? cur.a : null); if (!n) return;
            const other = cur.a === n ? (cur.b || cur.x || 1) : (cur.a || 1);
            const b = el('button', 'tbl-btn tbl-miss'); b.type = 'button'; b.id = 'tbl-drill-miss'; L(b, 'seeTableMiss', { n });
            b.onclick = () => openSee({ tab: 'one', table: n, sel: [n, Math.max(1, Math.min(12, other))] });
            fb.appendChild(b);
        } catch (e) { /* never break the drill */ }
    }
    function onLang() {
        ['tbl-see', 'tbl-home', 'screen-tbl-lesson', 'screen-tbl-train', 'screen-tbl-session', 'screen-tbl-free'].forEach(id => { const n = $(id); if (n) relabel(n); });
        document.querySelectorAll('.tbl-zb').forEach(b => { b.title = t('seeBtn'); });
        if (S.open) { renderInfo(); if (S.tab === 'chart') renderChart(); else renderOne(); renderDetail(); }
        const g = G(), cs = g && g.state.currentScreen;
        if (cs === 'screen-tbl-train') renderTrain(); else if (cs === 'screen-tbl-free') renderFree(); else if (cs === 'screen-tbl-lesson') renderLesson(); else if (cs === 'screen-tbl-session' && Q.qs.length && Q.i < Q.qs.length && !$('tbl-r-back')) { const keep = Q.locked; if (!keep) renderQuestion(); }
    }
    function init() {
        if (!$('screen-home') || typeof TMTablesLogic === 'undefined') return;
        buildSee(); buildScreens(); injectEntries();
        setZoom(S.zoom);
        window.addEventListener('load', onLang);
        const g = G(); if (g && g.applyI18n) { const orig = g.applyI18n.bind(g); g.applyI18n = function () { orig(); onLang(); }; }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
    return { S, Q, LS, FS, openSee, closeSee, openLesson, startSession, renderTrain, onDrillMiss, t, hintText, state: () => st, reload: () => { st = load(); } };
})();
