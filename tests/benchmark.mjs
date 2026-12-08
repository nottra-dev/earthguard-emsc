// Offline cross-catalogue benchmark on the frozen real sample.
// No network, no clock reads: fully deterministic. Exit 0 = all benchmark
// invariants hold; exit 1 = FAIL with details. Human summary on stdout,
// machine-readable metrics as JSON between BENCHMARK-JSON markers.
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname, join} from 'node:path';
import {candidatePairs, scorePair, discrepancies, trackRevision, confirmationStatus, tallyTiers, DEFAULT_WINDOWS} from '../public/match.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const db = JSON.parse(readFileSync(join(here, 'data', 'benchmark-real.json'), 'utf8'));
const byId = new Map([...db.emsc, ...db.usgs, ...db.ingv].map(e => [e.id, e]));
const failures = [];
const fail = m => { failures.push(m); console.log(`FAIL ${m}`); };
const pass = m => console.log(`PASS ${m}`);
const pairKey = (a, b) => [a, b].sort().join('|');
const truthDirect = new Set(db.groundTruth.filter(g => g.misfit !== null).map(g => pairKey(g.left, g.right)));
const truthTransitive = db.groundTruth.filter(g => g.misfit === null).map(g => pairKey(g.left, g.right));

// --- 1. Real pairing runs (production windows) ---
const runs = [
  ['EMSC<->USGS', db.emsc, db.usgs],
  ['INGV<->EMSC', db.ingv, db.emsc],
  ['INGV<->USGS', db.ingv, db.usgs],
];
const scored = [];
let skippedTotal = 0;
for (const [label, left, right] of runs) {
  const {pairs, skippedMissing} = candidatePairs(left, right);
  skippedTotal += skippedMissing;
  for (const p of pairs) {
    const s = scorePair(p.a, p.b);
    const key = pairKey(p.a.id, p.b.id);
    const inDirect = truthDirect.has(key);
    const inTrans = truthTransitive.includes(key);
    scored.push({run: label, a: p.a.id, b: p.b.id, dtMs: p.dtMs, km: p.km, ...s, verdict: inDirect ? 'TP-direct' : inTrans ? 'TP-transitive' : 'FP'});
  }
}
const tpDirect = scored.filter(s => s.verdict === 'TP-direct');
const tpTrans = scored.filter(s => s.verdict === 'TP-transitive');
const fp = scored.filter(s => s.verdict === 'FP');
const foundKeys = new Set(scored.map(s => pairKey(s.a, s.b)));
const fn = [...truthDirect].filter(k => !foundKeys.has(k));
const P = tpDirect.length + fp.length ? tpDirect.length / (tpDirect.length + fp.length) : 1;
const R = truthDirect.size ? tpDirect.length / truthDirect.size : 1;
const F1 = P + R ? (2 * P * R) / (P + R) : 0;

if (tpDirect.length === truthDirect.size && fp.length === 0 && fn.length === 0)
  pass(`BM-01 ${tpDirect.length}/${truthDirect.size} direct EventID pairs found, 0 false pairs, 0 missed`);
else fail(`BM-01 TP=${tpDirect.length}/${truthDirect.size} FP=${fp.length} FN=${fn.length} (${fn.join(', ') || fp.map(f => `${f.a}<>${f.b}`).join(', ')})`);
if (tpTrans.length === truthTransitive.length && truthTransitive.every(k => foundKeys.has(k)))
  pass(`BM-02 transitive EMSC<->USGS pair found (${tpTrans.length}/${truthTransitive.length}), tier=${tpTrans[0]?.tier}`);
else fail(`BM-02 transitive pair missing (found ${tpTrans.length}/${truthTransitive.length})`);
if (skippedTotal === 0) pass('BM-03 no real record skipped for missing time/coordinates');
else fail(`BM-03 skippedMissing=${skippedTotal} on complete real records`);

// --- 2. Negatives: small/automatic events pair with nothing ---
const aka = byId.get('USGS:aka2026yfjeat');
const smallIngv = db.ingv.filter(e => e.originalId !== '47900072');
const negRuns = candidatePairs([aka], db.emsc).pairs.length
  + candidatePairs([aka], db.usgs.filter(e => e.id !== aka.id)).pairs.length
  + candidatePairs(smallIngv, db.emsc).pairs.length
  + candidatePairs(smallIngv, db.usgs).pairs.length;
if (negRuns === 0) pass('BM-04 small/automatic events (aka + 5 INGV M<=2.7) pair with nothing');
else fail(`BM-04 unexpected negative pairs: ${negRuns}`);

// --- 3. Tier cost of conservatism: which real pairs never reach likely-same ---
const likelyTP = tpDirect.filter(s => s.tier === 'likely-same').length;
const possibleTP = tpDirect.filter(s => s.tier === 'possible').length;
console.log(`INFO tiers on ${tpDirect.length} direct TP: likely-same=${likelyTP} possible=${possibleTP} (possible cases: ${tpDirect.filter(s => s.tier === 'possible').map(s => `${s.a}<>${s.b} [${s.magState}]`).join('; ')})`);
if (possibleTP > 0) pass(`BM-05 conservatism visible: ${possibleTP} real pair(s) capped at possible by magnitude-type rule`);
else fail('BM-05 expected at least one real pair capped at possible (Chile mw vs mww)');

// --- 4. Discrepancy deltas on true pairs ---
const deltas = tpDirect.map(s => {
  const a = byId.get(s.a), b = byId.get(s.b);
  const magDelta = a.magType?.toLowerCase() === b.magType?.toLowerCase() && a.mag !== null && b.mag !== null ? Math.abs(a.mag - b.mag) : null;
  const depthDelta = a.depth !== null && b.depth !== null ? Math.abs(a.depth - b.depth) : null;
  return {pair: `${s.a}<>${s.b}`, dtS: Math.round(s.dtMs / 100) / 10, km: s.km, magDelta, depthDelta, magTypes: `${a.magType}/${b.magType}`};
});
const med = a => { const s = [...a].sort((x, y) => x - y); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
const dtAll = deltas.map(d => d.dtS), kmAll = deltas.map(d => d.km);
const magAll = deltas.map(d => d.magDelta).filter(v => v !== null);
const depAll = deltas.map(d => d.depthDelta).filter(v => v !== null);
console.log(`INFO deltas (n=${deltas.length}): dt median=${med(dtAll)}s max=${Math.max(...dtAll)}s; dist median=${med(kmAll)}km max=${Math.max(...kmAll)}km; mag-delta comparable=${magAll.length}/${deltas.length} max=${magAll.length ? Math.max(...magAll) : 'n/a'}; depth-delta max=${depAll.length ? Math.max(...depAll) : 'n/a'}km`);
for (const d of deltas) console.log(`INFO pair ${d.pair} dt=${d.dtS}s dist=${d.km}km magDelta=${d.magDelta ?? 'incomparable(' + d.magTypes + ')'} depthDelta=${d.depthDelta ?? 'missing'}km`);
if (Math.max(...dtAll) <= 120 && Math.max(...kmAll) <= 150) pass('BM-06 all true pairs sit far inside the 120s/150km windows (max observed reported above)');
else fail('BM-06 a true pair falls outside production windows');

// --- 5. Dependency: shared-origin indicators are flagged, never confirmation ---
const exactDup = tpDirect.filter(s => s.dtMs === 0 && s.km === 0);
const neicInvolved = tpDirect.filter(s => byId.get(s.a).author === 'NEIC' || byId.get(s.b).author === 'NEIC');
const allUnconfirmed = scored.every(s => confirmationStatus(s).confirmed === false);
console.log(`INFO shared-origin: exact duplicates=${exactDup.length} (${exactDup.map(s => `${s.a}<>${s.b}`).join(', ') || 'none'}); NEIC-authored EMSC side=${neicInvolved.length}; confirmed flags=${scored.filter(s => confirmationStatus(s).confirmed).length}`);
if (exactDup.length >= 1 && allUnconfirmed) pass('BM-07 exact-duplicate pair flagged as shared origin; confirmation still false everywhere');
else fail(`BM-07 dependency check failed (exact=${exactDup.length}, allUnconfirmed=${allUnconfirmed})`);
if (discrepancies(byId.get(tpDirect[0].a), byId.get(tpDirect[0].b)).every(r => !('winner' in r))) pass('BM-08 discrepancy rows carry both sides, no silent winner');
else fail('BM-08 discrepancy rows pick a winner');

// --- 6. Threshold sensitivity: wide windows create false likely-same (locked limit) ---
const gulfE = db.emsc.filter(e => ['20261207_0000190', '20261207_0000195', '20261207_0000179'].includes(e.originalId));
const gulfU = db.usgs.filter(e => ['us6000ugpu', 'us6000ugi5', 'us6000ugd1'].includes(e.originalId));
const wide = candidatePairs(gulfE, gulfU, {maxTimeMs: 3600000, maxDistanceKm: 150, maxMagDelta: 1.0});
const wideTruth = new Set(['EMSC:20261207_0000190|USGS:us6000ugpu', 'EMSC:20261207_0000195|USGS:us6000ugi5', 'EMSC:20261207_0000179|USGS:us6000ugd1'].map(k => k.split('|').sort().join('|')));
const wideFP = wide.pairs.filter(p => !wideTruth.has(pairKey(p.a.id, p.b.id)));
const wideFPLikely = wideFP.filter(p => scorePair(p.a, p.b, {maxTimeMs: 3600000, maxDistanceKm: 150, maxMagDelta: 1.0}).tier === 'likely-same');
console.log(`INFO wide-window (3600s/150km) Gulf cluster: pairs=${wide.pairs.length} TP=3 FP=${wideFP.length} FP-likely-same=${wideFPLikely.length}`);
if (wide.pairs.length === 7 && wideFP.length === 4 && wideFPLikely.length === 2) pass('BM-09 wide time window demonstrably over-pairs the sequence (7 pairs, 4 FP, 2 FP likely-same): limit locked');
else fail(`BM-09 sensitivity drift: pairs=${wide.pairs.length} FP=${wideFP.length} FP-likely=${wideFPLikely.length} (expected 7/4/2)`);

// --- 7. Incomplete records (synthetic null-field probes, labelled) ---
const probes = [
  {id: 'SYN:no-time', originalId: 'no-time', source: 'EMSC', time: null, lat: 13.0214, lon: 51.0682, depth: 10, mag: 4.8, magType: 'mb'},
  {id: 'SYN:no-coords', originalId: 'no-coords', source: 'EMSC', time: byId.get('EMSC:20261207_0000190').time, lat: null, lon: 51.0682, depth: 10, mag: 4.8, magType: 'mb'},
  {id: 'SYN:no-mag-depth', originalId: 'no-mag-depth', source: 'EMSC', time: byId.get('EMSC:20261207_0000190').time, lat: 13.0214, lon: 51.0682, depth: null, mag: null, magType: null},
];
const probeRun = candidatePairs(probes, [byId.get('USGS:us6000ugpu')]);
const probeTier = probeRun.pairs.length ? scorePair(probeRun.pairs[0].a, probeRun.pairs[0].b).tier : 'none';
if (probeRun.pairs.length === 1 && probeRun.skippedMissing === 2 && probeTier === 'possible') pass('BM-10 incomplete probes: null time/coords skipped (2), null mag/depth pairs but caps at possible');
else fail(`BM-10 probe behaviour drift: pairs=${probeRun.pairs.length} skipped=${probeRun.skippedMissing} tier=${probeTier}`);

// --- 8. Revisions (synthetic-derived from a real record, labelled) ---
const real = byId.get('EMSC:20261207_0000190');
const revised = {...real, mag: 5.0, updated: real.updated + 3600000, acquired: real.acquired + 3600000};
const rev = trackRevision(real, revised);
const revNull = trackRevision(real, {...real});
if (rev && rev.changed.map(c => c.field).sort().join(',') === 'mag,updated' && revNull === null) pass('BM-11 revision tracking detects mag+updated change on real-derived snapshot, null when identical');
else fail('BM-11 revision tracking drift on real-derived snapshot');
let crossRejected = false;
try { trackRevision(real, byId.get('USGS:us6000ugpu')); } catch { crossRejected = true; }
if (crossRejected) pass('BM-12 cross-catalogue revision comparison rejected (same identity required)');
else fail('BM-12 cross-catalogue revision comparison accepted');

// --- Metrics JSON ---
const metrics = {
  windows: {...DEFAULT_WINDOWS}, truthDirect: truthDirect.size, transitive: truthTransitive.length,
  tpDirect: tpDirect.length, tpTransitive: tpTrans.length, fp: fp.length, fn: fn.length,
  precision: Math.round(P * 10000) / 10000, recall: Math.round(R * 10000) / 10000, f1: Math.round(F1 * 10000) / 10000,
  tiers: tallyTiers(scored), skippedMissing: skippedTotal,
  deltas: {dtS: dtAll, km: kmAll},
  sensitivity3600s: {pairs: wide.pairs.length, fp: wideFP.length, fpLikelySame: wideFPLikely.length},
  sampleNote: 'n=9 direct pairs; small sample, windows not validated for general use',
};
console.log(`BENCHMARK-JSON ${JSON.stringify(metrics)}`);
console.log(`TOTAL benchmark invariants passed=${12 - failures.length} failed=${failures.length}`);
process.exit(failures.length ? 1 : 0);
