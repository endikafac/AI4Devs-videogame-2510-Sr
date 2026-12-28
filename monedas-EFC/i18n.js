/**
 * Monedas y compras: interface strings, topic names, tips and lessons in es, en and eu.
 * gl, ca and fr fall back to Spanish. The Basque texts (eu) were written without a native reviewer and need a fluent reader to check them.
 * Placeholders: {n} {m} {w} {a} {b} {p} {list}.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.MonedasI18n = factory();
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const UI = {
        es: {
            title: 'Monedas y compras', sub: 'Practica sin fin con monedas, billetes, precios y vueltas en euros. Primero la idea, luego los ejercicios.',
            level: 'Nivel', levelNames: 'Euros enteros,Hasta 100 €,Decenas de céntimos,Céntimos de 5,Con decimales,Reto', modeLabel: 'Modo', modeRound: 'Ronda de 10', modeEndless: 'Sin fin',
            topicsTitle: 'Elige un tema', mixed: 'Mezcla de temas', learned: 'Mejor: {n} de 3 estrellas', noStars: 'Sin jugar',
            saved: 'Tu progreso se guarda en este dispositivo.', quit: 'Salir', finish: 'Terminar', hint: 'Pista', rule: 'Ver la idea',
            lessonExamples: 'Mira unos ejemplos', lessonStart: 'Practicar', backToGame: 'Volver al ejercicio', exampleAnswer: 'Resultado: {w}',
            count: 'Ejercicio {n} de {m}', countEndless: 'Ejercicio {n}', streak: 'Racha {n}',
            q_count: '¿Cuánto dinero hay en total?', q_exact: 'Paga justo {w}.', q_sums: '¿Cuánto cuesta todo junto?', q_change: 'Cuesta {p} y pagas con {w}. ¿Cuánto te devuelven?',
            kind_count: 'Contar', kind_exact: 'Pagar justo', kind_sums: 'Sumar precios', kind_change: 'Dar la vuelta',
            answerLabel: 'Tu respuesta en euros', answerHelp: 'Escribe la cantidad con coma, por ejemplo 3,50', invalidAmount: 'No entiendo esa cantidad. Escribe un número como 3 o 3,50.',
            tableLabel: 'Lo que pagas', bankLabel: 'Monedas y billetes para pagar', emptyTable: 'Toca una moneda o billete para pagar', tableTotal: 'Llevas {a} de {b}',
            payHow: 'Toca las monedas y billetes para juntar el precio. Toca una pieza de tu pago para quitarla.', addAria: 'Añadir {w}', removeAria: 'Quitar {w}',
            check: 'Comprobar', clear: 'Vaciar', next: 'Siguiente', shopping: 'Lista de la compra', paidWith: 'Pagas con', price: 'Precio',
            ok: 'Correcto', ko: 'Incorrecto', okMsg: '¡Muy bien!', koMsg: 'Casi. La respuesta es {w}.', koPay: 'Casi. {why}', under: 'Te faltan {w}.', over: 'Te pasas por {w}.',
            payHowTo: 'Una forma de pagar: {list}.', workCount: 'Suma: {list}.', workSums: 'Suma: {list}.', workChange: 'Vuelta: {list}.',
            hintTip: 'Pista: {tip}', hintPart: 'Las primeras {k} cosas suman {w}.', hintUpto: 'De {a} a {b} faltan {w}.', hintNext: 'Prueba con {w}: es la pieza más grande que cabe. Aún faltan {a}.', hintDone: 'Ya llevas el precio justo, pulsa Comprobar.', hintOver: 'Te pasas por {w}. Quita alguna pieza.', noMoreHints: 'No hay más pistas.',
            placedMsg: 'Añadida {w}. Llevas {a}.', removedMsg: 'Quitada {w}. Llevas {a}.', cleared: 'Pago vacío.',
            endTitle: 'Ronda terminada', endEndless: 'Has practicado sin fin', endScore: '{a} de {b} puntos en {m} ejercicios', mistakes: 'Para repasar', noMistakes: 'Sin fallos. ¡Perfecto!',
            again: 'Otra ronda', home: 'Temas', exhaustedTitle: 'Has visto todo este tema', exhaustedText: 'No queda nada nuevo en esta sesión. Empieza otra vez para mezclar de nuevo.',
            loadError: 'No se pudieron cargar los ejercicios. Vuelve a intentarlo.', basqueNote: 'Los textos en euskera están pendientes de revisión por una persona nativa.',
            dName_c1: 'moneda de 1 céntimo', dName_cN: 'moneda de {n} céntimos', dName_e1: 'moneda de 1 euro', dName_eN: 'moneda de {n} euros', dName_nN: 'billete de {n} euros',
            visualLabel: 'Monedas y billetes: {list}', cent: 'c',
            good_bread: 'pan', good_milk: 'leche', good_apple: 'manzana', good_pencil: 'lápiz', good_notebook: 'cuaderno', good_ball: 'pelota', good_icecream: 'helado', good_juice: 'zumo', good_banana: 'plátano', good_book: 'libro', good_cheese: 'queso', good_sticker: 'cromo',
            ach_mo_first: 'Primera ronda', ach_mo_perfect: 'Ronda perfecta', ach_mo_streak10: 'Racha de 10', ach_mo_100: '100 ejercicios', ach_mo_explorer: 'Explorador del dinero',
        },
        en: {
            title: 'Coins and shopping', sub: 'Endless practice with coins, notes, prices and change in euros. The idea first, then the exercises.',
            level: 'Level', levelNames: 'Whole euros,Up to 100 €,Tens of cents,Cents in fives,With decimals,Challenge', modeLabel: 'Mode', modeRound: 'Round of 10', modeEndless: 'Endless',
            topicsTitle: 'Pick a topic', mixed: 'Mix of topics', learned: 'Best: {n} of 3 stars', noStars: 'Not played',
            saved: 'Your progress is saved on this device.', quit: 'Quit', finish: 'Finish', hint: 'Hint', rule: 'See the idea',
            lessonExamples: 'Look at some examples', lessonStart: 'Practise', backToGame: 'Back to the exercise', exampleAnswer: 'Result: {w}',
            count: 'Exercise {n} of {m}', countEndless: 'Exercise {n}', streak: 'Streak {n}',
            q_count: 'How much money is there in total?', q_exact: 'Pay exactly {w}.', q_sums: 'How much does everything cost together?', q_change: 'It costs {p} and you pay with {w}. How much change do you get?',
            kind_count: 'Count', kind_exact: 'Pay exactly', kind_sums: 'Add prices', kind_change: 'Give change',
            answerLabel: 'Your answer in euros', answerHelp: 'Type the amount with a dot, for example 3.50', invalidAmount: 'I do not understand that amount. Type a number like 3 or 3.50.',
            tableLabel: 'What you pay', bankLabel: 'Coins and notes to pay with', emptyTable: 'Tap a coin or note to pay', tableTotal: 'You have {a} of {b}',
            payHow: 'Tap coins and notes to make up the price. Tap a piece of your payment to take it off.', addAria: 'Add {w}', removeAria: 'Remove {w}',
            check: 'Check', clear: 'Empty', next: 'Next', shopping: 'Shopping list', paidWith: 'You pay with', price: 'Price',
            ok: 'Correct', ko: 'Incorrect', okMsg: 'Well done!', koMsg: 'Almost. The answer is {w}.', koPay: 'Almost. {why}', under: 'You are {w} short.', over: 'You are {w} over.',
            payHowTo: 'One way to pay: {list}.', workCount: 'Add: {list}.', workSums: 'Add: {list}.', workChange: 'Change: {list}.',
            hintTip: 'Hint: {tip}', hintPart: 'The first {k} things add up to {w}.', hintUpto: 'From {a} to {b} is {w}.', hintNext: 'Try {w}: it is the biggest piece that fits. {a} still to go.', hintDone: 'You have the exact price, press Check.', hintOver: 'You are {w} over. Take a piece off.', noMoreHints: 'No more hints.',
            placedMsg: 'Added {w}. You have {a}.', removedMsg: 'Removed {w}. You have {a}.', cleared: 'Payment empty.',
            endTitle: 'Round finished', endEndless: 'You practised without end', endScore: '{a} of {b} points in {m} exercises', mistakes: 'To review', noMistakes: 'No mistakes. Perfect!',
            again: 'Another round', home: 'Topics', exhaustedTitle: 'You have seen this whole topic', exhaustedText: 'Nothing new is left in this session. Start again to mix it up.',
            loadError: 'The exercises could not be loaded. Try again.', basqueNote: 'The Basque texts are waiting for a review by a native speaker.',
            dName_c1: '1 cent coin', dName_cN: '{n} cent coin', dName_e1: '1 euro coin', dName_eN: '{n} euro coin', dName_nN: '{n} euro note',
            visualLabel: 'Coins and notes: {list}', cent: 'c',
            good_bread: 'bread', good_milk: 'milk', good_apple: 'apple', good_pencil: 'pencil', good_notebook: 'notebook', good_ball: 'ball', good_icecream: 'ice cream', good_juice: 'juice', good_banana: 'banana', good_book: 'book', good_cheese: 'cheese', good_sticker: 'sticker',
            ach_mo_first: 'First round', ach_mo_perfect: 'Perfect round', ach_mo_streak10: 'Streak of 10', ach_mo_100: '100 exercises', ach_mo_explorer: 'Money explorer',
        },
        eu: {
            title: 'Dirua eta erosketak', sub: 'Praktikatu amaierarik gabe txanponekin, billeteekin, prezioekin eta bueltekin, eurotan. Lehenengo ideia, gero ariketak.',
            level: 'Maila', levelNames: 'Euro osoak,100 € arte,Zentimo hamarrekoak,Bosnaka,Hamartarrekin,Erronka', modeLabel: 'Modua', modeRound: '10eko erronda', modeEndless: 'Amaigabea',
            topicsTitle: 'Aukeratu gai bat', mixed: 'Gaien nahastea', learned: 'Onena: 3 izarretik {n}', noStars: 'Jokatu gabe',
            saved: 'Zure aurrerapena gailu honetan gordetzen da.', quit: 'Irten', finish: 'Amaitu', hint: 'Pista', rule: 'Ikusi ideia',
            lessonExamples: 'Begiratu adibide batzuk', lessonStart: 'Praktikatu', backToGame: 'Itzuli ariketara', exampleAnswer: 'Emaitza: {w}',
            count: '{n}. ariketa, {m}tik', countEndless: '{n}. ariketa', streak: '{n}ko bolada',
            q_count: 'Zenbat diru dago guztira?', q_exact: 'Ordaindu zehatz {w}.', q_sums: 'Zenbat balio du guztiak batera?', q_change: '{p} balio du eta {w}rekin ordaintzen duzu. Zenbat bueltatzen dizute?',
            kind_count: 'Kontatu', kind_exact: 'Zehatz ordaindu', kind_sums: 'Prezioak batu', kind_change: 'Buelta eman',
            answerLabel: 'Zure erantzuna eurotan', answerHelp: 'Idatzi kopurua komarekin, adibidez 3,50', invalidAmount: 'Ez dut kopuru hori ulertzen. Idatzi 3 edo 3,50 bezalako zenbaki bat.',
            tableLabel: 'Ordaintzen duzuna', bankLabel: 'Ordaintzeko txanponak eta billeteak', emptyTable: 'Ukitu txanpon edo billete bat ordaintzeko', tableTotal: '{b}tik {a} daramazu',
            payHow: 'Ukitu txanponak eta billeteak prezioa osatzeko. Ukitu zure ordainketako pieza bat kentzeko.', addAria: 'Gehitu: {w}', removeAria: 'Kendu: {w}',
            check: 'Egiaztatu', clear: 'Hustu', next: 'Hurrengoa', shopping: 'Erosketa-zerrenda', paidWith: 'Honekin ordaintzen duzu', price: 'Prezioa',
            ok: 'Zuzena', ko: 'Okerra', okMsg: 'Oso ondo!', koMsg: 'Ia-ia. Erantzuna {w} da.', koPay: 'Ia-ia. {why}', under: '{w} falta zaizkizu.', over: '{w} gainditu duzu.',
            payHowTo: 'Ordaintzeko modu bat: {list}.', workCount: 'Batu: {list}.', workSums: 'Batu: {list}.', workChange: 'Buelta: {list}.',
            hintTip: 'Pista: {tip}', hintPart: 'Lehenengo {k} gauzek {w} egiten dute.', hintUpto: '{a}tik {b}ra {w} falta dira.', hintNext: 'Probatu {w}: sartzen den pieza handiena da. {a} falta dira oraindik.', hintDone: 'Prezio zehatza daramazu, sakatu Egiaztatu.', hintOver: '{w} gainditu duzu. Kendu pieza bat.', noMoreHints: 'Ez dago pista gehiago.',
            placedMsg: '{w} gehituta. {a} daramazu.', removedMsg: '{w} kenduta. {a} daramazu.', cleared: 'Ordainketa hutsik.',
            endTitle: 'Erronda amaituta', endEndless: 'Amaierarik gabe praktikatu duzu', endScore: '{a} puntu {b}tik, {m} ariketatan', mistakes: 'Errepasatzeko', noMistakes: 'Akatsik gabe. Bikain!',
            again: 'Beste erronda bat', home: 'Gaiak', exhaustedTitle: 'Gai hau osorik ikusi duzu', exhaustedText: 'Ez dago ezer berririk saio honetan. Hasi berriro nahasteko.',
            loadError: 'Ezin izan dira ariketak kargatu. Saiatu berriro.', basqueNote: 'Euskarazko testuak hiztun natibo batek berrikusteko daude.',
            dName_c1: '1 zentimoko txanpona', dName_cN: '{n} zentimoko txanpona', dName_e1: '1 euroko txanpona', dName_eN: '{n} euroko txanpona', dName_nN: '{n} euroko billetea',
            visualLabel: 'Txanponak eta billeteak: {list}', cent: 'z',
            good_bread: 'ogia', good_milk: 'esnea', good_apple: 'sagarra', good_pencil: 'arkatza', good_notebook: 'koadernoa', good_ball: 'pilota', good_icecream: 'izozkia', good_juice: 'zukua', good_banana: 'banana', good_book: 'liburua', good_cheese: 'gazta', good_sticker: 'kromoa',
            ach_mo_first: 'Lehen erronda', ach_mo_perfect: 'Erronda perfektua', ach_mo_streak10: '10eko bolada', ach_mo_100: '100 ariketa', ach_mo_explorer: 'Diru esploratzailea',
        },
    };

    const TOPICS = {
        es: {
            count: { name: 'Contar dinero', ico: '🪙', tip: 'Suma de mayor a menor: primero los billetes, luego las monedas grandes y al final los céntimos.',
                title: 'Contar dinero', body: 'Para contar dinero suma el valor de cada moneda y billete. Empieza por los más grandes y sigue con los pequeños. 100 céntimos son 1 euro: 50 c + 50 c = 1 €. Los céntimos se escriben detrás de la coma: 2 € y 50 c son 2,50 €.' },
            exact: { name: 'Pagar justo', ico: '💳', tip: 'Elige la pieza más grande que no se pase del precio y repite con lo que falta.',
                title: 'Pagar justo', body: 'Pagar justo es juntar monedas y billetes que sumen exactamente el precio, ni más ni menos. Empieza por la pieza más grande que no se pase y sigue con lo que falta. Si te pasas, quita una pieza y prueba con otra más pequeña.' },
            sums: { name: 'Sumar precios', ico: '🛒', tip: 'Suma euros con euros y céntimos con céntimos. La coma va siempre en la misma columna.',
                title: 'Sumar precios', body: 'Para saber cuánto cuesta una compra, suma todos los precios. Pon la coma en la misma columna: euros con euros y céntimos con céntimos. Puedes sumar primero los euros y luego los céntimos. Ejemplo: 1,20 € + 0,80 € = 2,00 €. Cada 100 céntimos pasan a ser 1 euro.' },
            change: { name: 'Dar la vuelta', ico: '🔁', tip: 'La vuelta es lo que das menos lo que cuesta. También puedes contar hacia arriba desde el precio.',
                title: 'Dar la vuelta', body: 'La vuelta es el dinero que te devuelven: lo que das menos lo que cuesta. También puedes contar hacia arriba desde el precio hasta lo que has dado. Ejemplo: cuesta 3,50 € y pagas con 5 €. De 3,50 € a 4 € faltan 50 c, y de 4 € a 5 € falta 1 €. La vuelta es 1,50 €.' },
        },
        en: {
            count: { name: 'Count money', ico: '🪙', tip: 'Add from biggest to smallest: notes first, then big coins, cents last.',
                title: 'Count money', body: 'To count money, add up the value of every coin and note. Start with the biggest and go on to the small ones. 100 cents make 1 euro: 50 c + 50 c = 1 €. Cents go after the dot: 2 € and 50 c make €2.50.' },
            exact: { name: 'Pay the exact price', ico: '💳', tip: 'Pick the biggest piece that does not go over the price, then repeat with what is left.',
                title: 'Pay the exact price', body: 'Paying exactly means putting together coins and notes that add up to the price, no more and no less. Start with the biggest piece that does not go over and go on with what is left. If you go over, take a piece off and try a smaller one.' },
            sums: { name: 'Add prices', ico: '🛒', tip: 'Add euros to euros and cents to cents. The dot always stays in the same column.',
                title: 'Add prices', body: 'To know how much a shop costs, add all the prices. Keep the dot in the same column: euros with euros and cents with cents. You can add the euros first and the cents after. Example: €1.20 + €0.80 = €2.00. Every 100 cents turn into 1 euro.' },
            change: { name: 'Give change', ico: '🔁', tip: 'Change is what you give minus what it costs. You can also count up from the price.',
                title: 'Give change', body: 'Change is the money you get back: what you give minus what it costs. You can also count up from the price to what you gave. Example: it costs €3.50 and you pay with €5. From €3.50 to €4 is 50 c, and from €4 to €5 is €1. The change is €1.50.' },
        },
        eu: {
            count: { name: 'Dirua kontatu', ico: '🪙', tip: 'Batu handienetik txikienera: lehenengo billeteak, gero txanpon handiak eta azkenean zentimoak.',
                title: 'Dirua kontatu', body: 'Dirua kontatzeko, batu txanpon eta billete bakoitzaren balioa. Hasi handienekin eta jarraitu txikiekin. 100 zentimo euro 1 dira: 50 z + 50 z = 1 €. Zentimoak komaren ondoren idazten dira: 2 € eta 50 z 2,50 € dira.' },
            exact: { name: 'Zehatz ordaindu', ico: '💳', tip: 'Aukeratu prezioa gainditzen ez duen pieza handiena eta errepikatu falta dena.',
                title: 'Zehatz ordaindu', body: 'Zehatz ordaintzea prezioa bera ateratzen duten txanponak eta billeteak elkartzea da, ez gehiago ez gutxiago. Hasi gainditzen ez duen pieza handienarekin eta jarraitu falta denarekin. Gainditzen baduzu, kendu pieza bat eta probatu txikiago bat.' },
            sums: { name: 'Prezioak batu', ico: '🛒', tip: 'Batu euroak euroekin eta zentimoak zentimoekin. Koma beti zutabe berean doa.',
                title: 'Prezioak batu', body: 'Erosketa batek zenbat balio duen jakiteko, batu prezio guztiak. Jarri koma zutabe berean: euroak euroekin eta zentimoak zentimoekin. Lehenengo euroak batu ditzakezu eta gero zentimoak. Adibidea: 1,20 € + 0,80 € = 2,00 €. 100 zentimo bakoitza euro 1 bihurtzen da.' },
            change: { name: 'Buelta eman', ico: '🔁', tip: 'Buelta ematen duzuna ken balio duena da. Prezioatik gora ere konta dezakezu.',
                title: 'Buelta eman', body: 'Buelta bueltatzen dizuten dirua da: ematen duzuna ken balio duena. Prezioatik gora ere konta dezakezu, eman duzun artekoa. Adibidea: 3,50 € balio du eta 5 €rekin ordaintzen duzu. 3,50 €tik 4 €ra 50 z dira, eta 4 €tik 5 €ra 1 €. Buelta 1,50 € da.' },
        },
    };

    const LANGS = Object.keys(UI);
    const lang = l => { const c = String(l || 'es').slice(0, 2); return UI[c] ? c : 'es'; };
    const fmt = (s, vars) => String(s).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? vars[k] : m));
    function t(l, key, vars) { const d = UI[lang(l)]; return fmt(d[key] != null ? d[key] : UI.es[key], vars); }
    function topic(l, id) { const d = TOPICS[lang(l)]; return d[id] || TOPICS.es[id]; }

    /** Spoken name of a piece: 50 -> 'moneda de 50 céntimos', 500 -> 'billete de 5 euros'. */
    function denom(l, cents) {
        if (cents >= 500) return t(l, 'dName_nN', { n: cents / 100 });
        if (cents >= 100) return cents === 100 ? t(l, 'dName_e1') : t(l, 'dName_eN', { n: cents / 100 });
        return cents === 1 ? t(l, 'dName_c1') : t(l, 'dName_cN', { n: cents });
    }

    return { UI, TOPICS, LANGS, lang, fmt, t, topic, denom };
}));
