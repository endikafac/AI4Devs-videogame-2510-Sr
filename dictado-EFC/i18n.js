/**
 * Dictado: interface strings, lesson and level tolerance texts in es, en and eu.
 * gl, ca and fr fall back to Spanish (the dictated content itself is Spanish or Basque).
 * The Basque texts (eu) are written without a native reviewer and need a fluent reader to check them.
 * Placeholders: {n} {m} {w} {a} {b} {l} {t}.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.DictadoI18n = factory();
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const UI = {
        es: {
            title: 'Dictado', sub: 'Escucha, escribe y mira tus errores palabra por palabra. Sin fin.',
            contentLang: 'Idioma del dictado', langEs: 'Español', langEu: 'Euskera', level: 'Nivel', levelNames: '1 ESO,2 ESO,3 ESO,4 ESO,1 Bach,2 Bach',
            kindLabel: 'Qué dictar', kindWords: 'Palabras', kindSentences: 'Frases', kindMixed: 'Mezcla', modeLabel: 'Modo', modeRound: 'Ronda de 8', modeEndless: 'Sin fin',
            start: 'Empezar', saved: 'Tu progreso se guarda en este dispositivo. No se usa ningún archivo de audio ni servicio externo: la voz es la de tu dispositivo.',
            basqueNote: 'El contenido en euskera está pendiente de revisión por una persona nativa.',
            lessonTitle: 'Cómo es un dictado', lessonEasy: 'En estos niveles se perdonan las mayúsculas y las tildes: te las marcamos, pero no restan.',
            lessonNormal: 'En estos niveles una tilde que falta cuenta la mitad. Las mayúsculas se perdonan.',
            lessonStrict: 'En estos niveles cuentan las tildes y las mayúsculas: una tilde que falta no suma y una mayúscula que falta suma la mitad.',
            lessonSteps: '1. Pulsa Escuchar. Puedes repetirlo y oírlo más lento. 2. Escribe lo que oyes. Los signos de puntuación no hace falta. 3. Pulsa Comprobar y mira cada palabra marcada.',
            lessonMarks: 'Marcas: ✓ bien, ≈ casi (tilde o mayúscula), ✗ otra palabra, + falta una palabra, − sobra una palabra.',
            lessonStart: 'Empezar el dictado', quit: 'Salir', finish: 'Terminar', rule: 'Ver cómo funciona', backToGame: 'Volver al dictado',
            listen: 'Escuchar', slow: 'Más despacio', reveal: 'Mostrar el texto', hide: 'Ocultar el texto', hint: 'Pista',
            speaking: 'Escuchando…', noVoice: 'Este dispositivo no tiene voz para este idioma. Se muestra el texto: cópialo con atención (modo copia, vale la mitad).',
            revealedNote: 'Has mostrado el texto: este dictado vale la mitad.', textIs: 'Texto del dictado',
            qWord: 'Escribe la palabra que oyes', qSentence: 'Escribe la frase que oyes', typeHere: 'Escribe aquí', check: 'Comprobar', next: 'Siguiente',
            count: 'Dictado {n} de {m}', countEndless: 'Dictado {n}', streak: 'Racha {n}', score: 'Nota: {n} %',
            hintCount: 'Son {n} palabras y la primera empieza por «{l}».', hintFirst: 'La primera palabra es «{w}».', noMoreHints: 'No hay más pistas.',
            resultTitle: 'Corrección palabra por palabra', resultPerfect: '¡Perfecto! Todas las palabras están bien.', resultSome: 'Tienes {n} de {m} palabras bien.',
            yourText: 'Tu texto', rightText: 'Texto correcto', emptyTyped: 'No has escrito nada.',
            mOk: 'bien', mAccent: 'casi: tilde', mCase: 'casi: mayúscula', mWrong: 'otra palabra', mMissing: 'falta', mExtra: 'sobra',
            shouldBe: 'debía ser «{w}»', legend: 'Leyenda de marcas',
            endTitle: 'Ronda terminada', endEndless: 'Has dictado sin fin', endScore: 'Nota media: {a} % en {m} dictados', toReview: 'Para repasar', noMistakes: 'Sin fallos. ¡Perfecto!',
            again: 'Otra ronda', home: 'Inicio', exhaustedTitle: 'Has hecho todos los dictados', exhaustedText: 'No queda nada nuevo en esta sesión. Empieza otra vez para mezclar de nuevo.',
            loadError: 'No se pudieron cargar los dictados. Vuelve a intentarlo.',
            ach_dc_first: 'Primer dictado', ach_dc_perfect: 'Ronda perfecta', ach_dc_streak5: 'Racha de 5', ach_dc_50: '50 dictados', ach_dc_bilingual: 'Dos idiomas',
        },
        en: {
            title: 'Dictation', sub: 'Listen, type and see your mistakes word by word. Endless.',
            contentLang: 'Dictation language', langEs: 'Spanish', langEu: 'Basque', level: 'Level', levelNames: '1 ESO,2 ESO,3 ESO,4 ESO,1 Bach,2 Bach',
            kindLabel: 'What to dictate', kindWords: 'Words', kindSentences: 'Sentences', kindMixed: 'Mixed', modeLabel: 'Mode', modeRound: 'Round of 8', modeEndless: 'Endless',
            start: 'Start', saved: 'Your progress is saved on this device. No audio files or outside services are used: the voice is your device voice.',
            basqueNote: 'The Basque content is waiting for a review by a native speaker.',
            lessonTitle: 'How a dictation works', lessonEasy: 'At these levels capital letters and accents are forgiven: we mark them, but they do not take points away.',
            lessonNormal: 'At these levels a missing accent counts half. Capital letters are forgiven.',
            lessonStrict: 'At these levels accents and capitals count: a missing accent scores nothing and a missing capital scores half.',
            lessonSteps: '1. Press Listen. You can repeat it and hear it slower. 2. Type what you hear. Punctuation is not needed. 3. Press Check and look at every marked word.',
            lessonMarks: 'Marks: ✓ right, ≈ almost (accent or capital), ✗ another word, + a word is missing, − an extra word.',
            lessonStart: 'Start the dictation', quit: 'Quit', finish: 'Finish', rule: 'How it works', backToGame: 'Back to the dictation',
            listen: 'Listen', slow: 'Slower', reveal: 'Show the text', hide: 'Hide the text', hint: 'Hint',
            speaking: 'Listening…', noVoice: 'This device has no voice for this language. The text is shown: copy it carefully (copy mode, worth half).',
            revealedNote: 'You showed the text: this dictation is worth half.', textIs: 'Dictation text',
            qWord: 'Type the word you hear', qSentence: 'Type the sentence you hear', typeHere: 'Type here', check: 'Check', next: 'Next',
            count: 'Dictation {n} of {m}', countEndless: 'Dictation {n}', streak: 'Streak {n}', score: 'Mark: {n} %',
            hintCount: 'There are {n} words and the first one starts with “{l}”.', hintFirst: 'The first word is “{w}”.', noMoreHints: 'No more hints.',
            resultTitle: 'Word by word correction', resultPerfect: 'Perfect! Every word is right.', resultSome: 'You got {n} of {m} words right.',
            yourText: 'Your text', rightText: 'Right text', emptyTyped: 'You did not write anything.',
            mOk: 'right', mAccent: 'almost: accent', mCase: 'almost: capital', mWrong: 'another word', mMissing: 'missing', mExtra: 'extra',
            shouldBe: 'it should be “{w}”', legend: 'Key to the marks',
            endTitle: 'Round finished', endEndless: 'You dictated without limit', endScore: 'Average mark: {a} % in {m} dictations', toReview: 'To review', noMistakes: 'No mistakes. Perfect!',
            again: 'Another round', home: 'Start', exhaustedTitle: 'You did every dictation', exhaustedText: 'There is nothing new left in this session. Start again to mix it up.',
            loadError: 'The dictations could not be loaded. Please try again.',
            ach_dc_first: 'First dictation', ach_dc_perfect: 'Perfect round', ach_dc_streak5: 'Streak of 5', ach_dc_50: '50 dictations', ach_dc_bilingual: 'Two languages',
        },
        eu: {
            title: 'Diktaketa', sub: 'Entzun, idatzi eta ikusi zure akatsak hitzez hitz. Amaigabea.',
            contentLang: 'Diktaketaren hizkuntza', langEs: 'Gaztelania', langEu: 'Euskara', level: 'Maila', levelNames: '1 ESO,2 ESO,3 ESO,4 ESO,1 Bach,2 Bach',
            kindLabel: 'Zer diktatu', kindWords: 'Hitzak', kindSentences: 'Esaldiak', kindMixed: 'Nahasketa', modeLabel: 'Modua', modeRound: '8ko txanda', modeEndless: 'Amaigabea',
            start: 'Hasi', saved: 'Zure aurrerapena gailu honetan gordetzen da. Ez da audio-fitxategirik edo kanpoko zerbitzurik erabiltzen: ahotsa zure gailuarena da.',
            basqueNote: 'Euskarazko edukia hiztun natibo batek berrikusi behar du.',
            lessonTitle: 'Nolakoa den diktaketa bat', lessonEasy: 'Maila hauetan letra larriak eta azentuak barkatzen dira: markatu egiten ditugu, baina ez dute kentzen.',
            lessonNormal: 'Maila hauetan falta den azentu batek erdia balio du. Letra larriak barkatzen dira.',
            lessonStrict: 'Maila hauetan azentuek eta letra larriek balio dute: falta den azentuak ez du ezer batzen eta falta den letra larriak erdia batzen du.',
            lessonSteps: '1. Sakatu Entzun. Errepikatu dezakezu eta astiroago entzun. 2. Idatzi entzuten duzuna. Puntuazio-zeinuak ez dira beharrezkoak. 3. Sakatu Egiaztatu eta begiratu markatutako hitz bakoitza.',
            lessonMarks: 'Markak: ✓ ondo, ≈ ia (azentua edo letra larria), ✗ beste hitz bat, + hitz bat falta da, − hitz bat sobra da.',
            lessonStart: 'Hasi diktaketa', quit: 'Irten', finish: 'Amaitu', rule: 'Nola dabilen', backToGame: 'Itzuli diktaketara',
            listen: 'Entzun', slow: 'Astiroago', reveal: 'Erakutsi testua', hide: 'Ezkutatu testua', hint: 'Pista',
            speaking: 'Entzuten…', noVoice: 'Gailu honek ez du ahotsik hizkuntza honetarako. Testua erakusten da: kopiatu arretaz (kopia modua, erdia balio du).',
            revealedNote: 'Testua erakutsi duzu: diktaketa honek erdia balio du.', textIs: 'Diktaketaren testua',
            qWord: 'Idatzi entzuten duzun hitza', qSentence: 'Idatzi entzuten duzun esaldia', typeHere: 'Idatzi hemen', check: 'Egiaztatu', next: 'Hurrengoa',
            count: '{n}. diktaketa ({m}tik)', countEndless: '{n}. diktaketa', streak: 'Segida {n}', score: 'Nota: % {n}',
            hintCount: '{n} hitz dira eta lehenengoa “{l}” letraz hasten da.', hintFirst: 'Lehenengo hitza “{w}” da.', noMoreHints: 'Ez dago pista gehiago.',
            resultTitle: 'Hitzez hitzeko zuzenketa', resultPerfect: 'Bikain! Hitz guztiak ondo daude.', resultSome: '{m} hitzetatik {n} ondo dituzu.',
            yourText: 'Zure testua', rightText: 'Testu zuzena', emptyTyped: 'Ez duzu ezer idatzi.',
            mOk: 'ondo', mAccent: 'ia: azentua', mCase: 'ia: letra larria', mWrong: 'beste hitz bat', mMissing: 'falta da', mExtra: 'sobra da',
            shouldBe: '“{w}” izan behar zuen', legend: 'Markak azaltzen dituen giltza',
            endTitle: 'Txanda amaitu da', endEndless: 'Mugarik gabe diktatu duzu', endScore: 'Batez besteko nota: % {a}, {m} diktaketatan', toReview: 'Errepasatzeko', noMistakes: 'Akatsik ez. Bikain!',
            again: 'Beste txanda bat', home: 'Hasiera', exhaustedTitle: 'Diktaketa guztiak egin dituzu', exhaustedText: 'Saio honetan ez da ezer berririk geratzen. Hasi berriro nahasteko.',
            loadError: 'Ezin izan dira diktaketak kargatu. Saiatu berriro.',
            ach_dc_first: 'Lehen diktaketa', ach_dc_perfect: 'Txanda perfektua', ach_dc_streak5: '5eko segida', ach_dc_50: '50 diktaketa', ach_dc_bilingual: 'Bi hizkuntza',
        },
    };

    const LANGS = Object.keys(UI);
    const lang = l => { const c = String(l || 'es').slice(0, 2); return UI[c] ? c : 'es'; };
    const fmt = (s, vars) => String(s).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? vars[k] : m));
    function t(l, key, vars) { const d = UI[lang(l)]; return fmt(d[key] != null ? d[key] : UI.es[key], vars); }

    return { UI, LANGS, lang, fmt, t };
}));
