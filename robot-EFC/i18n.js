/**
 * Programa al robot: interface strings, lessons, block names, grid description and step text in es, en and eu.
 * gl, ca and fr fall back to Spanish. The Basque texts (eu) were written without a native reviewer and need a fluent reader to check them.
 * Placeholders: {n} {m} {a} {b} {c} {r} {w} {h} {dir} {color} {list} {res} {where}.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.RobotI18n = factory();
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const UI = {
        es: {
            title: 'Programa al robot', sub: 'Dale órdenes al robot con bloques para que llegue a la meta. Primero la idea, luego los retos.',
            ageLabel: 'Edad', ladderTitle: 'Retos', modeLabel: 'Modo', modeLadder: 'Retos', modeEndless: 'Sin fin', endlessStart: 'Empezar sin fin',
            endlessNote: 'Retos nuevos cada vez, sin repetir ninguno en esta sesión.',
            level: 'Nivel {n}', levelStars: 'Nivel {n}: {s} de 3 estrellas', levelNone: 'Nivel {n}: sin estrellas aún', learned: '{n} de 3 estrellas', noStars: 'Sin estrellas',
            saved: 'Tu progreso se guarda en este dispositivo.', basqueNote: 'Los textos en euskera necesitan la revisión de una persona que lo hable con fluidez.',
            quit: 'Salir', hint: 'Pista', rule: 'La idea', run: 'Ejecutar', step: 'Paso a paso', reset: 'Reiniciar', speed: 'Velocidad',
            speedSlow: 'Lenta', speedNormal: 'Normal', speedFast: 'Rápida', finish: 'Terminar',
            blocksCount: 'Bloques {n} de {m}', program: 'Programa', fnTitle: 'Función', mapLabel: 'Mapa del robot', paletteLabel: 'Bloques para añadir', paletteHelp: 'Toca un bloque para añadirlo a tu programa.',
            editLabel: 'Editar el bloque elegido', moveUp: 'Subir', moveDown: 'Bajar', remove: 'Borrar', selected: 'Bloque elegido: {b}. Los nuevos irán después de él.',
            noSelection: 'Los bloques nuevos se añaden a: {where}.', emptyList: 'Vacío: toca un bloque de arriba para añadirlo.', addHere: 'Añadir aquí', addHereTo: 'Añadir aquí: {where}',
            moreTimes: 'Una vez más', fewerTimes: 'Una vez menos', timesLabel: 'Repeticiones',
            where_main: 'el programa', where_fn: 'la función', where_body: 'dentro de Repetir', where_then: 'dentro de «entonces»', where_else: 'dentro de «si no»',
            b_fwd: 'Avanzar', b_left: 'Girar a la izquierda', b_right: 'Girar a la derecha', b_repeat: 'Repetir {n} veces', b_if: 'Si pisa {color}', b_call: 'Llamar a la función',
            thenLabel: 'entonces', elseLabel: 'si no',
            c_r: 'rojo', c_b: 'azul', c_y: 'amarillo', dir_0: 'arriba (norte)', dir_1: 'a la derecha (este)', dir_2: 'abajo (sur)', dir_3: 'a la izquierda (oeste)',
            descMap: 'Mapa de {w} columnas por {h} filas.', descStart: 'El robot empieza en la columna {c}, fila {r}, mirando {dir}.', descGoal: 'La meta está en la columna {c}, fila {r}.',
            descStars: 'Estrellas en: {list}.', descWalls: 'Muros en: {list}.', descColor: 'Casillas de color {color} en: {list}.', descPos: 'columna {c}, fila {r}',
            ready: 'Listo. El robot espera en la columna {c}, fila {r}, mirando {dir}.',
            tr_fwd: 'Paso {n}: avanzar, ahora en la columna {c}, fila {r}.', tr_left: 'Paso {n}: girar a la izquierda, mira {dir}.', tr_right: 'Paso {n}: girar a la derecha, mira {dir}.',
            tr_repeat: 'Paso {n}: repetir {k} veces.', tr_if_yes: 'Paso {n}: ¿pisa {color}? Sí, hace lo de «entonces».', tr_if_no: 'Paso {n}: ¿pisa {color}? No, hace lo de «si no».',
            tr_call: 'Paso {n}: llamar a la función.', tr_star: ' ¡Estrella recogida!', tr_wall: 'Paso {n}: ¡choca con un muro!', tr_edge: 'Paso {n}: ¡se sale del mapa!', tr_depth: 'Paso {n}: la función se llama demasiadas veces.',
            tr_end: 'Fin del programa.', tr_title: 'Rastro de pasos',
            r_won: '¡Lo conseguiste con {n} bloques!', r_lost: 'El programa terminó, pero el robot no está en la meta (columna {c}, fila {r}).', r_stars: 'Faltan estrellas por recoger: llevas {a} de {b}.',
            r_wall: 'El robot chocó con un muro en el paso {n}.', r_edge: 'El robot se salió del mapa en el paso {n}.', r_limit: 'El programa no termina: se paró tras {n} pasos. ¿Hay un bucle que no acaba?',
            r_depth: 'La función se llama a sí misma demasiadas veces y se paró.', r_empty: 'Añade algún bloque antes de ejecutar.', r_budget: 'Ya no caben más bloques: el máximo es {n}.',
            r_invalid: 'Este programa no se puede ejecutar. Reinicia el nivel.', r_maxRepeat: 'No se puede repetir más de {n} veces.', r_minRepeat: 'Repetir necesita al menos 2 veces.',
            hw_main: 'en el programa', hw_fn: 'en la función', hw_body: 'dentro de Repetir', hw_then: 'dentro de «entonces»', hw_else: 'dentro de «si no»',
            h_add: 'Siguiente: añade «{b}» {where}.', h_remove: 'Quita el bloque número {n} {where}.', h_times: 'Cambia las repeticiones del bloque número {n} {where} a {m}.', h_done: 'Tu programa ya es el que yo haría: ¡ejecútalo!', h_none: 'Sin pista: ejecuta tu programa.',
            endTitle: '¡Nivel superado!', endText: 'Usaste {n} bloques. Con {m} se puede.', endPerfect: 'Usaste {n} bloques: ¡el mínimo posible!', next: 'Siguiente nivel', again: 'Jugar otra vez', home: 'Inicio', improve: 'Mejorar',
            endlessNext: 'Otro reto', noMore: 'Has completado todos los retos de esta edad. Prueba el modo sin fin.', exhaustedTitle: 'No quedan retos nuevos',
            lessonGo: 'Entendido, a jugar', lessonExamples: 'Ejemplos', lessonResult: 'Resultado',
            loadError: 'No se pudieron cargar los niveles. Recarga la página.',
            ach_ro_first: 'Primer nivel superado', ach_ro_stars3: 'Tres estrellas', ach_ro_repeat: 'Maestro de bucles', ach_ro_if: 'Detective de colores', ach_ro_fn: 'Creador de funciones', ach_ro_endless5: 'Cinco retos sin fin',
            debugOpen: 'El modo «Arregla el programa» llegará más adelante.',
        },
        en: {
            title: 'Program the robot', sub: 'Give the robot orders with blocks so it reaches the goal. The idea first, then the challenges.',
            ageLabel: 'Age', ladderTitle: 'Challenges', modeLabel: 'Mode', modeLadder: 'Challenges', modeEndless: 'Endless', endlessStart: 'Start endless',
            endlessNote: 'New challenges every time, none repeated in this session.',
            level: 'Level {n}', levelStars: 'Level {n}: {s} of 3 stars', levelNone: 'Level {n}: no stars yet', learned: '{n} of 3 stars', noStars: 'No stars',
            saved: 'Your progress is saved on this device.', basqueNote: 'The Basque texts need a fluent speaker to review them.',
            quit: 'Leave', hint: 'Hint', rule: 'The idea', run: 'Run', step: 'Step by step', reset: 'Reset', speed: 'Speed',
            speedSlow: 'Slow', speedNormal: 'Normal', speedFast: 'Fast', finish: 'Finish',
            blocksCount: 'Blocks {n} of {m}', program: 'Program', fnTitle: 'Function', mapLabel: 'Robot map', paletteLabel: 'Blocks to add', paletteHelp: 'Tap a block to add it to your program.',
            editLabel: 'Edit the chosen block', moveUp: 'Move up', moveDown: 'Move down', remove: 'Delete', selected: 'Chosen block: {b}. New ones go after it.',
            noSelection: 'New blocks are added to: {where}.', emptyList: 'Empty: tap a block above to add it.', addHere: 'Add here', addHereTo: 'Add here: {where}',
            moreTimes: 'One more time', fewerTimes: 'One time less', timesLabel: 'Repetitions',
            where_main: 'the program', where_fn: 'the function', where_body: 'inside Repeat', where_then: 'inside "then"', where_else: 'inside "else"',
            b_fwd: 'Forward', b_left: 'Turn left', b_right: 'Turn right', b_repeat: 'Repeat {n} times', b_if: 'If on {color}', b_call: 'Call the function',
            thenLabel: 'then', elseLabel: 'else',
            c_r: 'red', c_b: 'blue', c_y: 'yellow', dir_0: 'up (north)', dir_1: 'right (east)', dir_2: 'down (south)', dir_3: 'left (west)',
            descMap: 'Map of {w} columns by {h} rows.', descStart: 'The robot starts at column {c}, row {r}, facing {dir}.', descGoal: 'The goal is at column {c}, row {r}.',
            descStars: 'Stars at: {list}.', descWalls: 'Walls at: {list}.', descColor: '{color} tiles at: {list}.', descPos: 'column {c}, row {r}',
            ready: 'Ready. The robot waits at column {c}, row {r}, facing {dir}.',
            tr_fwd: 'Step {n}: forward, now at column {c}, row {r}.', tr_left: 'Step {n}: turn left, facing {dir}.', tr_right: 'Step {n}: turn right, facing {dir}.',
            tr_repeat: 'Step {n}: repeat {k} times.', tr_if_yes: 'Step {n}: on {color}? Yes, so it does the "then" part.', tr_if_no: 'Step {n}: on {color}? No, so it does the "else" part.',
            tr_call: 'Step {n}: call the function.', tr_star: ' Star collected!', tr_wall: 'Step {n}: it hits a wall!', tr_edge: 'Step {n}: it goes off the map!', tr_depth: 'Step {n}: the function calls itself too many times.',
            tr_end: 'End of the program.', tr_title: 'Step trace',
            r_won: 'You did it with {n} blocks!', r_lost: 'The program ended, but the robot is not on the goal (column {c}, row {r}).', r_stars: 'Some stars are missing: you have {a} of {b}.',
            r_wall: 'The robot hit a wall at step {n}.', r_edge: 'The robot went off the map at step {n}.', r_limit: 'The program never ends: it stopped after {n} steps. Is there a loop that does not finish?',
            r_depth: 'The function calls itself too many times and was stopped.', r_empty: 'Add some blocks before running.', r_budget: 'No more blocks fit: the maximum is {n}.',
            r_invalid: 'This program cannot run. Reset the level.', r_maxRepeat: 'You cannot repeat more than {n} times.', r_minRepeat: 'Repeat needs at least 2 times.',
            hw_main: 'in the program', hw_fn: 'in the function', hw_body: 'inside Repeat', hw_then: 'inside "then"', hw_else: 'inside "else"',
            h_add: 'Next: add "{b}" {where}.', h_remove: 'Remove block number {n} {where}.', h_times: 'Change the repetitions of block number {n} {where} to {m}.', h_done: 'Your program is the one I would write: run it!', h_none: 'No hint: run your program.',
            endTitle: 'Level complete!', endText: 'You used {n} blocks. It can be done with {m}.', endPerfect: 'You used {n} blocks: the fewest possible!', next: 'Next level', again: 'Play again', home: 'Home', improve: 'Improve',
            endlessNext: 'Another challenge', noMore: 'You finished every challenge for this age. Try endless mode.', exhaustedTitle: 'No new challenges left',
            lessonGo: 'Got it, let us play', lessonExamples: 'Examples', lessonResult: 'Result',
            loadError: 'The levels could not be loaded. Reload the page.',
            ach_ro_first: 'First level done', ach_ro_stars3: 'Three stars', ach_ro_repeat: 'Loop master', ach_ro_if: 'Colour detective', ach_ro_fn: 'Function maker', ach_ro_endless5: 'Five endless challenges',
            debugOpen: 'The "Fix the program" mode is coming later.',
        },
        eu: {
            title: 'Programatu robota', sub: 'Eman aginduak robotari blokeekin, helburura irits dadin. Lehenengo ideia, gero erronkak.',
            ageLabel: 'Adina', ladderTitle: 'Erronkak', modeLabel: 'Modua', modeLadder: 'Erronkak', modeEndless: 'Amaigabea', endlessStart: 'Hasi amaigabea',
            endlessNote: 'Aldi bakoitzean erronka berriak, saio honetan bat ere errepikatu gabe.',
            level: '{n}. maila', levelStars: '{n}. maila: 3 izarretatik {s}', levelNone: '{n}. maila: izarrik gabe', learned: '3 izarretatik {n}', noStars: 'Izarrik ez',
            saved: 'Zure aurrerapena gailu honetan gordetzen da.', basqueNote: 'Euskarazko testuak euskaraz ondo dakien pertsona batek berrikusi behar ditu.',
            quit: 'Irten', hint: 'Pista', rule: 'Ideia', run: 'Exekutatu', step: 'Urratsez urrats', reset: 'Berrezarri', speed: 'Abiadura',
            speedSlow: 'Motela', speedNormal: 'Arrunta', speedFast: 'Azkarra', finish: 'Amaitu',
            blocksCount: '{n} bloke {m}tik', program: 'Programa', fnTitle: 'Funtzioa', mapLabel: 'Robotaren mapa', paletteLabel: 'Gehitzeko blokeak', paletteHelp: 'Sakatu bloke bat zure programan gehitzeko.',
            editLabel: 'Editatu aukeratutako blokea', moveUp: 'Igo', moveDown: 'Jaitsi', remove: 'Ezabatu', selected: 'Aukeratutako blokea: {b}. Berriak haren ondoren joango dira.',
            noSelection: 'Bloke berriak hemen gehituko dira: {where}.', emptyList: 'Hutsik: sakatu goiko bloke bat gehitzeko.', addHere: 'Gehitu hemen', addHereTo: 'Gehitu hemen: {where}',
            moreTimes: 'Behin gehiago', fewerTimes: 'Behin gutxiago', timesLabel: 'Errepikapenak',
            where_main: 'programa', where_fn: 'funtzioa', where_body: 'Errepikatu blokearen barruan', where_then: '«orduan» barruan', where_else: '«bestela» barruan',
            b_fwd: 'Aurrera', b_left: 'Ezkerrera biratu', b_right: 'Eskuinera biratu', b_repeat: 'Errepikatu {n} aldiz', b_if: '{color} pisatzen badu', b_call: 'Funtzioari deitu',
            thenLabel: 'orduan', elseLabel: 'bestela',
            c_r: 'gorria', c_b: 'urdina', c_y: 'horia', dir_0: 'gora (iparra)', dir_1: 'eskuinera (ekialdea)', dir_2: 'behera (hegoa)', dir_3: 'ezkerrera (mendebaldea)',
            descMap: '{w} zutabeko eta {h} errenkadako mapa.', descStart: 'Robota {c}. zutabean, {r}. errenkadan hasten da, {dir} begira.', descGoal: 'Helburua {c}. zutabean, {r}. errenkadan dago.',
            descStars: 'Izarrak hemen: {list}.', descWalls: 'Hormak hemen: {list}.', descColor: '{color} laukiak hemen: {list}.', descPos: '{c}. zutabea, {r}. errenkada',
            ready: 'Prest. Robota {c}. zutabean, {r}. errenkadan dago, {dir} begira.',
            tr_fwd: '{n}. urratsa: aurrera, orain {c}. zutabean, {r}. errenkadan.', tr_left: '{n}. urratsa: ezkerrera biratu, {dir} begira.', tr_right: '{n}. urratsa: eskuinera biratu, {dir} begira.',
            tr_repeat: '{n}. urratsa: errepikatu {k} aldiz.', tr_if_yes: '{n}. urratsa: {color} pisatzen du? Bai, «orduan» egiten du.', tr_if_no: '{n}. urratsa: {color} pisatzen du? Ez, «bestela» egiten du.',
            tr_call: '{n}. urratsa: funtzioari deitu.', tr_star: ' Izarra jaso da!', tr_wall: '{n}. urratsa: horma jotzen du!', tr_edge: '{n}. urratsa: mapatik irteten da!', tr_depth: '{n}. urratsa: funtzioak bere buruari gehiegitan deitzen dio.',
            tr_end: 'Programaren amaiera.', tr_title: 'Urratsen arrastoa',
            r_won: 'Lortu duzu {n} blokerekin!', r_lost: 'Programa amaitu da, baina robota ez dago helburuan ({c}. zutabea, {r}. errenkada).', r_stars: 'Izar batzuk falta dira: {b}tik {a} dituzu.',
            r_wall: 'Robotak horma jo du {n}. urratsean.', r_edge: 'Robota mapatik irten da {n}. urratsean.', r_limit: 'Programa ez da amaitzen: {n} urratsen ondoren gelditu da. Bukatzen ez den begiztarik dago?',
            r_depth: 'Funtzioak bere buruari gehiegitan deitzen dio eta gelditu da.', r_empty: 'Gehitu bloke batzuk exekutatu aurretik.', r_budget: 'Ez da bloke gehiagorako lekurik: gehienez {n}.',
            r_invalid: 'Programa hau ezin da exekutatu. Berrezarri maila.', r_maxRepeat: 'Ezin da {n} aldiz baino gehiago errepikatu.', r_minRepeat: 'Errepikatzeak gutxienez 2 aldi behar ditu.',
            hw_main: 'programan', hw_fn: 'funtzioan', hw_body: 'Errepikatu blokearen barruan', hw_then: '«orduan» barruan', hw_else: '«bestela» barruan',
            h_add: 'Hurrengoa: gehitu «{b}» hemen: {where}.', h_remove: 'Kendu {n}. blokea hemen: {where}.', h_times: 'Aldatu {n}. blokearen errepikapenak hemen: {where}. Jarri {m}.', h_done: 'Zure programa nik egingo nukeena da: exekutatu!', h_none: 'Pistarik ez: exekutatu zure programa.',
            endTitle: 'Maila gaindituta!', endText: '{n} bloke erabili dituzu. {m}rekin egin daiteke.', endPerfect: '{n} bloke erabili dituzu: ahalik eta gutxien!', next: 'Hurrengo maila', again: 'Berriro jolastu', home: 'Hasiera', improve: 'Hobetu',
            endlessNext: 'Beste erronka bat', noMore: 'Adin honetako erronka guztiak amaitu dituzu. Probatu modu amaigabea.', exhaustedTitle: 'Ez dago erronka berririk',
            lessonGo: 'Ulertu dut, jolastera', lessonExamples: 'Adibideak', lessonResult: 'Emaitza',
            loadError: 'Ezin izan dira mailak kargatu. Kargatu berriro orria.',
            ach_ro_first: 'Lehen maila gaindituta', ach_ro_stars3: 'Hiru izar', ach_ro_repeat: 'Begizten maisua', ach_ro_if: 'Koloreen detektibea', ach_ro_fn: 'Funtzioen egilea', ach_ro_endless5: 'Bost erronka amaigabe',
            debugOpen: '«Konpondu programa» modua geroago iritsiko da.',
        },
    };

    const LESSONS = {
        es: {
            seq: { title: 'Dar órdenes en orden', body: 'Un programa es una lista de órdenes. El robot hace una orden detrás de otra, de arriba abajo, sin saltarse ninguna. Cuenta los pasos con cuidado: avanzar lo mueve una casilla y girar solo cambia hacia dónde mira.',
                ex1: 'Avanzar, avanzar: el robot recorre dos casillas hacia donde mira.', ex2: 'Avanzar, girar a la derecha, avanzar: hace una esquina.' },
            collect: { title: 'Recoger estrellas', body: 'Las estrellas se recogen al pasar por encima. Para ganar hay que recoger todas y terminar el programa dentro de la meta. Piensa en el camino antes de poner los bloques.',
                ex1: 'Si una estrella está en tu camino, avanzar la recoge sin más.', ex2: 'Si está a un lado, gira, avanza para recogerla y vuelve a girar hacia la meta.' },
            repeat: { title: 'Repetir en vez de copiar', body: 'Cuando una orden se repite, no hace falta copiarla: el bloque Repetir hace varias veces lo que lleva dentro. Así los programas son más cortos. Los bloques nuevos entran dentro de Repetir hasta que vuelvas a tocar «Añadir aquí» del programa.',
                ex1: 'Repetir 4 veces «avanzar» es lo mismo que cuatro bloques de avanzar, pero cuenta como 2 bloques.', ex2: 'Repetir 3 veces «avanzar, girar a la derecha» dibuja tres lados de un cuadrado.' },
            if: { title: 'Decidir según el color', body: 'El bloque «Si pisa…» mira el color de la casilla donde está el robot. Si coincide, hace lo de «entonces»; si no, hace lo de «si no». Dentro de un bucle, una sola decisión sirve para todas las casillas.',
                ex1: 'Repetir: avanzar, y si pisa rojo girar a la derecha. El robot gira solo en las casillas rojas.', ex2: 'Con «si no» puedes hacer otra cosa: si pisa rojo gira a la derecha y, si no, a la izquierda.' },
            nest: { title: 'Bucles dentro de bucles', body: 'Un bucle puede llevar otro bucle dentro. El de fuera repite todo lo de dentro. Sirve para recorrer los lados de una figura: el de dentro avanza el lado y el de fuera lo repite girando.',
                ex1: 'Repetir 3 veces (repetir 3 veces avanzar, girar): tres lados de un cuadrado de lado 3.', ex2: 'Cambia el número de dentro para hacer lados más largos o más cortos.' },
            fn: { title: 'Funciones: una orden con nombre', body: 'Una función es un grupo de bloques guardado aparte. Se escribe una vez en el cuadro de la función y se usa con «Llamar a la función» tantas veces como quieras. Si cambias la función, cambian todas las llamadas.',
                ex1: 'Función: avanzar, avanzar, girar. Llamarla tres veces recorre tres lados de un cuadrado.', ex2: 'Entre llamada y llamada puedes poner otros bloques, como girar a la izquierda.' },
        },
        en: {
            seq: { title: 'Giving orders in order', body: 'A program is a list of orders. The robot does one order after another, from top to bottom, without skipping any. Count the steps carefully: forward moves one tile and turning only changes where it faces.',
                ex1: 'Forward, forward: the robot walks two tiles the way it faces.', ex2: 'Forward, turn right, forward: it makes a corner.' },
            collect: { title: 'Collecting stars', body: 'Stars are collected by walking over them. To win you must collect all of them and end the program on the goal. Think about the path before placing blocks.',
                ex1: 'If a star is on your path, moving forward collects it.', ex2: 'If it is to one side, turn, step to collect it and turn again towards the goal.' },
            repeat: { title: 'Repeat instead of copying', body: 'When an order repeats you do not need to copy it: the Repeat block does what is inside it several times, so programs get shorter. New blocks go inside Repeat until you tap "Add here" on the program again.',
                ex1: 'Repeat 4 times "forward" is the same as four forward blocks, but it counts as 2 blocks.', ex2: 'Repeat 3 times "forward, turn right" draws three sides of a square.' },
            if: { title: 'Deciding by colour', body: 'The "If on..." block looks at the colour of the tile the robot stands on. If it matches, it does the "then" part; if not, the "else" part. Inside a loop, one decision works for every tile.',
                ex1: 'Repeat: forward, and if on red turn right. The robot turns only on red tiles.', ex2: 'With "else" you can do something different: on red turn right, otherwise turn left.' },
            nest: { title: 'Loops inside loops', body: 'A loop can hold another loop. The outer one repeats everything inside. It is useful to walk the sides of a shape: the inner loop walks one side and the outer one repeats it, turning.',
                ex1: 'Repeat 3 times (repeat 3 times forward, turn): three sides of a square of side 3.', ex2: 'Change the inner number to make longer or shorter sides.' },
            fn: { title: 'Functions: an order with a name', body: 'A function is a group of blocks kept apart. You write it once in the function box and use it with "Call the function" as many times as you want. If you change the function, every call changes.',
                ex1: 'Function: forward, forward, turn. Calling it three times walks three sides of a square.', ex2: 'Between calls you can put other blocks, like turn left.' },
        },
        eu: {
            seq: { title: 'Aginduak ordenan ematen', body: 'Programa agindu-zerrenda bat da. Robotak agindu bat egiten du bestearen ondoren, goitik behera, bat ere saltatu gabe. Kontatu urratsak kontuz: aurrera egiteak lauki bat mugitzen du eta biratzeak norantza aldatzen du bakarrik.',
                ex1: 'Aurrera, aurrera: robotak bi lauki egiten ditu begiratzen duen aldera.', ex2: 'Aurrera, eskuinera biratu, aurrera: izkina bat egiten du.' },
            collect: { title: 'Izarrak jasotzen', body: 'Izarrak gainetik pasatuz jasotzen dira. Irabazteko guztiak jaso behar dira eta programa helburuan amaitu. Pentsatu bidea blokeak jarri aurretik.',
                ex1: 'Izarra zure bidean badago, aurrera egitean jasotzen da.', ex2: 'Alde batean badago, biratu, egin urrats bat jasotzeko eta biratu berriro helburuaren aldera.' },
            repeat: { title: 'Kopiatu beharrean errepikatu', body: 'Agindu bat errepikatzen denean ez da kopiatu behar: Errepikatu blokeak barruan duena hainbat aldiz egiten du, eta programak laburragoak dira. Bloke berriak Errepikatu barruan sartzen dira, programako «Gehitu hemen» berriro sakatu arte.',
                ex1: '«Aurrera» 4 aldiz errepikatzea lau aurrera bloke jartzea bezala da, baina 2 bloke dira.', ex2: '«Aurrera, eskuinera biratu» 3 aldiz errepikatuta, karratu baten hiru alde marrazten dira.' },
            if: { title: 'Kolorearen arabera erabaki', body: '«Pisatzen badu…» blokeak robota dagoen laukiaren kolorea begiratzen du. Bat badator, «orduan» egiten du; bestela, «bestela» egiten du. Begizta baten barruan, erabaki bakar batek lauki guztietarako balio du.',
                ex1: 'Errepikatu: aurrera, eta gorria pisatzen badu, eskuinera biratu. Robota lauki gorrietan bakarrik biratzen da.', ex2: '«Bestela» erabiliz beste zerbait egin dezakezu: gorria bada eskuinera biratu eta, bestela, ezkerrera.' },
            nest: { title: 'Begiztak begiztetan', body: 'Begizta batek beste begizta bat eraman dezake barruan. Kanpokoak barruko guztia errepikatzen du. Irudi baten aldeak ibiltzeko balio du: barrukoak alde bat egiten du eta kanpokoak errepikatu egiten du, biratuz.',
                ex1: '3 aldiz errepikatu (3 aldiz errepikatu aurrera, biratu): 3 neurriko karratu baten hiru alde.', ex2: 'Aldatu barruko zenbakia alde luzeagoak edo laburragoak egiteko.' },
            fn: { title: 'Funtzioak: izena duen agindua', body: 'Funtzioa bereizita gordetako bloke-multzo bat da. Behin idazten da funtzioaren koadroan eta «Funtzioari deitu» blokearekin nahi adina aldiz erabiltzen da. Funtzioa aldatzen baduzu, deitze guztiak aldatzen dira.',
                ex1: 'Funtzioa: aurrera, aurrera, biratu. Hiru aldiz deituta, karratu baten hiru alde egiten dira.', ex2: 'Deien artean beste bloke batzuk jar ditzakezu, adibidez ezkerrera biratu.' },
        },
    };

    const LANGS = Object.keys(UI);
    const lang = l => { const c = String(l || 'es').slice(0, 2); return UI[c] ? c : 'es'; };
    const fmt = (s, vars) => String(s).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? vars[k] : m));
    function t(l, key, vars) { const d = UI[lang(l)]; return fmt(d[key] != null ? d[key] : UI.es[key], vars); }
    function lesson(l, concept) { const d = LESSONS[lang(l)]; return d[concept] || LESSONS.es[concept]; }

    const pos = (l, p) => t(l, 'descPos', { c: p[0], r: p[1] });
    const list = (l, cells) => cells.map(p => pos(l, p)).join('; ');

    /** Text description of a level from engine.facts(level): the grid for people who cannot see it. */
    function describe(l, f) {
        const parts = [t(l, 'descMap', { w: f.w, h: f.h }), t(l, 'descStart', { c: f.start[0], r: f.start[1], dir: t(l, 'dir_' + f.dir) }), t(l, 'descGoal', { c: f.goal[0], r: f.goal[1] })];
        if (f.stars.length) parts.push(t(l, 'descStars', { list: list(l, f.stars) }));
        if (f.walls.length) parts.push(t(l, 'descWalls', { list: list(l, f.walls) }));
        for (const c of ['r', 'b', 'y']) if (f.colors[c].length) parts.push(t(l, 'descColor', { color: t(l, 'c_' + c), list: list(l, f.colors[c]) }));
        return parts.join(' ');
    }

    /** Name of a block as shown on the button (the picture is added by the page). */
    function blockName(l, b) {
        if (b.t === 'repeat') return t(l, 'b_repeat', { n: b.n });
        if (b.t === 'if') return t(l, 'b_if', { color: t(l, 'c_' + b.c) });
        return t(l, 'b_' + ({ fwd: 'fwd', left: 'left', right: 'right', call: 'call' })[b.t]);
    }

    /** One line of the step trace from an interpreter event. `block` is the block that ran (for repeat counts). */
    function traceLine(l, ev, block) {
        const v = { n: ev.step, c: ev.x + 1, r: ev.y + 1, dir: t(l, 'dir_' + ev.d) };
        if (!ev.ok) return t(l, ev.reason === 'edge' ? 'tr_edge' : ev.reason === 'depth' ? 'tr_depth' : 'tr_wall', v);
        if (ev.t === 'repeat') return t(l, 'tr_repeat', Object.assign(v, { k: block ? block.n : '' }));
        if (ev.t === 'if') return t(l, ev.cond ? 'tr_if_yes' : 'tr_if_no', Object.assign(v, { color: block ? t(l, 'c_' + block.c) : '' }));
        return t(l, 'tr_' + ev.t, v) + (ev.star ? t(l, 'tr_star') : '');
    }

    return { UI, LESSONS, LANGS, lang, fmt, t, lesson, describe, blockName, traceLine };
}));
