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
            levelsBtn: 'Niveles', levelOf: 'Nivel {n} de {m}', prevLevel: 'Nivel anterior', nextLevel: 'Nivel siguiente', drawerTitle: 'Elige edad y modo', drawerClose: 'Cerrar', modePredict: 'Predecir',
            modeFix: 'Arreglar', modeComplete: 'Completar', modeCreate: 'Crear', task_predict: 'Mira el programa. ¿En qué casilla se queda el robot al terminar? Toca la casilla y pulsa «Comprobar».',
            task_fix: 'Este programa tiene un fallo. Ejecútalo, mira dónde se equivoca el robot y arréglalo.', task_complete: 'A este programa le faltan bloques. Añádelos para que el robot llegue a la meta.',
            task_create: 'Dibuja tu laberinto: elige una herramienta y toca las casillas.', task_mine: 'Este es tu laberinto. Ahora prográmalo.', check: 'Comprobar',
            pickCell: 'Toca primero la casilla donde crees que se queda el robot.', pickedCell: 'Casilla elegida: columna {c}, fila {r}.', cellLabel: 'Casilla columna {c}, fila {r}',
            p_right: '¡Acertaste! El robot se queda en esa casilla.', p_wrong: 'No era esa. El robot se queda en la columna {c}, fila {r}. Mira el rastro de pasos para ver por qué.',
            p_crash: ' Antes choca con un muro.', nextTask: 'Otro programa', preparing: 'Preparando…', noTask: 'No se pudo preparar otro. Prueba otra edad u otro modo.',
            robotBtn: 'Robot. Tócalo para ejecutar el programa', robotBtnReplay: 'Robot. Tócalo para repetir', undo: 'Deshacer', codeView: 'Ver como código', codeLabel: 'Programa como código, solo lectura',
            hint_look: 'Mira el mapa: ¿cuántas casillas hay hasta la meta y hacia dónde mira el robot?', hint_fix: 'Hay un fallo. Ejecuta el programa y mira en qué paso el robot hace algo raro.',
            idea_look: 'Empieza por el primer paso: ¿hacia dónde mira el robot y hacia dónde tiene que ir?',
            idea_repeat: 'Fíjate: hay un trozo que se repite. Un bloque de repetir o de «mientras» lo escribe una sola vez.', idea_if: 'El robot tiene que decidir según lo que ve. Prueba un bloque «Si…».',
            idea_fn: 'Hay un grupo de pasos que se repite igual. Guárdalo en la función y llámala.', idea_stars: 'Llegaste a la meta, pero faltan estrellas. Cambia el camino para pasar por todas.',
            idea_wall: 'El robot chocó. Mira el paso marcado: ¿hay que girar antes de avanzar?', idea_turn: 'Repasa cada giro: ¿izquierda o derecha desde donde mira el robot en ese momento?',
            b_ifw: 'Si hay un muro delante', b_while_f: 'Mientras el camino esté libre', b_while_n: 'Hasta llegar a la meta', where_while: 'dentro de Mientras', hw_while: 'dentro de Mientras',
            tr_while_yes: 'Paso {n}: {cond} Sí, repite lo de dentro.', tr_while_no: 'Paso {n}: {cond} No, sigue con lo siguiente.', cw_f: '¿El camino está libre?', cw_n: '¿Aún no está en la meta?',
            tr_if_w_yes: 'Paso {n}: ¿hay un muro delante? Sí, hace lo de «entonces».', tr_if_w_no: 'Paso {n}: ¿hay un muro delante? No, hace lo de «si no».', code_fwd: 'avanzar()',
            code_left: 'girar_izquierda()', code_right: 'girar_derecha()', code_call: 'f()', code_def: 'def f():', code_repeat: 'repetir {n} veces:', code_else: 'si no:', code_pass: 'nada',
            code_if_r: 'si pisa_rojo:', code_if_b: 'si pisa_azul:', code_if_y: 'si pisa_amarillo:', code_if_w: 'si hay_muro_delante:', code_while_f: 'mientras camino_libre:',
            code_while_n: 'hasta llegar_a_la_meta:', toolLabel: 'Herramienta', tool_start: 'Robot', tool_goal: 'Meta', tool_wall: 'Muro', tool_floor: 'Suelo', tool_star: 'Estrella', tool_r: 'Rojo',
            tool_b: 'Azul', tool_y: 'Amarillo', tile_floor: 'suelo', tile_wall: 'muro', tile_goal: 'meta', tile_star: 'estrella', tile_start: 'robot', tile_r: 'casilla roja', tile_b: 'casilla azul',
            tile_y: 'casilla amarilla', editCell: 'Casilla columna {c}, fila {r}: {what}', sizeLabel: 'Tamaño', sizeOpt: '{n} por {n}', tryMaze: 'Probar mi laberinto', share: 'Compartir',
            loadCode: 'Cargar código', clearAll: 'Borrar todo', codeFieldLabel: 'Código del laberinto', copyLink: 'Copiar enlace', copied: 'Enlace copiado.', editMaze: 'Editar mi laberinto',
            shareHelp: 'Pasa este código o este enlace a otra persona para que juegue tu laberinto.', e_start: 'Falta el robot.', e_goal: 'Falta la meta.',
            e_unsolvable: 'Con este laberinto el robot no puede llegar a la meta ni a todas las estrellas. Abre un camino.', e_hard: 'Es demasiado difícil para esta edad. Hazlo más sencillo.', e_stars: 'Hay demasiadas estrellas. Deja 3 o 4 como máximo.',
            e_code: 'Ese código no vale.', e_size: 'Ese tamaño no vale.', e_shape: 'Ese laberinto no es válido.', mazeOk: 'Se puede resolver con {n} bloques. Ahora prográmalo.', loaded: 'Laberinto cargado.',
            tryExample: 'Probar este ejemplo', exampleLoaded: 'Ejemplo cargado. Ejecútalo y luego cámbialo.', hideIdea: 'Entendido', endTitleFix: '¡Arreglado!', endTitleDone: '¡Completado!',
            endTitleRight: '¡Acertaste!', endTitleMine: '¡Tu laberinto resuelto!', endFixText: 'Lo conseguiste con {n} bloques.',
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
            levelsBtn: 'Levels', levelOf: 'Level {n} of {m}', prevLevel: 'Previous level', nextLevel: 'Next level', drawerTitle: 'Choose age and mode', drawerClose: 'Close', modePredict: 'Predict',
            modeFix: 'Fix', modeComplete: 'Complete', modeCreate: 'Create', task_predict: 'Look at the program. Which tile does the robot stop on? Tap the tile and press "Check".',
            task_fix: 'This program has a bug. Run it, see where the robot goes wrong and fix it.', task_complete: 'This program is missing blocks. Add them so the robot reaches the goal.',
            task_create: 'Draw your maze: pick a tool and tap the tiles.', task_mine: 'This is your maze. Now program it.', check: 'Check', pickCell: 'First tap the tile where you think the robot stops.',
            pickedCell: 'Chosen tile: column {c}, row {r}.', cellLabel: 'Tile column {c}, row {r}', p_right: 'Right! The robot stops on that tile.',
            p_wrong: 'Not that one. The robot stops at column {c}, row {r}. Read the step trace to see why.', p_crash: ' It hits a wall first.', nextTask: 'Another program', preparing: 'Getting ready…',
            noTask: 'Could not prepare another one. Try another age or mode.', robotBtn: 'Robot. Tap it to run the program', robotBtnReplay: 'Robot. Tap it to replay', undo: 'Undo', codeView: 'See as code',
            codeLabel: 'Program as code, read only', hint_look: 'Look at the map: how many tiles are there to the goal and which way does the robot face?',
            hint_fix: 'There is a bug. Run the program and see at which step the robot does something odd.', idea_look: 'Start with the first step: which way does the robot face and which way must it go?',
            idea_repeat: 'Notice that a part repeats. A Repeat or While block writes it only once.', idea_if: 'The robot has to decide by what it sees. Try an "If..." block.',
            idea_fn: 'A group of steps repeats exactly. Keep it in the function and call it.', idea_stars: 'You reached the goal but stars are missing. Change the path to pass through all of them.',
            idea_wall: 'The robot crashed. Look at the marked step: do you need to turn before moving?', idea_turn: 'Check each turn: left or right from where the robot faces at that moment?',
            b_ifw: 'If there is a wall ahead', b_while_f: 'While the way is clear', b_while_n: 'Until the goal', where_while: 'inside While', hw_while: 'inside While',
            tr_while_yes: 'Step {n}: {cond} Yes, so it repeats what is inside.', tr_while_no: 'Step {n}: {cond} No, so it goes on.', cw_f: 'Is the way clear?', cw_n: 'Not on the goal yet?',
            tr_if_w_yes: 'Step {n}: a wall ahead? Yes, so it does the "then" part.', tr_if_w_no: 'Step {n}: a wall ahead? No, so it does the "else" part.', code_fwd: 'forward()', code_left: 'turn_left()',
            code_right: 'turn_right()', code_call: 'f()', code_def: 'def f():', code_repeat: 'repeat {n} times:', code_else: 'else:', code_pass: 'pass', code_if_r: 'if on_red:', code_if_b: 'if on_blue:',
            code_if_y: 'if on_yellow:', code_if_w: 'if wall_ahead:', code_while_f: 'while path_clear:', code_while_n: 'until on_goal:', toolLabel: 'Tool', tool_start: 'Robot', tool_goal: 'Goal',
            tool_wall: 'Wall', tool_floor: 'Floor', tool_star: 'Star', tool_r: 'Red', tool_b: 'Blue', tool_y: 'Yellow', tile_floor: 'floor', tile_wall: 'wall', tile_goal: 'goal', tile_star: 'star',
            tile_start: 'robot', tile_r: 'red tile', tile_b: 'blue tile', tile_y: 'yellow tile', editCell: 'Tile column {c}, row {r}: {what}', sizeLabel: 'Size', sizeOpt: '{n} by {n}', tryMaze: 'Try my maze',
            share: 'Share', loadCode: 'Load code', clearAll: 'Clear all', codeFieldLabel: 'Maze code', copyLink: 'Copy link', copied: 'Link copied.', editMaze: 'Edit my maze',
            shareHelp: 'Send this code or link to someone so they can play your maze.', e_start: 'The robot is missing.', e_goal: 'The goal is missing.',
            e_unsolvable: 'In this maze the robot cannot reach the goal or all the stars. Open a path.', e_hard: 'It is too hard for this age. Make it simpler.', e_stars: 'There are too many stars. Keep 3 or 4 at most.', e_code: 'That code is not valid.',
            e_size: 'That size is not valid.', e_shape: 'That maze is not valid.', mazeOk: 'It can be solved with {n} blocks. Now program it.', loaded: 'Maze loaded.', tryExample: 'Try this example',
            exampleLoaded: 'Example loaded. Run it and then change it.', hideIdea: 'Got it', endTitleFix: 'Fixed!', endTitleDone: 'Completed!', endTitleRight: 'Right!', endTitleMine: 'Your maze solved!',
            endFixText: 'You did it with {n} blocks.',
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
            levelsBtn: 'Mailak', levelOf: '{n}. maila, {m}tik', prevLevel: 'Aurreko maila', nextLevel: 'Hurrengo maila', drawerTitle: 'Aukeratu adina eta modua', drawerClose: 'Itxi', modePredict: 'Asmatu',
            modeFix: 'Konpondu', modeComplete: 'Osatu', modeCreate: 'Sortu', task_predict: 'Begiratu programari. Zein laukitan gelditzen da robota amaitzean? Sakatu laukia eta sakatu «Egiaztatu».',
            task_fix: 'Programa honek akats bat du. Exekutatu, ikusi non huts egiten duen robotak eta konpondu.',
            task_complete: 'Programa honi blokeak falta zaizkio. Gehitu itzazu robota helburura irits dadin.', task_create: 'Marraztu zure labirintoa: aukeratu tresna bat eta sakatu laukiak.',
            task_mine: 'Hau zure labirintoa da. Orain programatu.', check: 'Egiaztatu', pickCell: 'Sakatu lehenengo robota non gelditzen dela uste duzun laukia.',
            pickedCell: 'Aukeratutako laukia: {c}. zutabea, {r}. errenkada.', cellLabel: '{c}. zutabea, {r}. errenkadako laukia', p_right: 'Asmatu duzu! Robota lauki horretan gelditzen da.',
            p_wrong: 'Ez zen hori. Robota {c}. zutabean, {r}. errenkadan gelditzen da. Begiratu urratsen arrastoa zergatia ikusteko.', p_crash: ' Aurretik horma jotzen du.', nextTask: 'Beste programa bat',
            preparing: 'Prestatzen…', noTask: 'Ezin izan da beste bat prestatu. Probatu beste adin edo modu bat.', robotBtn: 'Robota. Sakatu programa exekutatzeko',
            robotBtnReplay: 'Robota. Sakatu berriro egiteko', undo: 'Desegin', codeView: 'Ikusi kode gisa', codeLabel: 'Programa kode gisa, irakurtzeko soilik',
            hint_look: 'Begiratu mapari: zenbat lauki daude helburura arte eta nora begiratzen du robotak?',
            hint_fix: 'Akats bat dago. Exekutatu programa eta ikusi zein urratsetan egiten duen robotak zerbait arraroa.',
            idea_look: 'Hasi lehen urratsarekin: nora begiratzen du robotak eta nora joan behar du?',
            idea_repeat: 'Ohartu: zati bat errepikatzen da. Errepikatu edo «Bitartean» blokeak behin bakarrik idazten du.',
            idea_if: 'Robotak ikusten duenaren arabera erabaki behar du. Probatu «Baldin…» bloke bat.', idea_fn: 'Urrats-multzo bat berdin errepikatzen da. Gorde funtzioan eta deitu.',
            idea_stars: 'Helburura iritsi zara, baina izarrak falta dira. Aldatu bidea guztietatik pasatzeko.',
            idea_wall: 'Robotak talka egin du. Begiratu markatutako urratsari: biratu behar da aurrera egin aurretik?',
            idea_turn: 'Berrikusi bira bakoitza: ezkerrera edo eskuinera, robotak une horretan begiratzen duenetik?', b_ifw: 'Horma bat badago aurrean', b_while_f: 'Bidea libre dagoen bitartean',
            b_while_n: 'Helburura iritsi arte', where_while: 'Bitartean blokearen barruan', hw_while: 'Bitartean blokearen barruan', tr_while_yes: '{n}. urratsa: {cond} Bai, barrukoa errepikatzen du.',
            tr_while_no: '{n}. urratsa: {cond} Ez, aurrera jarraitzen du.', cw_f: 'Bidea libre dago?', cw_n: 'Oraindik ez dago helburuan?',
            tr_if_w_yes: '{n}. urratsa: horma bat aurrean? Bai, «orduan» egiten du.', tr_if_w_no: '{n}. urratsa: horma bat aurrean? Ez, «bestela» egiten du.', code_fwd: 'aurrera()',
            code_left: 'biratu_ezkerrera()', code_right: 'biratu_eskuinera()', code_call: 'f()', code_def: 'def f():', code_repeat: 'errepikatu {n} aldiz:', code_else: 'bestela:', code_pass: 'ezer_ez',
            code_if_r: 'baldin gorrian:', code_if_b: 'baldin urdinean:', code_if_y: 'baldin horian:', code_if_w: 'baldin horma_aurrean:', code_while_f: 'bitartean bide_librea:', code_while_n: 'helburura_arte:',
            toolLabel: 'Tresna', tool_start: 'Robota', tool_goal: 'Helburua', tool_wall: 'Horma', tool_floor: 'Zorua', tool_star: 'Izarra', tool_r: 'Gorria', tool_b: 'Urdina', tool_y: 'Horia',
            tile_floor: 'zorua', tile_wall: 'horma', tile_goal: 'helburua', tile_star: 'izarra', tile_start: 'robota', tile_r: 'lauki gorria', tile_b: 'lauki urdina', tile_y: 'lauki horia',
            editCell: '{c}. zutabea, {r}. errenkadako laukia: {what}', sizeLabel: 'Tamaina', sizeOpt: '{n} x {n}', tryMaze: 'Probatu nire labirintoa', share: 'Partekatu', loadCode: 'Kargatu kodea',
            clearAll: 'Garbitu dena', codeFieldLabel: 'Labirintoaren kodea', copyLink: 'Kopiatu esteka', copied: 'Esteka kopiatu da.', editMaze: 'Editatu nire labirintoa',
            shareHelp: 'Bidali kode edo esteka hau beste pertsona bati zure labirintoan jolas dezan.', e_start: 'Robota falta da.', e_goal: 'Helburua falta da.',
            e_unsolvable: 'Labirinto honetan robotak ezin du helburura edo izar guztietara iritsi. Ireki bide bat.', e_hard: 'Zailegia da adin honetarako. Egin errazagoa.', e_stars: 'Izar gehiegi daude. Utzi 3 edo 4 gehienez.', e_code: 'Kode hori ez da baliozkoa.',
            e_size: 'Tamaina hori ez da baliozkoa.', e_shape: 'Labirinto hori ez da baliozkoa.', mazeOk: '{n} blokerekin ebatz daiteke. Orain programatu.', loaded: 'Labirintoa kargatu da.',
            tryExample: 'Probatu adibide hau', exampleLoaded: 'Adibidea kargatu da. Exekutatu eta gero aldatu.', hideIdea: 'Ulertu dut', endTitleFix: 'Konponduta!', endTitleDone: 'Osatuta!',
            endTitleRight: 'Asmatu duzu!', endTitleMine: 'Zure labirintoa ebatzita!', endFixText: '{n} blokerekin lortu duzu.',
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
            while: { title: 'Mientras: repetir hasta que algo cambie', body: 'A veces no sabes cuántas veces repetir. El bloque «Mientras el camino esté libre» repite lo de dentro hasta que el robot tenga un muro delante. «Hasta llegar a la meta» repite hasta que el robot pise la meta. Así un solo bloque sirve para pasillos de cualquier largo.',
                ex1: 'Mientras el camino esté libre, avanzar: el robot recorre el pasillo entero.', ex2: 'Hasta llegar a la meta, avanzar: se para justo en la meta, aunque haya más suelo detrás.' },
            sense: { title: 'Mirar antes de decidir', body: 'El bloque «Si hay un muro delante» deja que el robot mire y decida solo. Dentro de un bucle sirve para dar la vuelta en cada esquina sin contar las casillas: avanza y, si hay muro delante, gira.',
                ex1: 'Repetir: avanzar, y si hay un muro delante girar a la derecha. El robot sigue el pasillo.', ex2: 'Con «si no» haces otra cosa cuando el camino sigue libre: avanzar.' },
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
            while: { title: 'While: repeat until something changes', body: 'Sometimes you do not know how many times to repeat. "While the way is clear" repeats what is inside until the robot has a wall ahead. "Until the goal" repeats until the robot steps on the goal. One block works for corridors of any length.',
                ex1: 'While the way is clear, go forward: the robot walks the whole corridor.', ex2: 'Until the goal, go forward: it stops right on the goal even if there is more floor behind.' },
            sense: { title: 'Look before deciding', body: 'The "If there is a wall ahead" block lets the robot look and decide by itself. Inside a loop it turns every corner without counting tiles: go forward and, if there is a wall ahead, turn.',
                ex1: 'Repeat: forward, and if there is a wall ahead turn right. The robot follows the corridor.', ex2: 'With "else" you do something different while the way is clear: go forward.' },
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
            while: { title: 'Bitartean: aldatu arte errepikatu', body: 'Batzuetan ez dakizu zenbat aldiz errepikatu. «Bidea libre dagoen bitartean» blokeak barrukoa errepikatzen du robotak horma bat aurrean izan arte. «Helburura iritsi arte» blokeak robota helburuan egon arte errepikatzen du. Bloke bakar batek edozein luzeratako pasabideetarako balio du.',
                ex1: 'Bidea libre dagoen bitartean, aurrera: robotak pasabide osoa egiten du.', ex2: 'Helburura iritsi arte, aurrera: helburuan bertan gelditzen da, atzean zoru gehiago egon arren.' },
            sense: { title: 'Begiratu erabaki aurretik', body: '«Horma bat badago aurrean» blokeak robotari begiratzen eta bere kabuz erabakitzen uzten dio. Begizta baten barruan izkina guztietan biratzeko balio du laukiak kontatu gabe: aurrera egin eta, horma badago aurrean, biratu.',
                ex1: 'Errepikatu: aurrera, eta horma badago aurrean, eskuinera biratu. Robotak pasabidea jarraitzen du.', ex2: '«Bestela» erabiliz beste zerbait egiten duzu bidea libre dagoenean: aurrera.' },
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
        if (b.t === 'if') return b.c === 'w' ? t(l, 'b_ifw') : t(l, 'b_if', { color: t(l, 'c_' + b.c) });
        if (b.t === 'while') return t(l, 'b_while_' + b.c);
        return t(l, 'b_' + ({ fwd: 'fwd', left: 'left', right: 'right', call: 'call' })[b.t]);
    }

    /** One line of the step trace from an interpreter event. `block` is the block that ran (for repeat counts). */
    function traceLine(l, ev, block) {
        const v = { n: ev.step, c: ev.x + 1, r: ev.y + 1, dir: t(l, 'dir_' + ev.d) };
        if (!ev.ok) return t(l, ev.reason === 'edge' ? 'tr_edge' : ev.reason === 'depth' ? 'tr_depth' : 'tr_wall', v);
        if (ev.t === 'repeat') return t(l, 'tr_repeat', Object.assign(v, { k: block ? block.n : '' }));
        if (ev.t === 'while') return t(l, ev.cond ? 'tr_while_yes' : 'tr_while_no', Object.assign(v, { cond: block ? t(l, 'cw_' + block.c) : '' }));
        if (ev.t === 'if' && block && block.c === 'w') return t(l, ev.cond ? 'tr_if_w_yes' : 'tr_if_w_no', v);
        if (ev.t === 'if') return t(l, ev.cond ? 'tr_if_yes' : 'tr_if_no', Object.assign(v, { color: block ? t(l, 'c_' + block.c) : '' }));
        return t(l, 'tr_' + ev.t, v) + (ev.star ? t(l, 'tr_star') : '');
    }

    const CODE_KEYS = ['fwd', 'left', 'right', 'call', 'def', 'repeat', 'else', 'pass', 'if_r', 'if_b', 'if_y', 'if_w', 'while_f', 'while_n'];
    /** Keyword table for RobotEngine.toCode in a language. */
    function codeWords(l) { const w = {}; for (const k of CODE_KEYS) w[k] = t(l, 'code_' + k); return w; }

    return { UI, LESSONS, LANGS, lang, fmt, t, lesson, describe, blockName, traceLine, codeWords };
}));
