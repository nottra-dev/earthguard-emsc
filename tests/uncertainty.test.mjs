import test from 'node:test';
import assert from 'node:assert/strict';
import {provenance,limitKeys,provenanceWarning} from '../public/uncertainty.mjs';

const event = (over = {}) => ({source: 'USGS', originalId: 'us1', url: 'https://earthquake.usgs.gov/earthquakes/eventpage/us1', acquired: 1000, time: 500, mag: 5, magType: 'mw', depth: 10, status: 'automatic', ...over});

test('provenance separates origin time, receipt time and age', () => {
  const info = provenance(event(), {source: 'USGS', generated: 2000, truncated: false}, 3000);
  assert.equal(info.originTime, 500);
  assert.equal(info.receivedTime, 1000);
  assert.equal(info.ageMs, 2000);
  assert.equal(info.statusKind, 'preliminary');
  assert.equal(info.windowEnd, 2000);
  assert.equal(info.revisionCount, 0);
});
test('undeclared status stays undeclared, never promoted to reviewed', () => {
  const info = provenance(event({source: 'EMSC', status: null}), {source: 'EMSC', queryEnd: 900});
  assert.equal(info.statusKind, 'undeclared');
  assert.equal(info.reviewed, false);
  assert.equal(info.windowEnd, 900);
});
test('limits name the declared window and the source-specific gaps', () => {
  assert.deepEqual(limitKeys(event(), {truncated: true}), ['windowLimit', 'truncatedLimit', 'usgsFeedLimit']);
  assert.ok(limitKeys(event({source: 'INGV'}), {}) .includes('ingvUndeclared'));
  assert.ok(limitKeys(event({source: 'EMSC', status: null}), {}).includes('emscUndeclared'));
  assert.deepEqual(limitKeys(null, {}), []);
});
test('missing provenance is reported as insufficient data', () => {
  assert.equal(provenance(null), null);
  assert.equal(provenanceWarning(null), 'insufficient-data');
  assert.equal(provenanceWarning({truncated: true}), 'incomplete-list');
  assert.equal(provenanceWarning({statusKind: 'undeclared'}), 'review-state-undeclared');
  assert.equal(provenanceWarning({statusKind: 'reviewed'}), 'declared');
});
