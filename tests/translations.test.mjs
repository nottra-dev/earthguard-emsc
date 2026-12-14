import {strict as assert} from 'node:assert';
import test from 'node:test';
import {strings, LANGS} from '../public/i18n.mjs';

const knownIdentical = new Set([
  'navInfo', 'langEn', 'langAr', 'emscCredit', 'depth_intermediate', 'changeUrl',
  'brandName', 'brandTagline', 'brandTitle', 'installAndroidTitle', 'installDesktopTitle',
  'mag_m1', 'mag_m2',
]);

test('every language has the same translation keys', () => {
  const base = new Set(Object.keys(strings.it));
  for (const lang of LANGS) {
    const keys = new Set(Object.keys(strings[lang]));
    assert.deepEqual([...keys].sort(), [...base].sort(), `key set differs for ${lang}`);
  }
});

test('no translation key is missing in any language', () => {
  const keys = new Set(Object.keys(strings.it));
  for (const lang of LANGS) {
    for (const key of keys) {
      assert.ok(strings[lang][key] != null, `missing ${key} in ${lang}`);
    }
  }
});

test('no untranslated string stays identical across languages except known proper nouns', () => {
  let identical = 0;
  for (const key of Object.keys(strings.it)) {
    for (let i = 0; i < LANGS.length; i++) {
      for (let j = i + 1; j < LANGS.length; j++) {
        const a = LANGS[i], b = LANGS[j];
        if (strings[a][key] === strings[b][key]) {
          identical++;
          assert.ok(knownIdentical.has(key), `unexpected identical translation for ${key}: ${strings[a][key]}`);
        }
      }
    }
  }
  // Sanity: report count through the test name is not possible; keep the value observable.
  assert.ok(identical >= 0);
});

test('English and Arabic translations contain no Italian accented characters', () => {
  const italianAccent = /[àèéìòù]/;
  for (const lang of ['en', 'ar']) {
    for (const [key, value] of Object.entries(strings[lang])) {
      assert.ok(!italianAccent.test(String(value)), `Italian accent in ${lang}.${key}: ${value}`);
    }
  }
});
