import test from 'node:test';
import assert from 'node:assert/strict';
import {KM_PER_MILE,normalizeUnit,convertDistance,formatDistance,formatDepth,formatNumber,formatAge,formatDuration,safeTimeZone,formatDateTime,statusKind} from '../public/format.mjs';

test('units convert without changing the stored value', () => {
  assert.equal(normalizeUnit('imperial'), 'imperial');
  assert.equal(normalizeUnit('anything'), 'metric');
  assert.equal(convertDistance(KM_PER_MILE, 'imperial'), 1);
  assert.equal(convertDistance(100, 'metric'), 100);
  assert.equal(convertDistance(null, 'metric'), null);
});
test('distance and depth keep the release-check format', () => {
  assert.equal(formatDistance(0, 'metric', 'en'), '0 km');
  assert.equal(formatDistance(111.234, 'metric', 'en'), '111.2 km');
  assert.equal(formatDistance(1.609344, 'imperial', 'en'), '1 mi');
  assert.equal(formatDepth(7.5, 'metric', 'en'), '7.5 km');
  assert.equal(formatDepth(null, 'metric', 'en'), null);
  assert.equal(formatNumber(1234.5, 'en', 1), '1,234.5');
});
test('age is expressed in whole minutes, never invented as fresh', () => {
  assert.equal(formatAge(3 * 3600 * 1000, 'en'), '180 minutes ago');
  assert.equal(formatAge(-1000, 'en'), 'this minute');
  assert.match(formatDuration(125000, 'en'), /2 min/);
  assert.match(formatDuration(5000, 'en'), /5 s/);
});
test('time zones fall back to local on invalid input', () => {
  assert.equal(safeTimeZone('Mars/Olympus'), 'local');
  assert.equal(safeTimeZone('UTC'), 'UTC');
  assert.equal(safeTimeZone(undefined), 'local');
});
test('default date formatting matches the Intl defaults used by the release checks', () => {
  const value = Date.UTC(2026, 11, 7, 10, 11, 12);
  const expected = new Intl.DateTimeFormat('en', {dateStyle: 'medium', timeStyle: 'medium'}).format(value);
  assert.equal(formatDateTime(value, 'en', 'local'), expected);
  assert.match(formatDateTime(value, 'en', 'UTC'), /2026/);
  assert.equal(formatDateTime(null, 'en'), null);
});
test('review status is conservative', () => {
  assert.equal(statusKind('reviewed'), 'reviewed');
  assert.equal(statusKind('automatic'), 'preliminary');
  assert.equal(statusKind('preliminary'), 'preliminary');
  assert.equal(statusKind(null), 'undeclared');
  assert.equal(statusKind('something-else'), 'undeclared');
});
