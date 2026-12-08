import test from 'node:test';
import assert from 'node:assert/strict';
import {permalinkFor,parsePermalink,findEvent,exportPayload,exportJSON,exportCSV,exportFilename,csvFilename,validOriginalId,CSV_COLUMNS} from '../public/export.mjs';

test('permalinks round-trip for every wired catalogue', () => {
  for (const [source, originalId] of [['USGS', 'us6000ug9i'], ['INGV', '12345'], ['EMSC', '20261207_0000001']]) {
    const link = permalinkFor({source, originalId});
    assert.ok(link.startsWith('#/event/'));
    assert.deepEqual(parsePermalink(link), {source, id: originalId});
  }
});
test('unsafe identifiers and unknown sources are rejected', () => {
  assert.equal(permalinkFor({source: 'USGS', originalId: '../evil'}), null);
  assert.equal(permalinkFor({source: 'FAKE', originalId: 'us1'}), null);
  assert.equal(parsePermalink('#/event/USGS/..%2Fevil'), null);
  assert.equal(parsePermalink('#/event/FAKE/us1'), null);
  assert.equal(parsePermalink('#local'), null);
  assert.equal(parsePermalink('#/event/USGS/'), null);
  assert.equal(validOriginalId('EMSC', '2026'), false);
});
test('permalink lookup is identity based, never proximity based', () => {
  const events = [{source: 'USGS', originalId: 'us1', name: 'A'}, {source: 'INGV', originalId: '1', name: 'B'}];
  assert.equal(findEvent(events, {source: 'INGV', id: '1'}).name, 'B');
  assert.equal(findEvent(events, {source: 'INGV', id: '2'}), null);
});
test('export payload is explicit about provenance and units', () => {
  const event = {source: 'USGS', originalId: 'us1', name: 'Synthetic', mag: 4.5, magType: 'mw', depth: 10, lat: 42.5, lon: 13.4, time: 1000, updated: 1100, acquired: 1200, status: 'automatic', url: null};
  const payload = exportPayload([event], {source: 'USGS', snapshot: {generated: 900, truncated: true, invalid: 2}, lang: 'en', unit: 'imperial', now: 5000});
  assert.equal(payload.schema, 'earthguard.export/1');
  assert.equal(payload.count, 1);
  assert.equal(payload.generatedAt, 5000);
  assert.equal(payload.queryEnd, 900);
  assert.equal(payload.truncated, true);
  assert.equal(payload.unit, 'imperial');
  assert.equal(payload.events[0].id, 'USGS:us1');
  assert.deepEqual(JSON.parse(exportJSON([event])).events[0].originalId, 'us1');
});
test('CSV has a fixed header, CRLF rows and RFC 4180 quoting', () => {
  const event = {source: 'USGS', originalId: 'us1', name: 'Place, with "quotes"', mag: 4.5, magType: 'mw', depth: 10, lat: 42.5, lon: 13.4, time: 1000, updated: null, acquired: 1200, status: 'automatic', url: null};
  const csv = exportCSV([event]);
  const [header, row] = csv.split('\r\n');
  assert.equal(header, CSV_COLUMNS.join(','));
  assert.match(row, /^USGS:us1,USGS,us1,"Place, with ""quotes""",4.5,mw,10,42.5,13.4,1970-01-01T00:00:01.000Z,,1970-01-01T00:00:01.200Z,automatic,$/);
  assert.ok(csv.endsWith('\r\n'));
  assert.equal(csv.split('\r\n').filter(Boolean).length, 2);
});
test('CSV keeps missing values empty and handles an empty catalogue', () => {
  const csv = exportCSV([{source: 'EMSC', originalId: '20261207_0000001', lat: 1, lon: 2, time: 1000, mag: null, depth: null, status: null}]);
  assert.match(csv.split('\r\n')[1], /^EMSC:20261207_0000001,EMSC,/, 'first data row');
  assert.match(csv.split('\r\n')[1], /,,,\d/);
  assert.equal(exportCSV([]).trim(), CSV_COLUMNS.join(','));
  assert.match(csvFilename('USGS', Date.UTC(2026, 11, 7, 10, 11, 12)), /\.csv$/);
});
test('export file names are safe and source-tagged', () => {
  const name = exportFilename('USGS', Date.UTC(2026, 11, 7, 10, 11, 12));
  assert.match(name, /^earthguard-usgs-\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2}\.json$/);
  assert.equal(exportFilename('FAKE'), `earthguard-catalogue-${new Date(Date.now()).toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`);
});
