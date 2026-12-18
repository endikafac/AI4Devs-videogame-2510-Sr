/**
 * Gira y encaja: interface strings, lessons and descriptions in es, en and eu.
 * gl, ca and fr fall back to Spanish. The Basque texts (eu) were written without a native reviewer and need a fluent reader to check them.
 * Placeholders: {n} {m} {l} {list} {rows} {steps}.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.GiraEncajaI18n = factory();
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const UI = {
        es: {
            title: 'Gira y encaja', sub: 'Mira la figura de arriba y encuentra cuál de las opciones es la misma figura, solo girada. Primero la idea, luego los ejercicios.',
            ageLabel: 'Tu edad', bandNames: '5-6 años,7-8 años,9-10 años,11-12 años,13-17 años,18 o más', modeLabel: 'Modo', modeRound: 'Ronda de 10', modeEndless: 'Sin fin',
            play: 'Jugar', visualNote: 'Este juego es visual: hay que ver y girar figuras. Cada figura tiene una descripción escrita para lectores de pantalla.',
            keysNote: 'Teclado: las flechas eligen una opción, R gira la figura de arriba, T la inclina (cubos), Intro confirma, H pide una pista.',
            saved: 'Tu progreso se guarda en este dispositivo.', quit: 'Salir', finish: 'Terminar', hint: 'Pista', rule: 'Ver la idea',
            lessonExamples: 'Mira unos ejemplos', lessonStart: 'Practicar', backToGame: 'Volver al ejercicio', exampleAnswer: 'Es la opción {l}', exampleWork: '{steps}',
            count: 'Ejercicio {n} de {m}', countEndless: 'Ejercicio {n}', streak: 'Racha {n}', levelOf: 'Nivel {n} de 3', up: 'Subes al nivel {n}', down: 'Bajas al nivel {n}, sin prisa',
            q_turn2d: '¿Cuál de las opciones es la figura de arriba, solo girada?', q_turn3d: '¿Cuál de las opciones es la figura de arriba, solo girada?',
            kind_turn2d: 'Figuras planas', kind_turn3d: 'Figuras de cubos', target: 'Figura que hay que encontrar', optionsLabel: 'Opciones', option: 'Opción {l}', crossedOut: 'descartada',
            rotate: 'Girar la figura (R)', tilt: 'Inclinar la figura (T)', viewReset: 'Volver a la posición inicial', viewTurned: 'Figura girada.', viewReseted: 'Figura en su posición inicial.', selected: 'Elegida la opción {l}.',
            check: 'Confirmar', next: 'Siguiente', ok: 'Correcto', ko: 'Incorrecto', okMsg: '¡Muy bien!',
            koDifferent: 'No era esa: es otra figura, tiene una pieza en otro sitio.', koMirror: 'Esa es la figura en espejo (al revés). Girar nunca convierte una figura en su espejo.',
            koRight: 'La buena era la opción {l}.', explainTitle: 'Así se llega a la correcta', explainSteps: 'Gira la figura de arriba: {steps}.',
            turnsStep: 'paso {n} de {m}', play_again_turn: 'Ver el giro otra vez', shownTurned: 'Figura girada, ya coincide con la opción {l}.',
            t2_1: 'un cuarto de vuelta', t2_2: 'media vuelta', t2_3: 'tres cuartos de vuelta', t2_dir: '{t} como las agujas del reloj',
            t3_z: 'un cuarto de vuelta de pie (sobre el eje vertical)', t3_x: 'un cuarto de vuelta sobre el eje que baja hacia la derecha', t3_y: 'un cuarto de vuelta sobre el eje que baja hacia la izquierda', thenSep: ', luego ',
            hintLine: 'Fíjate en la fila recta de {n} {u} marcada en rojo. Búscala en las opciones.', hintCross: 'Descarto la opción {l}: no es la misma figura.', noMoreHints: 'No hay más pistas.',
            squares: 'cuadrados', cubes: 'cubos',
            fig2d: 'Figura de {n} cuadrados. {rows}', row: 'Fila {r}: columnas {cols}', fig3d: 'Figura de {n} cubos. {rows}', layer: 'Capa {l} (empezando por abajo): {rows}', and: ' y ',
            endTitle: 'Ronda terminada', endEndless: 'Has practicado sin fin', endScore: '{a} de {b} puntos en {m} ejercicios', noMistakes: 'Sin fallos. ¡Perfecto!', again: 'Otra ronda', home: 'Inicio',
            exhaustedTitle: 'Has visto todo lo de este nivel', exhaustedText: 'No queda nada nuevo en esta sesión. Empieza otra vez para mezclar de nuevo.',
            loadError: 'No se pudieron cargar los ejercicios. Vuelve a intentarlo.', basqueNote: 'Los textos en euskera están pendientes de revisión por una persona nativa.',
            ach_ge_first: 'Primera ronda', ach_ge_perfect: 'Ronda perfecta', ach_ge_streak10: 'Racha de 10', ach_ge_100: '100 ejercicios', ach_ge_explorer: 'Giro en 3D',
        },
        en: {
            title: 'Turn and fit', sub: 'Look at the figure on top and find which option is the same figure, only turned. The idea first, then the exercises.',
            ageLabel: 'Your age', bandNames: '5-6 years,7-8 years,9-10 years,11-12 years,13-17 years,18 or more', modeLabel: 'Mode', modeRound: 'Round of 10', modeEndless: 'Endless',
            play: 'Play', visualNote: 'This game is visual: you have to see and turn figures. Every figure has a written description for screen readers.',
            keysNote: 'Keyboard: arrows pick an option, R turns the top figure, T tips it (cubes), Enter confirms, H asks for a hint.',
            saved: 'Your progress is saved on this device.', quit: 'Quit', finish: 'Finish', hint: 'Hint', rule: 'See the idea',
            lessonExamples: 'Look at some examples', lessonStart: 'Practise', backToGame: 'Back to the exercise', exampleAnswer: 'It is option {l}', exampleWork: '{steps}',
            count: 'Exercise {n} of {m}', countEndless: 'Exercise {n}', streak: 'Streak {n}', levelOf: 'Level {n} of 3', up: 'Up to level {n}', down: 'Down to level {n}, no hurry',
            q_turn2d: 'Which option is the figure on top, only turned?', q_turn3d: 'Which option is the figure on top, only turned?',
            kind_turn2d: 'Flat figures', kind_turn3d: 'Cube figures', target: 'Figure to find', optionsLabel: 'Options', option: 'Option {l}', crossedOut: 'crossed out',
            rotate: 'Turn the figure (R)', tilt: 'Tip the figure (T)', viewReset: 'Back to the starting position', viewTurned: 'Figure turned.', viewReseted: 'Figure in its starting position.', selected: 'Option {l} chosen.',
            check: 'Confirm', next: 'Next', ok: 'Correct', ko: 'Wrong', okMsg: 'Well done!',
            koDifferent: 'Not that one: it is another figure, one piece is in a different place.', koMirror: 'That one is the mirror image (back to front). Turning never makes a figure into its mirror image.',
            koRight: 'The right one was option {l}.', explainTitle: 'This is how to reach the right one', explainSteps: 'Turn the top figure: {steps}.',
            turnsStep: 'step {n} of {m}', play_again_turn: 'See the turn again', shownTurned: 'Figure turned, it now matches option {l}.',
            t2_1: 'a quarter turn', t2_2: 'a half turn', t2_3: 'three quarter turns', t2_dir: '{t} clockwise',
            t3_z: 'a quarter turn standing up (around the vertical axis)', t3_x: 'a quarter turn around the axis that goes down to the right', t3_y: 'a quarter turn around the axis that goes down to the left', thenSep: ', then ',
            hintLine: 'Look at the straight row of {n} {u} marked in red. Find it in the options.', hintCross: 'I cross out option {l}: it is not the same figure.', noMoreHints: 'No more hints.',
            squares: 'squares', cubes: 'cubes',
            fig2d: 'Figure of {n} squares. {rows}', row: 'Row {r}: columns {cols}', fig3d: 'Figure of {n} cubes. {rows}', layer: 'Layer {l} (counting from the bottom): {rows}', and: ' and ',
            endTitle: 'Round finished', endEndless: 'You practised without end', endScore: '{a} of {b} points in {m} exercises', noMistakes: 'No mistakes. Perfect!', again: 'Another round', home: 'Home',
            exhaustedTitle: 'You have seen everything at this level', exhaustedText: 'Nothing new is left in this session. Start again to mix them up.',
            loadError: 'The exercises could not be loaded. Please try again.', basqueNote: 'The Basque texts are waiting for a native speaker to review them.',
            ach_ge_first: 'First round', ach_ge_perfect: 'Perfect round', ach_ge_streak10: 'Streak of 10', ach_ge_100: '100 exercises', ach_ge_explorer: 'Turning in 3D',
        },
        eu: {
            title: 'Biratu eta doitu', sub: 'Begiratu goiko irudiari eta aurkitu zein aukera den irudi bera, biratuta soilik. Lehenengo ideia, gero ariketak.',
            ageLabel: 'Zure adina', bandNames: '5-6 urte,7-8 urte,9-10 urte,11-12 urte,13-17 urte,18 edo gehiago', modeLabel: 'Modua', modeRound: '10eko erronda', modeEndless: 'Amaigabea',
            play: 'Jokatu', visualNote: 'Joko hau ikusizkoa da: irudiak ikusi eta biratu behar dira. Irudi bakoitzak deskribapen idatzia du pantaila-irakurgailuentzat.',
            keysNote: 'Teklatua: geziek aukera bat hautatzen dute, R-k goiko irudia biratzen du, T-k okertzen du (kuboak), Sartu-k berresten du, H-k pista eskatzen du.',
            saved: 'Zure aurrerapena gailu honetan gordetzen da.', quit: 'Irten', finish: 'Amaitu', hint: 'Pista', rule: 'Ikusi ideia',
            lessonExamples: 'Begiratu adibide batzuk', lessonStart: 'Praktikatu', backToGame: 'Itzuli ariketara', exampleAnswer: '{l} aukera da', exampleWork: '{steps}',
            count: '{n}. ariketa {m} guztietatik', countEndless: '{n}. ariketa', streak: '{n}ko bolada', levelOf: '{n}. maila 3tik', up: '{n}. mailara igotzen zara', down: '{n}. mailara jaisten zara, presarik gabe',
            q_turn2d: 'Zein aukera da goiko irudia, biratuta soilik?', q_turn3d: 'Zein aukera da goiko irudia, biratuta soilik?',
            kind_turn2d: 'Irudi lauak', kind_turn3d: 'Kubozko irudiak', target: 'Aurkitu beharreko irudia', optionsLabel: 'Aukerak', option: '{l} aukera', crossedOut: 'baztertuta',
            rotate: 'Biratu irudia (R)', tilt: 'Okertu irudia (T)', viewReset: 'Itzuli hasierako posiziora', viewTurned: 'Irudia biratuta.', viewReseted: 'Irudia hasierako posizioan.', selected: '{l} aukera hautatuta.',
            check: 'Berretsi', next: 'Hurrengoa', ok: 'Zuzena', ko: 'Okerra', okMsg: 'Oso ondo!',
            koDifferent: 'Ez zen hori: beste irudi bat da, pieza bat beste toki batean dago.', koMirror: 'Hori ispiluko irudia da (alderantziz). Biratzeak ez du inoiz irudi bat bere ispiluko irudi bihurtzen.',
            koRight: 'Zuzena {l} aukera zen.', explainTitle: 'Horrela iristen da zuzenera', explainSteps: 'Biratu goiko irudia: {steps}.',
            turnsStep: '{n}. urratsa {m} guztietatik', play_again_turn: 'Ikusi biraketa berriro', shownTurned: 'Irudia biratuta, orain {l} aukerarekin bat dator.',
            t2_1: 'laurden bat bira', t2_2: 'erdi bira', t2_3: 'hiru laurden bira', t2_dir: '{t} erlojuaren orratzen noranzkoan',
            t3_z: 'laurden bat bira zutik (ardatz bertikalaren inguruan)', t3_x: 'laurden bat bira eskuinera jaisten den ardatzaren inguruan', t3_y: 'laurden bat bira ezkerrera jaisten den ardatzaren inguruan', thenSep: ', gero ',
            hintLine: 'Begiratu gorriz markatutako {n} {u}ko errenkada zuzenari. Bilatu aukeretan.', hintCross: '{l} aukera baztertzen dut: ez da irudi bera.', noMoreHints: 'Ez dago pista gehiagorik.',
            squares: 'koadro', cubes: 'kubo',
            fig2d: '{n} koadroko irudia. {rows}', row: '{r}. errenkada: {cols}. zutabeak', fig3d: '{n} kuboko irudia. {rows}', layer: '{l}. geruza (behetik hasita): {rows}', and: ' eta ',
            endTitle: 'Erronda amaituta', endEndless: 'Amaierarik gabe praktikatu duzu', endScore: '{a} puntu {b} tik, {m} ariketatan', noMistakes: 'Akatsik gabe. Bikain!', again: 'Beste erronda bat', home: 'Hasiera',
            exhaustedTitle: 'Maila honetako guztia ikusi duzu', exhaustedText: 'Ez da ezer berririk geratzen saio honetan. Hasi berriro nahasteko.',
            loadError: 'Ezin izan dira ariketak kargatu. Saiatu berriro.', basqueNote: 'Euskarazko testuak hiztun natibo batek berrikusi behar ditu.',
            ach_ge_first: 'Lehen erronda', ach_ge_perfect: 'Erronda perfektua', ach_ge_streak10: '10eko bolada', ach_ge_100: '100 ariketa', ach_ge_explorer: '3Dko biraketa',
        },
    };

    const TOPICS = {
        es: {
            turn2d: { name: 'Figuras planas', ico: '🧩', tip: 'Gira la figura poco a poco, un cuarto de vuelta cada vez, y mira si coincide con una opción.',
                title: 'Girar figuras planas', body: 'Girar una figura no la cambia: tiene las mismas piezas unidas del mismo modo, solo que en otra posición. Para comparar, gira la figura de arriba en tu cabeza, un cuarto de vuelta cada vez, y mira si coincide con una opción. Si una opción se parece pero tiene una pieza en otro sitio, es otra figura. Cuidado: la figura en espejo (al revés, como tu mano izquierda y tu mano derecha) no es la misma, por mucho que la gires.' },
            turn3d: { name: 'Figuras de cubos', ico: '🧊', tip: 'Cuenta los cubos y mira la fila más larga. Gira la figura sobre una arista cada vez y compara.',
                title: 'Girar figuras de cubos', body: 'Una figura hecha de cubos se puede girar de muchas maneras, pero siempre tiene los mismos cubos unidos del mismo modo. Busca algo fácil de seguir, como la fila más larga o un cubo que sobresale, y mira dónde acaba al girar. Con los botones puedes girar la figura de arriba. Si una opción tiene un cubo en otro sitio, es otra figura. Una figura en espejo tampoco vale: la mano izquierda nunca se convierte en la derecha por mucho que la gires.' },
        },
        en: {
            turn2d: { name: 'Flat figures', ico: '🧩', tip: 'Turn the figure bit by bit, a quarter turn at a time, and see if it matches an option.',
                title: 'Turning flat figures', body: 'Turning a figure does not change it: it has the same pieces joined in the same way, only in another position. To compare, turn the top figure in your head, a quarter turn at a time, and see if it matches an option. If an option looks alike but one piece is in another place, it is another figure. Careful: the mirror image (back to front, like your left and right hands) is not the same figure, however much you turn it.' },
            turn3d: { name: 'Cube figures', ico: '🧊', tip: 'Count the cubes and look at the longest row. Turn the figure around one edge at a time and compare.',
                title: 'Turning cube figures', body: 'A figure made of cubes can be turned in many ways, but it always has the same cubes joined in the same way. Look for something easy to follow, like the longest row or a cube that sticks out, and see where it ends up when you turn. The buttons turn the top figure. If an option has a cube in another place, it is another figure. A mirror image does not count either: your left hand never becomes your right hand, however much you turn it.' },
        },
        eu: {
            turn2d: { name: 'Irudi lauak', ico: '🧩', tip: 'Biratu irudia pixkanaka, laurden bat bira aldiko, eta begiratu aukeraren batekin bat datorren.',
                title: 'Irudi lauak biratzea', body: 'Irudi bat biratzeak ez du aldatzen: pieza berak ditu, modu berean lotuta, baina beste posizio batean. Konparatzeko, biratu buruan goiko irudia, laurden bat bira aldiko, eta begiratu aukeraren batekin bat datorren. Aukera bat antzekoa bada baina pieza bat beste toki batean badu, beste irudi bat da. Kontuz: ispiluko irudia (alderantziz, zure ezker eta eskuineko eskuak bezala) ez da bera, nahi adina biratu arren.' },
            turn3d: { name: 'Kubozko irudiak', ico: '🧊', tip: 'Zenbatu kuboak eta begiratu errenkadarik luzeena. Biratu irudia ertz batean zehar aldi bakoitzean eta konparatu.',
                title: 'Kubozko irudiak biratzea', body: 'Kuboz egindako irudi bat modu askotara biratu daiteke, baina beti kubo berberak ditu, modu berean lotuta. Bilatu jarraitzeko erraza den zerbait, errenkadarik luzeena edo irteten den kubo bat, eta begiratu non amaitzen den biratzean. Botoiekin goiko irudia biratu dezakezu. Aukera batek kubo bat beste toki batean badu, beste irudi bat da. Ispiluko irudiak ere ez du balio: ezkerreko eskua ez da inoiz eskuineko esku bihurtzen, nahi adina biratu arren.' },
        },
    };

    const LANGS = Object.keys(UI);
    const lang = l => { const c = String(l || 'es').slice(0, 2); return UI[c] ? c : 'es'; };
    const fmt = (s, vars) => String(s).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? vars[k] : m));
    function t(l, key, vars) { const d = UI[lang(l)]; return fmt(d[key] != null ? d[key] : UI.es[key], vars); }
    function topic(l, id) { const d = TOPICS[lang(l)]; return d[id] || TOPICS.es[id]; }
    const letter = i => String.fromCharCode(65 + i);

    /** Written description of a figure for screen readers, from engine.describe(). */
    function describe(l, d) {
        const rowText = r => t(l, 'row', { r: r.row, cols: r.cols.join(', ') });
        if (d.rows) return t(l, 'fig2d', { n: d.n, rows: d.rows.map(rowText).join('. ') + '.' });
        return t(l, 'fig3d', { n: d.n, rows: d.layers.map(ly => t(l, 'layer', { l: ly.layer, rows: ly.rows.map(rowText).join('; ') }) + '.').join(' ') });
    }

    /** The turns of an explanation as a sentence: 2D counts the quarter turns, cubes name the axis of every turn. */
    function steps(l, dim, turns) {
        if (dim === 2) return t(l, 't2_dir', { t: t(l, 't2_' + Math.min(3, turns.length)) });
        return turns.map(a => t(l, 't3_' + a)).join(t(l, 'thenSep'));
    }

    return { UI, TOPICS, LANGS, lang, fmt, t, topic, letter, describe, steps };
}));
