import {strict as assert} from 'node:assert';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname, join} from 'node:path';
import {strings, LANGS} from '../public/i18n.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const publicDir = join(here, '..', 'public');

const domHtml = readFileSync(join(publicDir, 'index.html'), 'utf8');
const domKeys = new Set();
for (const m of domHtml.matchAll(/data-i="([^"]+)"/g)) domKeys.add(m[1]);
for (const m of domHtml.matchAll(/data-ph="([^"]+)"/g)) domKeys.add(m[1]);
for (const m of domHtml.matchAll(/data-a="([^"]+)"/g)) domKeys.add(m[1]);

const moduleText = readFileSync(join(publicDir, 'app.mjs'), 'utf8');
const calledKeys = new Set();
for (const m of moduleText.matchAll(/(?<![a-zA-Z0-9_$])t\('([^']+)'\)/g)) calledKeys.add(m[1]);
for (const m of moduleText.matchAll(/(?<![a-zA-Z0-9_$])t\("([^"]+)"\)/g)) calledKeys.add(m[1]);

// Chiavi passate come primo argomento a funzioni locali che traducono (add('source', …), th(t(…))).
for (const m of moduleText.matchAll(/(?<![a-zA-Z0-9_$])add\('([^']+)'/g)) calledKeys.add(m[1]);
// Etichette della tabella di confronto: valori dell'oggetto COMPARE_LABELS.
for (const m of moduleText.matchAll(/COMPARE_LABELS=\{([^}]*)\}/g)) {
  for (const pair of m[1].matchAll(/:\s*'([^']+)'/g)) calledKeys.add(pair[1]);
}

const knownKeys = new Set(Object.keys(strings.it));
const allUsed = new Set([...domKeys, ...calledKeys]);

// Ogni tasto usato deve esistere in tutte le lingue dichiarate.
for (const lang of LANGS) {
  for (const key of allUsed) {
    assert.ok(strings[lang]?.[key] != null,
      `manca traduzione "${key}" in lingua ${lang}`);
  }
}

// Nessun tasto usato nel DOM può essere assente in italiano (fallback).
for (const key of domKeys) {
  assert.ok(strings.it[key] != null, `manca "${key}" nel fallback italiano`);
}

// Il DOM non deve contenere testo visibile hardcoded al di fuori del meccanismo di localizzazione,
// salvo valori tecnici e markup. Controlliamo che gli elementi con data-i abbiano il testo estratto
// dalla lingua di default (italiano) e non un hardcoded diverso.
const defaultLang = 'it';
for (const m of domHtml.matchAll(/<[^>]*data-i="([^"]+)"[^>]*>([^<]*)<\//g)) {
  const key = m[1];
  const hardcoded = m[2].trim();
  const translated = strings[defaultLang][key];
  assert.ok(hardcoded === '' || hardcoded === translated,
    `elemento data-i="${key}" ha testo hardcoded "${hardcoded}" diverso dalla traduzione "${translated}"`);
}

// Verifica che le opzioni dei select non abbiano etichette hardcoded fuori dal meccanismo.
for (const m of domHtml.matchAll(/<option[^>]*>([^<]*)<\/option>/g)) {
  const text = m[1].trim();
  const full = m[0];
  if (text && !text.match(/^https?:\/\//)) {
    // le opzioni devono avere data-i; eccezione: le opzioni numeriche del filtro magnitudo
    // (value="2.5", "4.5", "6") che sono valori tecnici, non stringhe da tradurre.
    if (!/data-i=/.test(full)) {
      assert.ok(text.match(/^\d+(\.\d+)?$/) || text.match(/^(?:UTC|GMT|local|[A-Z][a-z]+(?:\/(?:[A-Z][a-z]+(?:[_-][A-Z][a-z]+)*))+)$/),
        `opzione senza data-i con testo non tecnico "${text}"`);
    }
  }
}

// Verifica che non ci siano placeholder hardcoded non gestiti dal meccanismo data-ph.
for (const m of domHtml.matchAll(/placeholder="([^"]+)"/g)) {
  const ph = m[1];
  const translated = strings[defaultLang][ph];
  assert.ok(translated != null && translated === ph,
    `placeholder "${ph}" non gestito o diverso dalla traduzione "${translated}"`);
}

// Verifica che non ci siano aria-label hardcoded non gestiti dal meccanismo data-a.
for (const m of domHtml.matchAll(/aria-label="([^"]+)"/g)) {
  const label = m[1];
  const translated = strings[defaultLang][label];
  assert.ok(translated != null && translated === label,
    `aria-label "${label}" non gestito o diverso dalla traduzione "${translated}"`);
}

// Verifica che le label dei campi di input non abbiano testo hardcoded fuori dal sistema.
for (const m of domHtml.matchAll(/<label[^>]*>(.*?)<\/label>/sg)) {
  const inner = m[1].replace(/<[^>]+>/g, '').trim();
  if (inner && inner.length > 2) {
    // se la label contiene un span data-i, il testo è già tradotto, altrimenti controlliamo
    // che non sia hardcoded e significativo.
    if (!/data-i=/.test(m[0])) {
      assert.ok(!inner.match(/^[A-Z][a-z]+$/),
        `label senza data-i contiene testo potenzialmente hardcoded "${inner}"`);
    }
  }
}
