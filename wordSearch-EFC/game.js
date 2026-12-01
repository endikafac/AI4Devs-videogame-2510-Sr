/**
 * WordSearch - Game Logic
 * Interactive word-search game with multi-language support,
 * educational word popups, Firebase stats and achievements.
 */

/* ── i18n ─────────────────────────────────────────────────── */
const WS_I18N = {
    'es-ES': {
        gameTitle: 'WordSearch',
        gameSubtitle: 'Encuentra palabras y aprende',
        selectLevel: 'Elige el nivel',
        start: 'Empezar',
        wordsFound: 'Palabras',
        time: 'Tiempo',
        level: 'Nivel',
        quit: 'Salir',
        results: '¡Resultados!',
        wordsFoundLabel: 'palabras encontradas',
        timeTaken: 'Tiempo',
        score: 'Puntos',
        newRecord: '🏆 ¡Nuevo récord!',
        retry: 'Reintentar',
        next: 'Siguiente nivel',
        menu: 'Menú',
        stars1: '¡Bien hecho!',
        stars2: '¡Muy bien!',
        stars3: '¡Perfecto!',
        stats: '📊 Estadísticas',
        achievements: '🏆 Logros',
        synonyms: 'Sinónimos',
        antonyms: 'Antónimos',
        dismiss: 'Continuar',
        levelDesc: 'Selecciona un nivel para comenzar',
        allWords: 'Todas las categorías',
        categoriesLabel: 'Categorías',
        toFind: 'Palabras a encontrar',
        completed: '¡Sopa completada!',
        levelNames: [
            'Principiante', 'Fácil', 'Normal', 'Medio', 'Intermedio',
            'Avanzado', 'Difícil', 'Experto', 'Maestro', 'Leyenda'
        ],
        levelDescriptions: [
            'Cuadrícula 8×8 · 5 palabras · Animales y colores · Solo horizontal/vertical',
            'Cuadrícula 9×9 · 6 palabras · Animales y naturaleza · Solo horizontal/vertical',
            'Cuadrícula 10×10 · 7 palabras · Naturaleza, colores y escuela · 4 direcciones',
            'Cuadrícula 11×11 · 8 palabras · Escuela y cuerpo humano · 4 direcciones',
            'Cuadrícula 12×12 · 9 palabras · Comida, cuerpo y escuela · 8 direcciones',
            'Cuadrícula 13×13 · 10 palabras · Ciencia y naturaleza · 8 direcciones',
            'Cuadrícula 14×14 · 11 palabras · Vocabulario y ciencia · 8 direcciones',
            'Cuadrícula 15×15 · 12 palabras · Animales, vocabulario y ciencia · 8 direcciones',
            'Cuadrícula 16×16 · 13 palabras · Vocabulario, ciencia y cuerpo · 8 direcciones',
            'Cuadrícula 18×18 · 15 palabras · Todas las categorías · 8 direcciones'
        ],
        quitConfirm: '¿Salir del juego?',
        quitMsg: 'Se perderá el progreso actual.',
        cancel: 'Cancelar',
        catLabel: 'Tema',
        catLevel: 'Según el nivel',
        hint: '💡 Pista',
        kbHelp: 'Teclado: flechas para moverte, Enter o Espacio para marcar inicio y fin, Esc para cancelar, H para una pista',
        row: 'fila',
        col: 'columna',
        gridLabel: 'Cuadrícula de la sopa de letras',
        loading: 'Generando...'
    },
    'en-US': {
        gameTitle: 'WordSearch',
        gameSubtitle: 'Find words and learn',
        selectLevel: 'Choose your level',
        start: 'Start',
        wordsFound: 'Words',
        time: 'Time',
        level: 'Level',
        quit: 'Quit',
        results: 'Results!',
        wordsFoundLabel: 'words found',
        timeTaken: 'Time',
        score: 'Score',
        newRecord: '🏆 New record!',
        retry: 'Try again',
        next: 'Next level',
        menu: 'Menu',
        stars1: 'Good job!',
        stars2: 'Very good!',
        stars3: 'Perfect!',
        stats: '📊 Stats',
        achievements: '🏆 Achievements',
        synonyms: 'Synonyms',
        antonyms: 'Antonyms',
        dismiss: 'Continue',
        levelDesc: 'Select a level to start',
        allWords: 'All categories',
        categoriesLabel: 'Categories',
        toFind: 'Words to find',
        completed: 'Word search completed!',
        levelNames: [
            'Beginner', 'Easy', 'Normal', 'Medium', 'Intermediate',
            'Advanced', 'Difficult', 'Expert', 'Master', 'Legend'
        ],
        levelDescriptions: [
            '8×8 grid · 5 words · Animals & colours · Horizontal/vertical only',
            '9×9 grid · 6 words · Animals & nature · Horizontal/vertical only',
            '10×10 grid · 7 words · Nature, colours & school · 4 directions',
            '11×11 grid · 8 words · School & body · 4 directions',
            '12×12 grid · 9 words · Food, body & school · 8 directions',
            '13×13 grid · 10 words · Science & nature · 8 directions',
            '14×14 grid · 11 words · Vocabulary & science · 8 directions',
            '15×15 grid · 12 words · Animals, vocabulary & science · 8 directions',
            '16×16 grid · 13 words · Vocabulary, science & body · 8 directions',
            '18×18 grid · 15 words · All categories · 8 directions'
        ],
        quitConfirm: 'Quit the game?',
        quitMsg: 'Current progress will be lost.',
        cancel: 'Cancel',
        catLabel: 'Topic',
        catLevel: 'By level',
        hint: '💡 Hint',
        kbHelp: 'Keyboard: arrows to move, Enter or Space to mark start and end, Esc to cancel, H for a hint',
        row: 'row',
        col: 'column',
        gridLabel: 'Word search grid',
        loading: 'Generating...'
    },
    'eu-ES': {
        gameTitle: 'WordSearch',
        gameSubtitle: 'Aurkitu hitzak eta ikasi',
        selectLevel: 'Aukeratu maila',
        start: 'Hasi',
        wordsFound: 'Hitzak',
        time: 'Denbora',
        level: 'Maila',
        quit: 'Irten',
        results: 'Emaitzak!',
        wordsFoundLabel: 'hitz aurkitu',
        timeTaken: 'Denbora',
        score: 'Puntuak',
        newRecord: '🏆 Errekorra!',
        retry: 'Berritu',
        next: 'Hurrengo maila',
        menu: 'Menua',
        stars1: 'Ondo eginda!',
        stars2: 'Oso ondo!',
        stars3: 'Perfektua!',
        stats: '📊 Estatistikak',
        achievements: '🏆 Lorpenak',
        synonyms: 'Sinonimoak',
        antonyms: 'Antonimoak',
        dismiss: 'Jarraitu',
        levelDesc: 'Aukeratu maila hasteko',
        allWords: 'Kategoria guztiak',
        categoriesLabel: 'Kategoriak',
        toFind: 'Aurkitu beharreko hitzak',
        completed: 'Hitz-zopa osatuta!',
        levelNames: [
            'Hasiberria', 'Erraza', 'Normala', 'Ertaina', 'Bitartekoa',
            'Aurreratua', 'Zaila', 'Aditua', 'Maisua', 'Kondaira'
        ],
        levelDescriptions: [
            '8×8 sarea · 5 hitz · Animaliak eta koloreak · Horizontal/bertikala',
            '9×9 sarea · 6 hitz · Animaliak eta natura · Horizontal/bertikala',
            '10×10 sarea · 7 hitz · Natura, koloreak eta eskola · 4 norabide',
            '11×11 sarea · 8 hitz · Eskola eta gorputza · 4 norabide',
            '12×12 sarea · 9 hitz · Janaria, gorputza eta eskola · 8 norabide',
            '13×13 sarea · 10 hitz · Zientzia eta natura · 8 norabide',
            '14×14 sarea · 11 hitz · Hiztegia eta zientzia · 8 norabide',
            '15×15 sarea · 12 hitz · Animaliak, hiztegia eta zientzia · 8 norabide',
            '16×16 sarea · 13 hitz · Hiztegia, zientzia eta gorputza · 8 norabide',
            '18×18 sarea · 15 hitz · Kategoria guztiak · 8 norabide'
        ],
        quitConfirm: 'Jokoa utzi?',
        quitMsg: 'Uneko aurrerapena galduko da.',
        cancel: 'Utzi',
        catLabel: 'Gaia',
        catLevel: 'Mailaren arabera',
        hint: '💡 Pista',
        kbHelp: 'Teklatua: geziekin mugitu, Enter edo Zuriunea hasiera eta amaiera markatzeko, Esc bertan behera uzteko, H pista bat izateko',
        row: 'errenkada',
        col: 'zutabea',
        gridLabel: 'Hitz-zopako sarea',
        loading: 'Sortzen...'
    },
    'gl-ES': {
        gameTitle: 'WordSearch',
        gameSubtitle: 'Atopa palabras e aprende',
        selectLevel: 'Elixe o nivel',
        start: 'Comezar',
        wordsFound: 'Palabras',
        time: 'Tempo',
        level: 'Nivel',
        quit: 'Saír',
        results: 'Resultados!',
        wordsFoundLabel: 'palabras atopadas',
        timeTaken: 'Tempo',
        score: 'Puntos',
        newRecord: '🏆 Novo récord!',
        retry: 'Reintentar',
        next: 'Seguinte nivel',
        menu: 'Menú',
        stars1: 'Ben feito!',
        stars2: 'Moi ben!',
        stars3: 'Perfecto!',
        stats: '📊 Estatísticas',
        achievements: '🏆 Logros',
        synonyms: 'Sinónimos',
        antonyms: 'Antónimos',
        dismiss: 'Continuar',
        levelDesc: 'Selecciona un nivel para comezar',
        allWords: 'Todas as categorías',
        categoriesLabel: 'Categorías',
        toFind: 'Palabras que atopar',
        completed: 'Sopa completada!',
        levelNames: [
            'Principiante',
            'Fácil',
            'Normal',
            'Medio',
            'Intermedio',
            'Avanzado',
            'Difícil',
            'Experto',
            'Mestre',
            'Lenda'
        ],
        levelDescriptions: [
            'Cuadrícula 8×8 · 5 palabras · Animais e cores · Só horizontal/vertical',
            'Cuadrícula 9×9 · 6 palabras · Animais e natureza · Só horizontal/vertical',
            'Cuadrícula 10×10 · 7 palabras · Natureza, cores e escola · 4 direccións',
            'Cuadrícula 11×11 · 8 palabras · Escola e corpo humano · 4 direccións',
            'Cuadrícula 12×12 · 9 palabras · Comida, corpo e escola · 8 direccións',
            'Cuadrícula 13×13 · 10 palabras · Ciencia e natureza · 8 direccións',
            'Cuadrícula 14×14 · 11 palabras · Vocabulario e ciencia · 8 direccións',
            'Cuadrícula 15×15 · 12 palabras · Animais, vocabulario e ciencia · 8 direccións',
            'Cuadrícula 16×16 · 13 palabras · Vocabulario, ciencia e corpo · 8 direccións',
            'Cuadrícula 18×18 · 15 palabras · Todas as categorías · 8 direccións'
        ],
        quitConfirm: 'Saír do xogo?',
        quitMsg: 'Perderase o progreso actual.',
        cancel: 'Cancelar',
        catLabel: 'Tema',
        catLevel: 'Segundo o nivel',
        hint: '💡 Pista',
        kbHelp: 'Teclado: frechas para moverte, Enter ou Espazo para marcar inicio e fin, Esc para cancelar, H para unha pista',
        row: 'fila',
        col: 'columna',
        gridLabel: 'Cuadrícula da sopa de letras',
        loading: 'Xerando...'
    },
    'ca-ES': {
        gameTitle: 'WordSearch',
        gameSubtitle: 'Troba paraules i aprèn',
        selectLevel: 'Tria el nivell',
        start: 'Començar',
        wordsFound: 'Paraules',
        time: 'Temps',
        level: 'Nivell',
        quit: 'Sortir',
        results: 'Resultats!',
        wordsFoundLabel: 'paraules trobades',
        timeTaken: 'Temps',
        score: 'Punts',
        newRecord: '🏆 Nou rècord!',
        retry: 'Reintentar',
        next: 'Següent nivell',
        menu: 'Menú',
        stars1: 'Ben fet!',
        stars2: 'Molt bé!',
        stars3: 'Perfecte!',
        stats: '📊 Estadístiques',
        achievements: '🏆 Assoliments',
        synonyms: 'Sinònims',
        antonyms: 'Antònims',
        dismiss: 'Continuar',
        levelDesc: 'Selecciona un nivell per començar',
        allWords: 'Totes les categories',
        categoriesLabel: 'Categories',
        toFind: 'Paraules per trobar',
        completed: 'Sopa de lletres completada!',
        levelNames: [
            'Principiant',
            'Fàcil',
            'Normal',
            'Mitjà',
            'Intermedi',
            'Avançat',
            'Difícil',
            'Expert',
            'Mestre',
            'Llegenda'
        ],
        levelDescriptions: [
            'Quadrícula 8×8 · 5 paraules · Animals i colors · Només horitzontal/vertical',
            'Quadrícula 9×9 · 6 paraules · Animals i natura · Només horitzontal/vertical',
            'Quadrícula 10×10 · 7 paraules · Natura, colors i escola · 4 direccions',
            'Quadrícula 11×11 · 8 paraules · Escola i cos humà · 4 direccions',
            'Quadrícula 12×12 · 9 paraules · Menjar, cos i escola · 8 direccions',
            'Quadrícula 13×13 · 10 paraules · Ciència i natura · 8 direccions',
            'Quadrícula 14×14 · 11 paraules · Vocabulari i ciència · 8 direccions',
            'Quadrícula 15×15 · 12 paraules · Animals, vocabulari i ciència · 8 direccions',
            'Quadrícula 16×16 · 13 paraules · Vocabulari, ciència i cos · 8 direccions',
            'Quadrícula 18×18 · 15 paraules · Totes les categories · 8 direccions'
        ],
        quitConfirm: 'Sortir del joc?',
        quitMsg: 'Es perdrà el progrés actual.',
        cancel: 'Cancel·lar',
        catLabel: 'Tema',
        catLevel: 'Segons el nivell',
        hint: '💡 Pista',
        kbHelp: 'Teclat: fletxes per moure’t, Enter o Espai per marcar inici i final, Esc per cancel·lar, H per a una pista',
        row: 'fila',
        col: 'columna',
        gridLabel: 'Quadrícula de la sopa de lletres',
        loading: 'Generant...'
    },
    'fr-FR': {
        gameTitle: 'WordSearch',
        gameSubtitle: 'Trouve des mots et apprends',
        selectLevel: 'Choisis le niveau',
        start: 'Commencer',
        wordsFound: 'Mots',
        time: 'Temps',
        level: 'Niveau',
        quit: 'Quitter',
        results: 'Résultats !',
        wordsFoundLabel: 'mots trouvés',
        timeTaken: 'Temps',
        score: 'Points',
        newRecord: '🏆 Nouveau record !',
        retry: 'Réessayer',
        next: 'Niveau suivant',
        menu: 'Menu',
        stars1: 'Bien joué !',
        stars2: 'Très bien !',
        stars3: 'Parfait !',
        stats: '📊 Statistiques',
        achievements: '🏆 Succès',
        synonyms: 'Synonymes',
        antonyms: 'Antonymes',
        dismiss: 'Continuer',
        levelDesc: 'Choisis un niveau pour commencer',
        allWords: 'Toutes les catégories',
        categoriesLabel: 'Catégories',
        toFind: 'Mots à trouver',
        completed: 'Mots mêlés terminés !',
        levelNames: [
            'Débutant',
            'Facile',
            'Normal',
            'Moyen',
            'Intermédiaire',
            'Avancé',
            'Difficile',
            'Expert',
            'Maître',
            'Légende'
        ],
        levelDescriptions: [
            'Grille 8×8 · 5 mots · Animaux et couleurs · Horizontal/vertical seulement',
            'Grille 9×9 · 6 mots · Animaux et nature · Horizontal/vertical seulement',
            'Grille 10×10 · 7 mots · Nature, couleurs et école · 4 directions',
            'Grille 11×11 · 8 mots · École et corps humain · 4 directions',
            'Grille 12×12 · 9 mots · Nourriture, corps et école · 8 directions',
            'Grille 13×13 · 10 mots · Sciences et nature · 8 directions',
            'Grille 14×14 · 11 mots · Vocabulaire et sciences · 8 directions',
            'Grille 15×15 · 12 mots · Animaux, vocabulaire et sciences · 8 directions',
            'Grille 16×16 · 13 mots · Vocabulaire, sciences et corps · 8 directions',
            'Grille 18×18 · 15 mots · Toutes les catégories · 8 directions'
        ],
        quitConfirm: 'Quitter le jeu ?',
        quitMsg: 'La progression actuelle sera perdue.',
        cancel: 'Annuler',
        catLabel: 'Thème',
        catLevel: 'Selon le niveau',
        hint: '💡 Indice',
        kbHelp: 'Clavier : flèches pour se déplacer, Entrée ou Espace pour marquer le début et la fin, Échap pour annuler, H pour un indice',
        row: 'ligne',
        col: 'colonne',
        gridLabel: 'Grille des mots mêlés',
        loading: 'Génération...'
    }
};

/* ── Category names (6 languages) ─────────────────────────── */
const WS_CATEGORY_NAMES = {
    animales: { es: 'Animales', en: 'Animals', eu: 'Animaliak', gl: 'Animais', ca: 'Animals', fr: 'Animaux' },
    astronomia: { es: 'Astronomía', en: 'Astronomy', eu: 'Astronomia', gl: 'Astronomía', ca: 'Astronomia', fr: 'Astronomie' },
    biologia: { es: 'Biología', en: 'Biology', eu: 'Biologia', gl: 'Bioloxía', ca: 'Biologia', fr: 'Biologie' },
    ciencia: { es: 'Ciencia', en: 'Science', eu: 'Zientzia', gl: 'Ciencia', ca: 'Ciència', fr: 'Sciences' },
    colores: { es: 'Colores', en: 'Colours', eu: 'Koloreak', gl: 'Cores', ca: 'Colors', fr: 'Couleurs' },
    comida: { es: 'Comida', en: 'Food', eu: 'Janaria', gl: 'Comida', ca: 'Menjar', fr: 'Nourriture' },
    cuerpo: { es: 'Cuerpo humano', en: 'Human body', eu: 'Gizakiaren gorputza', gl: 'Corpo humano', ca: 'Cos humà', fr: 'Corps humain' },
    cultura: { es: 'Cultura', en: 'Culture', eu: 'Kultura', gl: 'Cultura', ca: 'Cultura', fr: 'Culture' },
    deportes: { es: 'Deportes', en: 'Sports', eu: 'Kirola', gl: 'Deportes', ca: 'Esports', fr: 'Sports' },
    escuela: { es: 'Escuela', en: 'School', eu: 'Eskola', gl: 'Escola', ca: 'Escola', fr: 'École' },
    geografia: { es: 'Geografía', en: 'Geography', eu: 'Geografia', gl: 'Xeografía', ca: 'Geografia', fr: 'Géographie' },
    historia: { es: 'Historia', en: 'History', eu: 'Historia', gl: 'Historia', ca: 'Història', fr: 'Histoire' },
    naturaleza: { es: 'Naturaleza', en: 'Nature', eu: 'Natura', gl: 'Natureza', ca: 'Natura', fr: 'Nature' },
    tecnologia: { es: 'Tecnología', en: 'Technology', eu: 'Teknologia', gl: 'Tecnoloxía', ca: 'Tecnologia', fr: 'Technologie' },
    verbos: { es: 'Verbos', en: 'Verbs', eu: 'Aditzak', gl: 'Verbos', ca: 'Verbs', fr: 'Verbes' },
    vocabulario: { es: 'Vocabulario', en: 'Vocabulary', eu: 'Hiztegia', gl: 'Vocabulario', ca: 'Vocabulari', fr: 'Vocabulaire' },
    oficios: { es: 'Oficios', en: 'Jobs', eu: 'Lanbideak', gl: 'Oficios', ca: 'Oficis', fr: 'Métiers' },
    transporte: { es: 'Transporte', en: 'Transport', eu: 'Garraioa', gl: 'Transporte', ca: 'Transport', fr: 'Transports' },
    musica: { es: 'Música', en: 'Music', eu: 'Musika', gl: 'Música', ca: 'Música', fr: 'Musique' },
    hogar: { es: 'Hogar', en: 'Home', eu: 'Etxea', gl: 'Fogar', ca: 'Llar', fr: 'Maison' },
    mar: { es: 'Mar', en: 'Sea', eu: 'Itsasoa', gl: 'Mar', ca: 'Mar', fr: 'Mer' },
    matematicas: { es: 'Matemáticas', en: 'Maths', eu: 'Matematika', gl: 'Matemáticas', ca: 'Matemàtiques', fr: 'Mathématiques' },
};

/* ── Level Configuration ──────────────────────────────────── */
const WS_LEVEL_BASE = {
    1:  { size: 8,  words: 5,  dirs: 2, lenMin: 3, lenMax: 5,  category: ['animales', 'colores'] },
    2:  { size: 9,  words: 6,  dirs: 2, lenMin: 3, lenMax: 6,  category: ['animales', 'naturaleza'] },
    3:  { size: 10, words: 7,  dirs: 4, lenMin: 4, lenMax: 7,  category: ['naturaleza', 'colores', 'escuela'] },
    4:  { size: 11, words: 8,  dirs: 4, lenMin: 4, lenMax: 8,  category: ['escuela', 'cuerpo'] },
    5:  { size: 12, words: 9,  dirs: 8, lenMin: 4, lenMax: 9,  category: ['comida', 'cuerpo', 'escuela'] },
    6:  { size: 13, words: 10, dirs: 8, lenMin: 5, lenMax: 10, category: ['ciencia', 'naturaleza'] },
    7:  { size: 14, words: 11, dirs: 8, lenMin: 5, lenMax: 11, category: ['vocabulario', 'ciencia'] },
    8:  { size: 15, words: 12, dirs: 8, lenMin: 5, lenMax: 12, category: ['animales', 'vocabulario', 'ciencia'] },
    9:  { size: 16, words: 13, dirs: 8, lenMin: 5, lenMax: 13, category: ['vocabulario', 'ciencia', 'cuerpo'] },
    10: { size: 18, words: 15, dirs: 8, lenMin: 5, lenMax: 15, category: null }
};

// 30 levels: the grid grows from 8x8 to 19x19, more words, longer words, more hidden directions (2, then 4, then 8).
// Themes follow the base table of the first 10 levels, three levels per theme set.
const WS_LEVELS = {};
for (let i = 1; i <= 30; i++) {
    const size = 8 + Math.floor((i - 1) * 11 / 29);
    WS_LEVELS[i] = {
        size,
        words:    5 + Math.floor((i - 1) * 12 / 29),
        dirs:     i <= 6 ? 2 : (i <= 14 ? 4 : 8),
        lenMin:   3 + Math.floor((i - 1) / 8),
        lenMax:   Math.min(size, 5 + Math.floor((i - 1) * 10 / 29)),
        category: WS_LEVEL_BASE[Math.ceil(i / 3)].category,
    };
}
const WS_MAX = 30;

/* ── 8 directions: [dRow, dCol] ───────────────────────────── */
const DIRS8 = [[0,1],[1,0],[1,1],[1,-1],[0,-1],[-1,0],[-1,-1],[-1,1]];

/* ── Grid Generation ──────────────────────────────────────── */
function wsNormalize(str) {
    return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
}

function wsBuildGrid(size, wordList, numDirs) {
    const grid = Array.from({length: size}, () => Array(size).fill(''));
    const placed = [];
    const dirs = DIRS8.slice(0, numDirs);

    for (const entry of wordList) {
        const w = entry.word;
        if (w.length > size) continue;
        let ok = false;
        for (let attempt = 0; attempt < 250 && !ok; attempt++) {
            const dir = dirs[Math.floor(Math.random() * dirs.length)];
            const r0  = Math.floor(Math.random() * size);
            const c0  = Math.floor(Math.random() * size);
            const r1  = r0 + dir[0] * (w.length - 1);
            const c1  = c0 + dir[1] * (w.length - 1);
            if (r1 < 0 || r1 >= size || c1 < 0 || c1 >= size) continue;
            let canPlace = true;
            for (let i = 0; i < w.length && canPlace; i++) {
                const cell = grid[r0 + dir[0]*i][c0 + dir[1]*i];
                if (cell !== '' && cell !== w[i]) canPlace = false;
            }
            if (canPlace) {
                for (let i = 0; i < w.length; i++) {
                    grid[r0 + dir[0]*i][c0 + dir[1]*i] = w[i];
                }
                placed.push({ entry, row: r0, col: c0, dir, len: w.length, found: false, colorIndex: -1 });
                ok = true;
            }
        }
    }

    const FILL = 'AAAEEEIIIOOUULLLNNNRRRSSTTDCMPFGHBVQYZ';
    for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
            if (grid[r][c] === '') {
                grid[r][c] = FILL[Math.floor(Math.random() * FILL.length)];
            }
        }
    }
    return { grid, placed };
}

/* ── Line Cells ───────────────────────────────────────────── */
function wsLineCells(r0, c0, r1, c1) {
    const dr = r1 - r0, dc = c1 - c0;
    const len = Math.max(Math.abs(dr), Math.abs(dc));
    if (len === 0) return [{r: r0, c: c0}];
    if (dr !== 0 && dc !== 0 && Math.abs(dr) !== Math.abs(dc)) return null;
    const sr = dr === 0 ? 0 : dr / Math.abs(dr);
    const sc = dc === 0 ? 0 : dc / Math.abs(dc);
    const cells = [];
    for (let i = 0; i <= len; i++) cells.push({r: r0 + sr*i, c: c0 + sc*i});
    return cells;
}

/* ── Main Game Object ─────────────────────────────────────── */
const WordSearchGame = {
    _level: 1,
    _grid: [],
    _placed: [],
    _found: 0,
    _startTime: null,
    _timerInterval: null,
    _dragging: false,
    _startCell: null,
    _currentSelection: [],
    _totalWordsFound: 0,
    _completedLevels: [],
    _bestTimes: {},
    _stars: {},          // best stars per level
    _seen: {},           // level -> signatures of the puzzles already dealt (never repeated while others exist)
    _recentWords: [],    // words used lately, so new puzzles prefer fresh words
    _justUnlocked: 0,
    _free: null,         // endless mode parameters while a free puzzle is played
    _homeLevel: 1,       // the level selected on the path (apart from the scoring level of a free puzzle)
    _popupTimeout: null,
    _lang: 'es-ES',

    /* ── Public entry point ─────────────────────────────── */
    init() {
        this._lang = (typeof PlatformI18n !== 'undefined')
            ? PlatformI18n.currentLanguage
            : (localStorage.getItem('games_hub_language') || 'es-ES');

        this._loadProgress();
        let storedCat = null;
        try { storedCat = localStorage.getItem('ws_cat'); } catch {}
        this._cat = storedCat || GameLadder.defaultPack(GameLadder.band()) || 'level';
        this._buildCategorySelect();
        this._buildLevelGrid();
        this._bindHomeEvents();
        this._showScreen('home');
        if (typeof PlatformAuth !== 'undefined' && PlatformAuth.onAuthStateChanged) {
            PlatformAuth.onAuthStateChanged(() => {
                if (this._currentScreen !== 'home' || this._progKey() === this._loadedKey) return; // only when the profile changed
                this._loadProgress(); this._buildCategorySelect(); this._buildLevelGrid();
            });
        }

        // React to language changes
        document.addEventListener('platformLanguageChanged', () => {
            this._lang = PlatformI18n.currentLanguage;
            this._buildCategorySelect();
            this._updateHomeTexts();
            if (this._currentScreen === 'game') this._updateGameTexts();
        });
    },

    /* ── i18n helper ────────────────────────────────────── */
    _t(key) {
        const dict = WS_I18N[this._lang] || WS_I18N['es-ES'];
        return dict[key] ?? WS_I18N['es-ES'][key] ?? key;
    },

    _langCode() {
        const c = (this._lang || 'es').slice(0, 2).toLowerCase();
        return ['es', 'en', 'eu', 'gl', 'ca', 'fr'].includes(c) ? c : 'es';
    },

    /* ── Screen management ──────────────────────────────── */
    _currentScreen: 'home',
    _cat: 'level',
    _kb: null,

    _catName(key) {
        const n = WS_CATEGORY_NAMES[key];
        return n ? (n[this._langCode()] || n.es) : key;
    },

    _buildCategorySelect() {
        const sel = document.getElementById('ws-cat-select');
        if (!sel) return;
        const present = new Set(WS_WORDS.map(w => w.category));
        const keys = Object.keys(WS_CATEGORY_NAMES).filter(k => present.has(k));
        const items = [['level', this._t('catLevel')], ['all', this._t('allWords')]]
            .concat(keys.map(k => [k, this._catName(k)]).sort((a, b) => a[1].localeCompare(b[1])));
        const opt = ([v, label]) => '<option value="' + v + '">' + label + '</option>';
        const grp = '<optgroup label="' + GameLadder.t('groupPacks') + '">' + GameLadder.PACK_IDS.map(id => opt(['pack:' + id, GameLadder.t(id)])).join('') + '</optgroup>';
        sel.innerHTML = items.slice(0, 2).map(opt).join('') + grp + items.slice(2).map(opt).join('');
        sel.value = (items.some(i => i[0] === this._cat) || GameLadder.packCategories(this._cat)) ? this._cat : 'level';
        sel.onchange = () => {
            this._cat = sel.value;
            try { localStorage.setItem('ws_cat', this._cat); } catch {}
        };
        const lbl = document.getElementById('ws-cat-label');
        if (lbl) lbl.textContent = this._t('catLabel');
    },

    _showScreen(name) {
        if (name === 'home' && this._free) { this._free = null; this._level = this._homeLevel || 1; }
        this._currentScreen = name;
        ['home', 'game', 'results'].forEach(s => {
            const el = document.getElementById(`ws-screen-${s}`);
            if (el) {
                el.classList.toggle('active', s === name);
            }
        });
        const active = document.getElementById(`ws-screen-${name}`);
        if (active) {
            // Move focus to the new screen for screen reader announcement
            if (!active.hasAttribute('tabindex')) active.setAttribute('tabindex', '-1');
            active.focus({ preventScroll: true });
        }
    },

    /* ── Progress persistence ───────────────────────────── */
    _progKey() { return GameLadder.storageKey('games_hub_ws_progress'); },
    _startIdx() { return GameLadder.startIndex('wordsearch', WS_MAX); },
    _upTo() { return GameLadder.unlockedUpTo(this._completedLevels, this._startIdx(), WS_MAX); },
    _isOpen(lv) { return lv >= 1 && lv <= this._upTo(); },

    _loadProgress() {
        this._completedLevels = []; this._bestTimes = {}; this._totalWordsFound = 0; this._stars = {}; this._seen = {}; this._recentWords = [];
        this._loadedKey = this._progKey();
        let last = 0;
        try {
            const raw = localStorage.getItem(this._progKey());
            if (raw) {
                const data = JSON.parse(raw);
                this._completedLevels = Array.isArray(data.completedLevels) ? data.completedLevels.filter(n => n >= 1 && n <= WS_MAX) : [];
                this._bestTimes       = data.bestTimes       || {};
                this._totalWordsFound = data.totalWordsFound  || 0;
                this._stars           = data.stars || {};
                this._seen            = data.seen || {};
                this._recentWords     = Array.isArray(data.recentWords) ? data.recentWords : [];
                last                  = data.lastLevel || 0;
            }
        } catch {}
        // a profile with nothing earned starts where its age band suggests, the others where they stopped
        const rec = GameLadder.recommended(this._completedLevels, this._startIdx(), WS_MAX);
        this._level = this._completedLevels.length ? Math.min(Math.max(last || rec, 1), WS_MAX) : rec;
        this._homeLevel = this._level;
        this._level = Math.min(this._level, this._upTo());
    },

    _saveProgress() {
        try {
            localStorage.setItem(this._progKey(), JSON.stringify({
                completedLevels: this._completedLevels,
                bestTimes:       this._bestTimes,
                totalWordsFound: this._totalWordsFound,
                lastLevel:       this._free ? (this._homeLevel || 1) : this._level,
                stars:           this._stars,
                seen:            this._seen,
                recentWords:     this._recentWords
            }));
        } catch {}
    },

    /* ── Home screen ────────────────────────────────────── */
    _buildLevelGrid() {
        const container = document.getElementById('ws-level-grid');
        if (!container) return;
        if (!this._free) this._level = Math.min(this._level, this._upTo());
        GameLadder.renderPath({
            container, prefix: 'ws', max: WS_MAX, level: this._free ? this._homeLevel : this._level, completed: this._completedLevels, stars: this._stars, startIdx: this._startIdx(),
            onSelect: lv => this._selectLevel(lv),
            onLocked: (lv, btn) => GameLadder.toast(GameLadder.t('locked'), btn)
        });
        GameLadder.renderMeta({
            id: 'ws-level-meta', after: document.getElementById('ws-section-title'), max: WS_MAX, completed: this._completedLevels, stars: this._stars, startIdx: this._startIdx(),
            onAge: () => {
                this._loadProgress();
                const dp = GameLadder.defaultPack(GameLadder.band());
                let storedCat = null; try { storedCat = localStorage.getItem('ws_cat'); } catch {}
                if (dp && !storedCat) this._cat = dp;
                this._buildCategorySelect(); this._buildLevelGrid();
            }
        });
        const startBtn = document.getElementById('ws-start-btn');
        if (startBtn) startBtn.disabled = false; // a level is always preselected (recommended or last played)
        this._updateLevelDesc(this._free ? this._homeLevel : this._level);
        GameLadder.renderFree({
            id: 'ws-free', kind: 'wordsearch', after: document.getElementById('ws-level-desc'), glow: this._completedLevels.includes(WS_MAX),
            onStart: () => this._startFree()
        });
    },

    /* Endless mode: a freshly generated puzzle with the chosen difficulty and size, as many as the player wants. */
    _startFree() {
        const box = document.getElementById('ws-free'), sel = (box && box._sel) || { diff: 'medium', size: 12 };
        this.startGame(GameLadder.freeParams('wordsearch', sel.diff, sel.size));
    },

    _selectLevel(lv) {
        this._level = lv; this._homeLevel = lv; this._free = null;
        document.querySelectorAll('.ws-level-btn').forEach(btn => {
            const isSelected = parseInt(btn.dataset.level) === lv;
            btn.classList.toggle('selected', isSelected);
            btn.setAttribute('aria-selected', String(isSelected));
        });
        this._updateLevelDesc(lv);
        const startBtn = document.getElementById('ws-start-btn');
        if (startBtn) startBtn.disabled = false;
    },

    _updateLevelDesc(lv) {
        const dict = WS_I18N[this._lang] || WS_I18N['es-ES'];
        const desc = document.getElementById('ws-level-desc');
        if (desc) {
            const cfg = WS_LEVELS[lv];
            const name = `${GameLadder.t('level')} ${lv} · ${dict.levelNames[Math.ceil(lv / 3) - 1] || ''}`;
            const descText = `${GameLadder.t('grid', { s: cfg.size })} · ${GameLadder.t('words', { n: cfg.words })} · ${GameLadder.t('dirs' + cfg.dirs)}`;
            const bestKey = `lv${lv}`;
            const bestTime = this._bestTimes[bestKey];
            const bestHtml = bestTime
                ? `<span class="ws-best-time">⏱ ${this._t('newRecord')}: ${this._formatTime(bestTime)}</span>`
                : '';
            const lenHtml = `<span class="gl-len">${GameLadder.t('letters', { a: cfg.lenMin, b: cfg.lenMax })}</span>`;
            const recHtml = lv === GameLadder.recommended(this._completedLevels, this._startIdx(), WS_MAX) ? `<span class="gl-rec">${GameLadder.t('rec')}</span>` : '';
            desc.innerHTML = `<strong>${name}</strong><br>${descText}${lenHtml}${recHtml}${bestHtml}`;
        }
    },

    _updateHomeTexts() {
        const dict = WS_I18N[this._lang] || WS_I18N['es-ES'];
        const titleEl = document.getElementById('ws-game-title');
        if (titleEl) titleEl.innerHTML = `🔍 Word<span>Search</span>`;
        const subtitleEl = document.getElementById('ws-game-subtitle');
        if (subtitleEl) subtitleEl.textContent = dict.gameSubtitle;
        const sectionTitle = document.getElementById('ws-section-title');
        if (sectionTitle) sectionTitle.textContent = dict.selectLevel;
        const startBtn = document.getElementById('ws-start-btn');
        if (startBtn) startBtn.textContent = dict.start;
        const statsBtn = document.getElementById('ws-stats-btn');
        if (statsBtn) statsBtn.textContent = dict.stats;
        const achievBtn = document.getElementById('ws-achievements-btn');
        if (achievBtn) achievBtn.textContent = dict.achievements;
        this._updateLevelDesc(this._level);
        const catLbl = document.getElementById('ws-cat-label');
        if (catLbl) catLbl.textContent = this._t('catLabel');
    },

    _bindHomeEvents() {
        const startBtn = document.getElementById('ws-start-btn');
        startBtn?.addEventListener('click', () => this.startGame());
        document.getElementById('ws-hint-btn')?.addEventListener('click', () => this._hint());

        const statsBtn = document.getElementById('ws-stats-btn');
        statsBtn?.addEventListener('click', () => {
            const root = (typeof PlatformHeader !== 'undefined') ? PlatformHeader._opts?.rootPath || '../' : '../';
            window.location.href = root + 'platform/stats.html';
        });

        const achievBtn = document.getElementById('ws-achievements-btn');
        achievBtn?.addEventListener('click', () => {
            const root = (typeof PlatformHeader !== 'undefined') ? PlatformHeader._opts?.rootPath || '../' : '../';
            window.location.href = root + 'platform/achievements.html';
        });

        this._updateHomeTexts();
    },

    /* ── Game Start ─────────────────────────────────────── */
    startGame(free) {
        free = (free && free.size) ? free : null;
        this._free = free;
        if (free) this._level = free.level; else this._homeLevel = this._level;
        const cfg = free ? { size: free.size, words: free.words, dirs: free.dirs, lenMin: free.lenMin, lenMax: free.lenMax, category: null } : WS_LEVELS[this._level];
        if (!cfg) return;
        const seenKey = free ? 'free' : this._level;

        // Show loading indicator while building grid
        const loading = document.getElementById('ws-loading');
        const gridContainer = document.getElementById('ws-grid-container');
        if (loading) loading.classList.remove('hidden');
        if (gridContainer) gridContainer.style.visibility = 'hidden';

        // Pick words for this level
        let pool;
        const packCats = GameLadder.packCategories(this._cat);
        if (packCats) {
            pool = WS_WORDS.filter(w => packCats.includes(w.category));
        } else if (this._cat !== 'level' && this._cat !== 'all') {
            pool = WS_WORDS.filter(w => w.category === this._cat);
        } else if (this._cat === 'all' || cfg.category === null) {
            pool = [...WS_WORDS];
        } else {
            pool = WS_WORDS.filter(w => cfg.category.includes(w.category));
        }

        // Shuffle and take exactly cfg.words words (filter by length < size)
        const fits = (w) => w.word.length <= cfg.size && w.word.length >= 3;
        const inWindow = (w) => fits(w) && w.word.length >= cfg.lenMin && w.word.length <= cfg.lenMax;
        const shuffled = pool.slice().sort(() => Math.random() - 0.5);
        // words of the ideal length for the level first, the other words that fit only when they are needed
        let valid = shuffled.filter(inWindow).concat(shuffled.filter(w => fits(w) && !inWindow(w)));
        // A themed pool smaller than the level needs is completed with other words
        if (valid.length < cfg.words) {
            const have = new Set(valid.map(w => w.word));
            valid = valid.concat(WS_WORDS.filter(w => !have.has(w.word) && fits(w)).sort(() => Math.random() - 0.5));
        }
        // prefer words this profile has not met lately, and never deal the same puzzle twice while a new one exists
        valid = GameLadder.freshWords(valid, this._recentWords, cfg.words + 2, w => w.word);
        const draw = GameLadder.pickFresh(() => {
            const head = valid.filter(inWindow).sort(() => Math.random() - 0.5);
            const tail = valid.filter(w => !inWindow(w)).sort(() => Math.random() - 0.5);
            return head.concat(tail).slice(0, cfg.words);
        }, sel => GameLadder.signature(sel.map(w => w.word)), this._seen[seenKey], 8);
        const selected = draw.result || valid.slice(0, cfg.words);
        if (draw.sig) this._seen[seenKey] = GameLadder.remember(this._seen[seenKey], draw.sig, 60);
        this._recentWords = this._recentWords.concat(selected.map(w => w.word)).slice(-150);
        this._saveProgress();
        this._kb = null;

        const { grid, placed } = wsBuildGrid(cfg.size, selected, cfg.dirs);
        this._grid   = grid;
        this._placed = placed;
        this._found  = 0;

        this._renderGrid(cfg.size);
        this._renderWordList();
        this._updateGameTexts();

        // Hide loading indicator, reveal grid
        if (loading) loading.classList.add('hidden');
        if (gridContainer) gridContainer.style.visibility = '';

        this._startTime = Date.now();
        clearInterval(this._timerInterval);
        this._timerInterval = setInterval(() => this._tick(), 1000);

        this._showScreen('game');
        this._dynInit();
    },

    /* ── Grid Rendering ─────────────────────────────────── */
    _renderGrid(size) {
        const container = document.getElementById('ws-grid-container');
        if (!container) return;

        const vw = Math.min(window.innerWidth, 600);
        const maxGridPx = vw - 32;
        const rawCell = Math.floor(maxGridPx / size);
        const cellSize = Math.min(36, Math.max(24, rawCell));
        // If cells would be smaller than 28px, use 28px with horizontal scroll
        const useScroll = rawCell < 28;
        const effectiveCellSize = useScroll ? 28 : cellSize;

        container.innerHTML = '';
        const gridEl = document.createElement('div');
        gridEl.className = 'ws-grid';
        gridEl.id = 'ws-grid';
        gridEl.style.gridTemplateColumns = `repeat(${size}, ${effectiveCellSize}px)`;
        gridEl.style.gridTemplateRows    = `repeat(${size}, ${effectiveCellSize}px)`;
        gridEl.setAttribute('aria-label', this._t('gridLabel'));
        gridEl.setAttribute('role', 'grid');
        gridEl.tabIndex = 0;
        gridEl.addEventListener('keydown', e => this._onGridKey(e));
        gridEl.addEventListener('focus', () => this._kbShowCursor());
        gridEl.addEventListener('blur', () => this._kbHideCursor());

        for (let r = 0; r < size; r++) {
            for (let c = 0; c < size; c++) {
                const cell = document.createElement('div');
                cell.className = 'ws-cell';
                cell.style.width  = `${effectiveCellSize}px`;
                cell.style.height = `${effectiveCellSize}px`;
                cell.style.fontSize = `${Math.max(10, effectiveCellSize * 0.45)}px`;
                cell.textContent = this._grid[r][c];
                cell.dataset.r = r;
                cell.dataset.c = c;
                cell.setAttribute('role', 'gridcell');
                cell.setAttribute('aria-label', `${this._grid[r][c]} ${this._t('row')} ${r+1} ${this._t('col')} ${c+1}`);

                // Pointer events (handles both mouse and touch)
                cell.addEventListener('pointerdown', e => { e.preventDefault(); this._onCellDown(r, c); });

                gridEl.appendChild(cell);
            }
        }

        // End drag anywhere in document
        document.addEventListener('pointerup', () => this._onCellUp(), { once: false });

        if (useScroll) {
            container.style.overflowX = 'auto';
            container.style.webkitOverflowScrolling = 'touch';
        } else {
            container.style.overflowX = '';
        }

        container.appendChild(gridEl);
    },

    /* ── Word List Rendering ────────────────────────────── */
    _renderWordList() {
        const container = document.getElementById('ws-word-list');
        if (!container) return;
        container.innerHTML = '';
        this._placed.forEach((p, idx) => {
            const chip = document.createElement('span');
            chip.className = 'ws-word-chip' + (p.found ? ` found found-${p.colorIndex}` : '');
            chip.textContent = p.entry.display;
            chip.dataset.wordIdx = idx;
            chip.id = `ws-chip-${idx}`;
            container.appendChild(chip);
        });
    },

    /* ── HUD update ─────────────────────────────────────── */
    /* ── Dynamic layer: zones, progress ring, streak, visible hint, sound ── */
    _dynInit() {
        this._wstreak = 0;
        const page = document.querySelector('#ws-screen-game .ws-page'); if (!page) return;
        if (!this._dyBuilt) {
            this._dyBuilt = true;
            const hud = page.querySelector('.ws-hud');
            const box = document.createElement('div'); box.className = 'ws-stat ws-ringbox';
            this._ring = Dyn.ring(54, 7, '#22c55e'); box.appendChild(this._ring.el); hud.appendChild(box);
            this._hud = Dyn.hud(hud, { noPoints: true });
            const tools = document.createElement('div'); tools.className = 'dy-tools';
            const hb = document.createElement('button'); hb.type = 'button'; hb.id = 'ws-hint-top'; hb.className = 'dy-help';
            hb.addEventListener('click', () => this._hint()); tools.appendChild(hb); this._hintBtn = hb;
            Dyn.sound(tools); this._hud.root.parentNode.insertBefore(tools, this._hud.root.nextSibling);
            const note = document.createElement('p'); note.id = 'ws-hint-note'; note.className = 'dy-why ws-hintnote'; note.hidden = true; note.setAttribute('aria-live', 'polite');
            tools.parentNode.insertBefore(note, tools.nextSibling);
            const list = document.getElementById('ws-word-list'), z1 = Dyn.zone('wsFind'); z1.id = 'ws-zone-words'; list.parentNode.insertBefore(z1, list);
            const gc = document.getElementById('ws-grid-container'), z2 = Dyn.zone('wsDragLetters'); z2.id = 'ws-zone-grid'; gc.parentNode.insertBefore(z2, gc);
            document.addEventListener('platformLanguageChanged', () => this._dynLabels());
        }
        this._hud.setStreak(0); document.getElementById('ws-hint-note').hidden = true;
        this._dynLabels(); this._updateWordsHud();
    },
    _dynLabels() {
        if (this._hintBtn) { this._hintBtn.textContent = '💡 ' + Dyn.t('hintLabel'); this._hintBtn.setAttribute('aria-label', Dyn.t('wsHint')); this._hintBtn.title = Dyn.t('wsHint'); }
        const a = document.getElementById('ws-zone-words'); if (a) a.textContent = Dyn.t('wsFind');
        const b = document.getElementById('ws-zone-grid'); if (b) b.textContent = Dyn.t('wsDragLetters');
    },

    _updateGameTexts() {
        const levelBadge = document.getElementById('ws-level-badge');
        if (levelBadge) levelBadge.textContent = this._free ? '∞' : `${this._t('level')} ${this._level}`;

        const wordsLbl = document.getElementById('ws-words-lbl');
        if (wordsLbl) wordsLbl.textContent = this._t('wordsFound');

        const timeLbl = document.getElementById('ws-time-lbl');
        if (timeLbl) timeLbl.textContent = this._t('time');

        const hintBtn = document.getElementById('ws-hint-btn');
        if (hintBtn) hintBtn.textContent = this._t('hint');
        const quitBtn = document.getElementById('ws-quit-btn');
        if (quitBtn) quitBtn.textContent = this._t('quit');
        const kbHelp = document.getElementById('ws-kb-help');
        if (kbHelp) kbHelp.textContent = this._t('kbHelp');
        const ld = document.getElementById('ws-loading-text');
        if (ld) ld.textContent = this._t('loading');
        const grid = document.getElementById('ws-grid');
        if (grid) grid.setAttribute('aria-label', this._t('gridLabel'));
        const wl = document.getElementById('ws-word-list');
        if (wl) wl.setAttribute('aria-label', this._t('toFind'));

        this._updateWordsHud();
    },

    _updateWordsHud() {
        const wordsVal = document.getElementById('ws-words-val');
        if (wordsVal) wordsVal.textContent = `${this._found}/${this._placed.length}`;
        if (this._ring) this._ring.set(this._placed.length ? this._found / this._placed.length : 0, `${this._found}/${this._placed.length}`, `${this._found}/${this._placed.length}`);
    },

    /* ── Timer ──────────────────────────────────────────── */
    _tick() {
        const elapsed = Math.floor((Date.now() - this._startTime) / 1000);
        const timeEl = document.getElementById('ws-time-val');
        if (timeEl) timeEl.textContent = this._formatTime(elapsed);
    },

    _formatTime(seconds) {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m}:${s.toString().padStart(2, '0')}`;
    },

    /* ── Keyboard play (roving cursor on the grid) ───────── */
    _kbShowCursor() {
        if (!this._kb) this._kb = { r: 0, c: 0, anchor: null };
        this._kbPaint();
    },
    _kbHideCursor() {
        document.querySelectorAll('.ws-cell.kb-cursor, .ws-cell.kb-anchor').forEach(el => el.classList.remove('kb-cursor', 'kb-anchor'));
    },
    _kbPaint() {
        const kb = this._kb; if (!kb) return;
        document.querySelectorAll('.ws-cell.kb-cursor, .ws-cell.kb-anchor').forEach(el => el.classList.remove('kb-cursor', 'kb-anchor'));
        const cell = document.querySelector('.ws-cell[data-r="' + kb.r + '"][data-c="' + kb.c + '"]');
        if (cell) { cell.classList.add('kb-cursor'); cell.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
        if (kb.anchor) {
            const a = document.querySelector('.ws-cell[data-r="' + kb.anchor.r + '"][data-c="' + kb.anchor.c + '"]');
            if (a) a.classList.add('kb-anchor');
            const cells = wsLineCells(kb.anchor.r, kb.anchor.c, kb.r, kb.c);
            this._highlightSelection(cells || [kb.anchor]);
        }
    },
    _onGridKey(e) {
        if (!this._kb) this._kb = { r: 0, c: 0, anchor: null };
        const kb = this._kb; const n = this._grid.length;
        const moves = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
        if (moves[e.key]) {
            e.preventDefault();
            kb.r = Math.min(n - 1, Math.max(0, kb.r + moves[e.key][0]));
            kb.c = Math.min(n - 1, Math.max(0, kb.c + moves[e.key][1]));
            this._kbPaint();
        } else if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (!kb.anchor) {
                kb.anchor = { r: kb.r, c: kb.c };
                this._kbPaint();
            } else {
                const cells = wsLineCells(kb.anchor.r, kb.anchor.c, kb.r, kb.c);
                kb.anchor = null;
                if (cells && cells.length >= 2) {
                    this._currentSelection = cells;
                    this._checkAndMarkWord();
                    this._currentSelection = [];
                } else {
                    this._highlightSelection([]);
                }
                this._kbPaint();
            }
        } else if (e.key === 'Escape') {
            kb.anchor = null; this._highlightSelection([]); this._kbPaint();
        } else if (e.key === 'h' || e.key === 'H') {
            e.preventDefault(); this._hint();
        } else if (e.key === 'Home') { e.preventDefault(); kb.c = 0; this._kbPaint(); }
        else if (e.key === 'End') { e.preventDefault(); kb.c = n - 1; this._kbPaint(); }
    },

    /* ── Hint: flash the first letter of a random pending word ── */
    _hint() {
        const pending = this._placed.filter(p => !p.found);
        if (!pending.length) return;
        const p = pending[Math.floor(Math.random() * pending.length)];
        const el = document.querySelector('.ws-cell[data-r="' + p.row + '"][data-c="' + p.col + '"]');
        if (!el) return;
        el.classList.add('hint');
        setTimeout(() => el.classList.remove('hint'), 4000);
        try { Juice.sfx('pop'); } catch (e) { /* ignore */ }
        const note = document.getElementById('ws-hint-note');
        if (note) { note.hidden = false; note.textContent = Dyn.t('wsHintNote', { w: p.entry.display, n: p.len, r: p.row + 1, c: p.col + 1 }); }
        const announce = document.getElementById('ws-sr-announce');
        if (announce) announce.textContent = p.entry.display + ': ' + this._t('row') + ' ' + (p.row + 1) + ', ' + this._t('col') + ' ' + (p.col + 1);
    },

    /* ── Selection handling (Pointer Events) ─────────────── */
    _onCellDown(r, c) {
        this._dragging    = true;
        this._startCell   = {r, c};
        this._currentSelection = [{r, c}];
        this._highlightSelection([{r, c}]);

        // Document-level pointermove for touch drag (pointerenter doesn't fire on touch)
        this._onPointerMoveBound = this._onPointerMove.bind(this);
        document.addEventListener('pointermove', this._onPointerMoveBound, {passive: false});
    },

    _onPointerMove(e) {
        if (!this._dragging) return;
        e.preventDefault();
        const el = document.elementFromPoint(e.clientX, e.clientY);
        if (!el || !el.classList.contains('ws-cell')) return;
        const r = parseInt(el.dataset.r, 10);
        const c = parseInt(el.dataset.c, 10);
        if (!isNaN(r) && !isNaN(c)) {
            this._onCellEnter(r, c);
        }
    },

    _onCellEnter(r, c) {
        if (!this._dragging || !this._startCell) return;
        const cells = wsLineCells(this._startCell.r, this._startCell.c, r, c);
        if (cells) {
            this._currentSelection = cells;
            this._highlightSelection(cells);
        } else {
            // Not a valid direction, only show start cell
            this._currentSelection = [this._startCell];
            this._highlightSelection([this._startCell]);
        }
    },

    _onCellUp() {
        if (!this._dragging) return;
        this._dragging = false;
        if (this._onPointerMoveBound) {
            document.removeEventListener('pointermove', this._onPointerMoveBound);
            this._onPointerMoveBound = null;
        }
        if (this._currentSelection.length >= 2) {
            this._checkAndMarkWord();
        } else {
            this._highlightSelection([]);
        }
        this._currentSelection = [];
        this._startCell = null;
    },

    /* ── Visual Highlighting ────────────────────────────── */
    _highlightSelection(cells) {
        // Remove all .selecting from existing cells
        document.querySelectorAll('.ws-cell.selecting').forEach(el => el.classList.remove('selecting'));

        const cellSet = new Set(cells.map(({r, c}) => `${r}_${c}`));
        cellSet.forEach(key => {
            const [r, c] = key.split('_');
            const el = document.querySelector(`.ws-cell[data-r="${r}"][data-c="${c}"]`);
            if (el && !el.classList.contains('found-0') && !this._isCellFound(parseInt(r), parseInt(c))) {
                el.classList.add('selecting');
            }
        });
    },

    _isCellFound(r, c) {
        for (const p of this._placed) {
            if (!p.found) continue;
            for (let i = 0; i < p.len; i++) {
                const pr = p.row + p.dir[0] * i;
                const pc = p.col + p.dir[1] * i;
                if (pr === r && pc === c) return true;
            }
        }
        return false;
    },

    /* ── Match Check ────────────────────────────────────── */
    _checkAndMarkWord() {
        const cells = this._currentSelection;
        const selected = cells.map(({r, c}) => this._grid[r][c]).join('');

        let matched = null;
        for (const p of this._placed) {
            if (p.found) continue;
            const forward  = p.entry.word;
            const backward = forward.split('').reverse().join('');
            if (selected === forward || selected === backward) {
                matched = p;
                break;
            }
        }

        // Clear selecting
        document.querySelectorAll('.ws-cell.selecting').forEach(el => el.classList.remove('selecting'));

        if (matched) {
            const colorIndex = this._found;
            matched.found       = true;
            matched.colorIndex  = colorIndex;
            this._found++;
            this._totalWordsFound++;

            // Mark cells with color
            for (let i = 0; i < matched.len; i++) {
                const r = matched.row + matched.dir[0] * i;
                const c = matched.col + matched.dir[1] * i;
                const el = document.querySelector(`.ws-cell[data-r="${r}"][data-c="${c}"]`);
                if (el) {
                    el.className = `ws-cell found-${colorIndex}`;
                }
            }

            // Update chip
            const chip = document.getElementById(`ws-chip-${this._placed.indexOf(matched)}`);
            if (chip) chip.className = `ws-word-chip found found-${colorIndex}`;

            this._updateWordsHud();
            this._wstreak = (this._wstreak || 0) + 1; if (this._hud) this._hud.setStreak(this._wstreak);
            const hn = document.getElementById('ws-hint-note'); if (hn) hn.hidden = true;
            Dyn.good(chip || document.getElementById('ws-grid'), this._wstreak);

            // Announce to screen readers
            const announce = document.getElementById('ws-sr-announce');
            if (announce) {
                const word = matched.entry.display || matched.entry.word;
                announce.textContent = '';
                // Small timeout so the DOM change triggers the live region
                setTimeout(() => { announce.textContent = `\u2713 ${word}`; }, 50);
            }

            // Show popup after delay
            this._popupTimeout = setTimeout(() => this._showWordPopup(matched), 320);

        } else if (cells.length >= 2) {
            this._wstreak = 0; if (this._hud) this._hud.setStreak(0);
            Dyn.bad(document.getElementById('ws-grid-container'), true);
        }
    },

    /* ── Word Popup ─────────────────────────────────────── */
    _showWordPopup(placement) {
        const entry = placement.entry;
        const lc    = this._langCode();
        const data  = entry[lc] || entry.es;

        const overlay = document.createElement('div');
        overlay.className = 'ws-popup-overlay';
        overlay.id = 'ws-popup-overlay';

        const synText = data.syn && data.syn.length
            ? `<p class="ws-popup-syn">≈ ${data.syn.join(', ')}</p>`
            : '';
        const antText = data.ant && data.ant.length
            ? `<p class="ws-popup-ant">↔ ${data.ant.join(', ')}</p>`
            : '';

        overlay.innerHTML = `
            <div class="ws-popup" role="dialog" aria-modal="true" aria-label="${entry.display}">
                <div class="ws-popup-emoji">${entry.emoji}</div>
                <h2 class="ws-popup-word">${entry.display}</h2>
                <p class="ws-popup-category">${this._catName(entry.category)}</p>
                <p class="ws-popup-def">${data.def}</p>
                ${synText}
                ${antText}
                <button class="ws-btn ws-btn-primary ws-popup-dismiss" id="ws-popup-dismiss">
                    ${this._t('dismiss')}
                </button>
            </div>
        `;

        document.body.appendChild(overlay);

        const dismiss = () => {
            overlay.remove();
            document.getElementById('ws-grid')?.focus({ preventScroll: true });
            // Check if all words are found
            if (this._found >= this._placed.length) {
                setTimeout(() => this._finishGame(), 300);
            }
        };

        document.getElementById('ws-popup-dismiss')?.addEventListener('click', dismiss);
        document.getElementById('ws-popup-dismiss')?.focus();
        overlay.addEventListener('keydown', e => { if (e.key === 'Escape') dismiss(); });
        overlay.addEventListener('click', e => { if (e.target === overlay) dismiss(); });

        // Auto-dismiss after 6 seconds if user doesn't interact
        setTimeout(() => {
            if (document.getElementById('ws-popup-overlay')) dismiss();
        }, 6000);
    },

    /* ── Finish Game ────────────────────────────────────── */
    _finishGame() {
        clearInterval(this._timerInterval);
        if (this._popupTimeout) clearTimeout(this._popupTimeout);

        const elapsed = Math.floor((Date.now() - this._startTime) / 1000);
        const total   = this._placed.length;
        const found   = this._found;
        const pct     = found / Math.max(1, total);
        const completed = found >= total;

        // Stars
        const timeLimit = this._level * 30 + 60;
        let stars;
        if (completed && elapsed <= timeLimit) stars = 3;
        else if (completed)                    stars = 2;
        else if (pct >= 0.6)                   stars = 1;
        else                                   stars = 0;

        // Score
        const score = Math.round(found * 100 * (1 + (this._level - 1) * 0.2) * (completed ? 1.5 : 1));

        // Best time check
        const bestKey = `lv${this._level}`;
        const upBefore = this._upTo();
        let newRecord = false;
        if (completed && !this._free) {
            if (!this._bestTimes[bestKey] || elapsed < this._bestTimes[bestKey]) {
                this._bestTimes[bestKey] = elapsed;
                newRecord = true;
            }
            if (!this._completedLevels.includes(this._level)) {
                this._completedLevels.push(this._level);
            }
        }

        // stars are kept per level (the best one) and finishing a level may open the next one
        if (completed && !this._free) this._stars[this._level] = Math.max(stars, this._stars[this._level] || 0);
        this._justUnlocked = (completed && !this._free && this._upTo() > upBefore) ? this._upTo() : 0;

        this._saveProgress();
        this._buildLevelGrid();

        // Save stats to Firebase (async, non-blocking)
        this._saveStats({ found, total, elapsed, level: this._level, score, completed, stars }).then(newAchievements => {
            this._renderResults({ found, total, elapsed, score, stars, newRecord, newAchievements });
        });
    },

    /* ── Stats save ─────────────────────────────────────── */
    async _saveStats({ found, total, elapsed, level, score, completed }) {
        const gameResult = {
            correctAnswers: found,
            totalAttempts:  total,
            totalQuestions: total,
            bestStreak:     found,
            elapsedSeconds: elapsed,
            level,
            wordsFound:     found,
            completed,
            operation:      'wordsearch'
        };

        let newAchievements = [];

        if (typeof PlatformAuth !== 'undefined' && typeof PlatformFirestore !== 'undefined') {
            const user = PlatformAuth.currentUser;

            if (user) {
                try {
                    const { stats } = await PlatformFirestore.updateGameStats(user.uid, 'wordSearch', gameResult);
                    stats.totalCorrect = (stats.totalCorrect || 0) + found;

                    if (typeof PlatformAchievements !== 'undefined') {
                        const achData = await PlatformFirestore.getAchievements(user.uid, 'wordSearch');
                        const achResult = {
                            wordsFound:  found,
                            completed,
                            elapsed,
                            level,
                            points:      score
                        };
                        const profile = await PlatformFirestore.getOrCreateProfile(user.uid, user);
                        newAchievements = PlatformAchievements.checkGameAchievements(
                            'wordSearch', achResult, { ...stats, ...achData }, profile
                        );

                        for (const id of newAchievements) {
                            await PlatformFirestore.unlockAchievement(user.uid, 'wordSearch', id);
                        }
                    }
                } catch (err) {
                    console.warn('[WordSearch] Firebase save error:', err);
                }
            }
        }

        return newAchievements;
    },

    /* ── Results screen ─────────────────────────────────── */
    _renderResults({ found, total, elapsed, score, stars, newRecord, newAchievements }) {
        const starsEl = document.getElementById('ws-stars');
        if (starsEl) {
            Dyn.stars(starsEl, stars, 3, '⭐'); if (stars >= 2) Dyn.big(starsEl);
            const msgs = [this._t('stars1'), this._t('stars1'), this._t('stars2'), this._t('stars3')];
            starsEl.setAttribute('aria-label', msgs[Math.min(stars, 3)]);
        }

        const wordsEl = document.getElementById('ws-final-words');
        if (wordsEl) wordsEl.textContent = `${found} / ${total}`;

        const wordsLbl = document.getElementById('ws-result-words-lbl');
        if (wordsLbl) wordsLbl.textContent = this._t('wordsFoundLabel');

        const timeEl = document.getElementById('ws-final-time');
        if (timeEl) timeEl.textContent = this._formatTime(elapsed);

        const timeLbl = document.getElementById('ws-result-time-lbl');
        if (timeLbl) timeLbl.textContent = this._t('timeTaken');

        const scoreEl = document.getElementById('ws-final-score');
        if (scoreEl) scoreEl.textContent = score.toLocaleString();

        const scoreLbl = document.getElementById('ws-result-score-lbl');
        if (scoreLbl) scoreLbl.textContent = this._t('score');

        const recordEl = document.getElementById('ws-new-record');
        if (recordEl) recordEl.classList.toggle('hidden', !newRecord);

        const titleEl = document.getElementById('ws-result-title');
        if (titleEl) titleEl.textContent = this._t('results');

        // Achievements
        const achEl = document.getElementById('ws-achievements-unlocked');
        if (achEl) {
            if (newAchievements && newAchievements.length > 0) {
                achEl.classList.remove('hidden');
                achEl.innerHTML = newAchievements.map(id => {
                    const def = (typeof PlatformAchievements !== 'undefined')
                        ? PlatformAchievements.getById(id)
                        : null;
                    return def
                        ? `<span class="ws-achievement-badge" style="border-color:${PlatformAchievements.RARITY_COLOR[def.rarity]}">${def.icon} ${def.name}</span>`
                        : `<span class="ws-achievement-badge">${id}</span>`;
                }).join('');
            } else {
                achEl.classList.add('hidden');
            }
        }

        // Buttons
        const retryBtn = document.getElementById('ws-retry-btn');
        if (retryBtn) retryBtn.textContent = this._t('retry');
        const nextBtn  = document.getElementById('ws-next-btn');
        if (nextBtn) {
            const toFree = !!this._free || this._level >= WS_MAX;
            nextBtn.textContent = this._free ? GameLadder.t('freeNext') : (toFree ? '∞ ' + GameLadder.t('free') : this._t('next'));
            nextBtn.disabled = toFree ? false : !this._isOpen(this._level + 1);
        }
        let note = document.getElementById('ws-unlock-note');
        if (!note) {
            note = document.createElement('p'); note.id = 'ws-unlock-note'; note.className = 'gl-note'; note.setAttribute('aria-live', 'polite');
            const btns = document.querySelector('#ws-screen-results .ws-result-btns');
            if (btns) btns.parentNode.insertBefore(note, btns);
        }
        note.hidden = !this._justUnlocked;
        note.textContent = this._justUnlocked ? GameLadder.t('unlocked', { n: this._justUnlocked }) : '';
        const menuBtn  = document.getElementById('ws-menu-btn');
        if (menuBtn)  menuBtn.textContent  = this._t('menu');

        this._showScreen('results');
    },

    /* ── Quit ───────────────────────────────────────────── */
    _quitGame() {
        // Only show confirm if a game is actually running
        const gridExists = !!document.getElementById('ws-grid');
        if (gridExists && this._placed && this._placed.length > 0 && this._found < this._placed.length) {
            this._showQuitConfirm();
        } else {
            this._doQuit();
        }
    },

    _showQuitConfirm() {
        const modal = document.getElementById('ws-quit-modal');
        if (!modal) {
            // Fallback: quit directly
            this._doQuit();
            return;
        }
        // Update texts with i18n
        const titleEl = document.getElementById('ws-quit-title');
        if (titleEl) titleEl.textContent = this._t('quitConfirm');
        const msgEl = document.getElementById('ws-quit-msg');
        if (msgEl) msgEl.textContent = this._t('quitMsg');

        const trigger = document.activeElement;
        modal.classList.remove('hidden');
        // Focus first button
        const cancelBtn = document.getElementById('ws-quit-cancel');
        const okBtn = document.getElementById('ws-quit-ok');
        if (cancelBtn) {
            cancelBtn.textContent = this._t('cancel');
            setTimeout(() => cancelBtn.focus(), 0);
        }
        if (okBtn) okBtn.textContent = this._t('quit');

        // Focus trap
        const trapFn = e => {
            if (e.key !== 'Tab') return;
            const focusable = [cancelBtn, okBtn].filter(Boolean);
            if (!focusable.length) return;
            const first = focusable[0], last = focusable[focusable.length - 1];
            if (e.shiftKey) { if (document.activeElement === first) { e.preventDefault(); last.focus(); } }
            else            { if (document.activeElement === last)  { e.preventDefault(); first.focus(); } }
        };
        modal.addEventListener('keydown', trapFn);

        const close = () => {
            modal.classList.add('hidden');
            modal.removeEventListener('keydown', trapFn);
            if (trigger) trigger.focus();
        };

        cancelBtn?.addEventListener('click', close, { once: true });
        okBtn?.addEventListener('click', () => { close(); this._doQuit(); }, { once: true });
        modal.addEventListener('keydown', e => { if (e.key === 'Escape') close(); }, { once: true });
    },

    _doQuit() {
        clearInterval(this._timerInterval);
        if (this._popupTimeout) clearTimeout(this._popupTimeout);
        document.getElementById('ws-popup-overlay')?.remove();
        this._showScreen('home');
        this._updateHomeTexts();
    }
};

/* ── DOM initialization ───────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
    // Quit button
    document.getElementById('ws-quit-btn')?.addEventListener('click', () => {
        WordSearchGame._quitGame();
    });

    // Pointer up on document (end drag)
    document.addEventListener('pointerup', () => {
        WordSearchGame._onCellUp();
    });

    // Results buttons
    document.getElementById('ws-retry-btn')?.addEventListener('click', () => {
        WordSearchGame.startGame(WordSearchGame._free);
    });
    document.getElementById('ws-next-btn')?.addEventListener('click', () => {
        if (WordSearchGame._free) { WordSearchGame.startGame(WordSearchGame._free); return; }
        if (WordSearchGame._level >= WS_MAX) { WordSearchGame._startFree(); return; }
        if (WordSearchGame._isOpen(WordSearchGame._level + 1)) {
            WordSearchGame._selectLevel(WordSearchGame._level + 1);
        }
        WordSearchGame.startGame();
    });
    document.getElementById('ws-menu-btn')?.addEventListener('click', () => {
        WordSearchGame._showScreen('home');
        WordSearchGame._updateHomeTexts();
    });
});
