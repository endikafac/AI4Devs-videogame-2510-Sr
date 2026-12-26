import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const S = require(path.join(path.resolve(import.meta.dirname, '../..'), 'platform/kit/syllables.js'));

// UC-GH-331 syllable marks: expected splits of a word list, one table per language.
const ES = {
  patata: 'pa-ta-ta', casa: 'ca-sa', mesa: 'me-sa', aprender: 'a-pren-der', instruir: 'ins-truir', cuidado: 'cui-da-do',
  país: 'pa-ís', león: 'le-ón', leí: 'le-í', baúl: 'ba-úl', río: 'rí-o', guerra: 'gue-rra', queso: 'que-so',
  pingüino: 'pin-güi-no', hoy: 'hoy', ley: 'ley', chocolate: 'cho-co-la-te', calle: 'ca-lle', perro: 'pe-rro',
  construcción: 'cons-truc-ción', obstáculo: 'obs-tá-cu-lo', abstracto: 'abs-trac-to', ahumar: 'a-hu-mar', teatro: 'te-a-tro',
  cantar: 'can-tar', mariposa: 'ma-ri-po-sa', biblioteca: 'bi-blio-te-ca', cuaderno: 'cua-der-no', Madrid: 'Ma-drid',
  AVIÓN: 'A-VIÓN', agua: 'a-gua', buey: 'buey', planta: 'plan-ta', comprar: 'com-prar', paraguas: 'pa-ra-guas', ciudad: 'ciu-dad',
  y: 'y', a: 'a', mamá: 'ma-má', 'árbol': 'ár-bol', 'extraño': 'ex-tra-ño', 'cacerola': 'ca-ce-ro-la', 'ñandú': 'ñan-dú',
};
const EU = {
  etxea: 'e-txe-a', gizona: 'gi-zo-na', euskara: 'eus-ka-ra', ikastola: 'i-kas-to-la', ateratzen: 'a-te-ra-tzen', bihotza: 'bi-ho-tza',
  liburua: 'li-bu-ru-a', neska: 'nes-ka', hizkuntza: 'hiz-kun-tza', aita: 'ai-ta', egun: 'e-gun', txakurra: 'txa-ku-rra',
  ama: 'a-ma', mutila: 'mu-ti-la', eskola: 'es-ko-la', arbola: 'ar-bo-la', gaztelania: 'gaz-te-la-ni-a', liburu: 'li-bu-ru',
  zuhaitza: 'zu-hai-tza', ilargia: 'i-lar-gi-a', herria: 'he-rri-a', ikusi: 'i-ku-si', ontzia: 'on-tzi-a', Gernika: 'Ger-ni-ka',
  atea: 'a-te-a', euria: 'eu-ri-a', hegazkina: 'he-gaz-ki-na', kristal: 'kris-tal', blusa: 'blu-sa', ez: 'ez',
};

test('should_split_spanish_words_into_syllables_when_the_word_list_is_checked', () => {
  for (const [w, exp] of Object.entries(ES)) {
    assert.equal(S.hyphenate(w, 'es'), exp, 'es ' + w);
  }
});
test('should_split_basque_words_into_syllables_when_the_word_list_is_checked', () => {
  for (const [w, exp] of Object.entries(EU)) assert.equal(S.hyphenate(w, 'eu'), exp, 'eu ' + w);
});
test('should_keep_inseparable_consonant_clusters_together_when_splitting', () => {
  for (const c of ['pr', 'pl', 'br', 'bl', 'fr', 'fl', 'gr', 'gl', 'cr', 'cl', 'tr', 'dr']) {
    assert.equal(S.hyphenate('a' + c + 'a', 'es'), 'a-' + c + 'a', 'es ' + c);
    assert.equal(S.hyphenate('a' + c + 'a', 'eu'), 'a-' + c + 'a', 'eu ' + c);
  }
  assert.equal(S.hyphenate('akra', 'eu'), 'a-kra');
  assert.equal(S.hyphenate('akla', 'eu'), 'a-kla');
  assert.equal(S.hyphenate('akra', 'es'), 'ak-ra');
  assert.equal(S.hyphenate('atla', 'es'), 'at-la');
});
test('should_keep_digraphs_together_when_splitting', () => {
  assert.equal(S.hyphenate('acha', 'es'), 'a-cha');
  assert.equal(S.hyphenate('alla', 'es'), 'a-lla');
  assert.equal(S.hyphenate('atxa', 'eu'), 'a-txa');
  assert.equal(S.hyphenate('atsa', 'eu'), 'a-tsa');
  assert.equal(S.hyphenate('atza', 'eu'), 'a-tza');
  assert.equal(S.hyphenate('atta', 'eu'), 'a-tta');
  assert.equal(S.hyphenate('adda', 'eu'), 'a-dda');
  assert.equal(S.hyphenate('arra', 'eu'), 'a-rra');
  assert.equal(S.hyphenate('alla', 'eu'), 'a-lla');
  assert.equal(S.hyphenate('aque', 'es'), 'a-que');
  assert.equal(S.hyphenate('agui', 'es'), 'a-gui');
  assert.equal(S.hyphenate('aquí', 'es'), 'a-quí');
  assert.equal(S.hyphenate('agué', 'es'), 'a-gué');
});
test('should_treat_accented_weak_vowels_and_strong_pairs_as_hiatus_when_spanish', () => {
  assert.equal(S.hyphenate('aú', 'es'), 'a-ú');
  assert.equal(S.hyphenate('ía', 'es'), 'í-a');
  assert.equal(S.hyphenate('ea', 'es'), 'e-a');
  assert.equal(S.hyphenate('oa', 'es'), 'o-a');
  assert.equal(S.hyphenate('ai', 'es'), 'ai');
  assert.equal(S.hyphenate('ua', 'es'), 'ua');
  assert.equal(S.hyphenate('iu', 'es'), 'iu');
  assert.equal(S.hyphenate('uai', 'es'), 'uai');
  assert.equal(S.hyphenate('aei', 'es'), 'a-ei');
  assert.equal(S.hyphenate('bay', 'es'), 'bay');
  assert.equal(S.hyphenate('mayo', 'es'), 'ma-yo');
  assert.equal(S.hyphenate('yo', 'es'), 'yo');
});
test('should_split_every_vowel_pair_except_the_falling_diphthongs_when_basque', () => {
  for (const d of ['ai', 'ei', 'oi', 'au', 'eu']) assert.equal(S.hyphenate('b' + d, 'eu'), 'b' + d, d);
  for (const h of ['ia', 'ie', 'io', 'ua', 'ue', 'uo', 'ae', 'oa', 'ia', 'iu', 'ui', 'ou', 'ao']) assert.equal(S.hyphenate('b' + h, 'eu'), 'b' + h[0] + '-' + h[1], h);
});
test('should_return_the_word_whole_when_it_has_no_vowel_or_the_language_is_not_supported', () => {
  assert.deepEqual(S.syllabify('xyz', 'es'), ['xyz']);
  assert.deepEqual(S.syllabify('patata', 'en'), ['patata']);
  assert.deepEqual(S.syllabify('patata', ''), ['patata']);
  assert.deepEqual(S.syllabify('patata'), ['patata']);
  assert.deepEqual(S.syllabify('', 'es'), []);
  assert.deepEqual(S.syllabify(null, 'es'), []);
  assert.deepEqual(S.syllabify(undefined, 'eu'), []);
  assert.deepEqual(S.syllabify('a', 'es'), ['a']);
  assert.equal(S.hyphenate('patata', 'fr'), 'patata');
});
test('should_accept_regional_language_tags_and_report_support', () => {
  assert.equal(S.supports('es'), true);
  assert.equal(S.supports('es-ES'), true);
  assert.equal(S.supports('EU-es'), true);
  assert.equal(S.supports('eu-ES'), true);
  for (const l of ['en', 'en-US', 'fr', 'gl', 'ca', '', null, undefined, 5]) assert.equal(S.supports(l), false, String(l));
  assert.equal(S.hyphenate('patata', 'es-ES'), 'pa-ta-ta');
  assert.equal(S.hyphenate('etxea', 'eu-ES'), 'e-txe-a');
});
test('should_use_the_given_separator_and_default_to_a_hyphen', () => {
  assert.equal(S.hyphenate('patata', 'es', '·'), 'pa·ta·ta');
  assert.equal(S.hyphenate('patata', 'es', ''), 'patata');
  assert.equal(S.hyphenate('patata', 'es', null), 'pa-ta-ta');
  assert.equal(S.hyphenate('patata', 'es', undefined), 'pa-ta-ta');
});
test('should_mark_every_word_of_a_sentence_and_keep_punctuation_when_marking_text', () => {
  assert.equal(S.markText('El gato, la casa.', 'es'), 'El ga-to, la ca-sa.');
  assert.equal(S.markText('¿Dónde está?', 'es', '·'), '¿Dón·de es·tá?');
  assert.equal(S.markText('Etxea eta gizona', 'eu'), 'E-txe-a e-ta gi-zo-na');
  assert.equal(S.markText('The cat', 'en'), 'The cat');
  assert.equal(S.markText(null, 'es'), '');
  assert.equal(S.markText(undefined, 'en'), '');
  assert.equal(S.markText(42, 'es'), '42');
  assert.equal(S.markText('', 'es'), '');
});
test('should_join_back_to_the_original_letters_for_the_whole_word_list', () => {
  for (const w of Object.keys(ES)) assert.equal(S.syllabify(w, 'es').join(''), w, w);
  for (const w of Object.keys(EU)) assert.equal(S.syllabify(w, 'eu').join(''), w, w);
});
