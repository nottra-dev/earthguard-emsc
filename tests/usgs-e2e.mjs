// Exercise the real app at loopback in Chromium, without importing its business logic.
// Synthetic records are supplied only by DevTools for deterministic tests.
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,extname} from 'node:path';
import {existsSync} from 'node:fs';
import {createServer as httpServer} from 'node:http';
import {createServer} from 'node:net';
import {raw,feature} from './fixtures.mjs';
const liveOnly=process.argv.includes('--live-only');
const feed='https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_week.geojson';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,name){for(let i=0;i<180;i++){if(await fn())return;await wait(75);}throw Error(`Timed out: ${name}`);}
async function port(){const s=createServer();await new Promise(r=>s.listen(0,'127.0.0.1',r));const p=s.address().port;await new Promise(r=>s.close(r));return p;}
// Serve production assets and a test-only, scriptless storage bootstrap.
const publicDir=new URL('../public/',import.meta.url);
const mime={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.txt':'text/plain; charset=utf-8'};
const server=httpServer(async(req,res)=>{
 if(req.url==='/__test_bootstrap'){res.writeHead(200,{'Content-Type':mime['.html'],'Cache-Control':'no-store'}).end('<!doctype html><title>EARTHGUARD test bootstrap</title><main id=bootstrap></main>');return;}
 const name=(req.url??'').split('?')[0]==='/'?'index.html':(req.url??'').split('?')[0].slice(1);
 if(!/^[a-zA-Z0-9][a-zA-Z0-9.-]*$/.test(name)||!mime[extname(name)]){res.writeHead(404).end();return;}
 try{const body=await readFile(new URL(name,publicDir));res.writeHead(200,{'Content-Type':mime[extname(name)]});res.end(body);}catch{res.writeHead(404).end();}
});
function browserExecutable(){
 if(process.env.CHROMIUM)return process.env.CHROMIUM;
 const paths=process.platform==='win32'?[process.env.ProgramFiles,process.env['ProgramFiles(x86)'],process.env.LOCALAPPDATA].filter(Boolean).flatMap(dir=>['Google/Chrome/Application/chrome.exe','Chromium/Application/chrome.exe','Microsoft/Edge/Application/msedge.exe'].map(name=>join(dir,name))):process.platform==='darwin'?['/Applications/Chromium.app/Contents/MacOS/Chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']:['/usr/bin/chromium','/usr/bin/chromium-browser','/usr/bin/google-chrome'];
 return paths.find(p=>existsSync(p))??'chromium';
}
const debugPort=await port(),dir=await mkdtemp(join(tmpdir(),'earthguard-usgs-'));
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
const root=`http://127.0.0.1:${server.address().port}/`,debug=`http://127.0.0.1:${debugPort}`;
const executable=browserExecutable();
const chrome=spawn(executable,['--headless',...(process.getuid?.()===0?['--no-sandbox']:[]),'--disable-dev-shm-usage','--disable-gpu',...(liveOnly?[]:['--no-proxy-server']),`--user-data-dir=${dir}`,`--remote-debugging-port=${debugPort}`,'about:blank'],{stdio:'ignore'});
let startupError;
chrome.on('error',e=>{startupError=new Error(`Cannot start Chromium (${e.code??e.message}). Set CHROMIUM to the browser executable path.`);});
chrome.on('exit',(code,signal)=>{startupError??=new Error(`Chromium exited (${code??signal}); check the browser installation`);});
let ws,passed=0,failed=0,skipped=0;
const check=async(name,fn)=>{try{await fn();passed++;console.log(`PASS ${name}`);}catch(e){failed++;console.log(`FAIL ${name}: ${e.message.replace(/\n/g,' ')}`);}};
const skip=(name,reason)=>{skipped++;console.log(`NOT RUN ${name}: ${reason}`);};
try{
 let target;await until(async()=>{if(startupError)throw startupError;try {target=(await(await fetch(debug+'/json/list')).json()).find(x=>x.type==='page');return !!target;}catch{return false;}},'Chromium target');
 ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 const pending=new Map(),calls=[],browserErrors=[],interceptionErrors=[];let seq=0,scenario;
 const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
 ws.onmessage=({data})=>{const m=JSON.parse(data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);if(m.error)p?.reject(new Error(m.error.message));else p?.resolve(m.result);return;}
  if(m.method==='Runtime.exceptionThrown')browserErrors.push(m.params.exceptionDetails.text);
  if(m.method==='Network.requestWillBeSent' && m.params.request.url===feed)calls.push({id:m.params.requestId,url:m.params.request.url});
  if(['Network.responseReceived','Network.loadingFailed'].includes(m.method)){const c=calls.findLast(x=>x.id===m.params.requestId);if(c){if(m.method==='Network.responseReceived'){const r=m.params.response;Object.assign(c,{http:r.status,responseUrl:r.url,fromDiskCache:r.fromDiskCache,fromServiceWorker:r.fromServiceWorker});}else c.error=m.params.errorText;}}
  if(m.method==='Fetch.requestPaused'){
   const {requestId}=m.params;
   const action=scenario.networkError ? send('Fetch.failRequest',{requestId,errorReason:'InternetDisconnected'}) : send('Fetch.fulfillRequest',{requestId,responseCode:scenario.status??200,responseHeaders:[{name:'Content-Type',value:'application/json'},{name:'Access-Control-Allow-Origin',value:'*'}],body:Buffer.from(scenario.body??JSON.stringify(scenario.payload)).toString('base64')});
   action.catch(e=>interceptionErrors.push(e.message));
  }
 };
 const js=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
 const read=(sel)=>js(`document.querySelector(${JSON.stringify(sel)})?.textContent`);
 const state=()=>js(`document.querySelector('#status')?.dataset.state`);
 const names=()=>js(`[...document.querySelectorAll('#list strong')].map(x=>x.textContent)`);
 const select=(id,v)=>js(`(()=>{const e=document.getElementById(${JSON.stringify(id)});e.value=${JSON.stringify(String(v))};e.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 const clickEvent=name=>js(`([...document.querySelectorAll('#list button')].find(b=>b.querySelector('strong').textContent===${JSON.stringify(name)})).click()`);
 const facts=()=>js(`Object.fromEntries([...document.querySelectorAll('#facts dt')].map(dt=>[dt.textContent,dt.nextElementSibling.textContent]))`);
 const net=offline=>send('Network.emulateNetworkConditions',{offline,latency:0,downloadThroughput:offline?0:-1,uploadThroughput:offline?0:-1});
 const generated=Date.now();const minute=60000,hour=60*minute;
 const good=(s=generated)=>raw([
  feature('near',{place:'Near',mag:4.75,time:s-minute,updated:s-2000},[45.5,0,12.3]),
  feature('far',{place:'Far',mag:4.5,time:s-2*minute,updated:s-1000},[46,0,6]),
  feature('unknown',{place:'Unknown magnitude',mag:null,time:s-3*minute},[44.8,0,8]),
  feature('older',{place:'Two hours old',mag:5.8,time:s-2*hour},[115,-30,11]),
  feature('oldest',{place:'26 hours old',mag:6.1,time:s-26*hour},[-125,39,7]),
  feature('bad',{place:'Invalid coordinates',time:s-minute},[190,8,5]),
  feature('blast',{place:'Quarry blast',type:'quarry blast',time:s-minute})
 ],s);
 const expected=['Near','Far','Unknown magnitude','Two hours old'];
 const open=async(config,{seed=null,offline=false,end}={})=>{
  // Seed same-origin storage without starting (and then aborting) a feed fetch.
  scenario=config;await net(false);
  await send('Page.navigate',{url:new URL('__test_bootstrap',root).href});
  await until(async()=>{try{return await js('document.readyState==="complete" && !!document.getElementById("bootstrap")');}catch{return false;}},'storage bootstrap loaded');
  await js(`localStorage.clear();localStorage.setItem('earthguard.1.lang','en');localStorage.setItem('earthguard.1.onboarded','1');${seed?`localStorage.setItem('earthguard.1.snapshot',${JSON.stringify(JSON.stringify({raw:seed,time:seed.metadata.generated+1000}))});`:''}`);
  if(offline)await net(true);
  await send('Page.navigate',{url:root});await until(async()=>{try{return await js(`document.readyState==='complete' && ['fresh','stale','cached','unavailable'].includes(document.querySelector('#status')?.dataset.state)`);}catch{return false;}},`settled (${end})`);
  if(end)assert.equal(await state(),end);
 };
 // Assert catalogue identity and a real acquisition timestamp, without relying on translated labels.
 const checkCatalogue=async(start,expectedRaw,lang)=>{
  assert.ok(['fresh','stale'].includes(await state()),'App did not accept a new catalogue');
  await select('language',lang);
  assert.equal(await js('document.documentElement.lang'),lang);
  await select('hours',168);
  const snapshot=await js(`JSON.parse(localStorage.getItem('earthguard.1.snapshot'))`);
  assert.ok(snapshot,'No acquired catalogue was saved');
  assert.deepEqual(snapshot.raw,expectedRaw,'Stored catalogue differs from the received response');
  assert.ok(Number.isSafeInteger(snapshot.time)&&snapshot.time>=start&&snapshot.time<=Date.now(),'Invalid acquisition timestamp for this run');
  const listSource=await read('#list button small');
  assert.match(listSource??'',/ · USGS$/,'No visible USGS catalogue record');
  await js(`document.querySelector('#list button').click()`);
  const values=await js(`[...document.querySelectorAll('#facts dd')].map(e=>e.textContent)`);
  const id=values.find(v=>v.startsWith('USGS · '))?.slice('USGS · '.length);
  const match=expectedRaw.features.find(f=>f.id===id&&f.properties?.type==='earthquake');
  assert.ok(match,'Visible event ID is absent from the received USGS earthquake records');
  const url=new URL(await js(`document.querySelector('#facts a')?.href`));
  assert.equal(url.origin,'https://earthquake.usgs.gov');
  assert.ok(url.pathname.startsWith('/earthquakes/eventpage/'),'Missing USGS original event link');
  const expectedTime=await js(`new Intl.DateTimeFormat(${JSON.stringify(lang)},{dateStyle:'medium',timeStyle:'medium'}).format(${snapshot.time})`);
  const sourceTimes=(await read('#source-times')).split(' · ').map(field=>field.slice(field.indexOf(': ')+2));
  assert.equal(sourceTimes[1],expectedTime,'Acquisition timestamp missing or incorrect in the source panel');
  assert.equal(values[3],expectedTime,'Acquisition timestamp missing or incorrect in the event detail');
  return {lang,acquired:new Date(snapshot.time).toISOString(),id};
 };
 for(const cmd of ['Runtime.enable','Page.enable','Network.enable'])await send(cmd);
 await send('Emulation.setTimezoneOverride',{timezoneId:'UTC'});
 if(!liveOnly){
 await send('Fetch.enable',{patterns:[{urlPattern:feed}]});
 await check('UI-01 configured feed requested, parsed and rendered',async()=>{const start=calls.length;await open({payload:good()},{end:'fresh'});assert.deepEqual(calls.slice(start).map(x=>[x.url,x.http]),[[feed,200]]);assert.deepEqual(await names(),expected);assert.match(await read('#count'),/: 4$/);assert.ok(await js(`document.querySelectorAll('.mark').length>0`));});
 await check('UI-02 magnitude, coordinate order/sign, depth and UTC event/revision timestamps',async()=>{
  await select('language','en');await clickEvent('Near');
  const f=await facts(),dt=n=>new Intl.DateTimeFormat('en',{dateStyle:'medium',timeStyle:'medium',timeZone:'UTC'}).format(n);
  assert.equal(f.Magnitude,'4.75 (mw)');assert.equal(f['Epicentre'],'0° / 45.5°');assert.equal(f.Depth,'12.3 km');assert.equal(f['Event time'],dt(generated-minute));assert.equal(f['Latest update'],dt(generated-2000));assert.equal(f.Source,'USGS · near');
  // Same values and labels once the dictionary switches to Italian.
  const dtIt=n=>new Intl.DateTimeFormat('it',{dateStyle:'medium',timeStyle:'medium',timeZone:'UTC'}).format(n);
  await select('language','it');const itF=await facts();
  assert.equal(itF.Magnitudo,'4,75 (mw)');assert.equal(itF.Epicentro,'0° / 45,5°');assert.equal(itF.Profondità,'12,3 km');assert.equal(itF.Fonte,'USGS · near');
  assert.equal(itF['Ora dell’evento'],dtIt(generated-minute));assert.equal(itF['Ultimo aggiornamento'],dtIt(generated-2000));
  await select('language','en');assert.equal((await facts()).Source,'USGS · near');
  // A nearby event can be clustered; verify the public map position with a singular, signed-coordinate event instead.
  await clickEvent('Two hours old');assert.equal((await facts())['Epicentre'],'-30° / 115°');
  assert.match(await js(`Array.from(document.querySelectorAll('.mark')).find(e=>e.getAttribute('aria-label')?.includes('Two hours old'))?.getAttribute('transform')`),/^translate\(295 120\)/);
  assert.equal(await js(`document.querySelector('#facts a').href`),'https://earthquake.usgs.gov/earthquakes/eventpage/older');
  assert.equal(await read('#list li:nth-child(3) .magnitude'),'not reported');
 });
 await check('UI-03 time and magnitude filters change exact results and map',async()=>{
  await select('hours',1);assert.deepEqual(await names(),expected.slice(0,3));
  await select('minimum',4.5);assert.deepEqual(await names(),['Near','Far']);
  await select('minimum',6);assert.deepEqual(await names(),[]);assert.match(await read('#count'),/: 0$/);await until(()=>js(`document.querySelectorAll('.mark').length===0`),'map redraw after minimum filter');assert.equal(await js(`document.querySelectorAll('.mark').length`),0);
  await select('hours',168);assert.deepEqual(await names(),['26 hours old']);
  await select('minimum','');assert.deepEqual(await names(),[...expected,'26 hours old']);
 });
 await check('UI-04 local epicentral distance and radius behavior around nonzero distances',async()=>{
  const radius=async km=>js(`document.getElementById('latitude').value=0;document.getElementById('longitude').value=45;document.getElementById('radius').value=${km};document.getElementById('local-form').requestSubmit();`);
  await select('hours',24);
  // 0.2°, 0.5° and 1° along the equator: 22.2, 55.6 and 111.2 km (sphere).
  await radius(55);assert.deepEqual(await names(),['Unknown magnitude']);
  await radius(56);assert.deepEqual(await names(),['Near','Unknown magnitude']);await clickEvent('Near');assert.equal((await facts())['Epicentral distance'],'55.6 km');
  await select('language','it');assert.equal((await facts())['Distanza epicentrale'],'55,6 km');await select('language','en');
  await radius(111);assert.deepEqual(await names(),['Near','Unknown magnitude']);
  await radius(112);assert.deepEqual(await names(),['Near','Far','Unknown magnitude']);await clickEvent('Far');assert.equal((await facts())['Epicentral distance'],'111.2 km');
  await js(`document.getElementById('clear').click()`);assert.deepEqual(await names(),expected);
 });
 await check('UI-05 true offline reload shows saved copy, age and reference time, then fresh on reconnect',async()=>{
  await open({payload:good()},{end:'fresh'});assert.match(await read('#status'),/^Data received/);
  await until(()=>js(`navigator.serviceWorker.getRegistration().then(r=>!!r?.active)`),'active service worker');
  const saved=good(generated-3*hour);await open({networkError:true},{seed:saved,offline:true,end:'cached'});
  assert.equal(await js('navigator.onLine'),false);assert.ok(await js('!!navigator.serviceWorker.controller'));
  assert.match(await read('#status'),/Saved copy.*18[01] minutes ago.*Time range ends at/);
  await select('hours',1);assert.deepEqual(await names(),expected.slice(0,3));
  await open({payload:good()},{seed:saved,end:'fresh'});assert.match(await read('#status'),/^Data received/);assert.doesNotMatch(await read('#status'),/Saved copy/);
 });
 await check('UI-06 older online response is labelled delayed, not fresh or offline',async()=>{
  await open({payload:good(generated-3*hour)},{end:'stale'});assert.match(await read('#status'),/^Data is stale.*Time range ends at/);assert.doesNotMatch(await read('#status'),/Saved copy|Data received/);
  await select('language','it');assert.match(await read('#status'),/^Dati non aggiornato.*Il periodo finisce a/);assert.doesNotMatch(await read('#status'),/Copia salvata|Dati ricevuti/);await select('language','en');
 });
 await check('UI-07 HTTP 503 with no cache remains usable and is not reported as no earthquakes',async()=>{
  await open({status:503,body:'{}'},{end:'unavailable'});assert.match(await read('#status'),/Data unavailable.*No saved data/);assert.deepEqual(await names(),[]);assert.equal(await read('#empty'),'');await select('language','it');assert.match(await read('#status'),/Dati non disponibile/);
 });
 await check('UI-08 HTTP 429 preserves existing snapshot and disables immediate refresh',async()=>{
  await open({status:429,body:'{}'},{seed:good(),end:'cached'});assert.deepEqual(await names(),expected);assert.equal(await js(`document.querySelector('#refresh').disabled`),true);
 });
 await check('UI-09 malformed JSON preserves existing snapshot',async()=>{
  await open({body:'{"features":['},{seed:good(),end:'cached'});assert.deepEqual(await names(),expected);
 });
 await check('UI-10 malformed envelope without cache shows unavailable',async()=>{
  await open({payload:{type:'FeatureCollection',features:[]}},{end:'unavailable'});assert.deepEqual(await names(),[]);assert.equal(await read('#empty'),'');
 });
 await check('UI-11 valid empty catalogue is distinguished from API failure',async()=>{
  await open({payload:raw([],generated)},{end:'fresh'});assert.deepEqual(await names(),[]);assert.match(await read('#empty'),/No events match the chosen filters.*does not mean there is no risk/i);
  await select('language','it');assert.match(await read('#empty'),/Nessun evento per i filtri scelti.*Non significa assenza di rischio/i);await select('language','en');
 });
 await check('UI-12 all-invalid nonempty feed must not overwrite the previous valid snapshot',async()=>{
  const bad=raw([feature('invalid',{time:generated},[181,0,1])],generated+1000);
  await open({payload:bad},{seed:good()});
  const stored=await js(`JSON.parse(localStorage.getItem('earthguard.1.snapshot')).raw.metadata.generated`);
  assert.deepEqual({state:await state(),names:await names(),stored},{state:'cached',names:expected,stored:generated});
 });
 await check('UI-13 rejected older response must not label a retained saved snapshot as freshly received',async()=>{
  await open({payload:good(generated-minute)},{seed:good()});
  assert.equal(await state(),'cached',`state=${await state()}, label=${await read('#status')}`);
  assert.match(await read('#status'),/Saved copy/);assert.deepEqual(await names(),expected);
  assert.equal(await js(`JSON.parse(localStorage.getItem('earthguard.1.snapshot')).raw.metadata.generated`),generated);
 });
 await check('UI-15 acquisition and source identity are verifiable in Italian and English (fixture)',async()=>{
  const payload=good(),start=Date.now();
  await open({payload},{end:'fresh'});
  for(const lang of ['it','en'])await checkCatalogue(start,payload,lang);
 });
 await check('UI-16 magnitude sorting is local, stable, persistent and keyboard-safe',async()=>{
  const payload=raw([
   feature('sort-a',{mag:1,place:'Recent low',time:generated-1000}),
   feature('sort-b',{mag:6,place:'High',time:generated-2000}),
   feature('sort-c',{mag:null,place:'Unknown',time:generated-3000})],generated);
  await open({payload});assert.deepEqual(await names(),['Recent low','High','Unknown']);
  await js(`document.querySelector('#list button').focus();const order=document.querySelector('#order');order.value='magnitude';order.dispatchEvent(new Event('change'));`);
  assert.deepEqual(await names(),['High','Recent low','Unknown']);
  assert.equal(await js('document.activeElement.dataset.eventId'),'USGS:sort-a');
  await send('Page.reload');await until(async()=>{try{return (await read('#status')).startsWith('Data received');}catch{return false;}},'sorted reload');
  assert.equal(await js(`document.querySelector('#order').value`),'magnitude');assert.deepEqual(await names(),['High','Recent low','Unknown']);
 });
 await check('UI-14 no uncaught JavaScript or interception errors',async()=>{assert.deepEqual(browserErrors,[]);assert.deepEqual(interceptionErrors,[]);});
 }
 // Only the explicit live run uses the network. It starts with a clean browser profile.
 if(liveOnly){
 await send('Network.setCacheDisabled',{cacheDisabled:true});
 await send('Network.setBypassServiceWorker',{bypass:true});
 const liveStart=Date.now();
 await check('NET-01 live check harness reaches a settled app state',async()=>{await open({});});
 const last=calls.at(-1);console.log(`LIVE transport ${JSON.stringify(last&&{http:last.http,error:last.error})}; app=${await state()}`);
 if(last?.http===200 && !last.error){
  await check('LIVE-01 real USGS feed reaches local UI and shows catalogue records',async()=>{
   assert.equal(last.responseUrl,feed,'The official feed URL did not supply the response');
   assert.ok(!last.fromServiceWorker&&!last.fromDiskCache,'The response was not acquired directly');
   const {body,base64Encoded}=await send('Network.getResponseBody',{requestId:last.id});
   const payload=JSON.parse(base64Encoded?Buffer.from(body,'base64').toString('utf8'):body);
   assert.equal(payload.type,'FeatureCollection');
   assert.ok(Array.isArray(payload.features)&&payload.features.some(f=>f.properties?.type==='earthquake'),'USGS response contains no earthquake records');
   for(const lang of ['it','en'])console.log(`LIVE catalogue ${JSON.stringify(await checkCatalogue(liveStart,payload,lang))}`);
  });
 }else skip('LIVE-01 real USGS response rendered by local UI',`no readable HTTP 200 from local Chromium (${last?.error??last?.http??'unknown'}); external origin check is separate`);
 if(skipped)process.exitCode=2;
 }
}catch(e){
 failed++; console.error(`FAIL harness: ${e.message}`);
 if(liveOnly&&!skipped)skip('LIVE-01 real USGS response rendered by local UI','harness did not complete');
}finally{
 ws?.close();chrome.kill();server.closeAllConnections();server.close();await wait(350);await rm(dir,{recursive:true,force:true}).catch(()=>{});
 console.log(`TOTAL passed=${passed} failed=${failed} not-run=${skipped}`);if(failed)process.exitCode=1;
}
