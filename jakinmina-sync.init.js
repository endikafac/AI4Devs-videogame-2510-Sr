(function () {
    'use strict';
    const J = window.PlatformJakinmina;
    const $ = id => document.getElementById(id);
    const params = new URLSearchParams(location.search);
    const openerOrigin = J.resolveOpenerOrigin(location.hostname, params.get('o'));
    const opener = window.opener && window.opener !== window ? window.opener : null;
    const tx = () => J.TEXT[J.langOf(PlatformI18n.currentLanguage)];
    const fmt = (s, v) => s.replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m));

    const S = { stateErr: false, user: null, profile: null, targets: [], picked: 0, unlocked: new Set(), state: null, syncing: false, wantSync: false, done: false, msg: '', err: false, timer: 0 };

    // ── Messaging with the opener ─────────────────────────────────────────────
    const send = m => { if (opener) { try { opener.postMessage(m, openerOrigin); } catch (e) { /* closed */ } } };
    const say = (key, err, vars) => { S.msg = key ? fmt(tx()[key] || key, vars) : ''; S.err = !!err; paintMsg(); };
    function fail(code) {
        S.syncing = false; S.wantSync = false; clearTimeout(S.timer);
        send(J.errorMessage(code));
        say(J.ERROR_TEXT[code] || 'e_unknown', true);
        paint();
    }

    window.addEventListener('message', ev => {
        // Only the Jakin-mina window we were opened by, from an allowed origin, with a valid v1 state.
        if (!opener || ev.source !== opener || !J.isAllowedOpenerOrigin(ev.origin, location.hostname) || ev.origin !== openerOrigin) return;
        if (!ev.data || ev.data.type !== 'jm:state') return;
        const r = J.validateState(ev.data);
        if (!r.ok) { S.stateErr = true; fail(r.code); return; }
        S.state = r.keys;             // kept in memory only: nothing is read or written before "Sync now"
        if (S.wantSync) run();
    });

    // ── Painting ──────────────────────────────────────────────────────────────
    function paintMsg() { const m = $('jm-msg'); m.textContent = S.msg; m.classList.toggle('err', S.err); m.setAttribute('role', S.err ? 'alert' : 'status'); }
    function paint() {
        const t = tx();
        document.documentElement.lang = J.langOf(PlatformI18n.currentLanguage);
        document.title = t.title + ' · Games Hub';
        $('jm-title').textContent = t.title; $('jm-intro').textContent = t.intro;
        $('jm-signin-text').textContent = t.signin; $('jm-google').textContent = t.signinBtn;
        $('jm-who-legend').textContent = t.who;
        $('jm-share-title').textContent = t.shareTitle;
        $('jm-share-list').replaceChildren(...t.shareList.map(x => { const li = document.createElement('li'); li.textContent = x; return li; }));
        $('jm-sync').textContent = S.syncing ? t.working : t.sync; $('jm-cancel').textContent = t.cancel;
        $('jm-pin-go').textContent = t.pinBtn;
        const signedIn = !!S.user && !!S.profile;
        $('jm-signin').hidden = signedIn || !opener || S.loading;
        $('jm-form').hidden = !signedIn || !S.targets.length || S.done;
        $('jm-share').hidden = !opener || S.done;
        $('jm-actions').hidden = !opener || S.done;
        const cur = S.targets[S.picked];
        const locked = !!(cur && cur.pin && !S.unlocked.has(cur.key));
        $('jm-pinbox').hidden = !locked;
        if (locked) $('jm-pin-label').textContent = fmt(t.pinLabel, { name: cur.name });
        $('jm-sync').disabled = !signedIn || locked || S.syncing || !!S.setup;
        $('jm-cancel').disabled = S.syncing;
        $('jm-sync').setAttribute('aria-busy', String(S.syncing));
    }
    function paintTargets() {
        const t = tx(), box = $('jm-targets');
        box.replaceChildren(...S.targets.map((x, i) => {
            const label = document.createElement('label'); label.className = 'jm-opt';
            const input = document.createElement('input'); input.type = 'radio'; input.name = 'jm-target'; input.value = String(i); input.checked = i === S.picked;
            input.addEventListener('change', () => { S.picked = i; $('jm-pin').value = ''; say('', false); paint(); });
            const av = document.createElement('span'); av.className = 'jm-av'; av.textContent = x.avatar; av.setAttribute('aria-hidden', 'true');
            const name = document.createElement('span'); name.textContent = x.kind === 'me' ? t.me : x.name;
            if (x.family) { const f = document.createElement('span'); f.className = 'jm-fam'; f.textContent = fmt(t.kidOf, { name: x.family }); name.appendChild(f); }
            label.append(input, av, name);
            return label;
        }));
    }

    // ── Targets (adult, own children, children of families where I may edit) ──
    async function loadTargets(uid) {
        const P = PlatformFirestore, quiet = p => p.catch(() => []);
        const [own, mems] = await Promise.all([quiet(P.listPlayers(uid)), quiet(P.listMemberships(uid))]);
        const fams = await Promise.all(mems.filter(m => m.role === 'edit').map(async m => ({ m, ks: await quiet(P.listPlayers(uid, m.ownerUid)) })));
        const list = [{ key: 'me', kind: 'me', owner: uid, pid: '', name: '', avatar: '🙂', pin: null }];
        own.forEach(k => list.push({ key: uid + ':' + k.pid, kind: 'kid', owner: uid, pid: k.pid, name: String(k.username || ''), avatar: k.avatar || '🙂', pin: k.pin || null }));
        fams.forEach(f => f.ks.forEach(k => list.push({ key: f.m.ownerUid + ':' + k.pid, kind: 'kid', owner: f.m.ownerUid, pid: k.pid, name: String(k.username || ''),
            avatar: k.avatar || '🙂', pin: k.pin || null, family: String(f.m.ownerName || '') })));
        return list;
    }
    async function onUser(u) {
        S.user = u || null; S.profile = null; S.targets = []; S.setup = false; S.loading = !!u; paint();
        if (!u) return;
        try {
            const profile = await PlatformFirestore.getOrCreateProfile(u.uid, u, { account: true });
            S.profile = profile;
            if (PlatformIdentity.needsSetup(profile)) { S.setup = true; S.targets = []; say('setup', true); }
            else { S.targets = await loadTargets(u.uid); S.targets[0].avatar = profile.avatar || '🙂'; if (!S.stateErr) say('', false); }
        } catch (e) { S.profile = null; say(J.ERROR_TEXT[J.errorCode(e)], true); }
        S.loading = false; S.picked = 0;
        paintTargets(); paint();
    }

    // ── Actions ───────────────────────────────────────────────────────────────
    async function unlock() {
        const cur = S.targets[S.picked], t = tx();
        const r = await PlatformFirestore.tryPin(S.user.uid, cur.owner, cur.pid, $('jm-pin').value, cur.pin);
        $('jm-pin').value = '';
        if (r.ok) { S.unlocked.add(cur.key); say('', false); paint(); $('jm-sync').focus(); return; }
        S.msg = r.locked ? fmt(t.pinLocked, { n: r.waitSec }) : fmt(t.pinWrong, { n: r.left }); S.err = true; paintMsg();
    }
    function start() {
        if (S.syncing) return;
        S.syncing = true; S.wantSync = true; say('waiting', false); paint();
        S.timer = setTimeout(() => { if (!S.state) fail('timeout'); }, 10000);
        if (S.state) run();
    }
    async function run() {
        S.wantSync = false; clearTimeout(S.timer); say('working', false);
        const cur = S.targets[S.picked];
        try {
            if (cur.pin && !S.unlocked.has(cur.key)) throw Object.assign(new Error('locked'), { code: 'permission-denied' });
            const cloud = await J.readCloud(GamesHubDB, cur.owner, cur.pid);
            const r = J.mergeAll(S.state, cloud);
            if (!Object.keys(r.keys).length) { fail(r.skipped.length ? 'bad-state' : 'no-data'); return; }
            const toWrite = {};
            r.changed.forEach(k => { toWrite[k] = r.keys[k]; });
            const stamp = window.firebase && firebase.firestore ? firebase.firestore.FieldValue.serverTimestamp() : new Date();
            await J.writeCloud(GamesHubDB, cur.owner, cur.pid, toWrite, stamp);
            send(J.mergedMessage(r.keys, Date.now()));
            S.done = true; S.syncing = false; say('done', false); paint();
            setTimeout(() => { try { window.close(); } catch (e) { /* ignore */ } }, 1500);
        } catch (e) { fail(J.errorCode(e)); }
    }
    function cancel() { send(J.errorMessage('cancelled')); S.done = true; say('cancelled', false); paint(); setTimeout(() => { try { window.close(); } catch (e) { /* ignore */ } }, 400); }

    // ── Start ─────────────────────────────────────────────────────────────────
    document.addEventListener('DOMContentLoaded', () => {
        $('jm-sync').addEventListener('click', start);
        $('jm-cancel').addEventListener('click', cancel);
        $('jm-pin-go').addEventListener('click', unlock);
        $('jm-pin').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); unlock(); } });
        $('jm-google').addEventListener('click', async () => {
            const b = $('jm-google'); b.disabled = true;
            try { await PlatformAuth.signInWithGoogle(); } catch (e) { say('e_unknown', true); }
            b.disabled = false;
        });
        document.addEventListener('platformLanguageChanged', () => { paintTargets(); paint(); paintMsg(); });
        paint();
        if (!opener) { say('noOpener', true); return; }
        PlatformAuth.onAuthStateChanged(onUser);
        send(J.readyMessage());
        $('main-content').focus();
    });
})();
