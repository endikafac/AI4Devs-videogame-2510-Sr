document.addEventListener('DOMContentLoaded', () => {
    PlatformHeader.init({ gameName: '', gameIcon: '', rootPath: '' });

    const T = {
        'es-ES': {
            title: 'Bienvenido a Games Hub', sub: 'Juegos educativos gratuitos para pequeños y mayores.',
            gTitle: 'Jugar ahora', gDesc: 'Sin cuenta y sin datos personales. Tu progreso se guarda solo en este dispositivo.', gBtn: 'Jugar como invitado',
            sTitle: 'Guardar mi progreso', sBtn: 'Entrar con Google',
            sList: ['Guarda puntos, niveles y logros', 'Continúa en otros dispositivos', 'Aparece en los rankings con un apodo y un avatar'],
            sNote: 'Para adultos y tutores. Si juega un menor, la cuenta debe ser de su padre, madre o tutor. Nunca pedimos nombre real, foto ni email del niño: juega con un apodo inventado.',
            err: 'No se pudo iniciar sesión. Inténtalo de nuevo.', wait: 'Conectando...',
            hi: n => `¡Hola, ${n}!`, level: 'Nivel', play: 'Ir a jugar', stats: '📊 Estadísticas', ach: '🏆 Logros', priv: '🔒 Mis datos', out: 'Cerrar sesión', privLink: 'Privacidad y protección de datos'
        },
        'en-US': {
            title: 'Welcome to Games Hub', sub: 'Free educational games for little ones and grown-ups.',
            gTitle: 'Play now', gDesc: 'No account and no personal data. Your progress is only saved on this device.', gBtn: 'Play as a guest',
            sTitle: 'Save my progress', sBtn: 'Sign in with Google',
            sList: ['Keeps points, levels and achievements', 'Continue on other devices', 'Shows up in rankings with a nickname and an avatar'],
            sNote: 'For adults and guardians. If a child plays, the account must belong to their parent or guardian. We never ask for the child\'s real name, photo or email: they play with a made-up nickname.',
            err: 'Could not sign in. Please try again.', wait: 'Connecting...',
            hi: n => `Hi, ${n}!`, level: 'Level', play: 'Go and play', stats: '📊 Statistics', ach: '🏆 Achievements', priv: '🔒 My data', out: 'Sign out', privLink: 'Privacy and data protection'
        },
        'eu-ES': {
            title: 'Ongi etorri Games Hub-era', sub: 'Joko hezigarri doakoak txikientzat eta nagusientzat.',
            gTitle: 'Jokatu orain', gDesc: 'Konturik eta datu pertsonalik gabe. Zure aurrerapena gailu honetan bakarrik gordetzen da.', gBtn: 'Jokatu gonbidatu gisa',
            sTitle: 'Gorde nire aurrerapena', sBtn: 'Sartu Googlerekin',
            sList: ['Puntuak, mailak eta lorpenak gordetzen ditu', 'Jarraitu beste gailu batzuetan', 'Sailkapenetan ezizen eta avatar batekin agertzen da'],
            sNote: 'Helduentzat eta tutoreentzat. Haur batek jokatzen badu, kontua bere guraso edo tutorearena izan behar da. Ez dugu inoiz eskatzen haurraren benetako izenik, argazkirik edo posta elektronikorik: asmatutako ezizen batekin jokatzen du.',
            err: 'Ezin izan da saioa hasi. Saiatu berriro.', wait: 'Konektatzen...',
            hi: n => `Kaixo, ${n}!`, level: 'Maila', play: 'Jokatzera', stats: '📊 Estatistikak', ach: '🏆 Lorpenak', priv: '🔒 Nire datuak', out: 'Saioa itxi', privLink: 'Pribatutasuna eta datuen babesa'
        }
    };
    const tr = () => T[PlatformI18n.currentLanguage] || T['es-ES'];
    const $ = id => document.getElementById(id);
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    // "next" must be a relative path of this site (no scheme, no //): avoids open redirects.
    const rawNext = new URLSearchParams(location.search).get('next') || '';
    const next = /^[\w\-./]+(\?[\w=&\-]*)?$/.test(rawNext) && !rawNext.startsWith('/') && !rawNext.includes('..') ? rawNext : 'index.html';
    $('g-go').setAttribute('href', next);
    $('play-btn').setAttribute('href', next);

    let profile = null, signedIn = false;
    const pending = { get: () => { try { return sessionStorage.getItem('gh_signin_pending') === '1'; } catch (e) { return false; } },
                      set: v => { try { v ? sessionStorage.setItem('gh_signin_pending', '1') : sessionStorage.removeItem('gh_signin_pending'); } catch (e) {} } };

    function render() {
        const t = tr();
        $('w-title').textContent = signedIn && profile && profile.username ? t.hi(profile.username) : t.title;
        $('w-sub').textContent = t.sub;
        $('g-title').textContent = t.gTitle; $('g-desc').textContent = t.gDesc; $('g-go').textContent = t.gBtn;
        $('s-title').textContent = t.sTitle; $('s-btn').textContent = t.sBtn; $('s-note').textContent = t.sNote;
        $('s-list').innerHTML = t.sList.map(x => `<li>${esc(x)}</li>`).join('');
        $('err').textContent = '';
        $('play-btn').textContent = t.play; $('a-stats').textContent = t.stats; $('a-ach').textContent = t.ach;
        $('a-priv').textContent = t.priv; $('a-out').textContent = t.out; $('priv-link').textContent = t.privLink;
        $('out').hidden = signedIn; $('in').hidden = !signedIn;
        if (signedIn && profile) {
            const level = PlatformFirestore.levelFromXP(profile.xp || 0);
            $('me').innerHTML = `<div class="hub-me-avatar" aria-hidden="true">${esc(profile.avatar || '🙂')}</div>
                <div><div class="hub-me-name">${esc(profile.username || '')}</div>
                <div class="hub-me-meta">${esc(t.level)} ${level} · ⭐ ${(profile.totalPoints || 0).toLocaleString()}</div></div>`;
        }
    }

    PlatformAuth.onAuthStateChanged(u => {
        signedIn = !!u;
        if (!u) profile = null;
        render();
    });
    // After a fresh sign-in (and the nickname/consent step) go back to where the person was.
    document.addEventListener('platformProfileReady', e => {
        profile = e.detail;
        render();
        if (pending.get() && profile && profile.username) { pending.set(false); setTimeout(() => { location.href = next; }, 700); }
    });
    document.addEventListener('platformLanguageChanged', render);

    $('google-btn').addEventListener('click', async () => {
        const btn = $('google-btn');
        if (btn.disabled) return;
        btn.disabled = true;
        pending.set(true);
        $('s-btn').textContent = tr().wait;
        $('err').textContent = '';
        try {
            await PlatformAuth.signInWithGoogle();
        } catch (e) {
            pending.set(false);
            $('err').textContent = tr().err;
        } finally {
            btn.disabled = false;
            $('s-btn').textContent = tr().sBtn;
        }
    });
    $('a-out').addEventListener('click', () => PlatformHeader._signOut());

    render();
});
