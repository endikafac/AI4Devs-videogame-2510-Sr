/**
 * Gira y encaja: interface strings, lessons and descriptions in es, en and eu.
 * gl, ca and fr fall back to Spanish. The Basque texts (eu) were written without a native reviewer and need a fluent reader to check them
 * (list in docs/review-pending-spatial.md). Placeholders: {n} {m} {l} {list} {rows} {steps} {k} {w} {h} {a} {b}.
 * Per skill: name_<id> (tile), L_<id>_t and L_<id>_b (the idea), tip_<id> (why it helps), q_<id> (the question), ico_<id> (symbol).
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.GiraEncajaI18n = factory();
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const ICONS = { hands: '✋', rot2: '🧩', rot3: '🧊', mirror: '🪞', views: '👀', count: '🔢', fold: '📄', section: '✂️', nets: '📦', fit: '🧱' };

    const UI = {
        es: {
            title: 'Gira y encaja', sub: 'Entrena tu visión espacial paso a paso.', ageLabel: 'Tu edad', bandNames: '5-6 años,7-8 años,9-10 años,11-12 años,13-17 años,18 o más',
            modeLabel: 'Modo', modeFree: 'Sin fin', modeRound: 'Ronda de 10', skillsLabel: 'Habilidades', from: 'Desde {a}', fromBand: '5-6 años,7-8 años,9-10 años,11-12 años,13 años,18 años',
            recommended: 'Te recomendamos esta', review: 'Toca repasar', mapOpen: 'Mi camino', mapClose: 'Cerrar el camino', mapTitle: 'Mi camino de aprendizaje',
            mapHelp: 'Los pasos van de los más sencillos a los más difíciles. Elige el que quieras: siempre empiezas con un ejercicio.',
            stage_new: 'Sin empezar', stage_learning: 'Empezando', stage_practising: 'Practicando', stage_mastered: 'Dominada', mapLine: '{n} ejercicios · nivel {l} de 3', mapNone: 'Aún sin ejercicios',
            why: 'Por qué ayuda', idea: 'Ver la idea', newSkill: 'Habilidad nueva', seeExamples: 'Ver ejemplos resueltos', hideNote: 'Entendido',
            visualNote: 'Este juego es visual. Cada figura tiene una descripción escrita para lectores de pantalla.',
            keysNote: 'Teclado: las flechas eligen, R gira, T e Y inclinan (cubos), Intro confirma, H pide una pista, Esc sale.',
            saved: 'Tu progreso se guarda en este dispositivo.', quit: 'Salir', finish: 'Terminar', hint: 'Pista',
            lessonExamples: 'Mira unos ejemplos', lessonStart: 'Practicar', backToGame: 'Volver al ejercicio', exampleAnswer: 'Es la opción {l}', exampleOpen: 'Pasos',
            count: 'Ejercicio {n} de {m}', countEndless: 'Ejercicio {n}', streak: 'Racha {n}', levelOf: 'Nivel {n} de 3', up: 'Subes al nivel {n}', down: 'Bajas al nivel {n}, sin prisa',
            target: 'Figura que hay que encontrar', optionsLabel: 'Opciones', option: 'Opción {l}', crossedOut: 'descartada', tapToTurn: 'Toca la figura para girarla',
            rotate: 'Girar (R)', tilt: 'Inclinar (T)', tiltSide: 'Inclinar de lado (Y)', viewReset: 'Volver a la posición inicial', viewTurned: 'Figura girada.', viewReseted: 'Figura en su posición inicial.', selected: 'Elegida la opción {l}.',
            check: 'Confirmar', next: 'Siguiente', ok: 'Correcto', ko: 'Incorrecto', okMsg: '¡Muy bien!',
            role_model: 'Modelo', role_mine: 'Tu figura', role_whole: 'La figura entera', role_cut: 'Después del corte', role_top: 'Arriba', role_front: 'Frente', role_right: 'Derecha',
            role_step1: 'Dobla 1', role_step2: 'Dobla 2', role_step3: 'Dobla 3', role_punch: 'Agujero', role_open: 'Papel abierto', role_folded: 'Doblado', role_unfold1: 'Abres el pliegue 1', role_unfold2: 'Abres el pliegue 2', role_unfold3: 'Abres el pliegue 3',
            q_hands_turn: 'Toca tu figura para girarla hasta que sea igual que el modelo.', q_hands_predict: '¿Cuántos cuartos de vuelta hay que girar tu figura para que sea como el modelo? Piénsalo antes de girar.',
            q_rot2: '¿Cuál de las opciones es la figura de arriba, solo girada?', q_rot3: '¿Cuál de las opciones es la figura de arriba, solo girada?',
            q_mirror: '¿Cuál de las opciones es la figura de arriba vista en un espejo (del revés)?',
            q_views_front: 'Miras la figura de frente (la cara de la izquierda del dibujo). ¿Qué ves?', q_views_top: 'Miras la figura desde arriba. ¿Qué ves?', q_views_right: 'Miras la figura desde la derecha (la cara de la derecha del dibujo). ¿Qué ves?',
            q_views_figure: '¿Qué figura tiene estas tres vistas?', q_count: '¿Cuántos cubos hay en total? Cuenta también los que no se ven.',
            q_section: 'Se corta la figura y se quita lo de arriba. Mirando desde arriba, ¿qué forma tiene la cara cortada (en rojo)?', q_fold: 'Se dobla el papel, se hace un agujero y se abre otra vez. ¿Cómo queda?',
            q_nets: '¿Cuál de estos dibujos se puede plegar para hacer un cubo?', q_fit: '¿Qué pieza encaja en el hueco? Puedes girarla, pero no darle la vuelta.',
            hintTurns: 'Hacen falta {n} giros.', turnsCounter: 'Giros: {n}', turnsNeeded: 'Giros que hacen falta: {n}', showMe: 'Muéstramelo', solved: '¡Igual que el modelo!', solvedIn: 'Lo has conseguido en {n} giros (lo mínimo era {m}).',
            hintLine: 'Fíjate en la fila recta de {n} {u} marcada en rojo. Búscala en las opciones.', hintCross: 'Descarto la opción {l}: no es la buena.', noMoreHints: 'No hay más pistas.',
            hintViewsView: 'Pon la figura en tu mente con la cara que miras delante de ti. Cuenta cuántos cubos hay en cada columna.', hintViewsFigure: 'Empieza por la vista de arriba: dice dónde hay cubos. Las otras dos dicen cuántos de alto.',
            hintLayers: 'Cuenta por capas. La capa de abajo tiene {n} cubos.', hintSection: 'Imagina que cortas con un cuchillo a esa altura. Mira solo los cubos en rojo, desde arriba.',
            hintFold: 'Deshaz los pliegues de uno en uno, empezando por el último. Cada agujero se repite al otro lado del pliegue.', hintNets: 'Un cubo tiene seis caras. En una red buena nunca hay cuatro cuadrados juntos formando un cuadrado grande.', hintFit: 'El hueco tiene {n} cuadrados. Gira la pieza en tu mente hasta que tenga su forma.',
            squares: 'cuadrados', cubes: 'cubos',
            koDifferent: 'No era esa: es otra figura.', koMirror: 'Esa es la figura en espejo (al revés). Girar nunca convierte una figura en su espejo.', koRight: 'La buena era la opción {l}.',
            koTurned: 'Esa es la misma figura, solo girada. Un espejo la da la vuelta y girar no lo consigue.', koOtherSide: 'Esa es otra cara de la misma figura. Mira desde el lado que te piden.', koSwapped: 'Esa vista tiene la izquierda y la derecha cambiadas.',
            koDiffers: 'Esa figura no tiene las tres vistas a la vez.', koVisible: 'Has contado solo los cubos que se ven. Faltan los que quedan tapados.', koLess: 'Te has quedado corto: hay más cubos.', koMore: 'Te has pasado: hay menos cubos.',
            koSilhouette: 'Esa es la sombra de toda la figura desde arriba, no solo la capa cortada.', koUnfolded: 'Esos son los agujeros sin abrir el papel: faltan los del otro lado de cada pliegue.', koPlace: 'Hay agujeros en sitios que no son.', koCountHoles: 'Hay un número de agujeros que no es.',
            koBlock: 'Esa red tiene cuatro cuadrados juntos formando un cuadrado grande: no se puede plegar.', koOverlap: 'Al plegarla, dos cuadrados caen en la misma cara y otra queda sin tapar.', koFitMirror: 'Esa pieza es el espejo del hueco: por mucho que la gires, no encaja.', koTurns: 'No son esos cuartos de vuelta.',
            explainTitle: 'Así se llega a la correcta', explainSteps: 'Gira la figura de arriba: {steps}.', explainFlip: 'Dale la vuelta como en un espejo y luego gírala: {steps}.', explainFlipOnly: 'Dale la vuelta como en un espejo.',
            turnsStep: 'paso {n} de {m}', play_again_turn: 'Ver otra vez', shownTurned: 'Ya coincide con la opción {l}.', mirrorStep: 'Así se ve en un espejo',
            explainViews: 'Las tres vistas de esta figura.', explainCount: 'Cubos por capas, de abajo arriba: {list}. En total {n}.', explainCountHidden: 'Los cubos en rojo estaban tapados.',
            explainSection: 'La capa {k} (contando desde la de abajo, que es la 0) tiene esta forma desde arriba.', explainFold: 'Se abre el papel pliegue a pliegue: cada agujero se repite al otro lado del pliegue.',
            explainNets: 'Al plegar, cada cuadrado es una cara del cubo (las caras opuestas suman 7). En una red buena salen los seis números; si un número se repite, no cierra.', explainFit: 'Se gira la pieza hasta que tiene la forma del hueco.', explainFitDone: 'La pieza encaja.',
            foldVR: 'la mitad derecha sobre la izquierda', foldVL: 'la mitad izquierda sobre la derecha', foldHB: 'la mitad de abajo hacia arriba', foldHT: 'la mitad de arriba hacia abajo', foldThen: ', luego ', foldTitle: 'Dobla {steps}.',
            t2_1: 'un cuarto de vuelta', t2_2: 'media vuelta', t2_3: 'tres cuartos de vuelta', t2_dir: '{t} como las agujas del reloj',
            t3_z: 'un cuarto de vuelta de pie (sobre el eje vertical)', t3_x: 'un cuarto de vuelta sobre el eje que baja hacia la derecha', t3_y: 'un cuarto de vuelta sobre el eje que baja hacia la izquierda', thenSep: ', luego ', turnsNone: 'ya está igual',
            fig2d: 'Figura de {n} cuadrados. {rows}', row: 'Fila {r}: columnas {cols}', fig3d: 'Figura de {n} cubos. {rows}', layer: 'Capa {l} (empezando por abajo): {rows}', and: ' y ',
            descBoard: 'Tablero de {w} por {h}. Casillas ocupadas: {list}. Hueco: {hole}.', descBoardPlain: 'Tablero de {w} por {h}. Casillas ocupadas: {list}.', descHoles: 'Hoja de {n} por {n} con {k} agujeros en: {list}.', descHolesNone: 'Hoja de {n} por {n} sin agujeros.',
            descFold: 'Hoja doblada, queda un rectángulo de {w} por {h}.', descFoldHoles: ' Agujeros en: {list}.', descNet: 'Red de seis cuadrados. {rows}', descNum: '{n}', cellPos: 'fila {r} columna {c}', none: 'ninguna',
            endTitle: 'Ronda terminada', endEndless: 'Has practicado sin fin', endScore: '{a} de {b} puntos en {m} ejercicios', noMistakes: 'Sin fallos. ¡Perfecto!', again: 'Otra ronda', home: 'Volver a empezar',
            exhaustedTitle: 'Has visto todo lo de esta habilidad', exhaustedText: 'No queda nada nuevo en esta sesión. Elige otra habilidad o empieza otra vez.',
            loadError: 'No se pudieron cargar los ejercicios. Vuelve a intentarlo.', basqueNote: 'Los textos en euskera están pendientes de revisión por una persona nativa.',
            ach_ge_first: 'Primera ronda', ach_ge_perfect: 'Ronda perfecta', ach_ge_streak10: 'Racha de 10', ach_ge_100: '100 ejercicios', ach_ge_explorer: 'Giro en 3D',
            name_hands: 'Manos', name_rot2: 'Girar 2D', name_rot3: 'Girar 3D', name_mirror: 'Espejo', name_views: 'Vistas', name_count: 'Contar', name_fold: 'Plegar', name_section: 'Cortes', name_nets: 'Redes', name_fit: 'Encajar',
            L_hands_t: 'Gira con las manos', L_hands_b: 'Antes de girar figuras en la cabeza, gíralas de verdad. Toca tu figura: cada toque es un cuarto de vuelta. Mira cómo cambia hasta que sea igual que el modelo. Poco a poco te quitamos las ayudas: primero ves cuántos giros hacen falta, luego ya no, y al final dices cuántos giros son antes de girar.',
            L_rot2_t: 'Girar figuras planas', L_rot2_b: 'Girar una figura no la cambia: tiene las mismas piezas unidas del mismo modo, solo en otra posición. Gira la figura de arriba en tu cabeza, un cuarto de vuelta cada vez, y mira si coincide con una opción. Si una opción se parece pero tiene una pieza en otro sitio, es otra figura. También puedes tocar la figura de arriba para girarla de verdad.',
            L_rot3_t: 'Girar figuras de cubos', L_rot3_b: 'Una figura de cubos se puede girar de muchas maneras, pero siempre tiene los mismos cubos unidos del mismo modo. Busca algo fácil de seguir, como la fila más larga o un cubo que sobresale, y mira dónde acaba al girar. Los botones giran la figura de arriba.',
            L_mirror_t: 'Girar no es lo mismo que un espejo', L_mirror_b: 'Tu mano izquierda y tu mano derecha son iguales pero al revés: por mucho que gires una, nunca será la otra. Con las figuras pasa igual. Aquí tienes que encontrar la figura en espejo (al revés). La figura que solo está girada no vale.',
            L_views_t: 'Mirar desde distintos lados', L_views_b: 'Una figura se ve distinta según desde dónde la mires. Frente es la cara de la izquierda del dibujo, Derecha es la cara de la derecha y Arriba es lo que ves desde arriba. Cada cuadrado de una vista es una columna de cubos vista de lado. Con tres vistas se puede reconstruir la figura.',
            L_count_t: 'Contar cubos, también los tapados', L_count_b: 'En una pila de cubos hay cubos que no se ven porque otros los tapan. Para contar bien, cuenta por capas, de abajo arriba: cada capa tiene los cubos que hay en ese piso. No te fíes solo de lo que ves.',
            L_fold_t: 'Doblar y agujerear', L_fold_b: 'Cuando abres el papel, cada pliegue actúa como un espejo: el agujero se repite al otro lado. Para saber cómo queda, abre los pliegues de uno en uno, empezando por el último que hiciste.',
            L_section_t: 'Cortar una figura', L_section_b: 'Si cortas una torre de cubos a una altura y quitas lo de arriba, la cara del corte tiene la forma de ese piso visto desde arriba. Mira los cubos marcados en rojo y piensa cómo se ven si te pones encima.',
            L_nets_t: 'Redes de un cubo', L_nets_b: 'Una red es un cubo abierto sobre la mesa. Para que se pueda plegar tiene seis cuadrados que, al doblar, tapan las seis caras sin repetir ninguna. Una red buena nunca tiene cuatro cuadrados juntos formando un cuadrado grande. Imagina que el cubo rueda sobre la red.',
            L_fit_t: 'Encajar piezas', L_fit_b: 'Para saber si una pieza encaja, gírala en tu mente hasta que tenga la forma del hueco. Puedes girarla pero no darle la vuelta: la pieza en espejo no encaja.',
            tip_hands: 'Girar con las manos da una base física para después girar en la cabeza.', tip_rot2: 'Girar figuras en la cabeza es la base de leer mapas, geometría y encajar objetos.', tip_rot3: 'Girar cubos en la cabeza ayuda en ciencias, ingeniería y dibujo técnico.',
            tip_mirror: 'Distinguir giro y espejo evita confundir izquierda y derecha, y es clave en química y geometría.', tip_views: 'Pasar de una figura a sus vistas es el lenguaje de los planos y de la ingeniería.', tip_count: 'Contar por capas entrena a imaginar lo que no se ve.',
            tip_fold: 'Imaginar un papel abierto desde uno doblado entrena la visualización paso a paso.', tip_section: 'Imaginar cortes es la base de entender mapas de nivel, dibujos médicos y planos.', tip_nets: 'Plegar en la cabeza entrena a pasar de lo plano a lo sólido.', tip_fit: 'Encajar piezas entrena a ver el todo y sus partes.',
        },
        en: {
            title: 'Turn and fit', sub: 'Train your spatial vision step by step.', ageLabel: 'Your age', bandNames: '5-6 years,7-8 years,9-10 years,11-12 years,13-17 years,18 or more',
            modeLabel: 'Mode', modeFree: 'Endless', modeRound: 'Round of 10', skillsLabel: 'Skills', from: 'From {a}', fromBand: '5-6 years,7-8 years,9-10 years,11-12 years,13 years,18 years',
            recommended: 'We suggest this one', review: 'Time to review', mapOpen: 'My path', mapClose: 'Close the path', mapTitle: 'My learning path',
            mapHelp: 'The steps go from the easiest to the hardest. Pick any one: you always start with an exercise.',
            stage_new: 'Not started', stage_learning: 'Starting', stage_practising: 'Practising', stage_mastered: 'Mastered', mapLine: '{n} exercises · level {l} of 3', mapNone: 'No exercises yet',
            why: 'Why it helps', idea: 'See the idea', newSkill: 'New skill', seeExamples: 'See worked examples', hideNote: 'Got it',
            visualNote: 'This game is visual. Every figure has a written description for screen readers.',
            keysNote: 'Keyboard: arrows pick, R turns, T and Y tip (cubes), Enter confirms, H asks for a hint, Esc leaves.',
            saved: 'Your progress is saved on this device.', quit: 'Quit', finish: 'Finish', hint: 'Hint',
            lessonExamples: 'Look at some examples', lessonStart: 'Practise', backToGame: 'Back to the exercise', exampleAnswer: 'It is option {l}', exampleOpen: 'Steps',
            count: 'Exercise {n} of {m}', countEndless: 'Exercise {n}', streak: 'Streak {n}', levelOf: 'Level {n} of 3', up: 'Up to level {n}', down: 'Down to level {n}, no hurry',
            target: 'Figure to find', optionsLabel: 'Options', option: 'Option {l}', crossedOut: 'crossed out', tapToTurn: 'Tap the figure to turn it',
            rotate: 'Turn (R)', tilt: 'Tip (T)', tiltSide: 'Tip sideways (Y)', viewReset: 'Back to the starting position', viewTurned: 'Figure turned.', viewReseted: 'Figure in its starting position.', selected: 'Option {l} chosen.',
            check: 'Confirm', next: 'Next', ok: 'Correct', ko: 'Wrong', okMsg: 'Well done!',
            role_model: 'Model', role_mine: 'Your figure', role_whole: 'The whole figure', role_cut: 'After the cut', role_top: 'Top', role_front: 'Front', role_right: 'Right',
            role_step1: 'Fold 1', role_step2: 'Fold 2', role_step3: 'Fold 3', role_punch: 'Hole', role_open: 'Paper open', role_folded: 'Folded', role_unfold1: 'Open fold 1', role_unfold2: 'Open fold 2', role_unfold3: 'Open fold 3',
            q_hands_turn: 'Tap your figure to turn it until it looks like the model.', q_hands_predict: 'How many quarter turns does your figure need to look like the model? Think before you turn.',
            q_rot2: 'Which option is the figure on top, only turned?', q_rot3: 'Which option is the figure on top, only turned?',
            q_mirror: 'Which option is the figure on top seen in a mirror (back to front)?',
            q_views_front: 'You look at the figure from the front (the left face of the drawing). What do you see?', q_views_top: 'You look at the figure from above. What do you see?', q_views_right: 'You look at the figure from the right (the right face of the drawing). What do you see?',
            q_views_figure: 'Which figure has these three views?', q_count: 'How many cubes are there in all? Count the hidden ones too.',
            q_section: 'The figure is cut and the top part is taken away. Seen from above, what shape is the cut face (in red)?', q_fold: 'The paper is folded, a hole is punched and it is opened again. What does it look like?',
            q_nets: 'Which of these drawings can be folded into a cube?', q_fit: 'Which piece fits in the gap? You can turn it, but not flip it over.',
            hintTurns: 'You need {n} turns.', turnsCounter: 'Turns: {n}', turnsNeeded: 'Turns needed: {n}', showMe: 'Show me', solved: 'Just like the model!', solvedIn: 'You did it in {n} turns (the least was {m}).',
            hintLine: 'Look at the straight row of {n} {u} marked in red. Find it in the options.', hintCross: 'I cross out option {l}: it is not the right one.', noMoreHints: 'No more hints.',
            hintViewsView: 'Picture the figure with the face you look at in front of you. Count how many cubes are in each column.', hintViewsFigure: 'Start with the top view: it says where the cubes are. The other two say how tall.',
            hintLayers: 'Count by layers. The bottom layer has {n} cubes.', hintSection: 'Imagine cutting with a knife at that height. Look only at the red cubes, from above.',
            hintFold: 'Undo the folds one at a time, starting with the last. Every hole repeats on the other side of the fold.', hintNets: 'A cube has six faces. A good net never has four squares together making a big square.', hintFit: 'The gap has {n} squares. Turn the piece in your mind until it has that shape.',
            squares: 'squares', cubes: 'cubes',
            koDifferent: 'Not that one: it is another figure.', koMirror: 'That one is the mirror image (back to front). Turning never makes a figure into its mirror image.', koRight: 'The right one was option {l}.',
            koTurned: 'That is the same figure, only turned. A mirror flips it over and turning cannot do that.', koOtherSide: 'That is another side of the same figure. Look from the side you are asked for.', koSwapped: 'That view has left and right swapped.',
            koDiffers: 'That figure does not have all three views at once.', koVisible: 'You counted only the cubes you can see. The hidden ones are missing.', koLess: 'Too few: there are more cubes.', koMore: 'Too many: there are fewer cubes.',
            koSilhouette: 'That is the shadow of the whole figure from above, not just the cut layer.', koUnfolded: 'Those are the holes before opening the paper: the ones on the other side of each fold are missing.', koPlace: 'There are holes in the wrong places.', koCountHoles: 'There is the wrong number of holes.',
            koBlock: 'That net has four squares together making a big square: it cannot be folded.', koOverlap: 'When folded, two squares land on the same face and another face is left open.', koFitMirror: 'That piece is the mirror image of the gap: however much you turn it, it does not fit.', koTurns: 'Not that many quarter turns.',
            explainTitle: 'This is how to reach the right one', explainSteps: 'Turn the top figure: {steps}.', explainFlip: 'Flip it over like in a mirror, then turn it: {steps}.', explainFlipOnly: 'Flip it over like in a mirror.',
            turnsStep: 'step {n} of {m}', play_again_turn: 'See it again', shownTurned: 'It now matches option {l}.', mirrorStep: 'This is how it looks in a mirror',
            explainViews: 'The three views of this figure.', explainCount: 'Cubes by layers, from the bottom: {list}. In all {n}.', explainCountHidden: 'The cubes in red were hidden.',
            explainSection: 'Layer {k} (counting from the bottom one, which is 0) has this shape seen from above.', explainFold: 'The paper is opened fold by fold: every hole repeats on the other side of the fold.',
            explainNets: 'When folded, each square is a face of the cube (opposite faces add up to 7). A good net gives all six numbers; if a number repeats, it does not close.', explainFit: 'The piece is turned until it has the shape of the gap.', explainFitDone: 'The piece fits.',
            foldVR: 'the right half over the left', foldVL: 'the left half over the right', foldHB: 'the bottom half up', foldHT: 'the top half down', foldThen: ', then ', foldTitle: 'Fold {steps}.',
            t2_1: 'a quarter turn', t2_2: 'a half turn', t2_3: 'three quarter turns', t2_dir: '{t} clockwise',
            t3_z: 'a quarter turn standing up (around the vertical axis)', t3_x: 'a quarter turn around the axis that goes down to the right', t3_y: 'a quarter turn around the axis that goes down to the left', thenSep: ', then ', turnsNone: 'already the same',
            fig2d: 'Figure of {n} squares. {rows}', row: 'Row {r}: columns {cols}', fig3d: 'Figure of {n} cubes. {rows}', layer: 'Layer {l} (counting from the bottom): {rows}', and: ' and ',
            descBoard: 'Board of {w} by {h}. Filled squares: {list}. Gap: {hole}.', descBoardPlain: 'Board of {w} by {h}. Filled squares: {list}.', descHoles: 'Sheet of {n} by {n} with {k} holes at: {list}.', descHolesNone: 'Sheet of {n} by {n} with no holes.',
            descFold: 'Folded sheet, a rectangle of {w} by {h} is left.', descFoldHoles: ' Holes at: {list}.', descNet: 'Net of six squares. {rows}', descNum: '{n}', cellPos: 'row {r} column {c}', none: 'none',
            endTitle: 'Round finished', endEndless: 'You practised without end', endScore: '{a} of {b} points in {m} exercises', noMistakes: 'No mistakes. Perfect!', again: 'Another round', home: 'Start again',
            exhaustedTitle: 'You have seen everything for this skill', exhaustedText: 'Nothing new is left in this session. Pick another skill or start again.',
            loadError: 'The exercises could not be loaded. Please try again.', basqueNote: 'The Basque texts are waiting for a native speaker to review them.',
            ach_ge_first: 'First round', ach_ge_perfect: 'Perfect round', ach_ge_streak10: 'Streak of 10', ach_ge_100: '100 exercises', ach_ge_explorer: 'Turning in 3D',
            name_hands: 'Hands', name_rot2: 'Turn 2D', name_rot3: 'Turn 3D', name_mirror: 'Mirror', name_views: 'Views', name_count: 'Count', name_fold: 'Fold', name_section: 'Cuts', name_nets: 'Nets', name_fit: 'Fit',
            L_hands_t: 'Turn with your hands', L_hands_b: 'Before turning figures in your head, turn them for real. Tap your figure: each tap is a quarter turn. Watch how it changes until it looks like the model. Little by little the help goes away: first you see how many turns it takes, then you do not, and in the end you say how many turns before you turn.',
            L_rot2_t: 'Turning flat figures', L_rot2_b: 'Turning a figure does not change it: it has the same pieces joined in the same way, only in another position. Turn the top figure in your head, a quarter turn at a time, and see if it matches an option. If an option looks alike but one piece is in another place, it is another figure. You can also tap the top figure to turn it for real.',
            L_rot3_t: 'Turning cube figures', L_rot3_b: 'A figure made of cubes can be turned in many ways, but it always has the same cubes joined in the same way. Look for something easy to follow, like the longest row or a cube that sticks out, and see where it ends up when you turn. The buttons turn the top figure.',
            L_mirror_t: 'Turning is not a mirror', L_mirror_b: 'Your left hand and your right hand are alike but back to front: however much you turn one, it never becomes the other. Figures work the same way. Here you must find the mirror image (back to front). The figure that is only turned does not count.',
            L_views_t: 'Looking from different sides', L_views_b: 'A figure looks different depending on where you look from. Front is the left face of the drawing, Right is the right face and Top is what you see from above. Each square of a view is a column of cubes seen from the side. With three views you can rebuild the figure.',
            L_count_t: 'Counting cubes, hidden ones too', L_count_b: 'In a stack of cubes some cubes cannot be seen because others hide them. To count well, count by layers, from the bottom up: each layer has the cubes on that floor. Do not trust only what you see.',
            L_fold_t: 'Folding and punching', L_fold_b: 'When you open the paper, each fold acts like a mirror: the hole repeats on the other side. To know how it looks, open the folds one at a time, starting with the last one you made.',
            L_section_t: 'Cutting a figure', L_section_b: 'If you cut a tower of cubes at one height and take away the top, the cut face has the shape of that floor seen from above. Look at the cubes marked in red and think how they look if you stand over them.',
            L_nets_t: 'Nets of a cube', L_nets_b: 'A net is a cube opened flat on the table. To fold, it has six squares that, when folded, cover the six faces without repeating any. A good net never has four squares together making a big square. Imagine the cube rolling over the net.',
            L_fit_t: 'Fitting pieces', L_fit_b: 'To know if a piece fits, turn it in your mind until it has the shape of the gap. You can turn it but not flip it over: the mirror-image piece does not fit.',
            tip_hands: 'Turning with your hands gives a physical base for turning in your head later.', tip_rot2: 'Turning figures in your head is the base of reading maps, geometry and fitting objects.', tip_rot3: 'Turning cubes in your head helps in science, engineering and technical drawing.',
            tip_mirror: 'Telling a turn from a mirror stops you mixing up left and right, and matters in chemistry and geometry.', tip_views: 'Going from a figure to its views is the language of plans and engineering.', tip_count: 'Counting by layers trains you to imagine what you cannot see.',
            tip_fold: 'Imagining an open sheet from a folded one trains step by step visualisation.', tip_section: 'Imagining cuts is the base of understanding contour maps, medical drawings and plans.', tip_nets: 'Folding in your head trains going from flat to solid.', tip_fit: 'Fitting pieces trains seeing the whole and its parts.',
        },
        eu: {
            title: 'Biratu eta doitu', sub: 'Landu zure ikusmen espaziala urratsez urrats.', ageLabel: 'Zure adina', bandNames: '5-6 urte,7-8 urte,9-10 urte,11-12 urte,13-17 urte,18 edo gehiago',
            modeLabel: 'Modua', modeFree: 'Amaigabea', modeRound: '10eko erronda', skillsLabel: 'Trebetasunak', from: '{a}tik aurrera', fromBand: '5-6 urte,7-8 urte,9-10 urte,11-12 urte,13 urte,18 urte',
            recommended: 'Hau gomendatzen dizugu', review: 'Berrikusteko garaia', mapOpen: 'Nire bidea', mapClose: 'Itxi bidea', mapTitle: 'Nire ikasbidea',
            mapHelp: 'Urratsak errazenetik zailenera doaz. Aukeratu nahi duzuna: beti ariketa batekin hasten zara.',
            stage_new: 'Hasi gabe', stage_learning: 'Hasten', stage_practising: 'Praktikatzen', stage_mastered: 'Menderatuta', mapLine: '{n} ariketa · {l}. maila 3tik', mapNone: 'Ariketarik gabe oraindik',
            why: 'Zergatik laguntzen du', idea: 'Ikusi ideia', newSkill: 'Trebetasun berria', seeExamples: 'Ikusi ebatzitako adibideak', hideNote: 'Ulertuta',
            visualNote: 'Joko hau ikusizkoa da. Irudi bakoitzak deskribapen idatzia du pantaila-irakurgailuentzat.',
            keysNote: 'Teklatua: geziek hautatzen dute, R-k biratzen du, T-k eta Y-k okertzen dute (kuboak), Sartu-k berresten du, H-k pista eskatzen du, Esc-k irteten da.',
            saved: 'Zure aurrerapena gailu honetan gordetzen da.', quit: 'Irten', finish: 'Amaitu', hint: 'Pista',
            lessonExamples: 'Begiratu adibide batzuk', lessonStart: 'Praktikatu', backToGame: 'Itzuli ariketara', exampleAnswer: '{l} aukera da', exampleOpen: 'Urratsak',
            count: '{n}. ariketa {m} guztietatik', countEndless: '{n}. ariketa', streak: '{n}ko bolada', levelOf: '{n}. maila 3tik', up: '{n}. mailara igotzen zara', down: '{n}. mailara jaisten zara, presarik gabe',
            target: 'Aurkitu beharreko irudia', optionsLabel: 'Aukerak', option: '{l} aukera', crossedOut: 'baztertuta', tapToTurn: 'Ukitu irudia biratzeko',
            rotate: 'Biratu (R)', tilt: 'Okertu (T)', tiltSide: 'Okertu alboetara (Y)', viewReset: 'Itzuli hasierako posiziora', viewTurned: 'Irudia biratuta.', viewReseted: 'Irudia hasierako posizioan.', selected: '{l} aukera hautatuta.',
            check: 'Berretsi', next: 'Hurrengoa', ok: 'Zuzena', ko: 'Okerra', okMsg: 'Oso ondo!',
            role_model: 'Eredua', role_mine: 'Zure irudia', role_whole: 'Irudi osoa', role_cut: 'Ebakiaren ondoren', role_top: 'Goitik', role_front: 'Aurrea', role_right: 'Eskuina',
            role_step1: '1. tolestura', role_step2: '2. tolestura', role_step3: '3. tolestura', role_punch: 'Zuloa', role_open: 'Papera irekita', role_folded: 'Tolestuta', role_unfold1: 'Ireki 1. tolestura', role_unfold2: 'Ireki 2. tolestura', role_unfold3: 'Ireki 3. tolestura',
            q_hands_turn: 'Ukitu zure irudia eredua bezalakoa izan arte biratzeko.', q_hands_predict: 'Zenbat laurden bira behar ditu zure irudiak eredua bezalakoa izateko? Pentsatu biratu aurretik.',
            q_rot2: 'Zein aukera da goiko irudia, biratuta soilik?', q_rot3: 'Zein aukera da goiko irudia, biratuta soilik?',
            q_mirror: 'Zein aukera da goiko irudia ispiluan ikusita (alderantziz)?',
            q_views_front: 'Irudia aurretik begiratzen duzu (marrazkiaren ezkerreko aurpegia). Zer ikusten duzu?', q_views_top: 'Irudia goitik begiratzen duzu. Zer ikusten duzu?', q_views_right: 'Irudia eskuinetik begiratzen duzu (marrazkiaren eskuineko aurpegia). Zer ikusten duzu?',
            q_views_figure: 'Zein irudik ditu hiru ikuspegi hauek?', q_count: 'Zenbat kubo daude guztira? Zenbatu ezkutuan daudenak ere.',
            q_section: 'Irudia ebaki eta goiko aldea kentzen da. Goitik begiratuta, zer forma du ebaki-aurpegiak (gorriz)?', q_fold: 'Papera tolestu, zulo bat egin eta berriro irekitzen da. Nolakoa da?',
            q_nets: 'Marrazki hauetatik zein tolestu daiteke kubo bat egiteko?', q_fit: 'Zein pieza sartzen da hutsunean? Biratu dezakezu, baina ez buelta eman.',
            hintTurns: '{n} bira behar dira.', turnsCounter: 'Biraketak: {n}', turnsNeeded: 'Behar diren biraketak: {n}', showMe: 'Erakutsi', solved: 'Eredua bezalakoa!', solvedIn: '{n} biraketatan lortu duzu (gutxienez {m} behar ziren).',
            hintLine: 'Begiratu gorriz markatutako {n} {u}ko errenkada zuzenari. Bilatu aukeretan.', hintCross: '{l} aukera baztertzen dut: ez da zuzena.', noMoreHints: 'Ez dago pista gehiagorik.',
            hintViewsView: 'Irudikatu irudia begiratzen duzun aurpegia zure aurrean dagoela. Zenbatu zenbat kubo dauden zutabe bakoitzean.', hintViewsFigure: 'Hasi goiko ikuspegiarekin: kuboak non dauden esaten du. Beste biek zenbat altu diren esaten dute.',
            hintLayers: 'Zenbatu geruzaka. Beheko geruzak {n} kubo ditu.', hintSection: 'Imajinatu labana batekin ebakitzen duzula altuera horretan. Begiratu kubo gorriei soilik, goitik.',
            hintFold: 'Desegin tolesturak banan-banan, azkenetik hasita. Zulo bakoitza tolesduraren beste aldean errepikatzen da.', hintNets: 'Kuboak sei aurpegi ditu. Sare on batek ez ditu inoiz lau koadro elkarrekin koadro handi bat osatuz.', hintFit: 'Hutsuneak {n} koadro ditu. Biratu pieza zure buruan hutsunearen forma izan arte.',
            squares: 'koadro', cubes: 'kubo',
            koDifferent: 'Ez zen hori: beste irudi bat da.', koMirror: 'Hori ispiluko irudia da (alderantziz). Biratzeak ez du inoiz irudi bat bere ispiluko irudi bihurtzen.', koRight: 'Zuzena {l} aukera zen.',
            koTurned: 'Hori irudi bera da, biratuta soilik. Ispiluak buelta ematen dio eta biratzeak ezin du hori lortu.', koOtherSide: 'Hori irudi beraren beste alde bat da. Begiratu eskatzen dizuten aldetik.', koSwapped: 'Ikuspegi horrek ezkerra eta eskuina trukatuta ditu.',
            koDiffers: 'Irudi horrek ez ditu hiru ikuspegiak batera.', koVisible: 'Ikusten diren kuboak soilik zenbatu dituzu. Estalita daudenak falta dira.', koLess: 'Gutxi geratu zara: kubo gehiago daude.', koMore: 'Gehiegi zenbatu duzu: kubo gutxiago daude.',
            koSilhouette: 'Hori irudi osoaren itzala da goitik, ez ebakitako geruza soilik.', koUnfolded: 'Hori papera ireki gabeko zuloak dira: tolestura bakoitzaren beste aldeko zuloak falta dira.', koPlace: 'Zulo batzuk ez dagozen lekuetan daude.', koCountHoles: 'Zulo kopurua ez da zuzena.',
            koBlock: 'Sare horrek lau koadro ditu elkarrekin koadro handi bat osatuz: ezin da tolestu.', koOverlap: 'Tolestean, bi koadro aurpegi berean erortzen dira eta beste aurpegi bat estali gabe geratzen da.', koFitMirror: 'Pieza hori hutsunearen ispiluko irudia da: nahi adina biratu arren, ez da sartzen.', koTurns: 'Ez dira laurden bira horiek.',
            explainTitle: 'Horrela iristen da zuzenera', explainSteps: 'Biratu goiko irudia: {steps}.', explainFlip: 'Eman buelta ispiluan bezala eta gero biratu: {steps}.', explainFlipOnly: 'Eman buelta ispiluan bezala.',
            turnsStep: '{n}. urratsa {m} guztietatik', play_again_turn: 'Ikusi berriro', shownTurned: 'Orain {l} aukerarekin bat dator.', mirrorStep: 'Horrela ikusten da ispiluan',
            explainViews: 'Irudi honen hiru ikuspegiak.', explainCount: 'Kuboak geruzaka, behetik gora: {list}. Guztira {n}.', explainCountHidden: 'Gorriz dauden kuboak estalita zeuden.',
            explainSection: '{k}. geruzak (behekotik zenbatuta, hori 0 da) forma hau du goitik begiratuta.', explainFold: 'Papera tolestura banan-banan irekitzen da: zulo bakoitza tolesduraren beste aldean errepikatzen da.',
            explainNets: 'Tolestean, koadro bakoitza kuboaren aurpegi bat da (aurpegi aurkakoek 7 egiten dute batuta). Sare on batek sei zenbakiak ditu; zenbaki bat errepikatzen bada, ez da ixten.', explainFit: 'Pieza hutsunearen forma izan arte biratzen da.', explainFitDone: 'Piezak bat egiten du.',
            foldVR: 'eskuineko erdia ezkerrekoaren gainera', foldVL: 'ezkerreko erdia eskuinekoaren gainera', foldHB: 'beheko erdia gora', foldHT: 'goiko erdia behera', foldThen: ', gero ', foldTitle: 'Tolestu {steps}.',
            t2_1: 'laurden bat bira', t2_2: 'erdi bira', t2_3: 'hiru laurden bira', t2_dir: '{t} erlojuaren orratzen noranzkoan',
            t3_z: 'laurden bat bira zutik (ardatz bertikalaren inguruan)', t3_x: 'laurden bat bira eskuinera jaisten den ardatzaren inguruan', t3_y: 'laurden bat bira ezkerrera jaisten den ardatzaren inguruan', thenSep: ', gero ', turnsNone: 'berdin dago jada',
            fig2d: '{n} koadroko irudia. {rows}', row: '{r}. errenkada: {cols}. zutabeak', fig3d: '{n} kuboko irudia. {rows}', layer: '{l}. geruza (behetik hasita): {rows}', and: ' eta ',
            descBoard: '{w} x {h} taula. Beteta dauden koadroak: {list}. Hutsunea: {hole}.', descBoardPlain: '{w} x {h} taula. Beteta dauden koadroak: {list}.', descHoles: '{n} x {n} orria, {k} zulorekin hemen: {list}.', descHolesNone: '{n} x {n} orria, zulorik gabe.',
            descFold: 'Orria tolestuta, {w} x {h} laukizuzena geratzen da.', descFoldHoles: ' Zuloak hemen: {list}.', descNet: 'Sei koadroko sarea. {rows}', descNum: '{n}', cellPos: '{r}. errenkada {c}. zutabea', none: 'bat ere ez',
            endTitle: 'Erronda amaituta', endEndless: 'Amaierarik gabe praktikatu duzu', endScore: '{a} puntu {b} tik, {m} ariketatan', noMistakes: 'Akatsik gabe. Bikain!', again: 'Beste erronda bat', home: 'Hasi berriro',
            exhaustedTitle: 'Trebetasun honetako guztia ikusi duzu', exhaustedText: 'Ez da ezer berririk geratzen saio honetan. Aukeratu beste trebetasun bat edo hasi berriro.',
            loadError: 'Ezin izan dira ariketak kargatu. Saiatu berriro.', basqueNote: 'Euskarazko testuak hiztun natibo batek berrikusi behar ditu.',
            ach_ge_first: 'Lehen erronda', ach_ge_perfect: 'Erronda perfektua', ach_ge_streak10: '10eko bolada', ach_ge_100: '100 ariketa', ach_ge_explorer: '3Dko biraketa',
            name_hands: 'Eskuak', name_rot2: 'Biratu 2D', name_rot3: 'Biratu 3D', name_mirror: 'Ispilua', name_views: 'Ikuspegiak', name_count: 'Zenbatu', name_fold: 'Tolestu', name_section: 'Ebakiak', name_nets: 'Sareak', name_fit: 'Doitu',
            L_hands_t: 'Biratu eskuekin', L_hands_b: 'Irudiak buruan biratu aurretik, biratu benetan. Ukitu zure irudia: ukitu bakoitza laurden bat bira da. Begiratu nola aldatzen den eredua bezalakoa izan arte. Pixkanaka laguntza kentzen dugu: lehenengo zenbat bira behar diren ikusten duzu, gero ez, eta azkenean biratu aurretik esaten duzu zenbat bira diren.',
            L_rot2_t: 'Irudi lauak biratzea', L_rot2_b: 'Irudi bat biratzeak ez du aldatzen: pieza berak ditu, modu berean lotuta, baina beste posizio batean. Biratu buruan goiko irudia, laurden bat bira aldiko, eta begiratu aukeraren batekin bat datorren. Aukera bat antzekoa bada baina pieza bat beste toki batean badu, beste irudi bat da. Goiko irudia ukitu dezakezu benetan biratzeko.',
            L_rot3_t: 'Kubozko irudiak biratzea', L_rot3_b: 'Kuboz egindako irudi bat modu askotara biratu daiteke, baina beti kubo berberak ditu, modu berean lotuta. Bilatu jarraitzeko erraza den zerbait, errenkadarik luzeena edo irteten den kubo bat, eta begiratu non amaitzen den biratzean. Botoiek goiko irudia biratzen dute.',
            L_mirror_t: 'Biratzea ez da ispilua', L_mirror_b: 'Zure ezkerreko eskua eta eskuineko eskua berdinak dira baina alderantziz: bat nahi adina biratu arren, ez da inoiz bestea izango. Irudiekin berdin gertatzen da. Hemen ispiluko irudia (alderantziz) aurkitu behar duzu. Biratuta soilik dagoen irudiak ez du balio.',
            L_views_t: 'Alde desberdinetatik begiratzea', L_views_b: 'Irudi bat desberdin ikusten da non begiratzen duzun arabera. Aurrea marrazkiaren ezkerreko aurpegia da, Eskuina eskuineko aurpegia eta Goitik goitik ikusten duzuna. Ikuspegi bateko koadro bakoitza alboetatik ikusitako kubo-zutabe bat da. Hiru ikuspegirekin irudia berreraiki daiteke.',
            L_count_t: 'Kuboak zenbatzea, estalita daudenak ere', L_count_b: 'Kubo-pila batean kubo batzuk ez dira ikusten, beste batzuek estaltzen dituztelako. Ondo zenbatzeko, zenbatu geruzaka, behetik gora: geruza bakoitzak solairu horretako kuboak ditu. Ez fidatu ikusten duzunarekin bakarrik.',
            L_fold_t: 'Tolestea eta zulatzea', L_fold_b: 'Papera irekitzen duzunean, tolestura bakoitza ispilu bat bezala jokatzen du: zuloa beste aldean errepikatzen da. Nolakoa den jakiteko, ireki tolesturak banan-banan, egin duzun azkenetik hasita.',
            L_section_t: 'Irudi bat ebakitzea', L_section_b: 'Kubo-dorre bat altuera batean ebakitzen baduzu eta goiko aldea kentzen baduzu, ebaki-aurpegiak solairu horren forma du goitik begiratuta. Begiratu gorriz markatutako kuboei eta pentsatu nolakoak diren gainean jartzen bazara.',
            L_nets_t: 'Kubo baten sareak', L_nets_b: 'Sarea mahai gainean zabalduta dagoen kubo bat da. Tolesteko, sei koadro ditu, eta tolestean sei aurpegiak estaltzen dituzte bat ere errepikatu gabe. Sare on batek ez ditu inoiz lau koadro elkarrekin koadro handi bat osatuz. Imajinatu kuboa sarearen gainean errodatzen dela.',
            L_fit_t: 'Piezak doitzea', L_fit_b: 'Pieza bat sartzen den jakiteko, biratu buruan hutsunearen forma izan arte. Biratu dezakezu baina ez buelta eman: ispiluko piezak ez du balio.',
            tip_hands: 'Eskuekin biratzeak oinarri fisikoa ematen du gero buruan biratzeko.', tip_rot2: 'Irudiak buruan biratzea mapak irakurtzeko, geometriarako eta objektuak doitzeko oinarria da.', tip_rot3: 'Kuboak buruan biratzeak zientzietan, ingeniaritzan eta marrazketa teknikoan laguntzen du.',
            tip_mirror: 'Biraketa eta ispilua bereizteak ezkerra eta eskuina nahastea saihesten du, eta kimikan eta geometrian garrantzitsua da.', tip_views: 'Irudi batetik bere ikuspegietara pasatzea planoen eta ingeniaritzaren hizkuntza da.', tip_count: 'Geruzaka zenbatzeak ikusten ez dena imajinatzen irakasten du.',
            tip_fold: 'Tolestutako orri batetik irekitakoa imajinatzeak urratsez urrats ikustea lantzen du.', tip_section: 'Ebakiak imajinatzea maila-kurben mapak, marrazki medikoak eta planoak ulertzeko oinarria da.', tip_nets: 'Buruan tolesteak lauetatik solidora pasatzen irakasten du.', tip_fit: 'Piezak doitzeak osoa eta bere atalak ikusten irakasten du.',
        },
    };

    const LANGS = Object.keys(UI);
    const lang = l => { const c = String(l || 'es').slice(0, 2); return UI[c] ? c : 'es'; };
    const fmt = (s, vars) => String(s).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? vars[k] : m));
    function t(l, key, vars) { const d = UI[lang(l)]; return fmt(d[key] != null ? d[key] : UI.es[key], vars); }
    /** The idea of a skill: { name, ico, title, body, tip }. */
    function topic(l, id) { return { name: t(l, 'name_' + id), ico: ICONS[id] || '', title: t(l, 'L_' + id + '_t'), body: t(l, 'L_' + id + '_b'), tip: t(l, 'tip_' + id) }; }
    const letter = i => String.fromCharCode(65 + i);
    const pos = (l, c) => t(l, 'cellPos', { r: c[1] + 1, c: c[0] + 1 });
    const posList = (l, cells) => (cells.length ? cells.slice().sort((a, b) => a[1] - b[1] || a[0] - b[0]).map(c => pos(l, c)).join('; ') : t(l, 'none'));

    /** Written description of a flat or cube figure for screen readers, from engine.describe(). */
    function describe(l, d) {
        const rowText = r => t(l, 'row', { r: r.row, cols: r.cols.join(', ') });
        if (d.rows) return t(l, 'fig2d', { n: d.n, rows: d.rows.map(rowText).join('. ') + '.' });
        return t(l, 'fig3d', { n: d.n, rows: d.layers.map(ly => t(l, 'layer', { l: ly.layer, rows: ly.rows.map(rowText).join('; ') }) + '.').join(' ') });
    }
    /** Description of any picture. `figDesc(cells, dim)` gives the text of a flat or cube figure (engine.describe + describe). */
    function describePic(l, pic, figDesc) {
        switch (pic.t) {
            case 'flat': return figDesc(pic.cells, 2);
            case 'iso': return figDesc(pic.cells, 3);
            case 'num': return t(l, 'descNum', { n: pic.n });
            case 'board': {
                const w = pic.w, h = pic.h;
                return pic.hole ? t(l, 'descBoard', { w, h, list: posList(l, pic.cells), hole: posList(l, pic.hole) }) : t(l, 'descBoardPlain', { w, h, list: posList(l, pic.cells) });
            }
            case 'holes': return pic.holes.length ? t(l, 'descHoles', { n: pic.n, k: pic.holes.length, list: posList(l, pic.holes) }) : t(l, 'descHolesNone', { n: pic.n });
            case 'fold': return t(l, 'descFold', { w: pic.rect.x1 - pic.rect.x0, h: pic.rect.y1 - pic.rect.y0 }) + (pic.holes && pic.holes.length ? t(l, 'descFoldHoles', { list: posList(l, pic.holes) }) : '');
            case 'net': return t(l, 'descNet', { rows: figDesc(pic.cells, 2) });
            default: return '';
        }
    }
    /** The turns of an explanation as a sentence: 2D counts the quarter turns, cubes name the axis of every turn. */
    function steps(l, dim, turns) {
        if (!turns.length) return t(l, 'turnsNone');
        if (dim === 2) return t(l, 't2_dir', { t: t(l, 't2_' + Math.min(3, turns.length)) });
        return turns.map(a => t(l, 't3_' + a)).join(t(l, 'thenSep'));
    }
    /** The folds of a paper as a sentence. */
    function foldText(l, ops) { return t(l, 'foldTitle', { steps: ops.map(o => t(l, 'fold' + o.axis + o.side)).join(t(l, 'foldThen')) }); }

    return { UI, ICONS, LANGS, lang, fmt, t, topic, letter, describe, describePic, steps, foldText, posList };
}));
