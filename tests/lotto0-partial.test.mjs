import test from 'node:test';
import assert from 'node:assert/strict';
import {assessSearch, assessCandidates, verdictForPair, scorePair} from '../public/match.mjs';
import {eventIdBinding} from '../public/eventid.mjs';

// Synthetic adapter observations and profiles only. No provider policy implied.
const now = Date.UTC(2026,0,1);
const a = {source:'USGS', originalId:'usa', time:now-600000, acquired:now-50, lat:42, lon:12};
const b = {...a, source:'INGV', originalId:'42'};
const scored = scorePair(a,b);
const profile = {version:'fixture-cov', endpoint:'https://fixture.invalid/query', anchorMaxAgeMs:1000,
  maxAgeMs:1000, belowLimitExhaustive:true, emptyStatuses:[204]};
const snapshot = {profileVersion:profile.version, endpoint:profile.endpoint, source:'INGV', delivery:'network',
  acquiredAt:now-100, httpStatus:200, events:[], received:0, requestLimit:200, truncated:false, schemaValid:true,
  invalid:0, duplicates:0, skipped:0, filtersNonExcluding:true, publicationWindowVerified:true,
  start:a.time-120000, end:a.time+120000, bounds:{south:40,north:44,west:10,east:14}};
const query = (patch={}, p=profile, anchor=a) => assessSearch(anchor,'INGV',{...snapshot,...patch},{profile:p,now});
const eidProfile = {version:'fixture-eid', idField:'id', maxAgeMs:1000, timeoutMs:5000, misfitMin:0, misfitMax:1};
const action = {id:'action1', active:true, startedAt:now-2000};
const url = 'https://www.seismicportal.eu/eventid/api/convert?source_id=usa&source_catalog=USGS&out_catalog=INGV&format=json';
const row = {catalog:'INGV', id:'42', misfit:0.1};
const proof = {actionId:action.id, binding:eventIdBinding(a,b), delivery:'network', httpStatus:200,
  invalidated:false, decoderVersion:eidProfile.version, acquiredAt:now-999, requestUrl:url, responseUrl:url, payload:[row]};
const ctx = {profile:eidProfile, action, now, evidence:proof};
const pair = (patch={}, opts={}) => verdictForPair(scored,{a,b,eventID:{...ctx,evidence:{...proof,...patch},...opts}});

test('R7: verified 200 and documented 204 can justify a directional no-match', () => {
  for (const httpStatus of [200,204]) assert.equal(query({httpStatus}).verdict,'no-match');
  assert.equal(query().reason,'verified-search-empty');
  assert.equal(query().producedAt,now);
  assert.equal(verdictForPair({tier:'unlikely'}),'ambiguous');
});
test('R3: no absence on unknown coverage, timeout, schema failure, cache or exhausted cap without proof', () => {
  for (const patch of [ {httpStatus:204,events:[b],received:1}, {httpStatus:404}, {httpStatus:503}, {httpStatus:0},
    {delivery:'cache'}, {acquiredAt:now-1000}, {schemaValid:false}, {truncated:true}, {invalid:1}, {skipped:1},
    {duplicates:1}, {filtersNonExcluding:false}, {publicationWindowVerified:false}, {start:a.time-119999},
    {bounds:{south:42,north:44,west:10,east:14}}, {received:1}, {requestLimit:1,events:[b],received:1} ]) {
    assert.equal(query(patch).verdict,'insufficient-data',JSON.stringify(patch));
  }
  assert.equal(query({httpStatus:204},{...profile,emptyStatuses:[]}).verdict,'insufficient-data');
  assert.equal(query({}, {...profile,belowLimitExhaustive:false}).verdict,'insufficient-data');
  assert.equal(query({},profile,{...a,acquired:null}).verdict,'insufficient-data');
  assert.equal(query({},profile,{...a,lon:179.99}).verdict,'insufficient-data');
  assert.equal(query({start:undefined}).verdict,'insufficient-data');
});
test('R7: candidates are generated from snapshot, regardless of order or magnitude type', () => {
  const differentType = {...b, mag:6, magType:'mb'};
  const distant = {...b, originalId:'43', lat:43.99};
  for (const events of [[differentType,distant],[distant,differentType]]) {
    assert.equal(query({events,received:2}).verdict,'ambiguous');
  }
  assert.equal(query({events:[distant],received:1}).verdict,'no-match');
});
test('R3: EMSC cap never authorizes 201 records or an unproven full batch', () => {
  const base={...snapshot,source:'EMSC',minMagnitude:4};
  assert.equal(assessSearch(a,'EMSC',{...base,requestLimit:201},{profile,now}).verdict,'insufficient-data');
  const events=Array.from({length:200},(_, i)=>({...b,source:'EMSC',originalId:`e${i}`}));
  assert.equal(assessSearch(a,'EMSC',{...base,events,received:200},{profile,now}).reason,'exhaustion-unproven');
});
test('R2: matching direct network response is accepted inside the active action only', () => {
  assert.equal(pair(),'official-match');
  assert.equal(pair({payload:[row,row]}),'official-match');
  const r = {key:'usa|42', a, b, left:'USGS:usa', right:'INGV:42',...scored};
  assert.equal(assessCandidates([r],new Map([[r.key,ctx]])).tally['official-match'],1);
  assert.equal(assessCandidates([r],new Set([r.key])).tally['official-match'],0);
});
test('R2: expiry, stale actions, incorrect IDs and missing contract cannot promote', () => {
  for (const patch of [{actionId:'older'}, {acquiredAt:now-1000},{acquiredAt:now+1}, {acquiredAt:action.startedAt-1},
    {delivery:'cache'}, {invalidated:true}, {decoderVersion:'old'}, {httpStatus:204}, {binding:null},
    {responseUrl:'https://fixture.invalid'}, {payload:[{...row,misfit:null}]}, {payload:[{...row,misfit:2}]},
    {payload:[{...row,catalog:'USGS'}]}, {payload:[{catalog:'INGV',eventid:'42',misfit:0.1}]}, {payload:[]}]) {
    assert.notEqual(pair(patch),'official-match',JSON.stringify(patch));
  }
  assert.notEqual(pair({}, {profile:undefined}),'official-match');
  assert.notEqual(pair({}, {action:{...action,active:false}}),'official-match');
  assert.notEqual(verdictForPair(scored,{a,b:{...b,updated:now},eventID:ctx}),'official-match');
});
test('R2 conflict blocks promotion in either order; direct evidence blocks R7 absence', () => {
  const other={...row,id:'43'};
  for (const payload of [[row,other],[other,row],[other],[row,{...row,misfit:0.2}]]) {
    assert.equal(pair({payload}),'ambiguous');
  }
  assert.equal(assessSearch(a,'INGV',snapshot,{profile,now,counterpart:b,eventID:ctx}).reason,'eventid-contradicts-absence');
});
