import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {orderEvents,restoreUSGS,registerClock,STALE} from '../public/domain.mjs';
import {parseINGV,restoreINGV} from '../public/ingv.mjs';
import {NOW,feature,raw} from './fixtures.mjs';

const header='#EventID|Time|Latitude|Longitude|Depth/Km|Author|MagType|Magnitude|EventLocationName|EventType';
const input=`${header}\n23|2025-01-01T11:55:00Z|42|12|0|SURVEY-INGV|ML|2.5|Fixture|earthquake`;
const snapshot=()=>parseINGV(input,NOW);
test('INGV restore round-trips legitimate copies and empty results',()=>{
  assert.deepEqual(restoreINGV(snapshot()),snapshot());
  const empty=parseINGV(header,NOW);assert.deepEqual(restoreINGV(empty),empty);
});
test('INGV restore rejects impossible snapshots and invalid records as a batch',()=>{
  const s=snapshot(), e=s.events[0];
  for(const patch of [{queryEnd:NOW+1},{acquired:Infinity},{generated:NOW},{invalid:-1},{truncated:'true'},{events:[e,e]},{events:[null]},{events:[{...e,time:8.64e15}]},{events:[{...e,lon:181}]},{events:[{...e,mag:'2.5'}]},{events:[{...e,source:'USGS'}]},{events:[{...e,originalId:23}]},{events:[{...e,status:'reviewed'}]}]){
    assert.equal(restoreINGV({...s,...patch}),null,JSON.stringify(patch));
  }
});
test('INGV restore derives official event destinations from the catalogue identifier',()=>{
  const s=snapshot();s.events[0].url='https://example.com/';s.events[0].extra='discarded';
  assert.deepEqual(restoreINGV(s),snapshot());
});
test('USGS restore rejects invalid acquisition and unusable snapshots, but accepts real empty envelopes',()=>{
  assert.equal(restoreUSGS({time:0,raw:raw([])}),null);
  assert.equal(restoreUSGS({time:NOW,raw:raw([null])}),null);
  assert.deepEqual(restoreUSGS({time:NOW,raw:raw([])}).events,[]);
  assert.equal(restoreUSGS({time:NOW,raw:raw([feature()])}).events[0].acquired,NOW);
});
test('register ordering is non-mutating and places missing magnitude last',()=>{
  const event=(id,time,mag)=>({id,time,mag});
  const events=[event('b',3,null),event('c',1,0),event('a',2,0),event('d',4,-1),event('e',2,0)];
  assert.deepEqual(orderEvents(events,'magnitude').map(e=>e.id),['a','e','c','d','b']);
  assert.deepEqual(orderEvents(events,'recent').map(e=>e.id),['d','b','a','e','c']);
  assert.deepEqual(events.map(e=>e.id),['b','c','a','d','e']);
});

const code=readFileSync(new URL('../public/sw.js',import.meta.url),'utf8');
function worker(){
  const handlers={}, stores=new Map(), network=[], deletes=[], install=[];
  const root='https://example.org/lab/earthguard/';
  const prefix=`earthguard-shell-v:${encodeURIComponent(new URL(root).pathname)}:`;
  runInNewContext(code,{URL,Request,Response,
    self:{registration:{scope:root},addEventListener:(key,fn)=>handlers[key]=fn},
    caches:{open:async key=>{if(!stores.has(key))stores.set(key,new Map());const cache=stores.get(key);return {
      addAll:async requests=>{for(const req of requests){install.push(req);cache.set(req.url,`cached:${req.url}`);}},match:async key=>cache.get(key)};},
      keys:async()=>[...stores.keys()],delete:async key=>{deletes.push(key);return stores.delete(key);}},
    fetch:async request=>{network.push(request.url);return 'network';}});
  const emit=(key,request)=>{let result;handlers[key]({request,waitUntil:x=>result=x,respondWith:x=>result=x});return result;};
  return {emit,root,prefix,stores,network,deletes,install};
}
test('worker serves navigation and modules from the same cached release',async()=>{
  const w=worker();await w.emit('install');
  assert.ok(w.install.every(req=>req.cache==='reload'&&req.url.startsWith(w.root)));
  for(const url of [w.root,w.root+'index.html?ref=test'])assert.equal(await w.emit('fetch',{url,method:'GET',mode:'navigate'}),`cached:${w.root}index.html`);
  assert.equal(await w.emit('fetch',{url:w.root+'app.mjs',method:'GET',mode:'cors'}),`cached:${w.root}app.mjs`);
  assert.deepEqual(w.network,[]);
});
test('worker leaves provider traffic, unrelated documents and non-GET requests alone',async()=>{
  const w=worker();await w.emit('install');
  for(const [url,method,mode] of [['https://earthquake.usgs.gov/feed','GET','cors'],[w.root+'other','GET','navigate'],[w.root+'app.mjs?custom=1','GET','cors'],[w.root,'POST','navigate']])
    assert.equal(w.emit('fetch',{url,method,mode}),undefined);
});
test('worker deletes only superseded caches for its own deployment path',async()=>{
  const w=worker();await w.emit('install');
  w.stores.set(`${w.prefix}4`,new Map());w.stores.set('earthguard-shell-v:%2Fother%2F:4',new Map());w.stores.set('other-app',new Map());
  await w.emit('activate');assert.deepEqual(w.deletes,[`${w.prefix}4`]);assert.equal(w.stores.size,3);
});

test('a held window ends at INGV query time or USGS generation, not acquisition',()=>{
  const ingv={generated:null,queryEnd:NOW-3000,acquired:NOW-1000};
  assert.deepEqual(registerClock(ingv,'loading',NOW),{at:NOW-3000,held:true});
  assert.deepEqual(registerClock(ingv,'error',NOW),{at:NOW-3000,held:true});
  assert.deepEqual(registerClock(ingv,'ready',NOW),{at:NOW,held:false});
  assert.deepEqual(registerClock(ingv,'ready',NOW+STALE),{at:NOW-3000,held:true});
  assert.deepEqual(registerClock({generated:NOW-4000,acquired:NOW},'error',NOW),{at:NOW-4000,held:true});
});
