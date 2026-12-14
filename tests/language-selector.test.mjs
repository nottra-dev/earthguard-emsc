import {strict as assert} from 'node:assert';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {strings, LANGS, isRTL} from '../public/i18n.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const publicDir = join(here, '..', 'public');
const html = readFileSync(join(publicDir, 'index.html'), 'utf8');
const app = readFileSync(join(publicDir, 'app.mjs'), 'utf8');

test('language selector exposes Italian, English, Arabic and system', () => {
  assert.match(html, /<select id="language">/);
  for (const value of ['it', 'en', 'ar', 'system']) {
    assert.match(html, new RegExp(`<option value="${value}"`), `missing option ${value}`);
  }
});

test('language choice is stored and restored', () => {
  assert.match(app, /storedPref=get\('lang'\)\|\|'it'/);
  assert.match(app, /put\('lang',v\)/);
  assert.match(app, /\$\('language'\)\.value=storedPref/);
});

test('RTL is applied for Arabic only', () => {
  assert.equal(isRTL('ar'), true);
  assert.equal(isRTL('it'), false);
  assert.equal(isRTL('en'), false);
  assert.match(app, /document\.documentElement\.dir=isRTL\(lang\)\?'rtl':'ltr'/);
});
