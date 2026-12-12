import {strict as assert} from 'node:assert';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const publicDir = join(here, '..', 'public');
const indexHtml = readFileSync(join(publicDir, 'index.html'), 'utf8');
const methHtml = readFileSync(join(publicDir, 'methodology.html'), 'utf8');
const both = indexHtml + methHtml;

const IT_WORDS = /\b(il|la|di|per|con|una|un|non|più|sono|ogni|questo|questa|degli|delle|nella|nel|sul|tra|senza|della|dallo|dalla|dalle|dei|degli|agli|negli|nei|sul|sulle|nello|nelle)\b/iu;
const ACCENT = /[àèéìòù]/;

test('nessuna parola italiana hardcoded fuori da data-i in index.html e methodology.html', () => {
  let found = false;
  for (const line of both.split('\n')) {
    const stripped = line.replace(/<[^>]+>/g, ' ').trim();
    if (!stripped) continue;
    if (/data-i=|data-ph=|data-a=/.test(line)) continue;
    if (/^(https?:|[\da-f\-.]+\.(html|css|js|svg|png|ico|txt|webmanifest|mjml)|^\d+(\.\d+)?$|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})$/.test(stripped)) continue;
    if (/^\d+(\.\d+)?$/.test(stripped)) continue;
    if (/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(stripped)) continue;
    if (IT_WORDS.test(stripped) || ACCENT.test(stripped)) {
      found = true;
      assert.fail(`testo italiano hardcoded nel DOM: "${stripped}"`);
    }
  }
  assert.ok(!found, 'testo italiano hardcoded fuori da data-i');
});
