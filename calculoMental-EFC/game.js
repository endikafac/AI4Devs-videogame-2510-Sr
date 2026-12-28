/**
 * Cálculo mental: endless mental calculation practice, one question on screen the moment the page opens.
 * Flow: the page resumes the child's course and starts a round at once (no start screen). A compact bar changes the course, the trick and the
 * mode (round of 10, endless, daily challenge, two players). A wrong answer shows the idea as a picture (number line, ten frame, area, place
 * value chart...) next to the working. Every trick has a short lesson ("See the idea") that never blocks: a new trick only shows a banner.
 * Inside the course every trick has its own level (up after three right in a row, down after two wrong). Missed questions come back on
 * later days (Leitner boxes, in days). Nothing repeats inside a session. Two players on one device take turns and score together.
 * Questions come from engine.js (pure, seeded). Progress is stored per player on this device (guest, adult or child profile). Stats go to
 * the platform (updateGameStats with numeric fields) when somebody is signed in.
 * Keys: digits + Enter answer, 1-4 or A-D and arrows choose an option, H asks for a hint, Enter goes on, Esc closes the lesson.
 * Test hooks: ?seed=123 makes the session reproducible; CalculoMentalGame._S exposes the state.
 */
const CalculoMentalGame = (() => {
    'use strict';
    const E = (typeof CalculoMentalEngine !== 'undefined') ? CalculoMentalEngine : require('./engine.js');
    const I = (typeof CalculoMentalI18n !== 'undefined') ? CalculoMentalI18n : require('./i18n.js');
    const DATA = (typeof CalculoMentalData !== 'undefined') ? CalculoMentalData : null;

    const ROUND = 10, GAME_ID = 'calculoMental';
    /** Questions whose heading already says every number: the big expression is hidden from screen readers to avoid reading it twice. */
    const SAYS = new Set(['add', 'sub', 'mul', 'div', 'double', 'near', 'half', 'gap', 'estAdd', 'estSub', 'estMul', 'apxAdd', 'apxSub', 'place', 'maxNum', 'minNum', 'nearNum']);
    const CARDS = new Set(['maxNum', 'minNum', 'nearNum']);
    const MODES = ['round', 'endless', 'daily', 'coop'];
    const blank = () => ({ course: null, bands: {}, skills: {}, lessons: {}, answered: 0, weak: {}, review: [], daily: { day: 0, stars: 0 } });
    const S = { course: 'p2', band: 'b78', mode: 'round', topic: 'mix', user: null, prog: blank(), session: null, q: null, sel: -1, crossed: [],
                total: 0, done: 0, points: 0, right: 0, streak: 0, best: 0, hints: 0, answered: false, missed: [], t0: 0, lessonEx: [], lessonTopic: null, exCache: {}, from: 'play', player: 0, note: '', exhausted: false };
    const $ = id => document.getElementById(id);
    const uiLang = () => ((window.PlatformI18n && PlatformI18n.currentLanguage) || 'es').slice(0, 2);
    const t = (k, v) => I.t(uiLang(), k, v);
    const topicInfo = id => I.topic(uiLang(), id);
    function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
    const J = () => (typeof window !== 'undefined' && window.Juice) || null;
    const seedFromUrl = () => { const v = new URLSearchParams(location.search).get('seed'); return v !== null && /^\d+$/.test(v) ? Number(v) : null; };
    const say = msg => { $('cm-live').textContent = ''; $('cm-live').textContent = msg; };
    const today = () => E.dayOf(Date.now(), new Date().getTimezoneOffset());
    const course = () => DATA.COURSES[S.course];
    /** Tricks of the course that its band teaches. */
    function courseTopics() { const own = E.topicsOf(DATA, S.band).filter(id => course().topics.includes(id)); return own.length ? own : E.topicsOf(DATA, S.band); }
    /** The pad replaces the system keyboard on narrow screens and touch devices. */
    const usesPad = () => !!(window.matchMedia && window.matchMedia('(max-width: 899px), (pointer: coarse)').matches);

    // ---- storage (per player, device-local) ----
    function owner() {
        const u = S.user; if (!u) return 'guest';
        let pid = null; try { pid = PlatformFirestore._pid(u.uid); } catch (e) { /* no profile */ }
        return u.uid + (pid ? '_' + pid : '');
    }
    const key = () => 'calculoMental_prog_' + owner();
    function loadProg() {
        S.progKey = key();
        let p; try { p = JSON.parse(localStorage.getItem(S.progKey)); } catch (e) { p = null; }
        S.prog = Object.assign(blank(), p || {});
        // A link from Jakin-mina (or a teacher) can open the game in a course: ?course=p3 (valid keys only), then remembered.
        const fromUrl = new URLSearchParams(location.search).get('course');
        if (fromUrl && Object.prototype.hasOwnProperty.call(DATA.COURSES, fromUrl)) { S.prog.course = fromUrl; saveProg(); }
        const c = S.prog.course;
        if (c && DATA.COURSES[c]) S.course = c;
        else { const b = (window.AgeLevel && AgeLevel.get && AgeLevel.get()) || null; S.course = DATA.COURSE_OF_BAND[DATA.BANDS.includes(b) ? b : 'b78']; }
        S.band = course().band;
    }
    // Never write progress loaded for another owner (guest or account before the profile is known) over this owner's.
    function saveProg() { if (key() !== S.progKey) return; try { localStorage.setItem(key(), JSON.stringify(S.prog)); } catch (e) { /* storage full or blocked */ } }

    // ---- screens ----
    const SCREENS = ['cm-lesson', 'cm-play-screen', 'cm-end'];
    function show(id) {
        SCREENS.forEach(s => { $(s).hidden = s !== id; });
        $('cm-bar-box').hidden = id === 'cm-lesson'; $('cm-more').hidden = id === 'cm-lesson';
        window.scrollTo(0, 0);
    }
    function focusOn(node) { if (node) { node.setAttribute('tabindex', '-1'); node.focus({ preventScroll: true }); } }

    // ---- the compact bar: course, trick, mode ----
    function renderBar() {
        $('cm-h1').textContent = t('title'); $('cm-sub').textContent = t('sub'); $('cm-note').textContent = t('saved');
        $('cm-help').textContent = t('noteHelp'); $('cm-keys').textContent = t('keysNote'); $('cm-more-s').textContent = t('moreHelp');
        $('cm-course-l').textContent = t('courseLabel'); $('cm-topic-l').textContent = t('topicPick');
        const cs = $('cm-course'); cs.textContent = '';
        DATA.COURSE_IDS.forEach(id => { const o = el('option', '', t('c_' + id)); o.value = id; cs.appendChild(o); });
        cs.value = S.course;
        const ts = $('cm-topic'); ts.textContent = '';
        const all = el('option', '', t('topicAll')); all.value = 'mix'; ts.appendChild(all);
        courseTopics().forEach(id => { const o = el('option', '', topicInfo(id).ico + ' ' + topicInfo(id).name); o.value = id; ts.appendChild(o); });
        ts.value = S.topic;
        const box = $('cm-modes'); box.textContent = ''; box.setAttribute('aria-label', t('modeLabel'));
        const names = { round: t('modeRound'), endless: t('modeEndless'), daily: t('modeDaily') + (S.prog.daily.day === today() ? ' ✓' : ''), coop: t('modeCoop') };
        MODES.forEach(m => {
            const b = el('button', 'cm-chip', names[m]); b.type = 'button'; b.dataset.value = m; b.setAttribute('aria-pressed', String(m === S.mode));
            b.onclick = () => { S.mode = m; renderBar(); startRound(); }; box.appendChild(b);
        });
        $('cm-courseinfo').textContent = t('courseWork') + ' ' + courseTopics().map(id => topicInfo(id).name).join(', ') + '.';
        $('cm-basque').hidden = uiLang() !== 'eu'; $('cm-basque').textContent = t('basqueNote');
    }
    function setCourse(id) {
        if (!DATA.COURSES[id]) return;
        S.course = id; S.band = course().band; S.topic = 'mix'; S.prog.course = id; saveProg();
        if (window.AgeLevel && AgeLevel.set) AgeLevel.set(S.band);
        renderBar(); startRound();
    }

    // ---- pictures of the idea (drawn with DOM and SVG, no images) ----
    const NS = 'http://www.w3.org/2000/svg';
    function svg(tag, attrs, text) { const n = document.createElementNS(NS, tag); Object.keys(attrs).forEach(k => n.setAttribute(k, attrs[k])); if (text != null) n.textContent = text; return n; }
    function tenFrame(a, total) {
        const frames = el('div', 'cm-frames'); frames.setAttribute('aria-hidden', 'true');
        for (let f = 0; f < Math.ceil(total / 10); f++) {
            const grid = el('div', 'cm-frame');
            for (let i = 0; i < 10; i++) { const n = f * 10 + i; grid.appendChild(el('span', 'cm-cell' + (n < a ? ' full' : n < total ? ' gap' : ''))); }
            frames.appendChild(grid);
        }
        return frames;
    }
    const wantsFrame = q => q.topic === 'make10' && q.spec.t <= 20;
    function drawJumps(v) {
        const n = v.points.length, W = 320, step = (W - 40) / Math.max(1, n - 1), y = 66;
        const s = svg('svg', { viewBox: `0 0 ${W} 100`, class: 'cm-svg', role: 'img', 'aria-label': v.steps.join('. ') });
        s.appendChild(svg('line', { x1: 8, y1: y, x2: W - 8, y2: y, class: 'cm-axis' }));
        v.points.forEach((pt, i) => {
            const x = 20 + i * step;
            s.appendChild(svg('circle', { cx: x, cy: y, r: 4, class: 'cm-dot' }));
            s.appendChild(svg('text', { x, y: y + 22, 'text-anchor': 'middle', class: 'cm-num' }, String(pt)));
            if (i > 0) {
                const px = 20 + (i - 1) * step, mx = (px + x) / 2, hop = v.hops[i - 1];
                s.appendChild(svg('path', { d: `M${px} ${y} Q${mx} ${y - 50} ${x} ${y}`, class: hop < 0 ? 'cm-arc neg' : 'cm-arc' }));
                s.appendChild(svg('text', { x: mx, y: y - 32, 'text-anchor': 'middle', class: 'cm-hop' }, (hop < 0 ? '\u2212' : '+') + Math.abs(hop)));
            }
        });
        return s;
    }
    function drawRounding(v) {
        const W = 320, y = 62, mid = (v.lo + v.hi) / 2, at = x => 24 + (x - v.lo) / (v.hi - v.lo) * (W - 48);
        const s = svg('svg', { viewBox: `0 0 ${W} 100`, class: 'cm-svg', role: 'img', 'aria-label': v.steps.join('. ') });
        s.appendChild(svg('line', { x1: 8, y1: y, x2: W - 8, y2: y, class: 'cm-axis' }));
        [[v.lo, 'cm-dot'], [mid, 'cm-dot mid'], [v.hi, 'cm-dot']].forEach(([p, c]) => {
            s.appendChild(svg('circle', { cx: at(p), cy: y, r: 4, class: c }));
            s.appendChild(svg('text', { x: at(p), y: y + 22, 'text-anchor': 'middle', class: 'cm-num' }, String(p)));
        });
        s.appendChild(svg('circle', { cx: at(v.n), cy: y, r: 7, class: 'cm-dot me' }));
        s.appendChild(svg('text', { x: at(v.n), y: y - 14, 'text-anchor': 'middle', class: 'cm-hop' }, String(v.n)));
        return s;
    }
    function drawDots(v) {
        const box = el('div', 'cm-dots'); box.setAttribute('aria-hidden', 'true');
        v.rows.forEach((n, r) => { const row = el('div', 'cm-dotrow'); for (let i = 0; i < n; i++) row.appendChild(el('span', 'cm-dotc r' + r)); box.appendChild(row); });
        return box;
    }
    function drawArea(v) {
        const box = el('div', 'cm-area'); box.setAttribute('aria-hidden', 'true');
        v.parts.forEach((p, i) => { const part = el('div', 'cm-part c' + (i % 2)); part.style.flexGrow = String(String(p).length); part.append(el('span', '', p + ' \u00d7 ' + v.rows), el('strong', '', String(v.products[i]))); box.appendChild(part); });
        return box;
    }
    function drawPlaces(v) {
        const digs = v.digits.split(''), after = v.shift > 0 ? digs.concat(Array(v.shift).fill('0')) : digs.slice(0, Math.max(1, digs.length + v.shift));
        const cols = Math.max(digs.length, after.length), box = el('div', 'cm-places'); box.setAttribute('aria-hidden', 'true');
        box.style.gridTemplateColumns = `repeat(${cols}, 2.4rem)`;
        const row = (list, cls) => { for (let i = 0; i < cols - list.length; i++) box.appendChild(el('span', 'cm-pc empty')); list.forEach(d => box.appendChild(el('span', 'cm-pc ' + cls, d))); };
        row(digs, 'a');
        const arrow = el('span', 'cm-parrow', (v.shift > 0 ? '\u00d7' : '\u00f7') + Math.pow(10, Math.abs(v.shift))); arrow.style.gridColumn = '1 / -1'; box.appendChild(arrow);
        row(after, 'b');
        return box;
    }
    function drawBar(v) {
        const box = el('div', 'cm-pbar'); box.setAttribute('aria-hidden', 'true');
        for (let i = 0; i < v.parts; i++) box.appendChild(el('span', 'cm-pcell' + (i < v.shaded ? ' on' : '')));
        return box;
    }
    function drawCards(v) { const box = el('div', 'cm-cards'); box.setAttribute('aria-hidden', 'true'); v.digits.forEach(d => box.appendChild(el('span', 'cm-card-d', String(d)))); return box; }
    /** The picture of the idea of a question, or null when the working in words says it all. */
    function drawVisual(q) {
        const v = E.visual(q); let node = null;
        if (v.type === 'frame') { node = tenFrame(v.a, v.t); node.classList.add('revealed'); }
        else if (v.type === 'jumps') node = drawJumps(v);
        else if (v.type === 'rounding') node = drawRounding(v);
        else if (v.type === 'dots') node = drawDots(v);
        else if (v.type === 'area') node = drawArea(v);
        else if (v.type === 'places') node = drawPlaces(v);
        else if (v.type === 'bar') node = drawBar(v);
        else if (v.type === 'cards') node = drawCards(v);
        if (!node) return null;
        const fig = el('figure', 'cm-vis'); fig.append(node, el('figcaption', '', t('seeIt')));
        return fig;
    }

    // ---- option and card texts ----
    function optionText(q, v) {
        if (q.ask === 'tf') return t(v === 1 ? 'optTrue' : 'optFalse');
        if (q.ask === 'cmp') return ['>', '=', '<'][v];
        return String(v);
    }
    function optionSpoken(q, v) { return q.ask === 'cmp' ? t(['cmpGt', 'cmpEq', 'cmpLt'][v]) : optionText(q, v); }
    function exprNode(q) {
        if (CARDS.has(q.ask)) { const box = el('p', 'cm-cards'); box.setAttribute('aria-hidden', 'true'); q.expr.split(' ').forEach(d => box.appendChild(el('span', 'cm-card-d', d))); return box; }
        const big = el('p', 'cm-expr', q.expr); if (SAYS.has(q.ask)) big.setAttribute('aria-hidden', 'true');
        return big;
    }

    // ---- lesson (never a gate) ----
    function newSession() {
        const seed = seedFromUrl(), daily = S.mode === 'daily', day = today(), sk = S.prog.skills[S.band] || {};
        S.session = E.createSession({ data: DATA, band: S.band, sub: course().sub, subs: daily ? {} : sk, seed: seed != null ? seed : daily ? E.dailySeed(day, S.course) : undefined,
            topic: S.topic, topics: courseTopics(), weak: daily ? {} : S.prog.weak, review: daily ? [] : E.reviewDue(S.prog.review, day, S.band) });
        S.exCache = {};
    }
    function exampleItem(ex) {
        const li = el('li'), h = ex.how;
        li.appendChild(el('p', 'cm-ex-q', I.question(uiLang(), ex)));
        if (ex.expr) li.appendChild(exprNode(ex));
        if (ex.kind === 'choice') li.appendChild(el('p', 'cm-ex-opts', ex.options.map(v => optionText(ex, v)).join('   \u00b7   ')));
        if (wantsFrame(ex)) li.appendChild(tenFrame(ex.spec.a, ex.spec.t));
        else { const vis = drawVisual(ex); if (vis) li.appendChild(vis); }
        const ans = ex.kind === 'choice' && (ex.ask === 'tf' || ex.ask === 'cmp') ? optionText(ex, ex.answer) : ex.answer;
        li.append(el('p', 'cm-ex-a', t('exampleAnswer', { a: ans })), el('p', 'cm-ex-work', I.how(uiLang(), h)));
        return li;
    }
    function showLesson(id) {
        const info = topicInfo(id);
        $('cm-lesson-h').textContent = info.title;
        $('cm-lesson-body').textContent = info.body;
        $('cm-lesson-ex-h').textContent = t('lessonExamples'); $('cm-lesson-ex-h').hidden = !S.lessonEx.length;
        const ul = $('cm-lesson-ex'); ul.textContent = '';
        S.lessonEx.forEach(ex => ul.appendChild(exampleItem(ex)));
        $('cm-lesson-back').textContent = t('backToGame'); $('cm-lesson-go').textContent = t('backToGame');
        show('cm-lesson'); focusOn($('cm-lesson-h'));
    }
    function openLesson() {
        if (!S.q) return;
        const id = S.q.topic;
        if (!S.exCache[id]) S.exCache[id] = S.session.examples(3, id);
        S.lessonEx = S.exCache[id]; S.lessonTopic = id;
        S.prog.lessons[id] = 1; saveProg(); $('cm-newtrick').hidden = true;
        showLesson(id);
    }
    function closeLesson() { show('cm-play-screen'); const f = $('cm-input') || document.querySelector('#cm-options .cm-opt') || $('cm-range'); if (f) f.focus({ preventScroll: true }); }

    // ---- round ----
    function startRound() {
        newSession();
        S.total = S.mode === 'endless' ? 0 : ROUND;
        Object.assign(S, { done: 0, points: 0, right: 0, streak: 0, best: 0, missed: [], t0: Date.now(), q: null, note: '', player: 0, exhausted: false });
        $('cm-finish').hidden = S.mode !== 'endless';
        show('cm-play-screen'); nextQuestion();
    }
    function progress() {
        const pct = S.total ? Math.round(S.done / S.total * 100) : Math.min(95, S.done * 5);
        $('cm-barfill').style.width = pct + '%';
        $('cm-barfill').parentNode.setAttribute('aria-valuenow', String(pct));
        $('cm-count').textContent = S.total ? `${S.done}/${S.total}` : String(S.done);
        $('cm-streak').textContent = S.streak >= 2 ? t('streak', { n: S.streak }) : '';
        $('cm-level').textContent = S.q ? t('skillLevel', { n: S.session.subOf(S.q.topic) }) : '';
        const turn = $('cm-turn');
        turn.hidden = S.mode !== 'coop';
        if (S.mode === 'coop') turn.textContent = t('coopTurn', { p: t('player', { n: S.player + 1 }) }) + ' \u00b7 ' + t('coopBar') + ': ' + S.right + '/' + S.total;
    }
    function nextQuestion() {
        if (S.total && S.done >= S.total) return finish();
        const q = S.session.next();
        if (!q) return finish(true);
        S.q = q; S.answered = false; S.hints = 0; S.sel = -1; S.crossed = [];
        const hb = $('cm-helpbox'); hb.hidden = !S.note; hb.textContent = S.note; S.note = '';
        const fresh = !S.prog.lessons[q.topic], nt = $('cm-newtrick');
        nt.hidden = !fresh;
        if (fresh) { $('cm-newtrick-t').textContent = t('newTrick', { name: topicInfo(q.topic).name }) + '. ' + topicInfo(q.topic).tip; }
        const rv = $('cm-review'); rv.hidden = !q.review; rv.textContent = q.review ? t('reviewNote') : '';
        const fb = $('cm-fb'); fb.className = 'cm-fb'; fb.textContent = ''; $('cm-expl').hidden = true; $('cm-expl').textContent = '';
        progress(); renderQuestion(q);
    }

    // ---- question screen ----
    function renderQuestion(q) {
        const card = $('cm-card'); card.textContent = ''; card.classList.remove('answered');
        paintStatic();
        const num = S.total ? t('count', { n: S.done + 1, m: S.total }) : t('countEndless', { n: S.done + 1 });
        card.appendChild(el('span', 'cm-kind', num + ' \u00b7 ' + topicInfo(q.topic).name + (q.review ? ' \u00b7 ' + t('reviewTag') : '')));
        const h = el('h2', 'cm-q', I.question(uiLang(), q)); h.id = 'cm-q'; card.appendChild(h);
        if (q.expr) card.appendChild(exprNode(q));
        if (wantsFrame(q)) { const f = tenFrame(q.spec.a, q.spec.t); f.id = 'cm-frame'; card.appendChild(f); }
        const go = el('button', 'cm-btn cm-check', t('check')); go.type = 'button'; go.id = 'cm-check'; go.disabled = q.kind === 'choice'; go.onclick = confirm;
        if (q.kind === 'input') renderInput(card, q, go);
        else {
            if (q.kind === 'choice') renderChoice(card, q); else renderLine(card, q);
            const acts = el('div', 'cm-actions'); acts.appendChild(go); card.appendChild(acts);
        }
        const nx = el('button', 'cm-btn cm-nextbtn', t('next')); nx.type = 'button'; nx.id = 'cm-next'; nx.hidden = true; nx.onclick = nextQuestion; card.appendChild(nx);
        const first = q.kind === 'input' ? $('cm-input') : q.kind === 'line' ? $('cm-range') : card.querySelector('.cm-opt');
        if (first) first.focus({ preventScroll: true });
    }
    function renderInput(card, q, go) {
        const row = el('div', 'cm-inputrow');
        const lab = el('label', 'cm-label', t('answerLabel')); lab.htmlFor = 'cm-input';
        const inp = el('input', 'cm-input'); inp.id = 'cm-input'; inp.type = 'text'; inp.inputMode = usesPad() ? 'none' : 'numeric'; inp.autocomplete = 'off'; inp.maxLength = 9;
        inp.setAttribute('aria-describedby', 'cm-q'); inp.setAttribute('autocapitalize', 'off'); inp.spellcheck = false;
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); confirm(); } });
        row.append(lab, inp); card.appendChild(row);
        const pad = el('div', 'cm-pad'); pad.id = 'cm-pad'; pad.setAttribute('role', 'group'); pad.setAttribute('aria-label', t('padLabel'));
        const add = k => { if (S.answered) return; if (k === 'del') inp.value = inp.value.slice(0, -1); else if (inp.value.length < 9) inp.value += k; const f = $('cm-fb'); if (f.className.indexOf('warn') >= 0) { f.className = 'cm-fb'; f.textContent = ''; } };
        ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0'].forEach(k => {
            const b = el('button', 'cm-key' + (k === 'del' ? ' del' : ''), k === 'del' ? '\u232b' : k); b.type = 'button'; b.dataset.key = k;
            if (k === 'del') b.setAttribute('aria-label', t('keyDel'));
            b.onclick = () => add(k); pad.appendChild(b);
        });
        pad.appendChild(go); card.appendChild(pad);
    }
    function renderChoice(card, q) {
        const ol = el('p', 'cm-label', t('optionsLabel')); ol.id = 'cm-opts-label'; card.appendChild(ol);
        const box = el('div', 'cm-options n' + q.options.length); box.id = 'cm-options'; box.setAttribute('role', 'radiogroup'); box.setAttribute('aria-labelledby', 'cm-opts-label');
        q.options.forEach((v, i) => {
            const b = el('button', 'cm-opt'); b.type = 'button'; b.dataset.index = String(i); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false');
            b.tabIndex = i === 0 ? 0 : -1; b.setAttribute('aria-label', t('option', { l: I.letter(i) }) + ': ' + optionSpoken(q, v));
            b.append(el('span', 'cm-opt-letter', I.letter(i)), el('span', 'cm-opt-num', optionText(q, v)));
            b.onclick = () => select(i); box.appendChild(b);
        });
        card.appendChild(box);
    }
    const lineStep = q => Math.max(1, q.spec.span / 100);
    function renderLine(card, q) {
        const step = lineStep(q), span = q.spec.span;
        const wrap = el('div', 'cm-line'); wrap.id = 'cm-line'; wrap.setAttribute('role', 'group'); wrap.setAttribute('aria-label', t('lineGroup', { max: span }));
        const track = el('div', 'cm-track');
        const rng = el('input', 'cm-range'); rng.id = 'cm-range'; rng.type = 'range'; rng.min = '0'; rng.max = String(span); rng.step = String(step); rng.value = '0';
        rng.setAttribute('aria-label', t('lineGroup', { max: span }) + '. ' + I.question(uiLang(), q));
        const mark = el('div', 'cm-target'); mark.id = 'cm-target'; mark.hidden = true; mark.setAttribute('aria-hidden', 'true');
        track.append(rng, mark);
        const ends = el('div', 'cm-ends'); ends.append(el('span', '', '0'), el('span', '', String(span)));
        const now = el('p', 'cm-now', t('lineNow', { g: 0 })); now.id = 'cm-now'; now.setAttribute('aria-hidden', 'true');
        const setNow = () => { now.textContent = t('lineNow', { g: rng.value }); };
        rng.addEventListener('input', setNow);
        const btns = el('div', 'cm-linebtns');
        [[-10 * step, 'lineBack'], [-step, 'lineBack'], [step, 'lineFwd'], [10 * step, 'lineFwd']].forEach(([d, k]) => {
            const b = el('button', 'cm-tool', (d < 0 ? '\u2212 ' : '+ ') + Math.abs(d)); b.type = 'button'; b.setAttribute('aria-label', t(k, { n: Math.abs(d) }));
            b.onclick = () => { if (S.answered) return; rng.value = String(Math.max(0, Math.min(span, Number(rng.value) + d))); setNow(); say(t('lineNow', { g: rng.value })); };
            btns.appendChild(b);
        });
        wrap.append(track, ends, now, btns); card.appendChild(wrap);
    }

    // ---- choice ----
    const usable = i => !S.crossed.includes(i);
    function select(i) {
        if (S.answered || !S.q || !usable(i)) return;
        S.sel = i;
        document.querySelectorAll('#cm-options .cm-opt').forEach((b, j) => { b.setAttribute('aria-checked', String(j === i)); b.tabIndex = j === i ? 0 : -1; });
        const b = document.querySelector(`#cm-options .cm-opt[data-index="${i}"]`); if (b) b.focus({ preventScroll: true });
        $('cm-check').disabled = false;
        say(t('selected', { l: I.letter(i) }));
    }
    function move(step) {
        const n = S.q.options.length;
        let i = S.sel < 0 ? (step > 0 ? -1 : 0) : S.sel;
        for (let k = 0; k < n; k++) { i = (i + step + n) % n; if (usable(i)) return select(i); }
    }

    // ---- check ----
    function givenValue() {
        const q = S.q;
        if (q.kind === 'choice') return S.sel;
        return q.kind === 'line' ? $('cm-range').value : $('cm-input').value;
    }
    function confirm() {
        if (S.answered || !S.q) return;
        const q = S.q, fb = $('cm-fb');
        if (q.kind === 'choice' && S.sel < 0) return;
        const r = E.check(q, givenValue());
        if (r.invalid) { fb.className = 'cm-fb warn'; fb.textContent = t('invalid'); return; }
        S.answered = true; S.done++;
        S.points += E.points(r, S.hints);
        if (r.ok) { S.right++; S.streak++; S.best = Math.max(S.best, S.streak); } else S.streak = 0;
        S.prog.answered = (S.prog.answered || 0) + 1; S.prog.lessons[q.topic] = 1;
        const w = S.prog.weak[q.topic] || 0; S.prog.weak[q.topic] = r.ok ? Math.max(0, w - 1) : Math.min(5, w + 1);
        const moved = S.session.report(r.ok);
        if (moved) S.note = t(moved > 0 ? 'up' : 'down', { n: S.session.subOf(q.topic) });
        (S.prog.skills[S.band] = S.prog.skills[S.band] || {})[q.topic] = { sub: S.session.subOf(q.topic) };
        if (q.review) S.prog.review = E.reviewUpdate(S.prog.review, q.review, r.ok, today());
        else if (!r.ok) S.prog.review = E.reviewAdd(S.prog.review, q, today());
        saveProg();
        showResult(q, r, fb);
        if (S.mode === 'coop') S.player = 1 - S.player;
        const j = J(), target = $('cm-card');
        if (j) { if (r.ok) j.correct(target, { streak: S.streak }); else j.wrong(target); }
        progress();
        const nx = $('cm-next'); nx.hidden = false; nx.textContent = (S.total && S.done >= S.total) ? t('finish') : t('next');
        $('cm-card').classList.add('answered'); nx.focus();
    }
    function showResult(q, r, fb) {
        const kind = r.ok ? 'ok' : r.partial ? 'warn' : 'bad', work = I.how(uiLang(), q.how);
        const shown = q.kind === 'choice' && (q.ask === 'tf' || q.ask === 'cmp') ? optionText(q, q.answer) : q.answer;
        fb.className = 'cm-fb ' + kind; fb.textContent = '';
        let head;
        if (q.kind === 'line') head = (r.ok ? '\u2713 ' + t('lineGood') : r.partial ? '\u2248 ' + t('lineNear') : '\u2717 ' + t('lineFar'));
        else head = r.ok ? '\u2713 ' + t('ok') + '. ' + t('okMsg') : '\u2717 ' + t('ko') + '.';
        fb.appendChild(el('strong', '', head));
        if (q.kind === 'line') fb.appendChild(el('span', 'cm-fb-work', t('lineTrue', { v: q.answer, g: $('cm-range').value })));
        if (!r.ok && q.kind !== 'line') {
            fb.appendChild(el('span', 'cm-fb-work', t('koRight', { a: shown })));
            if (r.slip) fb.appendChild(el('span', 'cm-fb-work', t('slip_' + r.slip)));
        }
        if (q.kind === 'choice') {
            document.querySelectorAll('#cm-options .cm-opt').forEach((b, j) => {
                b.disabled = true;
                if (E.correctOptions(q).includes(j)) b.classList.add('right'); else if (j === S.sel) b.classList.add('wrong');
            });
        } else if (q.kind === 'input') $('cm-input').disabled = true;
        else { $('cm-range').disabled = true; const m = $('cm-target'); m.hidden = false; m.style.left = (q.answer / q.spec.span * 100) + '%'; }
        $('cm-check').disabled = true;
        if (wantsFrame(q) && !r.ok) { const f = $('cm-frame'); if (f) f.classList.add('revealed'); }
        if (!r.ok) {
            S.missed.push({ text: I.question(uiLang(), q) + ' ' + t('koRight', { a: shown }), work });
            const box = $('cm-expl'); box.hidden = false; box.textContent = '';
            box.append(el('strong', '', t('ideaTitle')), el('p', 'cm-ex-work', work));
            const vis = drawVisual(q); if (vis) box.appendChild(vis);
            const rv = $('cm-review'); rv.hidden = false; rv.textContent = t('reviewSaved');
            if (box.scrollIntoView) box.scrollIntoView({ block: 'nearest' });
        }
    }

    function hint() {
        if (!S.q || S.answered) return;
        const box = $('cm-helpbox');
        if (S.hints >= 2) { box.hidden = false; box.textContent = t('noMoreHints'); return; }
        S.hints++;
        const h = E.hint(S.q, S.hints, S.crossed);
        box.hidden = false;
        if (h.kind === 'idea') box.textContent = t('hintIdea', { text: I.idea(uiLang(), h.strategy) });
        else if (h.kind === 'step') box.textContent = t('hintStep', { text: h.text });
        else if (h.kind === 'range') box.textContent = t('hintRange', { from: h.from, to: h.to });
        else if (h.kind === 'cross') {
            S.crossed.push(h.index);
            const b = document.querySelector(`#cm-options .cm-opt[data-index="${h.index}"]`);
            if (b) { b.classList.add('crossed'); b.dataset.crossed = t('crossedOut'); b.disabled = true; b.setAttribute('aria-label', b.getAttribute('aria-label') + ' (' + t('crossedOut') + ')'); }
            if (S.sel === h.index) { S.sel = -1; $('cm-check').disabled = true; }
            box.textContent = t('hintCross', { l: I.letter(h.index) });
        } else box.textContent = t('noMoreHints');
    }

    // ---- end ----
    const NAMES = { cm_first: '\ud83e\udd47', cm_perfect: '\ud83d\udcaf', cm_streak10: '\ud83d\udd25', cm_100: '\ud83d\udcda', cm_tricks: '\ud83e\udde0' };
    function finish(exhausted) {
        const answered = S.done, st = E.stars(S.points, answered);
        const rec = S.prog.bands[S.band] || { played: 0, stars: 0 };
        if (answered) { rec.played++; rec.stars = Math.max(rec.stars, st); S.prog.bands[S.band] = rec; }
        const daily = S.mode === 'daily' && !exhausted && answered >= ROUND;
        if (daily) S.prog.daily = { day: today(), stars: st };
        if (answered) saveProg();
        $('cm-trophy').textContent = st >= 3 ? '\ud83c\udfc6' : st === 2 ? '\u2b50' : '\ud83d\udcaa';
        const box = $('cm-stars'); box.textContent = '';
        for (let i = 0; i < 3; i++) box.appendChild(el('span', 'cm-star' + (i < st ? ' on' : ''), '\u2605'));
        $('cm-endtitle').textContent = exhausted ? t('exhaustedTitle') : daily ? t('dailyTitle') : t(S.mode === 'endless' ? 'endEndless' : 'endTitle');
        $('cm-endtext').textContent = S.mode === 'coop' ? t('coopEnd', { a: S.right, b: answered }) : t('endScore', { a: S.points, b: answered, m: answered });
        const note = $('cm-endnote'); note.hidden = !(exhausted || daily); note.textContent = exhausted ? t('exhaustedText') : daily ? t('dailyNote') : '';
        const list = $('cm-endlist'); list.textContent = '';
        if (S.missed.length) S.missed.forEach(m => { const li = el('li'); li.append(el('strong', '', m.text), el('span', 'cm-fb-work', m.work)); list.appendChild(li); });
        else if (answered) list.appendChild(el('li', '', t('noMistakes')));
        $('cm-again').textContent = t('again');
        S.exhausted = !!exhausted; renderBar();
        show('cm-end'); focusOn($('cm-endtitle'));
        const j = J(); if (j && st >= 3) j.levelUp($('cm-trophy'));
        if (answered) saveStats();
    }
    async function saveStats() {
        if (!S.user || typeof PlatformFirestore === 'undefined') return;
        try {
            await PlatformFirestore.updateGameStats(S.user.uid, GAME_ID, {
                correctAnswers: S.right, totalQuestions: S.done, totalAttempts: S.done, bestStreak: S.best,
                elapsedSeconds: Math.round((Date.now() - S.t0) / 1000), level: DATA.BANDS.indexOf(S.band) * 3 + S.session.sub });
        } catch (e) { console.warn('[CalculoMental] stats not saved', e); }
        achieve();
    }
    async function achieve() {
        if (!PlatformFirestore.unlockAchievement) return;
        const got = ['cm_first'];
        if (S.done >= ROUND && S.points === S.done) got.push('cm_perfect');
        if (S.best >= 10) got.push('cm_streak10');
        if (S.prog.answered >= 100) got.push('cm_100');
        if (Object.keys(S.prog.lessons).length >= 6) got.push('cm_tricks');
        try {
            const have = (await PlatformFirestore.getAchievements(S.user.uid, GAME_ID)).unlockedAchievements || [];
            for (const id of got.filter(i => !have.includes(i))) {
                await PlatformFirestore.unlockAchievement(S.user.uid, GAME_ID, id);
                if (window.PlatformHeader && PlatformHeader.showToast) PlatformHeader.showToast(NAMES[id] + ' ' + t('ach_' + id), 'success', 4500);
            }
        } catch (e) { console.warn('[CalculoMental] achievements not saved', e); }
    }

    // ---- keyboard ----
    function onKey(e) {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const k = e.key;
        if (!$('cm-lesson').hidden) { if (k === 'Escape') { e.preventDefault(); closeLesson(); } return; }
        if ($('cm-play-screen').hidden || !S.q) return;
        const tag = e.target && e.target.tagName, typing = tag === 'INPUT' || tag === 'SELECT';
        if (S.answered) { if (k === 'Enter' && tag !== 'BUTTON' && tag !== 'INPUT') { e.preventDefault(); nextQuestion(); } return; }
        if (typing && !(tag === 'INPUT' && e.target.type === 'range')) return;
        if (S.q.kind === 'input') {
            const inp = $('cm-input');
            if (/^\d$/.test(k)) { e.preventDefault(); if (inp.value.length < 9) inp.value += k; }
            else if (k === 'Backspace') { e.preventDefault(); inp.value = inp.value.slice(0, -1); }
            else if (k === 'Enter' && tag !== 'BUTTON') { e.preventDefault(); confirm(); }
            else if (k === 'h' || k === 'H') { e.preventDefault(); hint(); }
            return;
        }
        if (S.q.kind === 'line') { if (k === 'h' || k === 'H') { e.preventDefault(); hint(); } return; }
        const onButton = tag === 'BUTTON' && !e.target.classList.contains('cm-opt');
        const n = S.q.options.length, idx = /^[1-9]$/.test(k) ? Number(k) - 1 : /^[a-dA-D]$/.test(k) ? k.toUpperCase().charCodeAt(0) - 65 : -1;
        if (k === 'ArrowRight' || k === 'ArrowDown') { e.preventDefault(); move(1); }
        else if (k === 'ArrowLeft' || k === 'ArrowUp') { e.preventDefault(); move(-1); }
        else if ((k === 'h' || k === 'H')) { e.preventDefault(); hint(); }
        else if (idx >= 0 && idx < n && !(k === 'h' || k === 'H')) { e.preventDefault(); select(idx); }
        else if (k === 'Enter' && !onButton && S.sel >= 0) { e.preventDefault(); confirm(); }
    }
    function paintStatic() {
        $('cm-hint').textContent = '\ud83d\udca1 ' + t('hint'); $('cm-rule').textContent = '\ud83d\udcd6 ' + t('rule'); $('cm-finish').textContent = t('finish');
        $('cm-nt-see').textContent = t('rule'); $('cm-nt-skip').textContent = t('gotIt');
    }

    function init() {
        if (!DATA) { $('cm-sub').textContent = t('loadError'); return; }
        $('cm-lesson-back').onclick = closeLesson;
        $('cm-lesson-go').onclick = closeLesson;
        $('cm-course').onchange = e => setCourse(e.target.value);
        $('cm-topic').onchange = e => { S.topic = e.target.value; startRound(); };
        $('cm-hint').onclick = hint;
        $('cm-rule').onclick = openLesson;
        $('cm-nt-see').onclick = openLesson;
        $('cm-nt-skip').onclick = () => { if (S.q) { S.prog.lessons[S.q.topic] = 1; saveProg(); } $('cm-newtrick').hidden = true; };
        $('cm-finish').onclick = () => finish();
        $('cm-again').onclick = () => startRound();
        const j = J(); if (j && j.mountSoundToggle) j.mountSoundToggle($('cm-tools'));
        document.addEventListener('keydown', onKey);
        paintStatic(); loadProg(); renderBar(); startRound();
        if (window.PlatformAuth && PlatformAuth.onAuthStateChanged) PlatformAuth.onAuthStateChanged(u => {
            const was = owner(); S.user = u || null;
            if (owner() === was) return;
            loadProg(); renderBar(); startRound();
        });
        // The child's profile id arrives after the first auth state: reload the progress stored for it (UC-GH-660).
        document.addEventListener('platformProfileReady', () => { if (key() !== S.progKey) { loadProg(); renderBar(); startRound(); } });
        window.addEventListener('platformLanguageChanged', () => {
            paintStatic(); renderBar();
            if (!$('cm-play-screen').hidden && S.q && !S.answered) { const sel = S.sel; renderQuestion(S.q); if (sel >= 0) select(sel); progress(); }
        });
    }
    return { init, _S: S };
})();
