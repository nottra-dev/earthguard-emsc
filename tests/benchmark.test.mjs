// Regression lock for the frozen real-sample benchmark (offline, deterministic).
// Mirrors tests/benchmark.mjs invariants as node:test assertions. No network.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname, join} from 'node:path';
import {candidatePairs, scorePair, discrepancies, trackRevision, confirmationStatus} from '../public/match.mjs';
const here = dirname(fileURLToPath(import.meta.url));
const db = JSON.parse(readFileSync(join(here, 'data', 'benchmark-real.json'), 'utf8'));
const byId = new Map([...db.emsc, ...db.usgs, ...db.ingv].map(e => [e.id, e]));
const key = (a, b) => [a, b].sort().join('|');
const direct = new Set(db.groundTruth.filter(g => g.misfit !== null).map(g => key(g.left, g.right)));
const trans = db.groundTruth.filter(g => g.misfit === null).map(g => key(g.left, g.right));
const allPairs = [
  ...candidatePairs(db.emsc, db.usgs).pairs,
  ...candidatePairs(db.ingv, db.emsc).pairs,
  ...candidatePairs(db.ingv, db.usgs).pairs,
].map(p => ({...p, k: key(p.a.id, p.b.id)}));
test('benchmark finds all 9 direct EventID pairs with zero false pairs', () => {
  assert.equal(db.groundTruth.filter(g => g.misfit !== null).length, 9);
  for (const k of direct) assert.ok(allPairs.some(p => p.k === k), `missing ${k}`);
  const fp = allPairs.filter(p => !direct.has(p.k) && !trans.includes(p.k));
  assert.deepEqual(fp.map(p => p.k), []);
});
test('benchmark finds the transitive three-way pair without claiming direct ground truth', () => {
  assert.equal(trans.length, 1);
  assert.ok(allPairs.some(p => p.k === trans[0]));
  assert.ok(db.groundTruth.find(g => g.misfit === null).via.startsWith('EventID transitive'));
});
test('benchmark negatives pair with nothing', () => {
  const aka = byId.get('USGS:aka2026yfjeat');
  const small = db.ingv.filter(e => e.originalId !== '47900072');
  assert.equal(small.length, 5);
  assert.equal(candidatePairs([aka], db.emsc).pairs.length, 0);
  assert.equal(candidatePairs(small, db.emsc).pairs.length + candidatePairs(small, db.usgs).pairs.length, 0);
});
test('benchmark tiers: 7 likely-same and 2 possible among direct pairs (type rule cost)', () => {
  const scored = allPairs.filter(p => direct.has(p.k)).map(p => scorePair(p.a, p.b));
  assert.equal(scored.filter(s => s.tier === 'likely-same').length, 7);
  const poss = allPairs.filter(p => direct.has(p.k) && scorePair(p.a, p.b).tier === 'possible');
  assert.equal(poss.length, 2);
  for (const p of poss) assert.equal(scorePair(p.a, p.b).magState, 'incomparable');
});
test('benchmark deltas stay far inside windows; depth discrepancy reaches 55km on a true pair', () => {
  const tps = allPairs.filter(p => direct.has(p.k));
  assert.ok(tps.every(p => p.dtMs <= 6000 && p.km <= 17), 'all dt<=6s and dist<=17km');
  const depths = tps.map(p => Math.abs(byId.get(p.a.id).depth - byId.get(p.b.id).depth));
  assert.ok(Math.max(...depths) > 50, 'max depth delta above 50km documents agency spread');
});
test('benchmark flags the exact-duplicate shared-origin pair and never confirms', () => {
  const dup = allPairs.find(p => p.dtMs === 0 && p.km === 0);
  assert.equal(dup.k, key('EMSC:20261207_0000195', 'USGS:us6000ugi5'));
  assert.equal(byId.get(dup.a.id).author === 'NEIC' || byId.get(dup.b.id).author === 'NEIC', true);
  for (const p of allPairs) assert.equal(confirmationStatus(scorePair(p.a, p.b)).confirmed, false);
  assert.ok(discrepancies(byId.get(dup.a.id), byId.get(dup.b.id)).every(r => !('winner' in r)));
});
test('benchmark locks the wide-window over-pairing limit (3600s -> 7 pairs, 4 FP, 2 FP likely-same)', () => {
  const E = db.emsc.filter(e => ['20261207_0000190', '20261207_0000195', '20261207_0000179'].includes(e.originalId));
  const U = db.usgs.filter(e => ['us6000ugpu', 'us6000ugi5', 'us6000ugd1'].includes(e.originalId));
  const w = {maxTimeMs: 3600000, maxDistanceKm: 150, maxMagDelta: 1.0};
  const r = candidatePairs(E, U, w);
  assert.equal(r.pairs.length, 7);
  const truth = new Set([key('EMSC:20261207_0000190', 'USGS:us6000ugpu'), key('EMSC:20261207_0000195', 'USGS:us6000ugi5'), key('EMSC:20261207_0000179', 'USGS:us6000ugd1')]);
  const fp = r.pairs.filter(p => !truth.has(key(p.a.id, p.b.id)));
  assert.equal(fp.length, 4);
  assert.equal(fp.filter(p => scorePair(p.a, p.b, w).tier === 'likely-same').length, 2);
});
test('benchmark incomplete probes: null time/coords skipped, null mag/depth caps at possible', () => {
  const t0 = byId.get('EMSC:20261207_0000190').time;
  const probes = [
    {id: 'SYN:t', originalId: 't', source: 'EMSC', time: null, lat: 13, lon: 51},
    {id: 'SYN:c', originalId: 'c', source: 'EMSC', time: t0, lat: null, lon: 51},
    {id: 'SYN:m', originalId: 'm', source: 'EMSC', time: t0, lat: 13.0214, lon: 51.0682, depth: null, mag: null, magType: null},
  ];
  const r = candidatePairs(probes, [byId.get('USGS:us6000ugpu')]);
  assert.equal(r.pairs.length, 1);
  assert.equal(r.skippedMissing, 2);
  assert.equal(scorePair(r.pairs[0].a, r.pairs[0].b).tier, 'possible');
});
test('benchmark revisions detected on real-derived snapshots, cross-source rejected', () => {
  const real = byId.get('EMSC:20261207_0000190');
  const rev = trackRevision(real, {...real, mag: 5.0, updated: real.updated + 3600000});
  assert.deepEqual(rev.changed.map(c => c.field).sort(), ['mag', 'updated']);
  assert.equal(trackRevision(real, {...real}), null);
  assert.throws(() => trackRevision(real, byId.get('USGS:us6000ugpu')), /same source/);
});
