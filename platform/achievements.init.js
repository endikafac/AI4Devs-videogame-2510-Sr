const SECTION_LABELS = {
    hub:          { es: '🌐 General', en: '🌐 General', eu: '🌐 Orokorrak' },
    mathMaster:   { es: '🧮 MathMaster', en: '🧮 MathMaster', eu: '🧮 MathMaster' },
    snake:        { es: '🐍 Snake', en: '🐍 Snake', eu: '🐍 Snake' },
    tableMaster:  { es: '✖ TableMaster', en: '✖ TableMaster', eu: '✖ TableMaster' },
    vocabMaster:  { es: '🗣️ VocabMaster', en: '🗣️ VocabMaster', eu: '🗣️ VocabMaster' },
    typingMaster: { es: '⌨️ TypeMaster', en: '⌨️ TypeMaster', eu: '⌨️ TypeMaster' },
    wordSearch:   { es: '🔍 WordSearch', en: '🔍 WordSearch', eu: '🔍 WordSearch'  },
    crossword:    { es: '✏️ Crucigrama', en: '✏️ Crossword',  eu: '✏️ Gurutzegrama'},
    geoQuiz:      { es: '🗺️ GeoQuiz',   en: '🗺️ GeoQuiz',   eu: '🗺️ GeoQuiz'    },
};

function getLang() {
    const l = PlatformI18n?.currentLanguage || localStorage.getItem('games_hub_language') || 'es-ES';
    return l.startsWith('en') ? 'en' : l.startsWith('eu') ? 'eu' : 'es';
}

async function renderAchievements(unlockedIds) {
    const lang = getLang();
    const sections = ['hub', 'mathMaster', 'snake', 'tableMaster', 'vocabMaster', 'typingMaster', 'wordSearch', 'crossword', 'geoQuiz'];
    let html = '';

    for (const section of sections) {
        const defs = PlatformAchievements.DEFINITIONS.filter(a => a.game === section);
        const label = SECTION_LABELS[section][lang];
        const count = defs.filter(d => unlockedIds.includes(d.id)).length;

        html += `<div class="ach-section">
            <div class="ach-section-title">${Dom.esc(label)} (${count}/${defs.length})</div>
            <div class="ach-grid">`;

        for (const def of defs) {
            const unlocked = unlockedIds.includes(def.id);
            const localized = PlatformAchievements.getLocalized(def, PlatformI18n?.currentLanguage || 'es-ES');
            const rarityColor = PlatformAchievements.RARITY_COLOR[def.rarity];
            const rarityName = PlatformAchievements.RARITY_NAME[def.rarity]?.[lang] || def.rarity;
            html += `
                <div class="ach-card ${unlocked ? 'unlocked' : 'locked'}" style="--rarity-color:${Dom.esc(rarityColor)}">
                    <div class="ach-icon">${unlocked ? def.icon : '🔒'}</div>
                    <div class="ach-info">
                        <div class="ach-name">${Dom.esc(localized.name)}</div>
                        <div class="ach-desc">${Dom.esc(localized.desc)}</div>
                        <div class="ach-rarity" style="color:${Dom.esc(rarityColor)};border-color:${Dom.esc(rarityColor)}">${Dom.esc(rarityName)}</div>
                        ${unlocked ? `<div class="ach-progress">✓ ${lang === 'en' ? 'Unlocked' : lang === 'eu' ? 'Desblokeatuta' : 'Desbloqueado'}</div>` : ''}
                    </div>
                </div>`;
        }
        html += '</div></div>';
    }
    document.getElementById('ach-content').innerHTML = html;
}

let _currentUnlocked = [];

async function init() {
    PlatformHeader.init({ gameName: 'Logros', gameIcon: '🏆', rootPath: '../' });

    if (typeof PlatformAuth !== 'undefined') {
        PlatformAuth.onAuthStateChanged(async user => {
            if (user && typeof PlatformFirestore !== 'undefined') {
                // Load achievements from all games
                const gameIds = ['mathMaster', 'snake', 'tableMaster', 'vocabMaster', 'typingMaster', 'wordSearch', 'crossword', 'geoQuiz'];
                const allAchievements = new Set();
                for (const gid of gameIds) {
                    const data = await PlatformFirestore.getAchievements(user.uid, gid).catch(() => ({ unlockedAchievements: [] }));
                    (data.unlockedAchievements || []).forEach(id => allAchievements.add(id));
                }
                // Also check hub achievements from user profile
                const profile = await PlatformFirestore.getOrCreateProfile(user.uid, user).catch(() => null);
                if (profile?.unlockedAchievements) {
                    profile.unlockedAchievements.forEach(id => allAchievements.add(id));
                }
                _currentUnlocked = [...allAchievements];
            } else {
                _currentUnlocked = [];
            }
            renderAchievements(_currentUnlocked);
        });
    } else {
        renderAchievements([]);
    }
}

document.addEventListener('DOMContentLoaded', init);
document.addEventListener('platformLanguageChanged', () => {
    renderAchievements(_currentUnlocked);
});
