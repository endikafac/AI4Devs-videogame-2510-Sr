/**
 * Pixel Detective - picture-reveal logic puzzles (nonograms) for kids.
 * 24 levels: 5x5 (1-8), 8x8 (9-16), 10x10 (17-24), 41 original pictures, album per profile.
 * Pure logic lives in engine.js, pictures in pictures.js. Progress per profile in localStorage,
 * stats through PlatformFirestore.updateGameStats like the other games. Age start level through window.AgeLevel (optional).
 */
const NonogramGame = (() => {
    'use strict';
    const E = NonogramEngine, PICS = NG_PICS, PAL = NG_PALETTE;
    const LANGS = ['es', 'en', 'eu', 'gl', 'ca', 'fr'];
    const L = (es, en, eu, gl, ca, fr) => ({ es, en, eu, gl, ca, fr });

    const TXT = {
        sub: L('Lee los números, rellena los cuadros y descubre el dibujo escondido.', 'Read the numbers, fill the squares and uncover the hidden picture.', 'Irakurri zenbakiak, bete laukiak eta aurkitu ezkutuko marrazkia.', 'Le os números, enche os cadrados e descubre o debuxo agochado.', 'Llegeix els números, omple les caselles i descobreix el dibuix amagat.', 'Lis les nombres, remplis les cases et découvre le dessin caché.'),
        play: L('Jugar nivel {n}', 'Play level {n}', '{n}. maila jokatu', 'Xogar nivel {n}', 'Jugar nivell {n}', 'Jouer au niveau {n}'),
        learn: L('Cómo se juega', 'How to play', 'Nola jokatu', 'Como se xoga', 'Com es juga', 'Comment jouer'),
        album: L('Álbum de dibujos', 'Picture album', 'Marrazkien albuma', 'Álbum de debuxos', 'Àlbum de dibuixos', 'Album de dessins'),
        albumCount: L('{n} de {m} dibujos', '{n} of {m} pictures', '{n} / {m} marrazki', '{n} de {m} debuxos', '{n} de {m} dibuixos', '{n} sur {m} dessins'),
        tier0: L('Pequeños 5×5', 'Small 5×5', 'Txikiak 5×5', 'Pequenos 5×5', 'Petits 5×5', 'Petits 5×5'),
        tier1: L('Medianos 8×8', 'Medium 8×8', 'Ertainak 8×8', 'Medianos 8×8', 'Mitjans 8×8', 'Moyens 8×8'),
        tier2: L('Grandes 10×10', 'Large 10×10', 'Handiak 10×10', 'Grandes 10×10', 'Grans 10×10', 'Grands 10×10'),
        tier3: L('Muy grandes 12×12', 'Extra large 12×12', 'Oso handiak 12×12', 'Moi grandes 12×12', 'Molt grans 12×12', 'Très grands 12×12'),
        tier4: L('Gigantes 15×15', 'Giant 15×15', 'Erraldoiak 15×15', 'Xigantes 15×15', 'Gegants 15×15', 'Géants 15×15'),
        free: L('Modo libre', 'Free mode', 'Modu librea', 'Modo libre', 'Mode lliure', 'Mode libre'),
        level: L('Nivel', 'Level', 'Maila', 'Nivel', 'Nivell', 'Niveau'),
        locked: L('Termina el nivel anterior para abrir este.', 'Finish the previous level to open this one.', 'Amaitu aurreko maila hau irekitzeko.', 'Remata o nivel anterior para abrir este.', 'Acaba el nivell anterior per obrir aquest.', 'Termine le niveau précédent pour ouvrir celui-ci.'),
        age: L('Mi edad', 'My age', 'Nire adina', 'A miña idade', 'La meva edat', 'Mon âge'),
        quit: L('Salir', 'Quit', 'Irten', 'Saír', 'Surt', 'Quitter'),
        zBoard: L('El dibujo escondido', 'The hidden picture', 'Ezkutuko marrazkia', 'O debuxo agochado', 'El dibuix amagat', 'Le dessin caché'),
        zTools: L('Herramientas', 'Tools', 'Tresnak', 'Ferramentas', 'Eines', 'Outils'),
        zWhy: L('Pista: por qué', 'Hint: why', 'Pista: zergatik', 'Pista: por que', 'Pista: per què', 'Indice : pourquoi'),
        fill: L('Rellenar', 'Fill', 'Bete', 'Encher', 'Omplir', 'Remplir'),
        mark: L('Marcar vacío', 'Mark empty', 'Markatu hutsik', 'Marcar baleiro', 'Marcar buit', 'Marquer vide'),
        hint: L('Pista', 'Hint', 'Pista', 'Pista', 'Pista', 'Indice'),
        mist: L('Despistes: {n}', 'Slips: {n}', 'Akatsak: {n}', 'Despistes: {n}', 'Descuits: {n}', 'Étourderies : {n}'),
        soft: L('Casi. Ese cuadro no es del dibujo. Tócalo otra vez para quitarlo.', 'Almost. That square is not part of the picture. Tap it again to remove it.', 'Ia-ia. Laukia ez da marrazkikoa. Sakatu berriro kentzeko.', 'Case. Ese cadrado non é do debuxo. Tócao outra vez para quitalo.', 'Gairebé. Aquesta casella no és del dibuix. Toca-la un altre cop per treure-la.', 'Presque. Cette case ne fait pas partie du dessin. Touche-la encore pour l’enlever.'),
        softMark: L('Casi. Ese cuadro sí lleva color. Tócalo otra vez para quitar la marca.', 'Almost. That square does have colour. Tap it again to remove the mark.', 'Ia-ia. Lauki horrek kolorea du. Sakatu berriro marka kentzeko.', 'Case. Ese cadrado si leva cor. Tócao outra vez para quitar a marca.', 'Gairebé. Aquesta casella sí que porta color. Toca-la un altre cop per treure la marca.', 'Presque. Cette case a bien de la couleur. Touche-la encore pour enlever la marque.'),
        lineOk: L('¡Línea completa!', 'Line complete!', 'Lerroa osatuta!', 'Liña completa!', 'Línia completa!', 'Ligne complète !'),
        keys: L('Teclado: flechas para moverte, Espacio rellena, X marca vacío, H pista.', 'Keyboard: arrows to move, Space fills, X marks empty, H hint.', 'Teklatua: geziak mugitzeko, zuriunea betetzeko, X hutsik markatzeko, H pista.', 'Teclado: frechas para moverte, Espazo enche, X marca baleiro, H pista.', 'Teclat: fletxes per moure’t, Espai omple, X marca buit, H pista.', 'Clavier : flèches pour bouger, Espace remplit, X marque vide, H indice.'),
        l1: L('Cada número dice cuántos cuadros seguidos hay que rellenar en esa fila o columna. Mira: el 3 pide tres cuadros juntos.', 'Each number says how many squares in a row to fill in that row or column. Look: the 3 asks for three squares together.', 'Zenbaki bakoitzak lerro edo zutabe horretan zenbat lauki jarraian bete behar diren esaten du. Begira: 3 hiru laukiren eskaera da.', 'Cada número di cantos cadrados seguidos hai que encher nesa fila ou columna. Mira: o 3 pide tres cadrados xuntos.', 'Cada número diu quantes caselles seguides cal omplir en aquesta fila o columna. Mira: el 3 demana tres caselles juntes.', 'Chaque nombre dit combien de cases de suite il faut remplir dans cette ligne ou colonne. Regarde : le 3 demande trois cases côte à côte.'),
        l2: L('Si hay dos números, como 2 y 1, son dos grupos separados por al menos un cuadro vacío. Primero va el 2 y después el 1.', 'With two numbers, like 2 and 1, you get two groups with at least one empty square between them. The 2 comes first, then the 1.', 'Bi zenbaki daudenean, 2 eta 1 bezala, bi talde dira, gutxienez lauki huts batekin banatuta. Lehenik 2 eta gero 1.', 'Se hai dous números, como 2 e 1, son dous grupos separados por polo menos un cadrado baleiro. Primeiro o 2 e despois o 1.', 'Si hi ha dos números, com 2 i 1, són dos grups separats per almenys una casella buida. Primer el 2 i després l’1.', 'S’il y a deux nombres, comme 2 et 1, ce sont deux groupes séparés par au moins une case vide. D’abord le 2, puis le 1.'),
        l3: L('Ahora tú: toca los cuadros para que la fila diga 2 y 1. Toca un cuadro otra vez para quitarlo.', 'Your turn: tap the squares so the row reads 2 and 1. Tap a square again to remove it.', 'Orain zu: sakatu laukiak lerroak 2 eta 1 esan dezan. Sakatu lauki bat berriro kentzeko.', 'Agora ti: toca os cadrados para que a fila diga 2 e 1. Toca un cadrado outra vez para quitalo.', 'Ara tu: toca les caselles perquè la fila digui 2 i 1. Toca una casella un altre cop per treure-la.', 'À toi : touche les cases pour que la ligne indique 2 et 1. Touche une case encore pour l’enlever.'),
        l4: L('Cuando estés seguro de que un cuadro queda vacío, usa «Marcar vacío» o mantén pulsado el cuadro: saldrá una ✕. Así no te lías.', 'When you are sure a square stays empty, use “Mark empty” or press and hold the square: a ✕ appears. That keeps you organised.', 'Lauki bat hutsik geratzen dela ziur zaudenean, erabili «Markatu hutsik» edo sakatu luze laukia: ✕ bat agertuko da. Horrela ez zara nahasten.', 'Cando esteas seguro de que un cadrado queda baleiro, usa «Marcar baleiro» ou mantén premido o cadrado: sairá unha ✕. Así non te lías.', 'Quan estiguis segur que una casella queda buida, fes servir «Marcar buit» o mantén premuda la casella: sortirà una ✕. Així no t’embolliques.', 'Quand tu es sûr qu’une case reste vide, utilise «Marquer vide» ou appuie longtemps sur la case : une ✕ apparaît. Tu t’y retrouves mieux.'),
        lOk: L('¡Muy bien, detective!', 'Well done, detective!', 'Oso ondo, detektibe!', 'Moi ben, detective!', 'Molt bé, detectiu!', 'Bravo, détective !'),
        lStep: L('Paso {n} de {m}', 'Step {n} of {m}', '{n}. pausoa ({m})', 'Paso {n} de {m}', 'Pas {n} de {m}', 'Étape {n} sur {m}'),
        next: L('Siguiente', 'Next', 'Hurrengoa', 'Seguinte', 'Següent', 'Suivant'),
        go: L('¡A jugar!', 'Let’s play!', 'Jokatzera!', 'A xogar!', 'A jugar!', 'On joue !'),
        skip: L('Saltar', 'Skip', 'Saltatu', 'Saltar', 'Saltar', 'Passer'),
        endTitle: L('¡Dibujo descubierto!', 'Picture revealed!', 'Marrazkia aurkitu duzu!', 'Debuxo descuberto!', 'Dibuix descobert!', 'Dessin découvert !'),
        endText: L('Añadido a tu álbum. Despistes: {m}. Pistas: {h}.', 'Added to your album. Slips: {m}. Hints: {h}.', 'Zure albumera gehituta. Akatsak: {m}. Pistak: {h}.', 'Engadido ao teu álbum. Despistes: {m}. Pistas: {h}.', 'Afegit al teu àlbum. Descuits: {m}. Pistes: {h}.', 'Ajouté à ton album. Étourderies : {m}. Indices : {h}.'),
        endText2: L('Despistes: {m}. Pistas: {h}.', 'Slips: {m}. Hints: {h}.', 'Akatsak: {m}. Pistak: {h}.', 'Despistes: {m}. Pistas: {h}.', 'Descuits: {m}. Pistes: {h}.', 'Étourderies : {m}. Indices : {h}.'),
        nextLv: L('Siguiente nivel', 'Next level', 'Hurrengo maila', 'Seguinte nivel', 'Següent nivell', 'Niveau suivant'),
        again: L('Otro dibujo de este nivel', 'Another picture of this level', 'Maila honetako beste marrazki bat', 'Outro debuxo deste nivel', 'Un altre dibuix d’aquest nivell', 'Un autre dessin de ce niveau'),
        home: L('Volver al camino', 'Back to the path', 'Itzuli bidera', 'Volver ao camiño', 'Torna al camí', 'Retour au chemin'),
        unlocked: L('¡Nivel {n} abierto!', 'Level {n} unlocked!', '{n}. maila irekita!', 'Nivel {n} aberto!', 'Nivell {n} obert!', 'Niveau {n} ouvert !'),
        rowN: L('Fila {n}', 'Row {n}', '{n}. errenkada', 'Fila {n}', 'Fila {n}', 'Ligne {n}'),
        colN: L('Columna {n}', 'Column {n}', '{n}. zutabea', 'Columna {n}', 'Columna {n}', 'Colonne {n}'),
        cell: L('Fila {r}, columna {c}: {s}', 'Row {r}, column {c}: {s}', '{r}. errenkada, {c}. zutabea: {s}', 'Fila {r}, columna {c}: {s}', 'Fila {r}, columna {c}: {s}', 'Ligne {r}, colonne {c} : {s}'),
        stU: L('sin decidir', 'undecided', 'erabaki gabe', 'sen decidir', 'sense decidir', 'indécise'),
        stF: L('rellena', 'filled', 'beteta', 'chea', 'plena', 'remplie'),
        stE: L('vacía', 'empty', 'hutsik', 'baleira', 'buida', 'vide'),
        stars: L('{n} de 3 estrellas', '{n} of 3 stars', '{n} / 3 izar', '{n} de 3 estrelas', '{n} de 3 estrelles', '{n} étoiles sur 3'),
        r_zero: L('{w}: el número es 0, así que no hay ningún cuadro que rellenar. Este cuadro queda vacío.', '{w}: the number is 0, so no square needs filling. This square stays empty.', '{w}: zenbakia 0 da, beraz ez dago lauki bat ere betetzeko. Lauki hau hutsik geratzen da.', '{w}: o número é 0, así que non hai ningún cadrado que encher. Este cadrado queda baleiro.', '{w}: el número és 0, així que no cal omplir cap casella. Aquesta casella queda buida.', '{w} : le nombre est 0, donc aucune case à remplir. Cette case reste vide.'),
        r_full: L('{w}: las pistas {c} y sus huecos ocupan justo los {n} cuadros, así que solo hay una forma de colocarlas. Este cuadro va relleno.', '{w}: the clues {c} and their gaps take up exactly the {n} squares, so there is only one way to place them. This square is filled.', '{w}: {c} pistek eta haien hutsuneek {n} laukiak zehatz-mehatz hartzen dituzte, beraz modu bakarra dago. Lauki hau beteta dago.', '{w}: as pistas {c} e os seus ocos ocupan xusto os {n} cadrados, así que só hai unha forma de colocalas. Este cadrado vai cheo.', '{w}: les pistes {c} i els seus buits ocupen just les {n} caselles, així que només hi ha una manera de col·locar-les. Aquesta casella va plena.', '{w} : les indices {c} et leurs espaces remplissent exactement les {n} cases, il n’y a qu’une façon de les placer. Cette case est remplie.'),
        r_overlap: L('{w}: el {r} cabe en {n} cuadros y solo puede desplazarse {s} como máximo. Por eso los cuadros del medio siempre están rellenos, como este.', '{w}: the {r} fits in {n} squares and can slide {s} at most. So the middle squares are always filled, like this one.', '{w}: {r} zenbakia {n} laukitan sartzen da eta gehienez {s} lauki mugi daiteke. Beraz erdiko laukiak beti beteta daude, hau bezala.', '{w}: o {r} cabe en {n} cadrados e só pode desprazarse {s} como máximo. Por iso os cadrados do medio sempre están cheos, como este.', '{w}: el {r} cap en {n} caselles i només es pot desplaçar {s} com a màxim. Per això les caselles del mig sempre són plenes, com aquesta.', '{w} : le {r} tient dans {n} cases et peut glisser de {s} au plus. Donc les cases du milieu sont toujours remplies, comme celle-ci.'),
        r_complete: L('{w}: la pista {c} ya está completa, así que este cuadro tiene que quedar vacío.', '{w}: the clue {c} is already complete, so this square has to stay empty.', '{w}: {c} pista osatuta dago, beraz lauki hau hutsik geratu behar da.', '{w}: a pista {c} xa está completa, así que este cadrado ten que quedar baleiro.', '{w}: la pista {c} ja és completa, així que aquesta casella ha de quedar buida.', '{w} : l’indice {c} est déjà complet, donc cette case doit rester vide.'),
        r_logic1: L('{w}: mira la pista {c} y lo que ya sabes. Cualquier otra opción rompería la pista, así que este cuadro va relleno.', '{w}: look at the clue {c} and what you already know. Any other choice would break the clue, so this square is filled.', '{w}: begiratu {c} pistari eta dakizunari. Beste edozein aukerak pista hautsiko luke, beraz lauki hau beteta dago.', '{w}: mira a pista {c} e o que xa sabes. Calquera outra opción rompería a pista, así que este cadrado vai cheo.', '{w}: mira la pista {c} i el que ja saps. Qualsevol altra opció trencaria la pista, així que aquesta casella va plena.', '{w} : regarde l’indice {c} et ce que tu sais déjà. Tout autre choix casserait l’indice, donc cette case est remplie.'),
        r_logic0: L('{w}: mira la pista {c} y lo que ya sabes. Si este cuadro llevara color, la pista no saldría, así que queda vacío.', '{w}: look at the clue {c} and what you already know. If this square had colour, the clue would not work, so it stays empty.', '{w}: begiratu {c} pistari eta dakizunari. Lauki honek kolorea balu, pista ez litzateke aterako, beraz hutsik dago.', '{w}: mira a pista {c} e o que xa sabes. Se este cadrado levase cor, a pista non sairía, así que queda baleiro.', '{w}: mira la pista {c} i el que ja saps. Si aquesta casella portés color, la pista no sortiria, així que queda buida.', '{w} : regarde l’indice {c} et ce que tu sais déjà. Si cette case avait de la couleur, l’indice ne marcherait pas, donc elle reste vide.'),
        r_reveal: L('Este cuadro forma parte del dibujo.', 'This square is part of the picture.', 'Lauki hau marrazkiaren parte da.', 'Este cadrado forma parte do debuxo.', 'Aquesta casella forma part del dibuix.', 'Cette case fait partie du dessin.'),
        noHint: L('No queda ninguna pista que dar.', 'There is no hint left to give.', 'Ez dago pista gehiagorik.', 'Non queda ningunha pista que dar.', 'No queda cap pista per donar.', 'Il ne reste aucun indice à donner.')
    };
    const AGE_LABEL = { b56: '5-6', b78: '7-8', b910: '9-10', b1112: '11-12', b13: '13-17', adult: '18+' };

    // ---------- helpers ----------
    const S = { user: null, prog: E.blankProgress(), level: 1, pic: null, mask: null, rowC: null, colC: null, state: null, n: 5, mode: 'fill', mistakes: new Set(), mistakeCount: 0,
        hints: 0, lineStreak: 0, bestLine: 0, t0: 0, free: null, done: false, cursor: { r: 0, c: 0 }, screen: 'home', demo: null, step: 0, afterLearn: null, drag: null, cs: 30, doneLines: new Set() };
    const $ = id => document.getElementById(id);
    const lang = () => { const l = ((typeof PlatformI18n !== 'undefined' && PlatformI18n.currentLanguage) || 'es').slice(0, 2); return LANGS.indexOf(l) >= 0 ? l : 'es'; };
    const t = (k, v) => { const e = TXT[k]; let s = e ? (e[lang()] || e.es) : k; if (v) Object.keys(v).forEach(x => { s = s.split('{' + x + '}').join(v[x]); }); return s; };
    function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
    const reduced = () => { try { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } };
    const J = () => (typeof Juice !== 'undefined' ? Juice : null);
    const picName = p => { const parts = p.n.split('|'); return parts[LANGS.indexOf(lang())] || parts[0]; };
    function owner() {
        const u = S.user; if (!u) return 'guest';
        let pid = null; try { pid = PlatformFirestore._pid(u.uid); } catch (e) { /* ignore */ }
        return u.uid + (pid ? '_' + pid : '');
    }
    const key = () => 'nonogram_prog_' + owner();
    function load() { try { S.prog = E.sanitize(JSON.parse(localStorage.getItem(key()))); } catch (e) { S.prog = E.blankProgress(); } }
    function save() { try { localStorage.setItem(key(), JSON.stringify(S.prog)); } catch (e) { /* ignore */ } }
    function ageStart() {
        try { if (window.AgeLevel && typeof AgeLevel.startLevel === 'function') { const v = AgeLevel.startLevel('nonogram'); return Math.max(0, Math.min(E.LEVELS - 1, v | 0)); } } catch (e) { /* ignore */ }
        return 0;
    }
    const unlockedLv = n => E.isUnlocked(S.prog, n, ageStart());
    function curLevel() {
        const start = ageStart() + 1;
        for (let l = start; l <= E.LEVELS; l++) if (!S.prog.levels[l]) return l;
        for (let l = 1; l < start; l++) if (!S.prog.levels[l]) return l;
        return E.LEVELS;
    }
    const totalStars = () => Object.keys(S.prog.levels).reduce((a, k) => a + S.prog.levels[k].stars, 0);

    const SCREENS = ['ng-home', 'ng-learn', 'ng-play', 'ng-end', 'ng-album'];
    function show(id) {
        SCREENS.forEach(s => { $(s).hidden = s !== id; });
        S.screen = id.slice(3);
        try { window.scrollTo(0, 0); } catch (e) { /* ignore */ }
        if (id === 'ng-play') requestAnimationFrame(fit);
    }

    // ---------- home ----------
    function renderHome() {
        $('ng-h1').textContent = 'Pixel Detective';
        $('ng-sub').textContent = t('sub');
        const st = $('ng-stats'); st.textContent = '';
        st.appendChild(el('span', 'ng-pill', '⭐ ' + totalStars() + '/' + (E.LEVELS * 3)));
        st.appendChild(el('span', 'ng-pill', '🖼 ' + Object.keys(S.prog.album).length + '/' + PICS.length));
        const cur = curLevel();
        $('ng-play-btn').textContent = '▶ ' + t('play', { n: cur });
        $('ng-learn-btn').textContent = '📖 ' + t('learn');
        $('ng-album-btn').textContent = '🖼 ' + t('album');
        const ab = $('ng-age-btn');
        if (window.AgeLevel && (typeof AgeLevel.ask === 'function' || typeof AgeLevel.ensure === 'function')) {
            let b = null; try { b = AgeLevel.get(); } catch (e) { /* ignore */ }
            ab.hidden = false; ab.textContent = '🎂 ' + t('age') + (b && AGE_LABEL[b] ? ': ' + AGE_LABEL[b] : '');
        } else ab.hidden = true;
        const path = $('ng-path'); path.textContent = '';
        GameLadder.renderFree({ id: 'ng-free', kind: 'nonogram', after: path, glow: !!S.prog.levels[E.LEVELS], onStart: sel => startFree(sel) });
        for (let k = 0; k < E.SIZES.length; k++) {
            const sec = el('section', 'ng-tier'), h = el('h2', null, t('tier' + k));
            sec.appendChild(h);
            const ol = el('ol', 'ng-levels');
            for (let i = 1; i <= E.PER_SIZE; i++) {
                const n = k * E.PER_SIZE + i, li = el('li'), b = el('button', 'ng-lv'), rec = S.prog.levels[n], open = unlockedLv(n);
                b.type = 'button'; b.dataset.level = n;
                if (rec) b.classList.add('done');
                if (!open) b.classList.add('locked');
                if (n === cur) b.classList.add('current');
                b.appendChild(el('b', null, open ? String(n) : '🔒'));
                const sp = el('span', 'st', rec ? '★'.repeat(rec.stars) + '☆'.repeat(3 - rec.stars) : '☆☆☆'); sp.setAttribute('aria-hidden', 'true'); b.appendChild(sp);
                b.setAttribute('aria-label', t('level') + ' ' + n + ', ' + E.SIZES[k] + '×' + E.SIZES[k] + (rec ? ', ' + t('stars', { n: rec.stars }) : '') + (open ? '' : ', ' + t('locked')));
                if (!open) b.setAttribute('aria-disabled', 'true');
                b.addEventListener('click', () => { if (!unlockedLv(n)) { toast(t('locked'), b); return; } startLevel(n); });
                li.appendChild(b); ol.appendChild(li);
            }
            sec.appendChild(ol); path.appendChild(sec);
        }
    }
    function toast(text, anchor) {
        const j = J(); let x = innerWidth / 2, y = 160;
        if (anchor) { const r = anchor.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top; }
        if (j && j.floatText) j.floatText(x, y, text, true);
        const st = $('ng-status'); if (st) { st.textContent = text; }
    }

    // ---------- lesson ----------
    const LESSON = 4;
    function openLearn(after) {
        S.step = 0; S.afterLearn = after || null; show('ng-learn'); renderLearn();
    }
    function demoLine(n, clue, opts) {
        opts = opts || {};
        const wrap = el('div', 'ng-dline'), c = el('span', 'ng-dclue');
        clue.forEach(v => c.appendChild(el('span', null, String(v))));
        wrap.appendChild(c);
        const cells = [];
        for (let i = 0; i < n; i++) {
            const b = el('button', 'ng-dcell'); b.type = 'button'; b.dataset.i = i; b.setAttribute('aria-label', (i + 1) + '/' + n);
            if (opts.on && opts.on.indexOf(i) >= 0) b.classList.add('on');
            if (opts.off && opts.off.indexOf(i) >= 0) b.classList.add('off');
            wrap.appendChild(b); cells.push(b);
        }
        return { wrap, cells };
    }
    function renderLearn() {
        const step = S.step, d = $('ng-demo'); d.textContent = ''; $('ng-l-note').textContent = '';
        clearTimeout(S.demo);
        $('ng-l-title').textContent = t('learn');
        $('ng-l-count').textContent = t('lStep', { n: step + 1, m: LESSON });
        $('ng-l-text').textContent = t('l' + (step + 1));
        $('ng-l-skip').textContent = t('skip');
        const last = step === LESSON - 1;
        $('ng-l-next').textContent = last ? t('go') : t('next');
        if (step === 0) {
            const ln = demoLine(5, [3]); d.appendChild(ln.wrap);
            const seq = [1, 2, 3]; let k = 0;
            const tick = () => { if (S.screen !== 'learn' || S.step !== 0) return; if (k < seq.length) { ln.cells[seq[k++]].classList.add('on'); S.demo = setTimeout(tick, reduced() ? 0 : 650); } };
            S.demo = setTimeout(tick, reduced() ? 0 : 500);
        } else if (step === 1) {
            d.appendChild(demoLine(4, [2, 1], { on: [0, 1, 3], off: [2] }).wrap);
        } else if (step === 2) {
            const ln = demoLine(4, [2, 1]); d.appendChild(ln.wrap);
            ln.cells.forEach((b, i) => b.addEventListener('click', () => {
                b.classList.toggle('on');
                const on = ln.cells.map(x => (x.classList.contains('on') ? 1 : 0));
                if (E.runsOf(on).join() === '2,1') { $('ng-l-note').textContent = t('lOk'); const j = J(); if (j) j.correct(ln.wrap, { streak: 0 }); } else $('ng-l-note').textContent = '';
            }));
        } else {
            d.appendChild(demoLine(5, [2], { on: [0, 1], off: [2, 3, 4] }).wrap);
        }
    }
    function endLearn() {
        clearTimeout(S.demo);
        S.prog.learned = true; save();
        const cb = S.afterLearn; S.afterLearn = null;
        if (cb) cb(); else { renderHome(); show('ng-home'); }
    }

    // ---------- play ----------
    /** Picture for a level (hand drawn up to 10x10, generated and unique-by-logic beyond) or for the endless mode. */
    function dealPicture(n, free) {
        const info = E.levelInfo(n);
        if (free || info.generated) {
            const size = free ? free.size : info.size, diff = free ? free.diff : info.diff;
            const pic = E.generatedPicture(size, diff, Math.random, S.prog.gseen);
            S.prog.gseen = S.prog.gseen.filter(x => x !== pic.sig); S.prog.gseen.push(pic.sig); if (S.prog.gseen.length > 300) S.prog.gseen.shift();
            return pic;
        }
        return E.pickPicture(PICS, n, S.prog.seen).pic;
    }
    function startFree(sel) {
        sel = sel || { diff: 'medium', size: 8 };
        if (!S.prog.learned) { openLearn(() => startFree(sel)); return; }
        play(E.LEVELS, null, { diff: sel.diff, size: sel.size });
    }
    function play(n, opts, free) {
        opts = opts || {};
        S.free = free || null;
        const dealt = dealPicture(n, S.free);
        S.level = n; S.pic = dealt; S.mask = E.maskOf(S.pic.rows); S.n = S.pic.size;
        const cl = E.cluesOf(S.mask); S.rowC = cl.rows; S.colC = cl.cols;
        S.state = E.blank(S.n, S.n); S.mistakes = new Set(); S.mistakeCount = 0; S.hints = 0; S.lineStreak = 0; S.bestLine = 0; S.done = false;
        S.doneLines = new Set(); S.cursor = { r: 0, c: 0 }; S.mode = 'fill'; S.t0 = Date.now();
        // a picture counts as seen as soon as it is dealt, so a restarted level never repeats it
        if (!S.pic.generated) { S.prog.seen = S.prog.seen.filter(x => x !== S.pic.id); S.prog.seen.push(S.pic.id); if (S.prog.seen.length > 200) S.prog.seen.shift(); }
        save();
        buildBoard(); playTexts(); setMode('fill'); show('ng-play');
        $('ng-why').hidden = true; $('ng-zone-why').hidden = true; $('ng-status').textContent = ''; $('ng-status').classList.remove('warn');
        settle(true);
    }
    function startLevel(n) {
        if (!S.prog.learned) { openLearn(() => startLevel(n)); return; }
        play(n);
    }
    function playTexts() {
        $('ng-title').textContent = S.free ? '∞ ' + t('free') + ' · ' + GameLadder.t(S.free.diff) + ' · ' + S.n + '×' + S.n : t('level') + ' ' + S.level + ' · ' + S.n + '×' + S.n;
        $('ng-zone-board').textContent = t('zBoard'); $('ng-zone-tools').textContent = t('zTools'); $('ng-zone-why').textContent = t('zWhy');
        $('ng-m-fill-t').textContent = t('fill'); $('ng-m-mark-t').textContent = t('mark');
        $('ng-hint').textContent = '💡 ' + t('hint'); $('ng-help').textContent = '📖 ' + t('learn');
        $('ng-keys').textContent = t('keys'); $('ng-quit').setAttribute('aria-label', t('quit'));
        $('ng-mist').textContent = t('mist', { n: S.mistakeCount });
    }
    function cellEl(r, c) { return $('ng-board').querySelector('.ng-cell[data-r="' + r + '"][data-c="' + c + '"]'); }
    function buildBoard() {
        const b = $('ng-board'), n = S.n; b.textContent = '';
        b.style.gridTemplateColumns = 'auto repeat(' + n + ', var(--cs))';
        b.appendChild(el('div', 'ng-corner'));
        const sep = i => (n === 10 && i === 4);
        for (let c = 0; c < n; c++) {
            const d = el('div', 'ng-cc' + (sep(c) ? ' sep-r' : '')); d.dataset.c = c;
            (S.colC[c].length ? S.colC[c] : [0]).forEach(v => d.appendChild(el('span', null, String(v))));
            d.setAttribute('aria-label', t('colN', { n: c + 1 }) + ': ' + (S.colC[c].length ? S.colC[c].join(' ') : '0'));
            b.appendChild(d);
        }
        for (let r = 0; r < n; r++) {
            const d = el('div', 'ng-rc' + (sep(r) ? ' sep-b' : '')); d.dataset.r = r;
            (S.rowC[r].length ? S.rowC[r] : [0]).forEach(v => d.appendChild(el('span', null, String(v))));
            d.setAttribute('aria-label', t('rowN', { n: r + 1 }) + ': ' + (S.rowC[r].length ? S.rowC[r].join(' ') : '0'));
            b.appendChild(d);
            for (let c = 0; c < n; c++) {
                const x = el('button', 'ng-cell' + (sep(c) ? ' sep-r' : '') + (sep(r) ? ' sep-b' : '')); x.type = 'button'; x.dataset.r = r; x.dataset.c = c;
                x.tabIndex = r === 0 && c === 0 ? 0 : -1;
                b.appendChild(x); paintCell(r, c);
            }
        }
        fit();
    }
    function fit() {
        const n = S.n, wrap = $('ng-boardwrap'); if (!wrap || !n) return;
        const maxNums = Math.max.apply(null, S.rowC.map(x => Math.max(1, x.length)));
        const maxCol = Math.max.apply(null, S.colC.map(x => Math.max(1, x.length)));
        const avail = Math.max(240, wrap.clientWidth || innerWidth - 32);
        const rowW = maxNums * 20 + 8, sepW = n === 10 ? 4 : 0;
        let cs = Math.floor((avail - 14 - rowW - (n + 1) * 2 - sepW) / n);
        const wide = innerWidth >= 900;
        const byH = Math.floor((innerHeight - 250 - maxCol * 17) / n);
        const minCs = n >= 12 ? 24 : 18;
        cs = Math.max(minCs, Math.min(cs, wide ? Math.min(56, byH) : 56));
        const bd = $('ng-board'), limit = wrap.clientWidth || avail;
        bd.style.setProperty('--cs', cs + 'px');
        while (cs > minCs && bd.getBoundingClientRect().width > limit + 0.5) { cs--; bd.style.setProperty('--cs', cs + 'px'); }
        S.cs = cs;
    }
    function stateName(v) { return v === 1 ? t('stF') : v === 0 ? t('stE') : t('stU'); }
    function paintCell(r, c) {
        const x = cellEl(r, c); if (!x) return;
        const v = S.state[r][c], wrong = v !== -1 && ((v === 1) !== !!S.mask[r][c]);
        x.classList.toggle('on', v === 1); x.classList.toggle('off', v === 0); x.classList.toggle('soft', wrong);
        x.setAttribute('aria-label', t('cell', { r: r + 1, c: c + 1, s: stateName(v) }));
    }
    function setMode(m) {
        S.mode = m;
        $('ng-m-fill').classList.toggle('on', m === 'fill'); $('ng-m-fill').setAttribute('aria-pressed', String(m === 'fill'));
        $('ng-m-mark').classList.toggle('on', m === 'mark'); $('ng-m-mark').setAttribute('aria-pressed', String(m === 'mark'));
    }
    /** Sets one cell. val: 1 fill, 0 mark empty, -1 clear. quiet: no feedback (hints, automatic marks). */
    function setCell(r, c, val, quiet) {
        if (S.done || S.state[r][c] === val) return;
        S.state[r][c] = val; paintCell(r, c);
        const x = cellEl(r, c), wrong = val !== -1 && ((val === 1) !== !!S.mask[r][c]);
        if (wrong) {
            const k = r + ',' + c;
            if (!S.mistakes.has(k)) { S.mistakes.add(k); S.mistakeCount++; $('ng-mist').textContent = t('mist', { n: S.mistakeCount }); }
            S.lineStreak = 0;
            if (!quiet) {
                const j = J(); if (j && j.wrong) j.wrong(x);
                const st = $('ng-status'); st.textContent = t(val === 1 ? 'soft' : 'softMark'); st.classList.add('warn');
            }
        } else if (val !== -1 && !quiet) {
            const j = J(); if (j && j.sfx) j.sfx('pop');
            if (x && !reduced()) { x.classList.remove('pop'); void x.offsetWidth; x.classList.add('pop'); }
            const st = $('ng-status'); if (st.classList.contains('warn')) { st.textContent = ''; st.classList.remove('warn'); }
        }
        if (!quiet) settle(false);
    }
    function lineOk(kind, i) {
        const n = S.n;
        for (let k = 0; k < n; k++) {
            const r = kind === 'row' ? i : k, c = kind === 'row' ? k : i;
            if ((S.state[r][c] === 1) !== !!S.mask[r][c]) return false;
        }
        return true;
    }
    /** Marks finished lines (and fills their empty cells with the empty mark), then checks for the win. */
    function settle(silent) {
        let again = true, guard = 0;
        while (again && guard++ < 30) {
            again = false;
            ['row', 'col'].forEach(kind => {
                for (let i = 0; i < S.n; i++) {
                    const k = kind + i;
                    if (!lineOk(kind, i)) { if (S.doneLines.has(k)) { S.doneLines.delete(k); clueEl(kind, i).classList.remove('done'); } continue; }
                    for (let q = 0; q < S.n; q++) {
                        const r = kind === 'row' ? i : q, c = kind === 'row' ? q : i;
                        if (S.state[r][c] === -1) { S.state[r][c] = 0; paintCell(r, c); again = true; }
                    }
                    if (!S.doneLines.has(k)) {
                        S.doneLines.add(k); const ce = clueEl(kind, i); ce.classList.add('done'); again = true;
                        if (!silent) {
                            S.lineStreak++; S.bestLine = Math.max(S.bestLine, S.lineStreak);
                            const j = J(); if (j && j.correct) j.correct(ce, { streak: S.lineStreak });
                            $('ng-status').textContent = t('lineOk'); $('ng-status').classList.remove('warn');
                        }
                    }
                }
            });
        }
        if (!S.done && S.state.every((row, r) => row.every((v, c) => (v === 1) === !!S.mask[r][c])) && E.isSolved(S.state, S.rowC, S.colC)) win();
    }
    function clueEl(kind, i) { return $('ng-board').querySelector(kind === 'row' ? '.ng-rc[data-r="' + i + '"]' : '.ng-cc[data-c="' + i + '"]'); }

    // ---------- hints ----------
    function doHint() {
        if (S.done) return;
        const h = E.hint(S.state, S.rowC, S.colC, S.mask);
        if (!h) { toast(t('noHint')); return; }
        S.hints++;
        document.querySelectorAll('.ng-cell.hl, .ng-rc.glow, .ng-cc.glow').forEach(e => e.classList.remove('hl', 'glow'));
        const rs = h.reason, w = t(h.line === 'row' ? 'rowN' : 'colN', { n: h.idx + 1 });
        let key = 'r_' + rs.kind, vars = { w, c: rs.clue ? rs.clue.join(' ') : '', n: rs.n, r: rs.run, s: rs.slack };
        if (rs.kind === 'logic') key = h.v === 1 ? 'r_logic1' : 'r_logic0';
        const box = $('ng-why'); box.textContent = t(key, vars); box.hidden = false; $('ng-zone-why').hidden = false;
        const ce = clueEl(h.line, h.idx); if (ce) ce.classList.add('glow');
        const x = cellEl(h.r, h.c); if (x) x.classList.add('hl');
        S.cursor = { r: h.r, c: h.c };
        setCell(h.r, h.c, h.v === 1 ? 1 : 0, true);
        const j = J(); if (j && j.sfx) j.sfx('pop');
        settle(false);
    }

    // ---------- input ----------
    function cellOf(node) { const x = node && node.closest ? node.closest('.ng-cell') : null; return x ? { r: +x.dataset.r, c: +x.dataset.c } : null; }
    function applyTap(r, c, mode) {
        const v = S.state[r][c];
        if (mode === 'fill') setCell(r, c, v === 1 ? -1 : 1);
        else setCell(r, c, v === 0 ? -1 : 0);
    }
    function moveCursor(r, c, focus) {
        r = Math.max(0, Math.min(S.n - 1, r)); c = Math.max(0, Math.min(S.n - 1, c));
        const old = cellEl(S.cursor.r, S.cursor.c); if (old) old.tabIndex = -1;
        S.cursor = { r, c }; const x = cellEl(r, c); if (x) { x.tabIndex = 0; if (focus) x.focus(); }
    }
    function bindBoard() {
        const b = $('ng-board');
        b.addEventListener('pointerdown', e => {
            const cc = cellOf(e.target); if (!cc || S.done) return;
            e.preventDefault();
            const x = cellEl(cc.r, cc.c); moveCursor(cc.r, cc.c, true);
            const cur = S.state[cc.r][cc.c], want = S.mode === 'fill' ? (cur === 1 ? -1 : 1) : (cur === 0 ? -1 : 0);
            const d = { id: e.pointerId, r: cc.r, c: cc.c, val: want, painting: false, long: false, timer: 0 };
            d.timer = setTimeout(() => { d.long = true; applyTap(cc.r, cc.c, S.mode === 'fill' ? 'mark' : 'fill'); }, 520);
            S.drag = d;
            try { b.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
            if (x) x.focus();
        });
        b.addEventListener('pointermove', e => {
            const d = S.drag; if (!d || e.pointerId !== d.id || S.done) return;
            const node = document.elementFromPoint(e.clientX, e.clientY), cc = cellOf(node);
            if (!cc || (cc.r === d.r && cc.c === d.c && !d.painting)) return;
            if (d.long) return;
            if (!d.painting) { d.painting = true; clearTimeout(d.timer); paint(d.r, d.c, d.val); }
            paint(cc.r, cc.c, d.val);
        });
        const end = e => {
            const d = S.drag; if (!d || e.pointerId !== d.id) return;
            clearTimeout(d.timer); S.drag = null;
            if (e.type === 'pointerup' && !d.painting && !d.long && !S.done) applyTap(d.r, d.c, S.mode);
        };
        b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end);
        // keyboard
        b.addEventListener('click', e => { if (e.detail === 0) { const cc = cellOf(e.target); if (cc) applyTap(cc.r, cc.c, S.mode); } });
        b.addEventListener('keydown', e => {
            const cc = cellOf(e.target); if (!cc) return;
            const mv = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
            if (mv) { e.preventDefault(); moveCursor(cc.r + mv[0], cc.c + mv[1], true); }
            else if (e.key === 'x' || e.key === 'X' || e.key === 'm' || e.key === 'M') { e.preventDefault(); applyTap(cc.r, cc.c, 'mark'); }
            else if (e.key === 'f' || e.key === 'F') { e.preventDefault(); applyTap(cc.r, cc.c, 'fill'); }
        });
    }
    function paint(r, c, val) {
        const v = S.state[r][c];
        if (val !== -1 && v !== -1 && v !== val) return; // painting never overwrites the other kind of mark
        if (val === -1 && v === -1) return;
        setCell(r, c, val);
    }

    // ---------- finish ----------
    function win() {
        S.done = true;
        const j = J(), b = $('ng-board');
        if (j && j.levelUp) j.levelUp(b);
        const stars = E.starsFor(S.mistakeCount, S.hints);
        const nextOpen = !S.free && S.level < E.LEVELS && !unlockedLv(S.level + 1);
        if (S.free) { S.prog.freeDone++; S.prog.xp += 5 + stars * 3; } else E.complete(S.prog, S.level, S.pic.generated ? null : S.pic.id, stars);
        save();
        sendStats();
        document.querySelectorAll('.ng-cell').forEach(x => { const r = +x.dataset.r, c = +x.dataset.c; if (S.mask[r][c]) x.style.background = PAL[S.pic.rows[r][c]] || ''; });
        setTimeout(() => renderEnd(stars, nextOpen), reduced() ? 50 : 1100);
    }
    async function sendStats() {
        if (!S.user || typeof PlatformFirestore === 'undefined') return;
        try {
            const filled = S.mask.reduce((a, row) => a + row.reduce((x, v) => x + v, 0), 0);
            await PlatformFirestore.updateGameStats(S.user.uid, 'nonogram', {
                correctAnswers: filled, totalQuestions: filled + S.mistakeCount, totalAttempts: filled + S.mistakeCount, bestStreak: S.bestLine,
                elapsedSeconds: Math.round((Date.now() - S.t0) / 1000), level: S.level, operation: 's' + S.n });
        } catch (e) { console.warn('[Nonogram] stats not saved', e); }
    }
    function thumb(pic, cls) {
        const g = el('div', cls || 'ng-reveal'), n = pic.size;
        g.style.gridTemplateColumns = 'repeat(' + n + ', 1fr)';
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
            const ch = pic.rows[r][c], p = el('div', 'ng-px');
            if (ch !== '.') { p.classList.add('c'); p.style.setProperty('--pc', PAL[ch] || '#64748b'); p.style.setProperty('--pr', r); p.style.setProperty('--pcn', c); }
            g.appendChild(p);
        }
        return g;
    }
    function renderEnd(stars, nextOpen) {
        const rv = $('ng-reveal'), fresh = thumb(S.pic); rv.className = fresh.className; rv.style.gridTemplateColumns = fresh.style.gridTemplateColumns; rv.textContent = '';
        while (fresh.firstChild) rv.appendChild(fresh.firstChild);
        rv.setAttribute('aria-label', picName(S.pic));
        $('ng-end-title').textContent = t('endTitle'); $('ng-picname').textContent = picName(S.pic);
        Dyn.stars($('ng-endstars'), stars, 3, '★');
        let txt = t(S.pic.generated ? 'endText2' : 'endText', { m: S.mistakeCount, h: S.hints }); if (nextOpen) txt += ' ' + t('unlocked', { n: S.level + 1 });
        $('ng-endtext').textContent = txt;
        const nx = $('ng-next'), toFree = !!S.free || S.level >= E.LEVELS; nx.textContent = S.free ? GameLadder.t('freeNext') : (toFree ? '∞ ' + t('free') : t('nextLv')); nx.hidden = false;
        $('ng-again').textContent = t('again'); $('ng-again').hidden = !!S.free;
        $('ng-end-album').textContent = '🖼 ' + t('album'); $('ng-back').textContent = t('home');
        show('ng-end');
        const j = J(); if (j && j.levelUp) j.levelUp(rv);
    }

    // ---------- album ----------
    function renderAlbum() {
        $('ng-a-title').textContent = t('album');
        const got = PICS.filter(p => S.prog.album[p.id]).length;
        $('ng-a-count').textContent = t('albumCount', { n: got, m: PICS.length });
        const ul = $('ng-albumgrid'); ul.textContent = '';
        PICS.forEach(p => {
            const li = el('li', 'ng-albumitem'), rec = S.prog.album[p.id]; li.dataset.pic = p.id;
            if (rec) {
                li.classList.add('got'); const g = thumb(p, 'ng-thumb'); g.setAttribute('role', 'img'); g.setAttribute('aria-label', picName(p)); li.appendChild(g);
                li.appendChild(el('b', null, picName(p))); li.appendChild(el('span', null, '★'.repeat(rec.stars) + '☆'.repeat(3 - rec.stars)));
            } else {
                li.appendChild(el('div', 'ng-thumb lockedpic', '?')); li.appendChild(el('b', null, '???')); li.appendChild(el('span', null, p.size + '×' + p.size));
            }
            ul.appendChild(li);
        });
    }
    function openAlbum() { renderAlbum(); show('ng-album'); }

    // ---------- wiring ----------
    function goHome() { clearTimeout(S.demo); renderHome(); show('ng-home'); }
    function labels() {
        if (S.screen === 'home') renderHome();
        else if (S.screen === 'learn') renderLearn();
        else if (S.screen === 'play') { playTexts(); }
        else if (S.screen === 'album') renderAlbum();
    }
    function init() {
        bindBoard();
        $('ng-play-btn').onclick = () => {
            const go = () => { renderHome(); startLevel(curLevel()); };
            try { if (window.AgeLevel && typeof AgeLevel.ensure === 'function' && !AgeLevel.get()) { AgeLevel.ensure(go); return; } } catch (e) { /* ignore */ }
            go();
        };
        $('ng-learn-btn').onclick = () => openLearn(null);
        $('ng-album-btn').onclick = openAlbum;
        $('ng-age-btn').onclick = () => {
            const done = () => renderHome();
            try { if (typeof AgeLevel.ask === 'function') AgeLevel.ask(done); else AgeLevel.ensure(done); } catch (e) { /* ignore */ }
        };
        $('ng-l-quit').onclick = () => { S.afterLearn = null; clearTimeout(S.demo); goHome(); };
        $('ng-l-skip').onclick = endLearn;
        $('ng-l-next').onclick = () => { if (S.step < LESSON - 1) { S.step++; renderLearn(); } else endLearn(); };
        $('ng-quit').onclick = goHome;
        $('ng-a-quit').onclick = goHome;
        $('ng-m-fill').onclick = () => setMode('fill');
        $('ng-m-mark').onclick = () => setMode('mark');
        $('ng-hint').onclick = doHint;
        $('ng-help').onclick = () => openLearn(() => { show('ng-play'); });
        $('ng-next').onclick = () => { if (S.free) startFree(S.free); else if (S.level >= E.LEVELS) startFree(null); else startLevel(S.level + 1); };
        $('ng-again').onclick = () => startLevel(S.level);
        $('ng-end-album').onclick = openAlbum;
        $('ng-back').onclick = goHome;
        const sb = Dyn.sound($('ng-play').querySelector('.ng-top')); if (sb) $('ng-play').querySelector('.ng-top').appendChild(sb);
        document.addEventListener('keydown', e => {
            if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
            if (e.key === 'Escape' && document.querySelector('.dy-sheet-bg')) return;
            if (e.key === 'Escape' && S.screen !== 'home') { e.preventDefault(); goHome(); }
            else if ((e.key === 'h' || e.key === 'H') && S.screen === 'play') { e.preventDefault(); doHint(); }
            else if (e.key === 'Enter' && S.screen === 'end' && document.activeElement && document.activeElement.tagName === 'BODY') { const n = $('ng-next'); if (!n.hidden) n.click(); }
        });
        window.addEventListener('resize', () => { if (S.screen === 'play') fit(); });
        document.addEventListener('platformLanguageChanged', labels);
        load(); renderHome(); show('ng-home');
        if (window.PlatformAuth && PlatformAuth.onAuthStateChanged) PlatformAuth.onAuthStateChanged(u => { S.user = u || null; load(); if (S.screen === 'home') renderHome(); });
    }

    return { init, state: S, E, PICS, TXT, t, startLevel, startFree, play, solution: () => S.mask, curLevel, ageStart, picName };
})();
