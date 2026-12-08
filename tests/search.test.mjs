import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeText,matchesQuery,filterByQuery,searchHaystack} from '../public/search.mjs';

const event = {source: 'INGV', originalId: '987654321', name: 'Città di Castello', author: 'SURVEY-INGV', magType: 'ML', status: null, catalog: null, emscId: null};

test('normalisation removes accents and case, keeps tokens', () => {
  assert.equal(normalizeText('  Città   di Castello '), 'citta di castello');
  assert.equal(normalizeText(null), '');
});
test('every token must match across published fields', () => {
  assert.ok(matchesQuery(event, 'citta castello'));
  assert.ok(matchesQuery(event, 'INGV'));
  assert.ok(matchesQuery(event, '987654321'));
  assert.ok(matchesQuery(event, 'survey'));
  assert.ok(matchesQuery(event, 'ml'));
  assert.ok(!matchesQuery(event, 'citta milano'));
  assert.ok(!matchesQuery(event, 'usgs'));
  assert.ok(matchesQuery(event, ''));
});
test('the haystack contains only searchable text fields', () => {
  const hay = searchHaystack({...event, lat: 42.5, mag: 4.5});
  assert.match(hay, /citta di castello/);
  assert.doesNotMatch(hay, /42\.5/);
});
test('filterByQuery preserves order and returns a copy for an empty query', () => {
  const list = [event, {...event, originalId: '2', name: 'Milano'}];
  assert.deepEqual(filterByQuery(list, '').map(e => e.originalId), ['987654321', '2']);
  assert.deepEqual(filterByQuery(list, 'milano').map(e => e.originalId), ['2']);
  assert.deepEqual(filterByQuery(list, 'nothing').map(e => e.originalId), []);
});
