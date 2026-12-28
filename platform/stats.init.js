const GAME_LABELS = {
    mathMaster:   { icon: '🧮', name: 'MathMaster' },
    snake:        { icon: '🐍', name: 'Snake' },
    tableMaster:  { icon: '✖',  name: 'TableMaster' },
    vocabMaster:  { icon: '🗣️', name: 'VocabMaster' },
    typingMaster: { icon: '⌨️', name: 'TypeMaster' },
    wordSearch:   { icon: '🔍', name: 'WordSearch' },
    crossword:    { icon: '✏️', name: 'Crucigrama' },
    geoQuiz:      { icon: '🗺️', name: 'GeoQuiz' },
    euskera:      { icon: '🏴', name: 'Nor-Nori-Nork' },
    englishVerbs: { icon: '🇬🇧', name: 'Irregular Verbs' },
    tablaPeriodica: { icon: '🧪', name: 'Tabla periódica' },
};

function formatTime(seconds) {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m`;
}

async function renderStats(uid) {
    const content = document.getElementById('stats-content');
    let html = '';

    if (!uid) {
        html += '<div class="guest-notice">⚠️ Inicia sesión para ver tus estadísticas guardadas en la nube. Se muestran solo los datos locales.</div>';
    }

    // Global stats (from user profile)
    const gameIds = ['mathMaster', 'snake', 'tableMaster', 'vocabMaster', 'typingMaster', 'wordSearch', 'crossword', 'geoQuiz', 'euskera', 'englishVerbs', 'tablaPeriodica'];
    let totalGames = 0, totalPoints = 0, totalTime = 0;

    html += '<div class="stats-section"><div class="stats-section-title">🌐 General</div><div class="stats-grid" id="global-stats-grid"></div></div>';

    let perGameHtml = '';
    for (const gid of gameIds) {
        const label = GAME_LABELS[gid];
        let stats = null;
        if (uid && typeof PlatformFirestore !== 'undefined') {
            stats = await PlatformFirestore.getGameStats(uid, gid).catch(() => null);
        }
        if (!stats || stats.totalGames === 0) continue;
        totalGames += Number(stats.totalGames) || 0;
        totalPoints += 0; // from profile
        totalTime += Number(stats.totalTime) || 0;

        perGameHtml += `<div class="stats-section">
            <div class="stats-section-title">${label.icon} ${label.name}</div>
            <div class="stats-grid">
                <div class="stat-card"><div class="stat-card-val">${Number(stats.totalGames) || 0}</div><div class="stat-card-lbl">Partidas</div></div>
                <div class="stat-card"><div class="stat-card-val">${Number(stats.totalCorrect) || 0}</div><div class="stat-card-lbl">Correctas</div></div>
                <div class="stat-card"><div class="stat-card-val">${Number(stats.bestStreak) || 0}</div><div class="stat-card-lbl">Mejor racha</div></div>
                <div class="stat-card"><div class="stat-card-val">${formatTime(Number(stats.totalTime) || 0)}</div><div class="stat-card-lbl">Tiempo total</div></div>
            </div>
        </div>`;
    }

    // Fill global grid
    html = html.replace('id="global-stats-grid">', `id="global-stats-grid">
        <div class="stat-card"><div class="stat-card-val">${totalGames}</div><div class="stat-card-lbl">Partidas totales</div></div>
        <div class="stat-card"><div class="stat-card-val">${formatTime(totalTime)}</div><div class="stat-card-lbl">Tiempo jugado</div></div>
    `);

    html += perGameHtml;

    if (totalGames === 0) {
        html += '<div class="no-data">Todavía no hay estadísticas. ¡Juega una partida!</div>';
    }

    content.innerHTML = html;
}

async function init() {
    PlatformHeader.init({ gameName: 'Estadísticas', gameIcon: '📊', rootPath: '../' });
    if (typeof PlatformAuth !== 'undefined') {
        PlatformAuth.onAuthStateChanged(async user => {
            await renderStats(user?.uid || null);
        });
    } else {
        await renderStats(null);
    }
}
document.addEventListener('DOMContentLoaded', init);
