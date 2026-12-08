import test from 'node:test';
import assert from 'node:assert/strict';
import {compareEvents,compareSummary,COMPARE_KEYS} from '../public/compare.mjs';

const T = Date.UTC(2026, 11, 7, 10, 0, 0);
const a = {source: 'USGS', originalId: 'us1', name: 'A', lat: 42.5, lon: 13.4, time: T, depth: 10, mag: 4.5, magType: 'mw', status: 'reviewed', updated: T + 1000};
const b = {source: 'INGV', originalId: '2', name: 'B', lat: 42.6, lon: 13.5, time: T + 30000, depth: 12, mag: 4.3, magType: 'ML', status: null, updated: null};

test('both values are kept with the catalogue that declared them', () => {
  const result = compareEvents(a, b);
  assert.deepEqual(result.rows.map(row => row.key), [...COMPARE_KEYS]);
  const source = result.rows.find(row => row.key === 'source');
  assert.deepEqual([source.left, source.right], ['USGS', 'INGV']);
  const time = result.rows.find(row => row.key === 'eventTime');
  assert.deepEqual([time.left, time.right], [T, T + 30000]);
});
test('separation and time difference are measured, not inferred', () => {
  const result = compareEvents(a, b);
  assert.equal(result.timeDeltaMs, 30000);
  assert.ok(result.separationKm > 10 && result.separationKm < 20);
  assert.equal(result.sameSource, false);
  assert.equal(result.identicalIdentity, false);
  const summary = compareSummary(a, b);
  assert.equal(summary.identicalIdentity, false);
  assert.equal(summary.separationKm, result.separationKm);
});
test('identical identity is reported without declaring confirmation', () => {
  const result = compareEvents(a, {...a, mag: 4.6});
  assert.equal(result.identicalIdentity, true);
  assert.equal('confirmed' in result, false);
  assert.equal('merge' in result, false);
});
test('missing input returns null', () => {
  assert.equal(compareEvents(a, null), null);
  assert.equal(compareSummary(null, b), null);
});
