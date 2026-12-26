/**
 * Arkanoid: interface strings in es, en and eu. gl, ca and fr fall back to Spanish.
 * The Basque texts (eu) were written without a native reviewer and need a fluent reader (see docs/review-pending-arkanoid.md).
 * Placeholders: {n} {v} {p} {q} {s} {a} {b} {c} {t}. Rules come from the engine as { kind, n, p, q, dots, table, frac, forms }.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.ArkanoidI18n = factory();
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const UI = {
        es: {
            title: 'Arkanoid', modesLabel: 'Modo de juego',
            mode_classic: 'Clásico', mode_multiples: 'Múltiplos', mode_sum: 'Cuenta', mode_challenge: '60 s',
            ageLabel: 'Edad', levelLabel: 'Nivel', bandNames: '5-6 años,7-8 años,9-10 años,11-12 años,13-17 años,18 o más',
            score: 'Puntos', best: 'Récord', lives: 'Vidas', level: 'Nivel {n}', round: 'Ronda {n}', time: 'Tiempo', combo: 'Combo x{n}', streak: 'Racha {n}',
            ready: 'Toca o pulsa Espacio para lanzar', launchLive: 'Toca la pantalla o pulsa Espacio para lanzar la bola.',
            pause: 'Pausa', resume: 'Continuar', paused: 'Juego en pausa', pausedAuto: 'Pausa automática: volviste a la página.',
            left: 'Izquierda', right: 'Derecha', buttons: 'Botones', sound: 'Sonido',
            overTitle: 'Fin de la partida', timeTitle: 'Se acabó el tiempo', overText: 'Has hecho {s} puntos.',
            newBest: 'Nuevo récord', again: 'Jugar otra vez', next: 'Siguiente', levelClear: 'Nivel {n} completado', roundClear: 'Ronda {n} completada',
            bonus: 'Bonus: {n} puntos', resultNumbers: 'Aciertos: {a}. Fallos: {b}.', resultBricks: 'Ladrillos rotos: {a}.', resultLevel: 'Llegaste al nivel {n}.',
            targetLabel: 'Objetivo', sumLabel: 'Resuelve y rompe el resultado', sumShow: '{t} = ?',
            pctOf: '{p} % de {n}', fracOf: '1/{q} de {n}', wrongAnswer: 'Esa no era. La respuesta era {a}.',
            ruleLive: 'Objetivo: {r}', sumLive: 'Cuenta: {t}. Rompe el ladrillo con el resultado.',
            right_ok: 'Bien', wrong_ko: 'Fallo', lifeLost: 'Pierdes una vida. Te quedan {n}.', lastLife: 'Última vida', lifeUp: 'Vida extra. Tienes {n}.', scoreLive: 'Puntos: {s}.',
            capsule_wide: 'Pala ancha', capsule_multi: 'Varias bolas', capsule_slow: 'Bola lenta', capsule_catch: 'Atrapar', capsule_laser: 'Láser', capsule_life: 'Vida extra',
            capsuleLive: '{c}',
            ruleEven: 'Rompe los números pares', ruleOdd: 'Rompe los números impares', ruleMultiple: 'Rompe los múltiplos de {n}', ruleTable: 'Rompe la tabla del {n}',
            ruleEqual: 'Rompe los que valen {v}', ruleDots: 'Rompe los que tienen {n} puntos', ruleGreater: 'Rompe los mayores que {v}', ruleLess: 'Rompe los menores que {v}',
            ruleSquare: 'Rompe los cuadrados perfectos', rulePrime: 'Rompe los números primos', rulePower2: 'Rompe las potencias de 2',
            how: 'Cómo se juega', howControls: 'Mueve la pala arrastrando el dedo o el ratón, con las flechas o con A y D. Toca, haz clic o pulsa Espacio para lanzar. P o Esc pausan.',
            how_classic: 'Rompe todos los ladrillos. Los rayados aguantan más golpes y los de remaches no se rompen. Recoge las cápsulas: W pala ancha, M varias bolas, S bola lenta, C atrapar, L láser, + vida.',
            how_multiples: 'Mira el objetivo y rompe solo los ladrillos que lo cumplen. Si rompes uno que no es, pierdes puntos y cuenta como fallo. Con 9 años o más, tres fallos cuestan una vida.',
            how_sum: 'Resuelve la cuenta de arriba y golpea el ladrillo que tiene el resultado. Cada acierto trae una cuenta nueva.',
            how_challenge: 'Tienes 60 segundos para romper todos los ladrillos que puedas. Perder la bola quita 3 segundos.',
            saved: 'Tu récord se guarda en este dispositivo.',
            noteEu: 'Los textos en euskera están pendientes de revisión por una persona nativa.',
            boardLabel: 'Tablero de Arkanoid', livesLabel: 'Vidas: {n}', helpTitle: 'Ayuda'
        },
        en: {
            title: 'Arkanoid', modesLabel: 'Game mode',
            mode_classic: 'Classic', mode_multiples: 'Multiples', mode_sum: 'Sums', mode_challenge: '60 s',
            ageLabel: 'Age', levelLabel: 'Level', bandNames: '5-6 years,7-8 years,9-10 years,11-12 years,13-17 years,18 or more',
            score: 'Score', best: 'Best', lives: 'Lives', level: 'Level {n}', round: 'Round {n}', time: 'Time', combo: 'Combo x{n}', streak: 'Streak {n}',
            ready: 'Tap or press Space to launch', launchLive: 'Tap the screen or press Space to launch the ball.',
            pause: 'Pause', resume: 'Resume', paused: 'Game paused', pausedAuto: 'Paused automatically: you came back to the page.',
            left: 'Left', right: 'Right', buttons: 'Buttons', sound: 'Sound',
            overTitle: 'Game over', timeTitle: 'Time is up', overText: 'You scored {s} points.',
            newBest: 'New best', again: 'Play again', next: 'Next', levelClear: 'Level {n} cleared', roundClear: 'Round {n} cleared',
            bonus: 'Bonus: {n} points', resultNumbers: 'Right: {a}. Wrong: {b}.', resultBricks: 'Bricks broken: {a}.', resultLevel: 'You reached level {n}.',
            targetLabel: 'Target', sumLabel: 'Solve it and break the result', sumShow: '{t} = ?',
            pctOf: '{p}% of {n}', fracOf: '1/{q} of {n}', wrongAnswer: 'Not that one. The answer was {a}.',
            ruleLive: 'Target: {r}', sumLive: 'Sum: {t}. Break the brick with the result.',
            right_ok: 'Good', wrong_ko: 'Miss', lifeLost: 'You lose a life. {n} left.', lastLife: 'Last life', lifeUp: 'Extra life. You have {n}.', scoreLive: 'Score: {s}.',
            capsule_wide: 'Wide paddle', capsule_multi: 'Multi-ball', capsule_slow: 'Slow ball', capsule_catch: 'Catch', capsule_laser: 'Laser', capsule_life: 'Extra life',
            capsuleLive: '{c}',
            ruleEven: 'Break the even numbers', ruleOdd: 'Break the odd numbers', ruleMultiple: 'Break the multiples of {n}', ruleTable: 'Break the {n} times table',
            ruleEqual: 'Break the ones worth {v}', ruleDots: 'Break the ones with {n} dots', ruleGreater: 'Break the ones greater than {v}', ruleLess: 'Break the ones less than {v}',
            ruleSquare: 'Break the perfect squares', rulePrime: 'Break the prime numbers', rulePower2: 'Break the powers of 2',
            how: 'How to play', howControls: 'Move the paddle by dragging a finger or the mouse, with the arrow keys or with A and D. Tap, click or press Space to launch. P or Esc pause.',
            how_classic: 'Break every brick. Striped bricks take more hits and bricks with rivets never break. Catch the capsules: W wide paddle, M multi-ball, S slow ball, C catch, L laser, + life.',
            how_multiples: 'Read the target and break only the bricks that match it. Breaking a wrong one loses points and counts as a miss. From age 9, three misses cost a life.',
            how_sum: 'Solve the sum at the top and hit the brick that holds the result. Every right answer brings a new sum.',
            how_challenge: 'You have 60 seconds to break as many bricks as you can. Losing the ball costs 3 seconds.',
            saved: 'Your best score is saved on this device.',
            noteEu: 'The Basque texts are waiting for a native speaker to review them.',
            boardLabel: 'Arkanoid board', livesLabel: 'Lives: {n}', helpTitle: 'Help'
        },
        eu: {
            title: 'Arkanoid', modesLabel: 'Joko modua',
            mode_classic: 'Klasikoa', mode_multiples: 'Multiploak', mode_sum: 'Kontua', mode_challenge: '60 s',
            ageLabel: 'Adina', levelLabel: 'Maila', bandNames: '5-6 urte,7-8 urte,9-10 urte,11-12 urte,13-17 urte,18 edo gehiago',
            score: 'Puntuak', best: 'Errekorra', lives: 'Bizitzak', level: '{n}. maila', round: '{n}. txanda', time: 'Denbora', combo: 'Konbo x{n}', streak: 'Segida {n}',
            ready: 'Ukitu edo sakatu zuriunea jaurtitzeko', launchLive: 'Ukitu pantaila edo sakatu zuriunea pilota jaurtitzeko.',
            pause: 'Pausa', resume: 'Jarraitu', paused: 'Jokoa pausan dago', pausedAuto: 'Pausa automatikoa: orrira itzuli zara.',
            left: 'Ezkerra', right: 'Eskuina', buttons: 'Botoiak', sound: 'Soinua',
            overTitle: 'Partida amaitu da', timeTitle: 'Denbora amaitu da', overText: '{s} puntu lortu dituzu.',
            newBest: 'Errekor berria', again: 'Berriro jolastu', next: 'Hurrengoa', levelClear: '{n}. maila osatuta', roundClear: '{n}. txanda osatuta',
            bonus: 'Bonusa: {n} puntu', resultNumbers: 'Asmatuak: {a}. Akatsak: {b}.', resultBricks: 'Hautsitako adreiluak: {a}.', resultLevel: '{n}. mailara iritsi zara.',
            targetLabel: 'Helburua', sumLabel: 'Ebatzi eta hautsi emaitza', sumShow: '{t} = ?',
            pctOf: '{n}ren %{p}', fracOf: '{n}ren 1/{q}', wrongAnswer: 'Hori ez zen. Erantzuna {a} zen.',
            ruleLive: 'Helburua: {r}', sumLive: 'Kontua: {t}. Hautsi emaitza duen adreilua.',
            right_ok: 'Ondo', wrong_ko: 'Akatsa', lifeLost: 'Bizitza bat galtzen duzu. {n} geratzen zaizkizu.', lastLife: 'Azken bizitza', lifeUp: 'Bizitza gehigarria. {n} dituzu.', scoreLive: 'Puntuak: {s}.',
            capsule_wide: 'Pala zabala', capsule_multi: 'Pilota anitz', capsule_slow: 'Pilota motela', capsule_catch: 'Harrapatu', capsule_laser: 'Laserra', capsule_life: 'Bizitza gehigarria',
            capsuleLive: '{c}',
            ruleEven: 'Hautsi zenbaki bikoitiak', ruleOdd: 'Hautsi zenbaki bakoitiak', ruleMultiple: 'Hautsi {n} zenbakiaren multiploak', ruleTable: 'Hautsi {n} zenbakiaren taula',
            ruleEqual: 'Hautsi {v} balio dutenak', ruleDots: 'Hautsi {n} puntu dituztenak', ruleGreater: 'Hautsi {v} baino handiagoak', ruleLess: 'Hautsi {v} baino txikiagoak',
            ruleSquare: 'Hautsi karratu perfektuak', rulePrime: 'Hautsi zenbaki lehenak', rulePower2: 'Hautsi 2ren berredurak',
            how: 'Nola jokatu', howControls: 'Mugitu pala hatza edo sagua arrastatuz, geziekin edo A eta D teklekin. Ukitu, egin klik edo sakatu zuriunea jaurtitzeko. P edo Esc pausa egiteko.',
            how_classic: 'Hautsi adreilu guztiak. Marradunek kolpe gehiago jasaten dituzte eta errematxeak dituztenak ez dira hausten. Hartu kapsulak: W pala zabala, M pilota anitz, S pilota motela, C harrapatu, L laserra, + bizitza.',
            how_multiples: 'Begiratu helburua eta hautsi betetzen dutenak soilik. Okerra hausten baduzu, puntuak galtzen dituzu eta akats bat da. 9 urtetik aurrera, hiru akatsek bizitza bat balio dute.',
            how_sum: 'Ebatzi goiko kontua eta jo emaitza duen adreiluari. Asmatze bakoitzak kontu berri bat dakar.',
            how_challenge: '60 segundo dituzu ahalik eta adreilu gehien hausteko. Pilota galtzeak 3 segundo kentzen ditu.',
            saved: 'Zure errekorra gailu honetan gordetzen da.',
            noteEu: 'Euskarazko testuak hiztun natibo batek berrikusi behar ditu.',
            boardLabel: 'Arkanoid taula', livesLabel: 'Bizitzak: {n}', helpTitle: 'Laguntza'
        }
    };

    const norm = lang => { const l = String(lang || 'es').slice(0, 2); return UI[l] ? l : 'es'; };
    function fill(str, vars) { return String(str).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] !== undefined ? vars[k] : m)); }
    /** Text for a key in a language (Spanish when missing). */
    function t(lang, key, vars) {
        const l = UI[norm(lang)];
        const s = l[key] !== undefined ? l[key] : UI.es[key];
        return s === undefined ? key : fill(s, vars);
    }
    function bandNames(lang) { return t(lang, 'bandNames').split(','); }
    const val = (r, comma) => (r.q === 1 ? String(r.p) : r.p + '/' + r.q);
    /** The sentence of a rule from the engine: { kind, n, p, q, dots, table }. */
    function rule(lang, r) {
        switch (r.kind) {
            case 'even': return t(lang, 'ruleEven');
            case 'odd': return t(lang, 'ruleOdd');
            case 'multiple': return t(lang, r.table ? 'ruleTable' : 'ruleMultiple', { n: r.n });
            case 'equal': return r.dots ? t(lang, 'ruleDots', { n: r.p }) : t(lang, 'ruleEqual', { v: val(r) });
            case 'greater': return t(lang, 'ruleGreater', { v: val(r) });
            case 'less': return t(lang, 'ruleLess', { v: val(r) });
            case 'square': return t(lang, 'ruleSquare');
            case 'prime': return t(lang, 'rulePrime');
            case 'power2': return t(lang, 'rulePower2');
            default: return '';
        }
    }
    /** The text of a sum from the engine (pct and frac are worded here). */
    function sumText(lang, q) {
        if (q.kind === 'pct') return t(lang, 'pctOf', { p: q.p, n: q.n });
        if (q.kind === 'frac') return t(lang, 'fracOf', { q: q.q, n: q.n });
        return q.text;
    }

    return { UI, t, rule, sumText, bandNames, languages: Object.keys(UI) };
}));
