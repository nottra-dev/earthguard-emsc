import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyRevisionLog,recordSnapshot,entryFor,parseRevisionLog,MAX_EVENTS,MAX_STEPS} from '../public/revisions.mjs';

const ev = (over = {}) => ({source: 'USGS', originalId: 'us1', lat: 42.5, lon: 13.4, depth: 10, mag: 4.8, magType: 'mw', time: 1000, updated: 1000, status: 'automatic', name: 'Synthetic', author: null, url: null, ...over});

test('the first snapshot creates an entry without inventing a revision', () => {
  const {log, changed} = recordSnapshot(emptyRevisionLog(), [ev()], 2000);
  assert.equal(changed, 0);
  const entry = entryFor(log, 'USGS:us1');
  assert.equal(entry.steps.length, 0);
  assert.equal(entry.last.mag, 4.8);
  assert.equal(entry.firstAt, 2000);
});
test('an unchanged record only refreshes lastAt', () => {
  let state = recordSnapshot(emptyRevisionLog(), [ev()], 2000);
  state = recordSnapshot(state.log, [ev()], 3000);
  assert.equal(state.changed, 0);
  assert.equal(entryFor(state.log, 'USGS:us1').steps.length, 0);
  assert.equal(entryFor(state.log, 'USGS:us1').lastAt, 3000);
});
test('a changed magnitude is recorded with both values', () => {
  let state = recordSnapshot(emptyRevisionLog(), [ev()], 2000);
  state = recordSnapshot(state.log, [ev({mag: 5, updated: 4000})], 5000);
  const entry = entryFor(state.log, 'USGS:us1');
  assert.equal(entry.steps.length, 1);
  assert.deepEqual(entry.steps[0].changed.map(c => c.field).sort(), ['mag', 'updated']);
  const mag = entry.steps[0].changed.find(c => c.field === 'mag');
  assert.deepEqual([mag.from, mag.to], [4.8, 5]);
});
test('more than eight steps keeps the first and the newest seven', () => {
  let state = recordSnapshot(emptyRevisionLog(), [ev({mag: 1})], 1000);
  for (let mag = 2; mag <= 12; mag++) state = recordSnapshot(state.log, [ev({mag})], 1000 + mag);
  const entry = entryFor(state.log, 'USGS:us1');
  assert.equal(entry.steps.length, MAX_STEPS);
  assert.equal(entry.steps[0].changed[0].from, 1);
  assert.equal(entry.steps.at(-1).changed[0].to, 12);
});
test('catalogues never share a revision entry', () => {
  const {log} = recordSnapshot(emptyRevisionLog(), [ev(), ev({source: 'INGV', originalId: '1'})], 2000);
  assert.ok(entryFor(log, 'USGS:us1'));
  assert.ok(entryFor(log, 'INGV:1'));
  assert.equal(Object.keys(log.events).length, 2);
});
test('the local log is capped at the newest events', () => {
  const many = Array.from({length: MAX_EVENTS + 20}, (_, i) => ev({originalId: `us${i}`}));
  const {log} = recordSnapshot(emptyRevisionLog(), many, 2000);
  assert.equal(Object.keys(log.events).length, MAX_EVENTS);
});
test('corrupt or mismatched logs are rejected as a whole', () => {
  assert.equal(parseRevisionLog('{'), null);
  assert.equal(parseRevisionLog({version: 99, events: {}}), null);
  const good = recordSnapshot(emptyRevisionLog(), [ev()], 2000).log;
  assert.ok(parseRevisionLog(JSON.stringify(good)));
  const bad = JSON.parse(JSON.stringify(good));
  bad.events['USGS:us1'].originalId = 'other';
  assert.equal(parseRevisionLog(bad), null);
});
