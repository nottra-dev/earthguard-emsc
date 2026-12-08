import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {candidatePairs, scorePair, verdictForPair, assessCandidates, revisionTimeline, observationKind, confirmationStatus} from '../public/match.mjs';

const T = Date.UTC(2019, 6, 6, 3, 19, 53);
const ev = (source, id, over={}) => ({source, originalId:String(id), lat:35.7695, lon:-117.5993, time:T, depth:8, mag:7.1, magType:'mw', acquired:T, updated:null, status:null, ...over});

test('observationKind distinguishes revision, independent observation and insufficient data', () => {
  assert.equal(observationKind(ev('USGS','a'), ev('USGS','a')), 'revision');
  assert.equal(observationKind(ev('USGS','a'), ev('ci','b')), 'independent-observation');
  assert.equal(observationKind(ev('USGS','a',{time:null}), ev('ci','b')), 'insufficient-data');
  assert.equal(observationKind(ev('USGS','a',{lat:null}), ev('ci','b')), 'insufficient-data');
});

test('single isolated likely-same with consistent mag is likely-match', () => {
  const a=ev('USGS','u'), b=ev('INGV','i',{time:T+5000, mag:7.0});
  const s=scorePair(a,b);
  assert.equal(s.tier,'likely-same');
  assert.equal(verdictForPair(s,{multiplicity:1}),'likely-match');
});

test('likely-same with multiplicity>1 downgrades to ambiguous (no threshold change)', () => {
  const a=ev('USGS','u'), b=ev('INGV','i',{time:T+5000, mag:7.0});
  const s=scorePair(a,b);
  assert.equal(verdictForPair(s,{multiplicity:2}),'ambiguous');
});

test('possible with incomparable mag types is ambiguous, never likely-match', () => {
  const s=scorePair(ev('USGS','u',{magType:'mww'}), ev('ci','c',{magType:'mw'}));
  assert.equal(s.tier,'possible');
  assert.equal(verdictForPair(s,{multiplicity:1}),'ambiguous');
});

test('unlikely is ambiguous; missing input is insufficient-data', () => {
  assert.equal(verdictForPair({tier:'unlikely', magState:'consistent'}),'ambiguous');
  assert.equal(verdictForPair(null),'insufficient-data');
  assert.equal(verdictForPair({}),'insufficient-data');
});

test('legacy EventID flag never authorizes an official match', () => {
  const s=scorePair(ev('USGS','u'), ev('ci','c',{magType:'mww'}));
  const v=verdictForPair(s,{multiplicity:5, eventIdMatch:true});
  assert.equal(v,'ambiguous');
  assert.equal(confirmationStatus(s).confirmed,false);
});

test('Ridgecrest dense sequence: 5 candidates become 0 likely-match, 5 ambiguous without EventID', async () => {
  const ridge=JSON.parse(readFileSync(new URL('./ridgecrest-r1.json', import.meta.url)));
  const {distance}=await import('../public/domain.mjs');
  const mapOrigin=([updated,time,mag,magType,lon,lat,depth,status],ident)=>({source:ident[1], originalId:ident[2], id:`${ident[1]}:${ident[2]}`, updated, time:Date.parse(time), mag, magType, lon, lat, depth, status});
  const us=mapOrigin(ridge.usOrigin, ridge.usOriginIdentity);
  const ci=ridge.sequence.map(([originalId,time,mag,magType,lon,lat,depth])=>({source:'ci', id:`ci:${originalId}`, originalId, time, mag, magType, lon, lat, depth}));
  const key=(a,b)=>[a,b].sort().join('|');
  const scored=candidatePairs([us],ci).pairs.map(p=>({key:key(p.a.id,p.b.id), left:p.a.id, right:p.b.id, ...scorePair(p.a,p.b)}));
  assert.equal(scored.length,5);
  const assessed=assessCandidates(scored, new Set());
  assert.deepEqual(assessed.tally, {total:5, 'official-match':0, 'likely-match':0, ambiguous:5, 'no-match':0, 'insufficient-data':0});
  const truth=key(us.id, ci[0].id);
  const withTruth=assessCandidates(scored, new Set([truth]));
  assert.equal(withTruth.tally['official-match'],0);
  assert.equal(withTruth.tally.ambiguous,5);
  assert.ok(withTruth.rows.every(r=>confirmationStatus(r).confirmed===false));
});

test('revisionTimeline preserves acquisition stamps and never invents versions', async () => {
  const ridge=JSON.parse(readFileSync(new URL('./ridgecrest-r1.json', import.meta.url)));
  const mapOrigin=([updated,time,mag,magType,lon,lat,depth,status],ident)=>({source:ident[1], originalId:ident[2], id:`${ident[1]}:${ident[2]}`, updated, time:Date.parse(time), mag, magType, lon, lat, depth, status, acquired:updated-1000});
  const series=ridge.ciOrigins.map(x=>mapOrigin(x, ridge.ciOriginIdentity));
  const steps=revisionTimeline(series);
  assert.equal(steps.length,9);
  assert.equal(steps.filter(s=>s.changed.length===1 && s.changed[0].field==='updated').length,2);
  for(const s of steps){
    assert.ok(Number.isFinite(s.prevAcquired));
    assert.ok(Number.isFinite(s.nextAcquired));
  }
  assert.deepEqual(revisionTimeline([series[0]]),[]);
  assert.throws(()=>revisionTimeline([series[0], {...series[0], source:'us'}]),/same source/);
});
