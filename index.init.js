document.addEventListener('DOMContentLoaded', () => {
    PlatformHeader.init({ gameName: '', gameIcon: '', rootPath: '' });

    const IKURRINA = '<svg viewBox="0 0 90 60" role="img" aria-label="Ikurriña"><rect width="90" height="60" fill="#CC0000"/><line x1="0" y1="0" x2="90" y2="60" stroke="#007840" stroke-width="20"/><line x1="90" y1="0" x2="0" y2="60" stroke="#007840" stroke-width="20"/><rect x="38" y="0" width="14" height="60" fill="white"/><rect x="0" y="23" width="90" height="14" fill="white"/></svg>';
    const UNION_JACK = '<svg viewBox="0 0 60 40" role="img" aria-label="Union Jack"><rect width="60" height="40" fill="#012169"/><line x1="0" y1="0" x2="60" y2="40" stroke="white" stroke-width="10"/><line x1="60" y1="0" x2="0" y2="40" stroke="white" stroke-width="10"/><rect x="25" y="0" width="10" height="40" fill="white"/><rect x="0" y="15" width="60" height="10" fill="white"/><rect x="27" y="0" width="6" height="40" fill="#C8102E"/><rect x="0" y="17" width="60" height="6" fill="#C8102E"/></svg>';

    // ── Game catalogue (single source of truth for the home page) ───────────────
    // aud: kids (6-9), teens (10-16), adults (seniors and adults)
    const GAMES = [
        { id: 'periodic',    href: 'tablaPeriodica-EFC/', cat: 'science', aud: 'kids teens adults', age: '6+', lab: true },
        { id: 'repaso',      href: 'repaso-EFC/index.html',         cat: 'lang',    aud: 'kids teens adults', age: '6+',    icon: '🧠', title: 'Repaso Diario' },
        { id: 'calcpath',    href: 'calcPath-EFC/index.html',       cat: 'calc',    aud: 'kids teens',        age: '5-9',   icon: '🧮', title: 'Camino del Cálculo' },
        { id: 'clock',       href: 'clock-EFC/index.html',          cat: 'calc',    aud: 'kids',              age: '5-9',   icon: '🕒', title: 'Aprende la Hora' },
        { id: 'monedas',     href: 'monedas-EFC/index.html',        cat: 'calc',    aud: 'kids teens',        age: '7+',    icon: '🪙', title: 'Monedas y compras' },
        { fresh: true, id: 'giraencaja',  href: 'giraEncaja-EFC/index.html',     cat: 'space',    aud: 'kids teens adults', age: '5+',    icon: '🧊', title: 'Gira y encaja' },
        { fresh: true, id: 'calculomental', href: 'calculoMental-EFC/index.html', cat: 'calc',  aud: 'kids teens adults', age: '5+',    icon: '🧠', title: 'Cálculo mental' },
        { id: 'reading',    href: 'readingCoach-EFC/index.html', cat: 'lang',    aud: 'kids teens adults', age: '5+',    icon: '📖', title: 'Lectura Guiada' },
        { id: 'fractions',   href: 'fractions-EFC/index.html',      cat: 'calc',    aud: 'kids teens',        age: '7-11',  icon: '🍕', title: 'Fracciones con Pizza' },
        { id: 'memory',      href: 'memory-EFC/index.html',         cat: 'arcade',  aud: 'kids adults',       age: '4+',    icon: '🃏', title: 'Memoria de Parejas' },
        { id: 'mathmaster',  href: 'mathMaster-EFC/index.html',     cat: 'calc',    aud: 'kids teens adults', age: '6-14',  icon: '🧮', title: 'MathMaster' },
        { id: 'tablemaster', href: 'tableMaster-EFC/index.html',    cat: 'calc',    aud: 'kids teens adults', age: '7-14',  icon: '✖️', title: 'TableMaster' },
        { id: 'wordsearch',  href: 'wordSearch-EFC/index.html',     cat: 'lang',    aud: 'kids teens adults', age: '8-14',  icon: '🔍', title: 'WordSearch' },
        { id: 'crossword',   href: 'crossword-EFC/index.html',      cat: 'lang',    aud: 'teens adults',      age: '9-16',  icon: '✏️', title: 'Crucigrama' },
        { id: 'typemaster',  href: 'typingMaster-EFC/index.html',   cat: 'lang',    aud: 'kids teens adults', age: '8-16',  icon: '⌨️', title: 'TypeMaster' },
        { id: 'euskera',     href: 'euskera-EFC/index.html',        cat: 'lang',    aud: 'kids teens adults', age: '7-16',  icon: IKURRINA, title: 'Nor-Nori-Nork' },
        { id: 'vocab',       href: 'vocabMaster-EFC/index.html',    cat: 'lang',    aud: 'kids teens adults', age: '6+',    icon: '💬', title: 'VocabMaster' },
        { id: 'english',     href: 'englishVerbs-EFC/index.html',   cat: 'lang',    aud: 'teens adults',      age: '8-16',  icon: UNION_JACK, title: 'Irregular Verbs' },
        { id: 'mapas',       href: 'mapas-EFC/index.html',          cat: 'geo',     aud: 'kids teens adults', age: '6+',    icon: '🧭', title: 'Mapas y Geografía' },
        { fresh: true, id: 'snake',       href: 'snake-EHS/index.html',          cat: 'arcade',  aud: 'kids teens adults', age: '6+',    icon: '🐍', title: 'Snake' },
        { id: 'ortografia',  href: 'ortografia-EFC/index.html',     cat: 'lang',    aud: 'kids teens adults', age: '8+',    icon: '✍️', title: 'Ortografía' },
        { id: 'dictado',     href: 'dictado-EFC/index.html',        cat: 'lang',    aud: 'kids teens adults', age: '8+',    icon: '🎧', title: 'Dictado' },
        { id: 'ordenafrase', href: 'ordenaFrase-EFC/index.html',    cat: 'lang',    aud: 'kids teens adults', age: '7+',    icon: '🧩', title: 'Ordena la frase' },
        { id: 'ahorcado',    href: 'ahorcado-EFC/index.html',       cat: 'lang',    aud: 'kids teens adults', age: '6+',    icon: '🔤', title: 'Ahorcado' },
        { fresh: true, id: 'robot',       href: 'robot-EFC/index.html',          cat: 'logic',    aud: 'kids teens',        age: '5-10',  icon: '🤖', title: 'Programa al robot' },
        { id: 'sudokukids',  href: 'sudokuKids-EFC/index.html',     cat: 'logic',    aud: 'kids teens',        age: '6-12',  icon: '🔢', title: 'Sudoku Infantil' },
        { id: 'nonogram',    href: 'nonogram-EFC/index.html',       cat: 'logic',    aud: 'kids teens adults', age: '6+',    icon: '🕵️', title: 'Pixel Detective' },
        { fresh: true, id: 'arkanoid',    href: 'arkanoid-CSM/index.html',       cat: 'arcade',  aud: 'kids teens adults', age: '6+',    icon: '🧱', title: 'Arkanoid' },
    ];

    const T = {
        'es-ES': {
            hello: '¡Hola! ¿A qué jugamos?', helloNick: n => `¡Hola, ${n}!`, sub: 'Juegos educativos gratuitos para pequeños y mayores.',
            guest: 'Jugando como invitado', guestSub: 'Tu progreso se guarda solo en este dispositivo.', enter: 'Entrar',
            level: 'Nivel', xp: 'XP', aud: 'Para quién', cat: 'Tema', all: 'Todos',
            kids: 'Peques (6-9)', teens: 'Jóvenes (10-16)', adults: 'Mayores y adultos',
            calc: 'Cálculo y números', logic: 'Lógica y programación', space: 'Visión espacial', fresh: 'Nuevo', lang: 'Lengua e idiomas', science: 'Ciencia', geo: 'Geografía', arcade: 'Reflejos',
            age: a => (a.endsWith('+') ? `${a.replace('+', '')}+ años` : `${a} años`),
            none: 'No hay juegos con ese filtro. Prueba con otro.', privacy: 'Privacidad y mis datos', play: 'Jugar', cont: 'Seguir jugando a',
            search: 'Buscar un juego...', fav: '⭐ Favoritos', favAdd: 'Añadir a favoritos', favDel: 'Quitar de favoritos',
            daily: 'Reto de hoy', dailyGo: 'Aceptar el reto', dailyDone: '¡Reto cumplido! Vuelve mañana.', streak: n => n === 1 ? '1 día seguido' : n + ' días seguidos',
            streak0: 'Juega hoy y empieza tu racha', favNone: 'Aún no tienes favoritos. Toca la estrella de un juego.', count: n => n + ' juegos',
            lab: 'Novedad', labTitle: 'Tabla periódica', labDesc: 'Descubre los 118 elementos, sus secretos y moléculas. Con fichas y un minijuego (castellano y euskera).',
            labTable: '🧪 La tabla', labQuiz: '🎮 Minijuego', labSecrets: '🤫 Secretos', labLearn: '🔍 Aprende',
            d: {
                calcpath: 'Aprende a sumar y restar poco a poco, lección a lección, como en un juego.',
                repaso: 'Repasa cada día lo que quieres memorizar: tablas, verbos, capitales, elementos y más. La app te lo vuelve a preguntar justo antes de olvidarlo.',
                clock: 'Aprende a leer el reloj, de las horas en punto a los cinco minutos.',
                monedas: 'Cuenta monedas y billetes, paga justo, suma precios y da la vuelta en euros.',
                giraencaja: 'Entrena la visión espacial paso a paso: gira figuras, vistas, cubos, plegados y redes. Se adapta a tu nivel.',
                calculomental: 'Calcula de cabeza con trucos de tu curso: amigos del 10, dobles, cartas de cifras, problemas y más. Si fallas, ves la idea dibujada.',
                reading: 'Lee en voz alta con karaoke, mide tu velocidad y aprende a respirar en comas y puntos. Textos para cada edad.',
                fractions: 'Reparte pizzas y aprende fracciones: comparar, equivalentes y sumar.',
                memory: 'Encuentra las parejas. Entrena la memoria con animales, números y letras.',
                mathmaster: 'Sumas, restas, multiplicaciones y divisiones. 10 niveles.',
                tablemaster: 'Multiplica y divide paso a paso, con repaso de tus errores.',
                wordsearch: 'Encuentra palabras ocultas y aprende definiciones y sinónimos.',
                crossword: 'Crucigramas de geografía, ciencia e historia. 10 niveles.',
                typemaster: 'Aprende mecanografía y mide tu velocidad.',
                euskera: 'Los auxiliares del euskera con teoría visual y vocabulario.',
                vocab: 'Aprende vocabulario de inglés con audio y repaso espaciado.',
                english: '70+ verbos irregulares con audio, por grupos y niveles.',
                mapas: 'Atlas interactivo: países, banderas, capitales, comunidades y provincias, ríos y montañas del mundo, de España y de Euskadi. Toca, explora, aprende datos curiosos y repasa con contrarreloj. Tu mapa se llena de verde al aprender.',
                snake: 'La serpiente de siempre, con niveles, rocas y poderes. Come la manzana con la respuesta correcta o forma palabras.',
                ortografia: 'Practica sin fin tildes, b/v, g/j, h y más. Primero la regla.',
                dictado: 'Escucha, escribe y mira tus errores palabra por palabra.',
                ordenafrase: 'Pon las palabras en orden para formar frases en español, inglés y euskera.',
                ahorcado: 'Adivina palabras en español, inglés y euskera letra a letra, sin fin.',
                robot: 'Programa al robot con bloques: bucles y mientras. Predice, arregla, completa y crea tus propios laberintos.',
                sudokukids: 'Sudoku con cuadrícula pequeña para entrenar la lógica sin prisa.',
                nonogram: 'Descubre el dibujo oculto con las pistas de cada fila y columna.',
                arkanoid: 'Rompe ladrillos con 15 niveles y poderes. Modos de múltiplos y de cuentas: golpea solo los ladrillos correctos.'
            }
        },
        'en-US': {
            hello: 'Hi! What shall we play?', helloNick: n => `Hi, ${n}!`, sub: 'Free educational games for little ones and grown-ups.',
            guest: 'Playing as a guest', guestSub: 'Your progress is only saved on this device.', enter: 'Sign in',
            level: 'Level', xp: 'XP', aud: 'For whom', cat: 'Topic', all: 'All',
            kids: 'Little ones (6-9)', teens: 'Teens (10-16)', adults: 'Seniors and adults',
            calc: 'Maths and numbers', logic: 'Logic and coding', space: 'Spatial skills', fresh: 'New', lang: 'Language', science: 'Science', geo: 'Geography', arcade: 'Reflexes',
            age: a => (a.endsWith('+') ? `ages ${a}` : `ages ${a}`),
            none: 'No games match this filter. Try another one.', privacy: 'Privacy and my data', play: 'Play', cont: 'Keep playing',
            search: 'Search a game...', fav: '⭐ Favourites', favAdd: 'Add to favourites', favDel: 'Remove from favourites',
            daily: 'Today\'s challenge', dailyGo: 'Take the challenge', dailyDone: 'Challenge done! Come back tomorrow.', streak: n => n === 1 ? '1 day in a row' : n + ' days in a row',
            streak0: 'Play today and start your streak', favNone: 'No favourites yet. Tap the star on a game.', count: n => n + ' games',
            lab: 'New', labTitle: 'Periodic table', labDesc: 'Discover the 118 elements, their secrets and molecules. With cards and a mini-game (Spanish and Basque).',
            labTable: '🧪 The table', labQuiz: '🎮 Mini-game', labSecrets: '🤫 Secrets', labLearn: '🔍 Learn',
            d: {
                calcpath: 'Learn to add and subtract step by step, lesson by lesson, like a game.',
                repaso: 'Review a little every day what you want to memorise: tables, verbs, capitals, elements and more. The app asks again just before you forget.',
                clock: 'Learn to read the clock, from full hours to five minutes.',
                monedas: 'Count coins and notes, pay the exact price, add prices and give change in euros.',
                giraencaja: 'Train spatial vision step by step: turning figures, views, cubes, folding and nets. It adapts to your level.',
                calculomental: 'Calculate in your head with tricks for your school year: friends of 10, doubles, digit cards, problems and more. If you miss, you see the idea drawn.',
                reading: 'Read aloud with karaoke, measure your speed and learn to pause at commas and full stops. Texts for every age.',
                fractions: 'Share pizzas and learn fractions: compare, equivalents and adding.',
                memory: 'Find the pairs. Train your memory with animals, numbers and letters.',
                mathmaster: 'Addition, subtraction, multiplication and division. 10 levels.',
                tablemaster: 'Multiply and divide step by step, with a review of your mistakes.',
                wordsearch: 'Find hidden words and learn definitions and synonyms.',
                crossword: 'Crosswords on geography, science and history. 10 levels.',
                typemaster: 'Learn touch typing and measure your speed.',
                euskera: 'Basque auxiliary verbs with visual theory and vocabulary.',
                vocab: 'Learn English vocabulary with audio and spaced repetition.',
                english: '70+ irregular verbs with audio, by groups and levels.',
                mapas: 'Interactive atlas: countries, flags, capitals, regions and provinces, rivers and mountains of the world, Spain and Euskadi. Tap, explore, learn fun facts and race the clock. Your map turns green as you learn.',
                snake: 'The classic snake, with levels, rocks and power-ups. Eat the apple with the right answer or spell words.',
                ortografia: 'Endless practice of accents, b/v, g/j, h and more. The rule first.',
                dictado: 'Listen, type and see your mistakes word by word.',
                ordenafrase: 'Put the words in order to make sentences in Spanish, English and Basque.',
                ahorcado: 'Guess words in Spanish, English and Basque letter by letter, endlessly.',
                robot: 'Program the robot with blocks: loops and while. Predict, fix, complete and build your own mazes.',
                sudokukids: 'Sudoku with a small grid to train logic without any rush.',
                nonogram: 'Reveal the hidden picture using the clues for each row and column.',
                arkanoid: 'Break bricks across 15 levels with power-ups. Multiples and sums modes: hit only the right bricks.'
            }
        },
        'eu-ES': {
            hello: 'Kaixo! Zertan jolastuko dugu?', helloNick: n => `Kaixo, ${n}!`, sub: 'Joko hezigarri doakoak txikientzat eta nagusientzat.',
            guest: 'Gonbidatu gisa jokatzen', guestSub: 'Zure aurrerapena gailu honetan bakarrik gordetzen da.', enter: 'Sartu',
            level: 'Maila', xp: 'XP', aud: 'Norentzat', cat: 'Gaia', all: 'Guztiak',
            kids: 'Txikiak (6-9)', teens: 'Gazteak (10-16)', adults: 'Nagusiak eta helduak',
            calc: 'Kalkulua eta zenbakiak', logic: 'Logika eta programazioa', space: 'Espazio-ikusmena', fresh: 'Berria', lang: 'Hizkuntzak', science: 'Zientzia', geo: 'Geografia', arcade: 'Erreflexuak',
            age: a => `${a} urte`,
            none: 'Ez dago iragazki horrekin bat datorren jokorik. Probatu beste bat.', privacy: 'Pribatutasuna eta nire datuak', play: 'Jokatu', cont: 'Jarraitu jolasten:',
            search: 'Bilatu joko bat...', fav: '⭐ Gogokoenak', favAdd: 'Gehitu gogokoetara', favDel: 'Kendu gogokoetatik',
            daily: 'Gaurko erronka', dailyGo: 'Onartu erronka', dailyDone: 'Erronka beteta! Itzuli bihar.', streak: n => n + ' egun segidan',
            streak0: 'Jokatu gaur eta hasi zure bolada', favNone: 'Oraindik ez duzu gogokorik. Ukitu jokoaren izarra.', count: n => n + ' joko',
            lab: 'Berria', labTitle: 'Taula periodikoa', labDesc: 'Ezagutu 118 elementuak, haien sekretuak eta molekulak. Fitxekin eta joko batekin.',
            labTable: '🧪 Taula', labQuiz: '🎮 Jokoa', labSecrets: '🤫 Sekretuak', labLearn: '🔍 Ikasi',
            d: {
                calcpath: 'Ikasi batzen eta kentzen pixkanaka, ikasgaiz ikasgai, jolas bat bezala.',
                repaso: 'Errepasatu egunero buruz ikasi nahi duzuna: taulak, aditzak, hiriburuak, elementuak eta gehiago. Ahaztu aurretik berriro galdetuko dizu.',
                clock: 'Ikasi erlojua irakurtzen, ordu zehatzetatik bost minutura.',
                monedas: 'Kontatu txanponak eta billeteak, ordaindu zehatz, batu prezioak eta eman buelta eurotan.',
                giraencaja: 'Entrenatu espazio-ikusmena pausoz pauso: irudiak biratu, ikuspegiak, kuboak, tolesturak eta sareak. Zure mailara egokitzen da.',
                calculomental: 'Kalkulatu buruz zure ikasturteko trikimailuekin: 10aren lagunak, bikoitzak, zifra-kartak, problemak eta gehiago. Huts egitean, ideia marraztuta ikusiko duzu.',
                reading: 'Irakurri ozen karaokearekin, neurtu zure abiadura eta ikasi koma eta puntuetan pausatzen. Adin guztietarako testuak.',
                fractions: 'Banatu pizzak eta ikasi zatikiak: konparatu, baliokideak eta batu.',
                memory: 'Aurkitu bikoteak. Entrenatu memoria animaliekin, zenbakiekin eta letrekin.',
                mathmaster: 'Batuketak, kenketak, biderketak eta zatiketak. 10 maila.',
                tablemaster: 'Biderkatu eta zatitu pausoz pauso, akatsak errepasatuz.',
                wordsearch: 'Aurkitu ezkutuko hitzak eta ikasi definizioak eta sinonimoak.',
                crossword: 'Geografia, zientzia eta historiako hitz gurutzatuak. 10 maila.',
                typemaster: 'Ikasi mekanografia eta neurtu zure abiadura.',
                euskera: 'Euskal aditz laguntzaileak teoria bisualarekin eta hiztegiarekin.',
                vocab: 'Ikasi ingeleseko hiztegia audioarekin eta tarteko errepasoarekin.',
                english: '70+ aditz irregular audioarekin, taldeka eta mailaka.',
                mapas: 'Atlas interaktiboa: herrialdeak, banderak, hiriburuak, erkidegoak eta probintziak, munduko, Espainiako eta Euskadiko ibaiak eta mendiak. Ukitu, esploratu, ikasi datu bitxiak eta jokatu denboraren aurka.',
                snake: 'Suge klasikoa, mailekin, harriekin eta botereekin. Jan erantzun zuzeneko sagarra edo osatu hitzak.',
                ortografia: 'Amaigabeko praktika: azentuak, b/v, g/j, h eta gehiago.',
                dictado: 'Entzun, idatzi eta ikusi akatsak hitzez hitz.',
                ordenafrase: 'Jarri hitzak ordenan esaldiak egiteko gaztelaniaz, ingelesez eta euskaraz.',
                ahorcado: 'Asmatu hitzak gazteleraz, ingelesez eta euskaraz letraz letra, amaigabe.',
                robot: 'Programatu robota blokeekin: begiztak eta bitartean. Asmatu, konpondu, osatu eta sortu zure labirintoak.',
                sudokukids: 'Sudoku koadro txikiekin, logika lasai entrenatzeko.',
                nonogram: 'Aurkitu ezkutuko irudia lerro eta zutabe bakoitzaren aztarnekin.',
                arkanoid: 'Hautsi adreiluak 15 mailatan eta botereekin. Multiploen eta batuketen moduak: jo adreilu zuzenak bakarrik.'
            }
        }
    };
    const tr = () => T[PlatformI18n.currentLanguage] || T['es-ES'];

    const store = {
        get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
        set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }
    };
    const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    const dayNum = k => Math.round(Date.parse(k + 'T00:00:00Z') / 864e5);
    const jget = (k, d) => { try { return JSON.parse(store.get(k)) ?? d; } catch (e) { return d; } };
    const favs = new Set(jget('games_hub_favs', []));
    const getStreak = () => { const s = jget('games_hub_streak', { last: '', n: 0 }); const gap = s.last ? dayNum(today()) - dayNum(s.last) : 99; return gap <= 1 ? s : { last: s.last, n: 0 }; };
    function markPlayed(id) {
        const s = getStreak(), t0 = today();
        if (s.last !== t0) store.set('games_hub_streak', JSON.stringify({ last: t0, n: s.n + 1 }));
        if (id === dailyGame().id) store.set('games_hub_daily_done', t0);
    }
    // Profile mode (platform/profiles.js): 'child' sees kids games only, 'adult' starts on adult games plus a "Para ti" row.
    const PP = window.PlatformProfiles;
    const fitsMode = g => { const a = PP ? PP.audienceFor(PP.modeOf(state.profile)) : 'all'; return a === 'all' || g.aud.split(' ').includes(a); };
    const pool = () => GAMES.filter(g => !g.lab && fitsMode(g));
    const dailyGame = () => pool()[dayNum(today()) % pool().length];
    const state = { q: '', aud: store.get('games_hub_f_aud') || 'all', cat: (c => ['fav','calc','logic','space','lang','science','geo','arcade'].includes(c) ? c : 'all')(store.get('games_hub_f_cat')), profile: null, mode: 'guest' };
    const sess = { get: k => { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) {} } };
    const esc = Dom.esc;
    const $ = id => document.getElementById(id);

    // ── Render ──────────────────────────────────────────────────────────────
    function renderChips() {
        const t = tr();
        const chips = (group, keys) => keys.map(k =>
            `<button type="button" class="chip" data-g="${group}" data-v="${k}" aria-pressed="${state[group] === k}">${esc(k === 'all' ? t.all : t[k])}</button>`).join('');
        $('f-aud').setAttribute('aria-label', t.aud);
        $('f-cat').setAttribute('aria-label', t.cat);
        $('f-aud').innerHTML = chips('aud', ['all', 'kids', 'teens', 'adults']);
        $('f-cat').innerHTML = chips('cat', ['all', 'fav', 'calc', 'logic', 'space', 'lang', 'science', 'geo', 'arcade']);
    }

    function renderGrid() {
        const t = tr();
        const lang = PlatformI18n.currentLanguage.startsWith('eu') ? 'eu' : 'es';
        const q = state.q.trim().toLowerCase();
        const list = GAMES.filter(g => (state.cat === 'all' || (state.cat === 'fav' ? favs.has(g.id) : g.cat === state.cat)) &&
                                       (!q || (g.lab ? t.labTitle : g.title + ' ' + (t.d[g.id] || '')).toLowerCase().includes(q)) &&
                                       (state.aud === 'all' || g.aud.split(' ').includes(state.aud)));
        list.sort((a, b) => (b.fresh ? 1 : 0) - (a.fresh ? 1 : 0));
        $('hub-grid').innerHTML = list.map(g => {
            if (g.lab) {
                const base = `tablaPeriodica-EFC/${lang}/`;
                const cells = [['H', '#ffb3b3'], ['He', '#c5cae9'], ['Li', '#ffb3b3'], ['C', '#e1bee7'], ['N', '#bbdefb'],
                               ['O', '#bbdefb'], ['Fe', '#fff59d'], ['Cu', '#fff59d'], ['Ag', '#fff59d'], ['Au', '#fff59d']];
                return `<article class="tile lab c-${g.cat}" aria-labelledby="t-lab">
                    <div class="lab-top">
                        <div class="lab-cells" aria-hidden="true">${cells.map(([s, c]) => `<b style="background:${c}">${s}</b>`).join('')}</div>
                        <div>
                            <div class="lab-new">${esc(t.lab)} · 🧪</div>
                            <h2 class="tile-title" id="t-lab">${esc(t.labTitle)}</h2>
                            <p class="tile-desc">${esc(t.labDesc)}</p>
                        </div>
                    </div>
                    <div class="lab-actions">
                        <a class="hub-btn" href="${base}tabla.html">${esc(t.labTable)}</a>
                        <a class="hub-btn" href="${base}quiz.html">${esc(t.labQuiz)}</a>
                        <a class="hub-btn" href="${base}secretos.html">${esc(t.labSecrets)}</a>
                        <a class="hub-btn" href="${base}aprende.html">${esc(t.labLearn)}</a>
                    </div>
                </article>`;
            }
            const isFav = favs.has(g.id);
            return `<div class="tile-wrap"><button type="button" class="fav" data-fav="${g.id}" aria-pressed="${isFav}" aria-label="${esc(isFav ? t.favDel : t.favAdd)}: ${esc(g.title)}">${isFav ? '★' : '☆'}</button><a class="tile c-${g.cat}" data-id="${g.id}" href="${g.href}">
                <div class="tile-icon" aria-hidden="true">${g.icon}</div>
                <h2 class="tile-title">${esc(g.title)}</h2>
                <p class="tile-desc">${esc(t.d[g.id])}</p>
                <div class="tile-meta">${g.fresh ? `<span class="tag tag-new">${esc(t.fresh)}</span>` : ''}<span class="tag">${esc(t[g.cat])}</span><span class="tag">${esc(t.age(g.age))}</span></div>
            </a></div>`;
        }).join('');
        $('hub-none').hidden = list.length > 0;
        $('hub-none').textContent = state.cat === 'fav' && !q ? t.favNone : t.none;
    }

    function renderMe() {
        const t = tr();
        const p = state.profile;
        $('hub-title').textContent = p && p.username ? t.helloNick(p.username) : t.hello;
        $('hub-sub').textContent = t.sub;
        $('hub-privacy').textContent = t.privacy;
        if (p && p.username) {
            const xp = Number(p.xp) || 0;
            const level = PlatformFirestore.levelFromXP(xp);
            const th = PlatformFirestore.XP_THRESHOLDS || [];
            const cur = th[level] ?? 0, next = th[level + 1];
            const pct = next ? Math.max(0, Math.min(100, Math.round(((xp - cur) / (next - cur)) * 100))) : 100;
            $('hub-me').innerHTML = `<div class="hub-me-avatar" aria-hidden="true">${esc(p.avatar || '🙂')}</div>
                <div class="hub-me-info"><div class="hub-me-name">${esc(p.username)}</div>
                <div class="hub-me-meta">${esc(t.level)} ${level} · ${xp} ${esc(t.xp)} · ⭐ ${(Number(p.totalPoints) || 0).toLocaleString()}</div>
                <div class="hub-xp" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div></div>`;
        } else {
            $('hub-me').innerHTML = `<div class="hub-me-avatar" aria-hidden="true">👋</div>
                <div class="hub-me-info"><div class="hub-me-name">${esc(t.guest)}</div><div class="hub-me-meta">${esc(t.guestSub)}</div></div>
                <a class="hub-btn" href="entrar.html">${esc(t.enter)}</a>`;
        }
    }

    function renderToday() {
        const t = tr(), g = dailyGame(), st = getStreak();
        const done = store.get('games_hub_daily_done') === today();
        const playedToday = st.last === today();
        $('hub-today').innerHTML = `<a class="today-card c-${g.cat}${done ? ' done' : ''}" href="${g.href}" data-id="${g.id}">
            <span class="today-ico" aria-hidden="true">${g.icon}</span>
            <span class="today-txt"><span class="today-kicker">🎯 ${esc(t.daily)}</span><strong>${esc(g.title)}</strong>
            <span>${esc(done ? t.dailyDone : t.d[g.id])}</span></span>
            <span class="today-go">${done ? '✓' : esc(t.dailyGo) + ' ›'}</span></a>
            <div class="streak${st.n && playedToday ? ' on' : ''}" title="${esc(t.streak0)}"><span class="streak-fire" aria-hidden="true">🔥</span>
            ${st.n ? `<span class="streak-n">${st.n}</span>` : ""}<span>${esc(st.n ? t.streak(st.n) : t.streak0)}</span></div>`;
    }

    function renderContinue() {
        const g = GAMES.find(x => x.id === store.get('games_hub_last'));
        const a = $('hub-continue');
        if (!g || !g.href || !fitsMode(g)) { a.hidden = true; return; }
        a.hidden = false; a.href = g.href;
        a.className = 'hub-btn hub-continue c-' + g.cat;
        a.textContent = '▶ ' + tr().cont + ' ' + g.title;
    }
    $('hub-grid').addEventListener('click', e => {
        const tl = e.target.closest('.tile[data-id]');
        if (tl) { store.set('games_hub_last', tl.dataset.id); markPlayed(tl.dataset.id); }
        const fb = e.target.closest('.fav');
        if (fb) {
            const id = fb.dataset.fav;
            favs.has(id) ? favs.delete(id) : favs.add(id);
            store.set('games_hub_favs', JSON.stringify([...favs]));
            renderGrid();
            const again = document.querySelector('.fav[data-fav="' + id + '"]'); if (again) again.focus();
        }
    });
    $('hub-today').addEventListener('click', e => { const a = e.target.closest('[data-id]'); if (a) { store.set('games_hub_last', a.dataset.id); markPlayed(a.dataset.id); } });
    $('hub-q').addEventListener('input', e => { state.q = e.target.value; renderGrid(); renderForYou(); renderLikes(); });

    function renderForYou() {
        const sec = $('hub-foryou');
        const show = state.mode === 'adult' && !state.q.trim() && !!PP;
        sec.hidden = !show;
        if (!show) return;
        $('hub-foryou-h').textContent = '⭐ ' + PlatformI18n.t('pickForYou');
        $('hub-foryou-row').innerHTML = PP.forYou(GAMES).map(g =>
            `<a class="foryou-card c-${g.cat}" href="${esc(g.href)}" data-id="${esc(g.id)}"><span class="foryou-ico" aria-hidden="true">${g.icon}</span><span>${esc(g.title)}</span></a>`).join('');
    }
    // "Segun tus gustos": child profile only. Games chosen from the child's interests with the table PlatformInterests.GAME_MAP.
    function renderLikes() {
        const PI = window.PlatformInterests, sec = $('hub-likes');
        const show = state.mode === 'child' && !state.q.trim() && !!PI;
        sec.hidden = !show;
        if (!show) return;
        const prof = state.profile || {}, L = PI.lang();
        let ints = PI.sanitize(prof.interests);
        if (!ints.length) ints = PI.loadLocal(PI.localKey(prof.uid, prof.pid));
        $('hub-likes-h').textContent = '🎯 ' + PI.t('row', L);
        const link = (id, text) => '<a class="foryou-card" id="' + id + '" href="readingCoach-EFC/index.html#gustos"><span class="foryou-ico" aria-hidden="true">🎨</span><span>' + esc(text) + '</span></a>';
        if (!ints.length) { $('hub-likes-row').innerHTML = link('hub-likes-ask', PI.t('ask', L)); return; }
        $('hub-likes-row').innerHTML = PI.gamesFor(ints, GAMES, 6, fitsMode).map(r =>
            '<a class="foryou-card c-' + esc(r.game.cat) + '" href="' + esc(r.game.href) + '" data-id="' + esc(r.game.id) + '" title="' + esc(PI.t('why', L) + ': ' + r.via.map(v => PI.label(v, L)).join(', ')) + '">' +
            '<span class="foryou-ico" aria-hidden="true">' + r.game.icon + '</span><span>' + esc(r.game.title) + '</span>' +
            '<span class="foryou-via" aria-hidden="true">' + r.via.map(v => PI.emoji(v)).join('') + '</span></a>').join('') + link('hub-likes-change', PI.t('change', L));
    }
    $('hub-likes-row').addEventListener('click', e => { const a = e.target.closest('[data-id]'); if (a) { store.set('games_hub_last', a.dataset.id); markPlayed(a.dataset.id); } });
    $('hub-foryou-row').addEventListener('click', e => { const a = e.target.closest('[data-id]'); if (a) { store.set('games_hub_last', a.dataset.id); markPlayed(a.dataset.id); } });
    function applyMode() {
        state.mode = PP ? PP.modeOf(state.profile) : 'guest';
        if (state.mode === 'child') state.aud = 'kids';
        else if (state.mode === 'adult' && !sess.get('games_hub_aud_touched')) state.aud = 'adults';
        else state.aud = store.get('games_hub_f_aud') || 'all';
        $('f-aud').style.display = state.mode === 'child' ? 'none' : '';
        renderChips(); renderGrid(); renderToday(); renderContinue(); renderForYou(); renderLikes();
    }

    function renderAll() { renderMe(); renderToday(); renderLikes(); renderForYou(); renderChips(); $('hub-q').placeholder = tr().search; $('hub-q').setAttribute('aria-label', tr().search); renderGrid(); renderContinue(); }

    document.querySelector('.hub-filters').addEventListener('click', e => {
        const b = e.target.closest('.chip');
        if (!b) return;
        state[b.dataset.g] = b.dataset.v;
        store.set('games_hub_f_' + b.dataset.g, b.dataset.v);
        if (b.dataset.g === 'aud') sess.set('games_hub_aud_touched', '1');
        renderChips();
        renderGrid();
    });
    document.addEventListener('platformLanguageChanged', renderAll);
    document.addEventListener('platformProfileReady', e => { state.profile = e.detail; renderMe(); applyMode(); });

    renderAll();
    // The hub stays hidden until the first render is done, so filling title, "today" and profile never moves the filters
    // (CLS regression of the external init script, 2026-12-23). styles.css shows it anyway after 3 s if this never runs.
    const hub = document.getElementById('main-content'); if (hub) hub.dataset.ready = '1';
});
