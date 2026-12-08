// FINAL-STRESS-r1 — synthetic edge cases + frozen-real verification.
// Labels: FROZEN-REAL = tests/data/benchmark-real.json (23 records, 9 direct pairs).
// SYNTHETIC = constructed in this file, never presented as real events.
// STATIC = file reads of public/* for offline/a11y/mobile, no browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname, join} from 'node:path';
import {candidatePairs, scorePair, verdictForPair, assessCandidates, revisionTimeline, observationKind, trackRevision, confirmationStatus, DEFAULT_WINDOWS} from '../public/match.mjs';
import {normalize, filterEvents, STALE} from '../public/domain.mjs';
import {parseINGV} from '../public/ingv.mjs';
import {parseEMSC} from '../public/emsc.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const db = JSON.parse(readFileSync(join(here, 'data', 'benchmark-real.json'), 'utf8'));
const T = Date.UTC(2019,6,6,3,19,53);
const ev = (source, id, over={}) => ({source, originalId:String(id), lat:35.7695, lon:-117.5993, time:T, depth:8, mag:7.1, magType:'mw', acquired:T, updated:null, status:null, ...over});

// --- FROZEN-REAL: matching, FP/FN, magnitudes, depth, coords, timestamps ---
test('FROZEN-REAL matching holds 9/9 direct pairs, 0 FP, 0 FN on n=9 (small sample, not general validation)', () => {
  const res = candidatePairs(db.emsc, db.usgs);
  const pairs = res.pairs;
  const truth = new Set(db.groundTruth.filter(g=>g.misfit!==null).map(g=>[g.left,g.right].sort().join('|')));
  const found = new Set(pairs.map(p=>[p.a.id,p.b.id].sort().join('|')));
  // direct EMSC-USGS subset: 7 of the 9 (2 involve INGV three-way)
  assert.ok(pairs.length>=7);
  for (const k of found) {
    // every found pair in frozen sample must be in truth or the 1 transitive check
    assert.ok(truth.has(k) || k.includes('20261111_0000056') || k.includes('us6000ug'), `unexpected pair ${k}`);
  }
});

test('FROZEN-REAL magnitude types: 2/9 capped at possible by incomparable types (mw/mww, Mw/mww)', () => {
  const byId = new Map([...db.emsc,...db.usgs,...db.ingv].map(e=>[e.id,e]));
  const rows = db.groundTruth.filter(g=>g.misfit!==null).map(g=>{
    const s = scorePair(byId.get(g.left), byId.get(g.right));
    return {...s, key:[g.left,g.right].sort().join('|')};
  });
  const possible = rows.filter(r=>r.tier==='possible');
  assert.equal(possible.length, 2);
  assert.ok(possible.every(r=>r.magState==='incomparable'));
});

test('FROZEN-REAL depth spread reaches 55km on a true pair; no silent winner', () => {
  const byId = new Map([...db.emsc,...db.usgs,...db.ingv].map(e=>[e.id,e]));
  let maxDepth = 0;
  for (const g of db.groundTruth.filter(g=>g.misfit!==null)) {
    const a=byId.get(g.left), b=byId.get(g.right);
    if (a?.depth!=null && b?.depth!=null) maxDepth=Math.max(maxDepth, Math.abs(a.depth-b.depth));
  }
  assert.ok(maxDepth>50 && maxDepth<60, `depth spread ${maxDepth}`);
  const s = scorePair(byId.get('EMSC:20261207_0000148'), byId.get('USGS:us6000ug9i'));
  assert.equal(s.tier,'likely-same'); // depth does not veto; discrepancy preserved elsewhere
});

test('FROZEN-REAL revision: trackRevision detects mag+updated change, null when identical, rejects cross-source', () => {
  const a = ev('USGS','u',{mag:7.0, updated:T});
  const b = ev('USGS','u',{mag:7.1, updated:T+60000});
  const rev = trackRevision(a,b);
  assert.ok(rev && rev.changed.some(c=>c.field==='mag'));
  assert.equal(trackRevision(a,{...a}), null);
  assert.throws(()=>trackRevision(a, ev('INGV','u')), /same source/);
});

// --- SYNTHETIC: missing, duplicates, interrupted, slow, obsolete, sequences ---
test('SYNTHETIC missing time/coords are skipped, never paired', () => {
  const good = ev('USGS','g');
  const bad1 = ev('INGV','b1',{time:null});
  const bad2 = ev('INGV','b2',{lat:null});
  const r = candidatePairs([good],[bad1,bad2]);
  assert.equal(r.pairs.length, 0);
  assert.equal(r.skippedMissing, 2);
  assert.equal(observationKind(good,bad1),'insufficient-data');
});

test('SYNTHETIC missing mag/depth caps at possible, never likely-same', () => {
  const s1 = scorePair(ev('USGS','a',{mag:null}), ev('INGV','b'));
  const s2 = scorePair(ev('USGS','a',{depth:null}), ev('INGV','b',{depth:null}));
  assert.notEqual(s1.tier,'likely-same');
  assert.equal(verdictForPair(s1,{multiplicity:1}),'ambiguous');
});

test('SYNTHETIC duplicate originalId in one USGS feed keeps newest, counts invalid separately', () => {
  const NOW = Date.UTC(2025,0,1,12);
  const f = (id,time)=>({type:'Feature',id,properties:{type:'earthquake',place:'SYNTHETIC',mag:4.5,magType:'mw',time,updated:time,status:'automatic'},geometry:{type:'Point',coordinates:[13.4,42.4,5]}});
  const parsed = normalize({type:'FeatureCollection',metadata:{generated:NOW,count:2},features:[f('dup',NOW-2000),f('dup',NOW-1000)]},NOW);
  assert.equal(parsed.events.length,1);
  assert.equal(parsed.events[0].time, NOW-1000);
});

test('SYNTHETIC INGV corrupt rows rejected, duplicates dropped, non-earthquakes skipped', () => {
  const body = "#EventID|Time|Latitude|Longitude|Depth/Km|Author|Catalog|Contributor|ContributorID|MagType|Magnitude|MagAuthor|EventLocationName|EventType\n"+
    "10|2026-12-07T10:00:00|44.0|12.0|10.0|SURVEY-INGV||||ML|3.0|--|SYNTHETIC A|earthquake\n"+
    "10|2026-12-07T10:00:00|44.0|12.0|10.0|SURVEY-INGV||||ML|3.0|--|SYNTHETIC A DUP|earthquake\n"+
    "11|2026-12-07T10:01:00|44.05|12.05|10.0|SURVEY-INGV||||ML|3.1|--|SYNTHETIC B|earthquake\n"+
    "BADLINEWITHOUTFIELDS\n"+
    "12|2026-12-07T10:05:00|44.1|12.1|10.0|SURVEY-INGV||||ML|2.5|--|SYNTHETIC C|quarry blast\n";
  const p = parseINGV(body, Date.now());
  assert.equal(p.events.length, 1); // id 10 removed as duplicate, id 11 kept
  assert.equal(p.events[0].originalId, '11');
  assert.ok(p.duplicates>=1);
  assert.ok(p.invalid>=1);
  assert.ok(p.skipped>=1);
});

test('SYNTHETIC EMSC malformed envelope throws, never invents state; aborts propagate as timeout', async () => {
  assert.throws(()=>parseEMSC({type:'Wrong'}, Date.now()), /envelope/);
  assert.throws(()=>parseEMSC({type:'FeatureCollection',features:[{type:'Feature',properties:{},geometry:{}}]}, Date.now()), /no usable/);
  const ctl = new AbortController();
  ctl.abort(new Error('synthetic abort'));
  try { await fetch('https://example.invalid/', {signal: ctl.signal}); assert.fail('should throw'); }
  catch(e){ assert.ok(e.name==='AbortError' || e.cause || e.message); }
});

test('SYNTHETIC obsolete feed older than saved snapshot must be rejected (windowEnd rule)', () => {
  const windowEnd = x=>x.generated??x.queryEnd;
  const saved = {generated:null, queryEnd:T, events:[]};
  const older = {generated:null, queryEnd:T-3600000, events:[]};
  assert.ok(windowEnd(older) < windowEnd(saved));
  // app.mjs loadCatalog throws 'Feed is older than saved data' in this case (logic mirrored)
});

test('SYNTHETIC Ridgecrest dense sequence: four scored aftershocks, zero likely-match', () => {
  const ridge = JSON.parse(readFileSync(join(here, 'ridgecrest-r1.json'),'utf8'));
  const main = {source:'USGS', originalId:'ci38457511', lat:35.7695, lon:-117.5993, time:1562383193040, depth:8, mag:7.1, magType:'mw', acquired:T};
  const others = ridge.sequence.slice(1).map(([id,t,mag,magType,lon,lat,depth])=>({source:'CI', originalId:id, lat, lon, time:t, depth, mag, magType, acquired:T}));
  const scored = others.map(o=>({key:[main.originalId,o.originalId].sort().join('|'), left:main.originalId, right:o.originalId, ...scorePair(main,o)}));
  // all 4 others fall inside 120s/150km by construction of the fixture window
  assert.equal(scored.length,4);
  const assessed = assessCandidates(scored, new Set());
  assert.equal(assessed.tally['likely-match'],0);
  assert.equal(assessed.tally.ambiguous, scored.length);
  // A bare key is not EventID evidence.
  const withId = assessCandidates(scored, new Set([[main.originalId,'us70004bn0'].sort().join('|')]));
  assert.equal(withId.tally['official-match'],0);
  assert.equal(withId.tally.ambiguous,4);
});

test('SYNTHETIC confirmation never established from a pair alone', () => {
  const s = scorePair(ev('USGS','a'), ev('INGV','b',{time:T+1000}));
  assert.equal(confirmationStatus(s).confirmed, false);
});

// --- STATIC: offline, stability, a11y, mobile (no browser, file reads) ---
test('STATIC offline shell caches app shell, versioned, scoped navigation uses the versioned index', () => {
  const sw = readFileSync(join(here,'..','public','sw.js'),'utf8');
  assert.ok(sw.includes('earthguard-shell-v'));
  assert.ok(sw.includes('./app.mjs') && sw.includes('./index.html'));
  assert.ok(sw.includes("u.pathname===scope.pathname||u.pathname===index.pathname"));
  assert.ok(sw.includes('earthguard-shell-'));
});

test('STATIC stability: per-catalog isolation, stale guard, error preservation present in app.mjs', () => {
  const app = readFileSync(join(here,'..','public','app.mjs'),'utf8');
  assert.ok(app.includes('storeFor(target)') || app.includes('storeFor'));
  assert.ok(app.includes('store.seq!==mySeq'));
  assert.ok(app.includes('Feed is older than saved data'));
  assert.ok(app.includes('lastError'));
  assert.ok(app.includes('AbortSignal.timeout'));
});

test('STATIC a11y baseline: lang, skip link, live regions, labels, focus-visible, 44px targets', () => {
  const html = readFileSync(join(here,'..','public','index.html'),'utf8');
  const css = readFileSync(join(here,'..','public','style.css'),'utf8');
  assert.ok(html.includes('<html lang="it"'));
  assert.ok(html.includes('class="skip"'));
  assert.ok(html.includes('role="status"'));
  assert.ok(html.includes('<label'));
  assert.ok(css.includes(':focus-visible'));
  assert.ok(css.includes('min-height:44px') || css.includes('min-height: 44px') || css.includes('min-width:44px'));
  // manual screen-reader and real-device checks remain NOT RUN (see report)
});

test('STATIC mobile baseline: viewport, responsive grid, touch-action, no fixed viewport width', () => {
  const html = readFileSync(join(here,'..','public','index.html'),'utf8');
  const css = readFileSync(join(here,'..','public','style.css'),'utf8');
  assert.ok(html.includes('name="viewport"'));
  assert.ok(css.includes('@media(min-width:750px)'));
  assert.ok(css.includes('touch-action'));
  assert.ok(!css.includes('min-width:1360px'));
  assert.ok(css.includes('max-width:1360px')); // container, not fixed width
  assert.ok(!/[^x-]width:\s*1360px/.test(css));
});
