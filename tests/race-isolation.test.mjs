import test from 'node:test';
import assert from 'node:assert/strict';

// Pure-logic mirror of public/app.mjs loadCatalog ownership rules (no DOM, no network).
// Proves the fixed pattern isolates cache, busy, error, timestamp and retry per catalog.
function newStore(){return{snapshot:null,state:'loading',busy:false,nextRequest:0,failures:0,seq:0,lastError:null};}
function createHarness(fetchers){
  const stores={USGS:newStore(),INGV:newStore(),EMSC:newStore()};
  const persisted={};
  const windowEnd=x=>x.generated??x.queryEnd;
  async function loadCatalog(target){
    const store=stores[target];
    if(store.busy||Date.now()<store.nextRequest)return{deduped:true,catalog:target};
    const mySeq=++store.seq;
    store.busy=true;store.lastError=null;
    try{
      const got=await fetchers[target]();
      if(store.seq!==mySeq)return{stale:true,catalog:target};
      if(store.snapshot&&windowEnd(got.parsed)<windowEnd(store.snapshot))throw new Error('Feed is older than saved data');
      store.snapshot=got.parsed;
      persisted[target]=JSON.stringify(got.parsed);
      store.failures=0;store.nextRequest=Date.now()+60000;store.state='ready';
      return{ok:true,catalog:target};
    }catch(e){
      if(store.seq!==mySeq)return{stale:true,catalog:target};
      store.failures++;
      store.lastError=e?.message??String(e);
      store.nextRequest=Math.max(store.nextRequest,Date.now()+(e?.wait??60000));
      store.state='error';
      return{error:true,catalog:target,message:store.lastError};
    }finally{
      if(store.seq===mySeq)store.busy=false;
    }
  }
  return{stores,persisted,loadCatalog};
}
const defer=()=>{let res,rej;const p=new Promise((a,b)=>{res=a;rej=b;});return{promise:p,resolve:res,reject:rej};};
const snap=(source,id)=>({source,generated:Date.now(),acquired:Date.now(),queryEnd:Date.now(),events:[{id}]});

test('late USGS success does not contaminate INGV cache, busy flags stay independent', async () => {
  const u=defer(), g=defer();
  const h=createHarness({USGS:()=>u.promise, INGV:()=>g.promise, EMSC:async()=>({parsed:snap('EMSC','e')})});
  const pu=h.loadCatalog('USGS');
  const pg=h.loadCatalog('INGV');
  g.resolve({parsed:snap('INGV','INGV:1')});
  await pg;
  assert.equal(h.stores.INGV.snapshot.events[0].id,'INGV:1');
  u.resolve({parsed:snap('USGS','USGS:1')});
  await pu;
  assert.equal(h.stores.USGS.snapshot.events[0].id,'USGS:1');
  assert.equal(h.stores.INGV.snapshot.events[0].id,'INGV:1');
  assert.equal(JSON.parse(h.persisted.INGV).events[0].id,'INGV:1');
  assert.equal(JSON.parse(h.persisted.USGS).events[0].id,'USGS:1');
  assert.equal(h.stores.USGS.busy,false);
  assert.equal(h.stores.INGV.busy,false);
});

test('USGS 503 while INGV pending leaves INGV loading and records error only on USGS', async () => {
  const u=defer(), g=defer();
  const h=createHarness({USGS:()=>u.promise, INGV:()=>g.promise, EMSC:async()=>({parsed:snap('EMSC','e')})});
  const pu=h.loadCatalog('USGS');
  const pg=h.loadCatalog('INGV');
  const e=new Error('Dati non disponibili');e.status=503;e.wait=120000;
  u.reject(e);
  const ru=await pu;
  assert.equal(ru.error,true);
  assert.equal(h.stores.USGS.state,'error');
  assert.match(h.stores.USGS.lastError,/Dati non disponibili/);
  assert.equal(h.stores.INGV.state,'loading');
  assert.equal(h.stores.INGV.busy,true);
  g.resolve({parsed:snap('INGV','INGV:1')});
  await pg;
  assert.equal(h.stores.INGV.state,'ready');
  assert.equal(h.stores.USGS.state,'error');
});

test('concurrent USGS+INGV+EMSC refreshes keep independent snapshots and retries', async () => {
  const h=createHarness({
    USGS:async()=>({parsed:snap('USGS','u')}),
    INGV:async()=>({parsed:snap('INGV','g')}),
    EMSC:async()=>({parsed:snap('EMSC','e')}),
  });
  const [a,b,c]=await Promise.all([h.loadCatalog('USGS'),h.loadCatalog('INGV'),h.loadCatalog('EMSC')]);
  assert.equal(a.ok,true);assert.equal(b.ok,true);assert.equal(c.ok,true);
  assert.equal(h.stores.USGS.snapshot.source,'USGS');
  assert.equal(h.stores.INGV.snapshot.source,'INGV');
  assert.equal(h.stores.EMSC.snapshot.source,'EMSC');
});

test('timeout on one catalog does not block others; rapid same-catalog retry dedupes while busy', async () => {
  const u=defer();
  let ingvCalls=0;
  const h=createHarness({
    USGS:()=>u.promise,
    INGV:async()=>{ingvCalls++;return{parsed:snap('INGV','g')};},
    EMSC:async()=>({parsed:snap('EMSC','e')}),
  });
  const p1=h.loadCatalog('USGS');
  const dup=await h.loadCatalog('USGS');
  assert.equal(dup.deduped,true);
  const terr=new Error('timeout');terr.name='TimeoutError';
  u.reject(terr);
  await p1;
  assert.equal(h.stores.USGS.state,'error');
  const ok=await h.loadCatalog('EMSC');
  assert.equal(ok.ok,true);
  assert.equal(ingvCalls,0);
});

test('older window never overwrites newer snapshot', async () => {
  const now=Date.now();
  const h=createHarness({
    USGS:async()=>({parsed:{source:'USGS',generated:now-60000,acquired:now-60000,queryEnd:now-60000,events:[{id:'old'}]}}),
    INGV:async()=>({parsed:snap('INGV','g')}),
    EMSC:async()=>({parsed:snap('EMSC','e')}),
  });
  h.stores.USGS.snapshot={source:'USGS',generated:now,acquired:now,queryEnd:now,events:[{id:'new'}]};
  const r=await h.loadCatalog('USGS');
  assert.equal(r.error,true);
  assert.equal(h.stores.USGS.snapshot.events[0].id,'new');
});
