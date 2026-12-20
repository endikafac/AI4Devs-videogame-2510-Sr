(function () {
    const $ = id => document.getElementById(id);
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const pad = n => String(n).padStart(2, '0');
    const dkey = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

    function aggregate(events) {
        const days = {}, hours = Array(24).fill(0), games = {}, langs = {};
        let visits = 0, uniq = 0, logged = 0;
        for (const e of events) {
            const d = e.ts && e.ts.toDate ? e.ts.toDate() : new Date(e.ts);
            const k = dkey(d); days[k] = (days[k] || 0) + 1;
            hours[d.getHours()]++; visits++;
            if (e.first) uniq++;
            if (e.auth) logged++;
            if (e.type === 'play') games[e.game] = (games[e.game] || 0) + 1;
            langs[e.lang] = (langs[e.lang] || 0) + 1;
        }
        return { days, hours, games, langs, visits, uniq, logged };
    }
    function bars(map) {
        const max = Math.max(1, ...Object.values(map).map(Number));
        return Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 12)
            .map(([k, v]) => '<div class="row"><span>' + esc(k) + '</span><u style="width:' + Math.round(v / max * 100) + '%"></u><b>' + v + '</b></div>').join('') || '<p class="msg">Sin datos</p>';
    }
    function render(a) {
        const today = new Date(), keys = [];
        for (let i = 29; i >= 0; i--) { const d = new Date(today); d.setDate(d.getDate() - i); keys.push(dkey(d)); }
        const dmax = Math.max(1, ...keys.map(k => a.days[k] || 0)), hmax = Math.max(1, ...a.hours);
        $('ad-body').className = '';
        $('ad-body').innerHTML =
            '<div class="kpis"><div class="kpi"><b>' + a.visits + '</b><span>Entradas</span></div><div class="kpi"><b>' + a.uniq + '</b><span>Visitantes únicos (dispositivo/día)</span></div>' +
            '<div class="kpi"><b>' + a.logged + '</b><span>Con cuenta</span></div><div class="kpi"><b>' + (a.visits - a.logged) + '</b><span>Invitados</span></div></div>' +
            '<div class="panel"><h2>Entradas por día</h2><div class="bars">' + keys.map(k => '<i title="' + k + ': ' + (a.days[k] || 0) + '" style="height:' + Math.round((a.days[k] || 0) / dmax * 100) + '%"></i>').join('') + '</div>' +
            '<div class="bars-x">' + keys.map(k => '<span>' + k.slice(8) + '</span>').join('') + '</div></div>' +
            '<div class="panel"><h2>Horas con más actividad</h2><div class="bars">' + a.hours.map((v, h) => '<i title="' + h + ' h: ' + v + '" style="height:' + Math.round(v / hmax * 100) + '%"></i>').join('') + '</div>' +
            '<div class="bars-x">' + a.hours.map((v, h) => '<span>' + h + '</span>').join('') + '</div></div>' +
            '<div class="panel"><h2>Juegos más abiertos</h2>' + bars(a.games) + '</div>' +
            '<div class="panel"><h2>Idiomas</h2>' + bars(a.langs) + '</div>';
    }
    async function load(user) {
        if (!user) { $('ad-body').innerHTML = 'Inicia sesión con tu cuenta de administrador.'; return; }
        try {
            const since = new Date(Date.now() - 30 * 864e5);
            const snap = await GamesHubDB.collection('analytics_events').where('ts', '>=', since).orderBy('ts', 'desc').limit(5000).get();
            render(aggregate(snap.docs.map(d => d.data())));
        } catch (e) {
            $('ad-body').textContent = 'No tienes permiso para ver estas estadísticas (solo administradores).';
        }
    }
    PlatformHeader.init({ gameName: 'Visitas', gameIcon: '📈', rootPath: '../' });
    PlatformAuth.onAuthStateChanged(load);
    if (typeof module !== 'undefined') module.exports = { aggregate };
})();
