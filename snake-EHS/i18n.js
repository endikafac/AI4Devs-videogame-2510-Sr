/**
 * Snake: interface strings in es, en and eu (gl, ca and fr fall back to Spanish). The Basque texts were written without a native
 * reviewer and need a fluent reader to check them (docs/review-pending-snake.md). Placeholders: {n} {m} {q} {a} {s} {l} {c} {w} {r} {t}.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.SnakeI18n = factory();
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const UI = {
        es: {
            title: 'Snake', pageTitle: 'Snake | Games Hub', metaDesc: 'Snake: come manzanas, resuelve cuentas o forma palabras. Tres modos, niveles, power-ups y sin fin.',
            modeLabel: 'Modo', modeClassic: 'Clásico', modeCalc: 'Cálculo', modeWords: 'Palabras',
            variantLabel: 'Tipo de partida', varLevels: 'Niveles', varEndless: 'Sin fin', varTimed: '60 segundos',
            settings: 'Ajustes', walls: 'Paredes', wallsOn: 'Con paredes (chocas)', wallsOff: 'Sin paredes (das la vuelta)',
            bandLabel: 'Edad de las cuentas', bandNames: '5-6 años,7-8 años,9-10 años,11-12 años,13-17 años,18 o más',
            wordLangLabel: 'Palabras en', langNames: 'Español,Inglés,Euskera', wordsNote: 'Se muestra la pista en otro idioma y tú formas la palabra comiendo las letras en orden.',
            score: 'Puntos', best: 'Récord', lives: 'Vidas', level: 'Nivel', time: 'Tiempo', length: 'Largo',
            livesText: '{n} vidas', levelText: 'Nivel {n}', timeText: '{n} s',
            qCalc: '¿Cuánto es {q}?', qCalcLive: 'Pregunta: ¿cuánto es {q}? Come la manzana con el resultado.',
            clue: 'Pista en {l}:',
            wordLive: 'Palabra nueva. Pista en {l}: {c}. Tiene {m} letras. Come la letra {a}.', nextLetter: 'Siguiente letra: {a}',
            readyHint: 'Toca el tablero, desliza o pulsa una flecha para empezar', readyAgain: 'Otra vez: toca o pulsa una flecha para seguir',
            pause: 'Pausa', resume: 'Seguir', paused: 'En pausa', pausedHint: 'Pulsa P o Esc para seguir', again: 'Jugar otra vez', hub: 'Games Hub',
            over: 'Fin de la partida', overTime: 'Se acabó el tiempo', won: '¡Lo has conseguido!', wonFull: '¡El tablero está lleno!',
            endScore: 'Has conseguido {n} puntos.', endBest: 'Nuevo récord: {n} puntos.', endLevel: 'Llegaste al nivel {n}.', endLength: 'Largo máximo: {n}.',
            endRight: 'Respuestas buenas: {n}.', endWords: 'Palabras formadas: {n}.', endApples: 'Manzanas: {n}.', endStreak: 'Mejor racha: {n}.',
            endPoints: '+{p} puntos y +{x} XP en tu perfil',
            liveStart: 'Partida nueva. {m}. {l}', liveScore: '{n} puntos', liveLives: 'Te quedan {n} vidas', liveLevel: 'Nivel {n}. {r}',
            liveRocks: '{n} rocas en el tablero', liveNoRocks: 'Sin rocas', liveCrash: 'Choque. Te quedan {n} vidas', liveRight: 'Correcto. {n} puntos',
            liveWrong: 'No es esa. La respuesta era {a}. Te quedan {n} vidas', liveWrongLetter: 'No es esa letra. Tocaba la {a}. Te quedan {n} vidas',
            liveLetter: 'Bien. Letra {a}', liveWord: 'Palabra completa: {w}', liveApple: '{n} puntos',
            livePower: 'Poder: {p}', liveShield: 'El escudo te ha salvado', livePaused: 'En pausa', liveResumed: 'Seguimos',
            powSlow: 'Lento', powBonus: 'Doble', powShrink: 'Encoger', powShield: 'Escudo',
            powSlowD: 'más despacio un rato', powBonusD: 'puntos dobles un rato', powShrinkD: 'te quita tres trozos de cola', powShieldD: 'aguanta un choque',
            up: 'Arriba', down: 'Abajo', left: 'Izquierda', right: 'Derecha', dpad: 'Cruceta de dirección',
            boardLabel: 'Tablero de Snake. {m}. Usa las flechas o WASD, desliza o usa la cruceta.', boardClassic: 'Come manzanas', boardCalc: 'Come el resultado', boardWords: 'Come las letras en orden',
            keys: 'Teclado: flechas o WASD para girar, P o Esc para pausar, Intro para empezar de nuevo. En el móvil: desliza sobre el tablero o usa la cruceta.',
            help: 'Clásico: come manzanas, esquiva las rocas y llega al nivel 8. Cálculo: come la manzana con el resultado de la cuenta. Palabras: come las letras de la palabra en orden. Los fallos quitan vidas y encogen la serpiente.',
            saved: 'Tu récord y tu último modo se guardan en tu perfil de este dispositivo.', moreHelp: 'Cómo se juega', sound: 'Sonido',
            achFirst: 'Primera partida', achApples: '20 manzanas en una partida', achCalc: '10 cuentas bien en Cálculo', achWords: '3 palabras formadas',
            achLevel: 'Nivel 5 en el modo Clásico', achShield: 'Te salvó el escudo', ach_sn2_first: 'Has jugado tu primera partida', ach_sn2_apples: '20 manzanas en una partida',
            ach_sn2_calc: '10 cuentas bien en una partida de Cálculo', ach_sn2_words: '3 palabras formadas en una partida', ach_sn2_level: 'Nivel 5 en Clásico', ach_sn2_shield: 'El escudo te salvó de un choque',
            loadError: 'No se ha podido cargar el juego.',
        },
        en: {
            title: 'Snake', pageTitle: 'Snake | Games Hub', metaDesc: 'Snake: eat apples, solve sums or spell words. Three modes, levels, power-ups and endless play.',
            modeLabel: 'Mode', modeClassic: 'Classic', modeCalc: 'Maths', modeWords: 'Words',
            variantLabel: 'Game type', varLevels: 'Levels', varEndless: 'Endless', varTimed: '60 seconds',
            settings: 'Settings', walls: 'Walls', wallsOn: 'Walls on (you crash)', wallsOff: 'Walls off (you wrap around)',
            bandLabel: 'Age of the sums', bandNames: 'Ages 5-6,Ages 7-8,Ages 9-10,Ages 11-12,Ages 13-17,18 or more',
            wordLangLabel: 'Words in', langNames: 'Spanish,English,Basque', wordsNote: 'You see a clue in another language and spell the word by eating the letters in order.',
            score: 'Score', best: 'Best', lives: 'Lives', level: 'Level', time: 'Time', length: 'Length',
            livesText: '{n} lives', levelText: 'Level {n}', timeText: '{n} s',
            qCalc: 'What is {q}?', qCalcLive: 'Question: what is {q}? Eat the apple with the result.',
            clue: 'Clue in {l}:',
            wordLive: 'New word. Clue in {l}: {c}. It has {m} letters. Eat the letter {a}.', nextLetter: 'Next letter: {a}',
            readyHint: 'Tap the board, swipe or press an arrow key to start', readyAgain: 'Again: tap or press an arrow key to carry on',
            pause: 'Pause', resume: 'Resume', paused: 'Paused', pausedHint: 'Press P or Esc to continue', again: 'Play again', hub: 'Games Hub',
            over: 'Game over', overTime: 'Time is up', won: 'You did it!', wonFull: 'The board is full!',
            endScore: 'You scored {n} points.', endBest: 'New best: {n} points.', endLevel: 'You reached level {n}.', endLength: 'Longest length: {n}.',
            endRight: 'Right answers: {n}.', endWords: 'Words spelled: {n}.', endApples: 'Apples: {n}.', endStreak: 'Best streak: {n}.',
            endPoints: '+{p} points and +{x} XP on your profile',
            liveStart: 'New game. {m}. {l}', liveScore: '{n} points', liveLives: '{n} lives left', liveLevel: 'Level {n}. {r}',
            liveRocks: '{n} rocks on the board', liveNoRocks: 'No rocks', liveCrash: 'Crash. {n} lives left', liveRight: 'Correct. {n} points',
            liveWrong: 'Not that one. The answer was {a}. {n} lives left', liveWrongLetter: 'Not that letter. It was {a}. {n} lives left',
            liveLetter: 'Good. Letter {a}', liveWord: 'Word complete: {w}', liveApple: '{n} points',
            livePower: 'Power: {p}', liveShield: 'The shield saved you', livePaused: 'Paused', liveResumed: 'Back in the game',
            powSlow: 'Slow', powBonus: 'Double', powShrink: 'Shrink', powShield: 'Shield',
            powSlowD: 'slower for a while', powBonusD: 'double points for a while', powShrinkD: 'cuts three bits of tail', powShieldD: 'takes one crash',
            up: 'Up', down: 'Down', left: 'Left', right: 'Right', dpad: 'Direction pad',
            boardLabel: 'Snake board. {m}. Use the arrow keys or WASD, swipe, or use the pad.', boardClassic: 'Eat apples', boardCalc: 'Eat the result', boardWords: 'Eat the letters in order',
            keys: 'Keyboard: arrow keys or WASD to turn, P or Esc to pause, Enter to start again. On a phone: swipe on the board or use the pad.',
            help: 'Classic: eat apples, dodge the rocks and reach level 8. Maths: eat the apple with the result of the sum. Words: eat the letters of the word in order. Mistakes cost lives and shrink the snake.',
            saved: 'Your best score and your last mode are saved in your profile on this device.', moreHelp: 'How to play', sound: 'Sound',
            achFirst: 'First game', achApples: '20 apples in one game', achCalc: '10 sums right in Maths', achWords: '3 words spelled',
            achLevel: 'Level 5 in Classic', achShield: 'The shield saved you', ach_sn2_first: 'You played your first game', ach_sn2_apples: '20 apples in one game',
            ach_sn2_calc: '10 sums right in a Maths game', ach_sn2_words: '3 words spelled in one game', ach_sn2_level: 'Level 5 in Classic', ach_sn2_shield: 'The shield saved you from a crash',
            loadError: 'The game could not be loaded.',
        },
        eu: {
            title: 'Snake', pageTitle: 'Snake | Games Hub', metaDesc: 'Snake: jan sagarrak, ebatzi eragiketak edo osatu hitzak. Hiru modu, mailak, indargarriak eta amaierarik gabe.',
            modeLabel: 'Modua', modeClassic: 'Klasikoa', modeCalc: 'Kalkulua', modeWords: 'Hitzak',
            variantLabel: 'Partida mota', varLevels: 'Mailak', varEndless: 'Amaierarik gabe', varTimed: '60 segundo',
            settings: 'Doikuntzak', walls: 'Hormak', wallsOn: 'Hormekin (talka egiten duzu)', wallsOff: 'Hormarik gabe (itzulia ematen du)',
            bandLabel: 'Eragiketen adina', bandNames: '5-6 urte,7-8 urte,9-10 urte,11-12 urte,13-17 urte,18 urte edo gehiago',
            wordLangLabel: 'Hitzak hizkuntza honetan', langNames: 'Gaztelania,Ingelesa,Euskara', wordsNote: 'Beste hizkuntza batean pista ikusiko duzu eta hitza osatuko duzu letrak ordenan janda.',
            score: 'Puntuak', best: 'Errekorra', lives: 'Bizitzak', level: 'Maila', time: 'Denbora', length: 'Luzera',
            livesText: '{n} bizitza', levelText: '{n}. maila', timeText: '{n} s',
            qCalc: 'Zenbat da {q}?', qCalcLive: 'Galdera: zenbat da {q}? Jan emaitza duen sagarra.',
            clue: 'Pista ({l}):',
            wordLive: 'Hitz berria. Pista ({l}): {c}. {m} letra ditu. Jan {a} letra.', nextLetter: 'Hurrengo letra: {a}',
            readyHint: 'Ukitu taula, irristatu edo sakatu gezi bat hasteko', readyAgain: 'Berriro: ukitu edo sakatu gezi bat jarraitzeko',
            pause: 'Pausa', resume: 'Jarraitu', paused: 'Pausan', pausedHint: 'Sakatu P edo Esc jarraitzeko', again: 'Berriro jolastu', hub: 'Games Hub',
            over: 'Partida amaitu da', overTime: 'Denbora amaitu da', won: 'Lortu duzu!', wonFull: 'Taula beteta dago!',
            endScore: '{n} puntu lortu dituzu.', endBest: 'Errekor berria: {n} puntu.', endLevel: '{n}. mailara iritsi zara.', endLength: 'Luzera handiena: {n}.',
            endRight: 'Erantzun zuzenak: {n}.', endWords: 'Osatutako hitzak: {n}.', endApples: 'Sagarrak: {n}.', endStreak: 'Serie onena: {n}.',
            endPoints: '+{p} puntu eta +{x} XP zure profilean',
            liveStart: 'Partida berria. {m}. {l}', liveScore: '{n} puntu', liveLives: '{n} bizitza geratzen dira', liveLevel: '{n}. maila. {r}',
            liveRocks: '{n} harri taulan', liveNoRocks: 'Harririk gabe', liveCrash: 'Talka. {n} bizitza geratzen dira', liveRight: 'Zuzena. {n} puntu',
            liveWrong: 'Ez da hori. Erantzuna {a} zen. {n} bizitza geratzen dira', liveWrongLetter: 'Ez da letra hori. {a} tokatzen zen. {n} bizitza geratzen dira',
            liveLetter: 'Ondo. {a} letra', liveWord: 'Hitza osatuta: {w}', liveApple: '{n} puntu',
            livePower: 'Indarra: {p}', liveShield: 'Ezkutuak salbatu zaitu', livePaused: 'Pausan', liveResumed: 'Jarraitzen dugu',
            powSlow: 'Poliki', powBonus: 'Bikoitza', powShrink: 'Txikitu', powShield: 'Ezkutua',
            powSlowD: 'poliago tarte batez', powBonusD: 'puntu bikoitzak tarte batez', powShrinkD: 'buztanetik hiru zati kentzen ditu', powShieldD: 'talka bat jasaten du',
            up: 'Gora', down: 'Behera', left: 'Ezkerrera', right: 'Eskuinera', dpad: 'Norabide gurutzea',
            boardLabel: 'Snake taula. {m}. Erabili geziak edo WASD, irristatu edo gurutzea.', boardClassic: 'Jan sagarrak', boardCalc: 'Jan emaitza', boardWords: 'Jan letrak ordenan',
            keys: 'Teklatua: geziak edo WASD biratzeko, P edo Esc pausa egiteko, Sartu berriro hasteko. Telefonoan: irristatu taulan edo erabili gurutzea.',
            help: 'Klasikoa: jan sagarrak, saihestu harriak eta iritsi 8. mailara. Kalkulua: jan eragiketaren emaitza duen sagarra. Hitzak: jan hitzaren letrak ordenan. Akatsek bizitzak kentzen dituzte eta sugea txikitzen dute.',
            saved: 'Zure errekorra eta azken modua gailu honetako zure profilean gordetzen dira.', moreHelp: 'Nola jolastu', sound: 'Soinua',
            achFirst: 'Lehen partida', achApples: '20 sagar partida batean', achCalc: '10 eragiketa ondo Kalkuluan', achWords: '3 hitz osatuta',
            achLevel: '5. maila Klasikoan', achShield: 'Ezkutuak salbatu zaitu', ach_sn2_first: 'Zure lehen partida jokatu duzu', ach_sn2_apples: '20 sagar partida batean',
            ach_sn2_calc: '10 eragiketa ondo Kalkulu partida batean', ach_sn2_words: '3 hitz osatuta partida batean', ach_sn2_level: '5. maila Klasikoan', ach_sn2_shield: 'Ezkutuak talka batetik salbatu zaitu',
            loadError: 'Ezin izan da jokoa kargatu.',
        },
    };

    const lang = l => (UI[l] ? l : 'es');
    function t(l, key, vars) {
        let s = (UI[lang(l)][key] != null ? UI[lang(l)][key] : UI.es[key]);
        if (s == null) return key;
        if (vars) Object.keys(vars).forEach(k => { s = s.split('{' + k + '}').join(String(vars[k])); });
        return s;
    }
    const list = (l, key) => t(l, key).split(',');

    return { UI, t, list, lang };
}));
