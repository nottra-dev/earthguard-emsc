import test from 'node:test';
import assert from 'node:assert/strict';
import {candidatePairs, scorePair, trackRevision, discrepancies, confirmationStatus, tallyTiers, DEFAULT_WINDOWS} from '../public/match.mjs';

const T = Date.UTC(2026, 11, 7, 12, 0, 0);
const ev = (source, id, over = {}) => ({source, originalId: String(id), lat: 45.5, lon: 9.2, time: T, depth: 8, mag: 3.4, magType: 'ML', author: 'X', acquired: T, updated: null, status: null, ...over});

test('pairs cross-source events inside windows, skips same-source', () => {
  const {pairs} = candidatePairs([ev('USGS', 1)], [ev('INGV', 2), ev('USGS', 3)]);
  assert.equal(pairs.length, 1);
  assert.equal(pairs[0].b.originalId, '2');
});

test('skips records with missing time or coordinates and counts them', () => {
  const r = candidatePairs([ev('USGS', 1, {lat: null})], [ev('INGV', 2), ev('INGV', 3, {time: NaN})]);
  assert.equal(r.pairs.length, 0);
  assert.equal(r.skippedMissing, 2);
});

test('time window boundary is exact, distance uses margins', () => {
  const at = candidatePairs([ev('USGS', 1)], [ev('INGV', 2, {time: T + 120000})]);
  assert.equal(at.pairs.length, 1);
  const past = candidatePairs([ev('USGS', 1)], [ev('INGV', 2, {time: T + 120001})]);
  assert.equal(past.pairs.length, 0);
  const near = candidatePairs([ev('USGS', 1)], [ev('INGV', 2, {lat: 46.4, lon: 9.2})]); // ~100km
  assert.equal(near.pairs.length, 1);
  assert.ok(near.pairs[0].km > 90 && near.pairs[0].km < 110);
  const far = candidatePairs([ev('USGS', 1)], [ev('INGV', 2, {lat: 47.4, lon: 9.2})]); // ~210km
  assert.equal(far.pairs.length, 0);
});

test('pair order is deterministic', () => {
  const a = [ev('USGS', 1), ev('USGS', 2, {time: T + 1000})];
  const b = [ev('INGV', 9), ev('INGV', 8)];
  const r1 = candidatePairs(a, b).pairs.map(p => p.a.originalId + '/' + p.b.originalId);
  const r2 = candidatePairs([...a].reverse(), [...b].reverse()).pairs.map(p => p.a.originalId + '/' + p.b.originalId);
  assert.deepEqual(r1, r2);
  assert.deepEqual(r1, ['1/8', '1/9', '2/8', '2/9']);
});

test('close pair with comparable magnitude scores likely-same, deterministically', () => {
  const a = ev('USGS', 1), b = ev('INGV', 2, {time: T + 5000, mag: 3.6});
  const s1 = scorePair(a, b), s2 = scorePair(a, b);
  assert.deepEqual(s1, s2);
  assert.equal(s1.tier, 'likely-same');
  assert.equal(s1.magState, 'consistent');
});

test('different magnitude types cap the tier at possible', () => {
  const s = scorePair(ev('USGS', 1, {magType: 'mw'}), ev('INGV', 2));
  assert.equal(s.magState, 'incomparable');
  assert.equal(s.tier, 'possible');
  assert.match(s.reasons.join(' '), /incomparable types/);
});

test('missing or divergent magnitude never reaches likely-same', () => {
  assert.equal(scorePair(ev('USGS', 1, {mag: null}), ev('INGV', 2)).tier, 'possible');
  assert.equal(scorePair(ev('USGS', 1), ev('INGV', 2, {mag: 5.5})).magState, 'divergent');
  assert.equal(scorePair(ev('USGS', 1), ev('INGV', 2, {mag: 5.5})).tier, 'possible');
});

test('revision tracking lists changed fields, null when identical', () => {
  const p = ev('USGS', 1), q = ev('USGS', 1, {mag: 3.9, updated: T + 60000});
  assert.equal(trackRevision(p, ev('USGS', 1)), null);
  const r = trackRevision(p, q);
  assert.deepEqual(r.changed.map(c => c.field), ['mag', 'updated']);
  assert.equal(r.changed[0].from, 3.4);
});

test('revision tracking rejects different identities, ignores double unknown', () => {
  assert.throws(() => trackRevision(ev('USGS', 1), ev('INGV', 1)), /same source/);
  assert.throws(() => trackRevision(ev('USGS', 1), ev('USGS', 2)), /same source/);
  assert.equal(trackRevision(ev('USGS', 1), ev('USGS', 1, {acquired: T + 1})), null);
});

test('discrepancies show both sides without picking a winner', () => {
  const rows = discrepancies(ev('USGS', 1), ev('INGV', 2, {magType: 'mw'}));
  assert.equal(rows.length, 6);
  for (const r of rows) {
    assert.equal(r.left.source, 'USGS');
    assert.equal(r.right.source, 'INGV');
    assert.ok(!('winner' in r));
  }
  assert.equal(rows.find(r => r.field === 'magnitude').note, 'incomparable types');
});

test('confirmation is never established from a pair alone', () => {
  const c = confirmationStatus({tier: 'likely-same'});
  assert.equal(c.confirmed, false);
  assert.match(c.reason, /not an independent confirmation/);
  assert.equal(confirmationStatus().tier, 'unscored');
});

test('tally counts tiers and echoes windows', () => {
  assert.deepEqual(tallyTiers([{tier: 'likely-same'}, {tier: 'possible'}, {tier: 'bogus'}]), {total: 3, 'likely-same': 1, possible: 1, unlikely: 0});
  assert.deepEqual(candidatePairs([], []).windows, {...DEFAULT_WINDOWS});
});
