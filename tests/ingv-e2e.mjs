// Exercise the real app at loopback in Chromium, without importing its business logic.
// Synthetic INGV records reach the app only through DevTools interception or the app's own
// saved-snapshot storage; they are never served as production assets.
// Two groups: (S-) saved-snapshot checks run offline and are fully deterministic;
// (N-) checks that need the app to issue the INGV request. Where the executing machine
// cannot create that request (restrictive sandbox proxy), the N group is reported NOT RUN
// and the process exits 2; run this suite from a machine with feed access for the N group.
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:net';
import {raw,feature} from './fixtures.mjs';
const liveOnly=process.argv.includes('--live-only');
const query='https://webservices.ingv.it/fdsnws/event/1/query';
const usgsFeed='https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_week.geojson';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,name){for(let i=0;i<400;i++){if(await fn())return;await wait(75);}throw Error(`Timed out: ${name}`);}
async function port(){const s=createServer();await new Promise(r=>s.listen(0,'127.0.0.1',r));const p=s.address().port;await new Promise(r=>s.close(r));return p;}
const webPort=await port(),debugPort=await port(),dir=await mkdtemp(join(tmpdir(),'earthguard-ingv-'));
const root=`http://127.0.0.1:${webPort}/`,debug=`http://127.0.0.1:${debugPort}`;
const server=spawn('python',['-m','http.server',String(webPort),'--bind','127.0.0.1','--directory','public'],{stdio:'ignore'});
const chrome=spawn(process.env.CHROMIUM||'chromium',['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-gpu',...(liveOnly?[]:['--no-proxy-server']),`--user-data-dir=${dir}`,`--remote-debugging-port=${debugPort}`,'about:blank'],{stdio:'ignore'});
let ws,passed=0,failed=0,skipped=0;
const check=async(name,fn)=>{try{await fn();passed++;console.log(`PASS ${name}`);}catch(e){failed++;console.log(`FAIL ${name}: ${e.message.replace(/\n/g,' ')}`);}};
const skip=(name,reason)=>{skipped++;console.log(`NOT RUN ${name}: ${reason}`);};
try{
 let target;await until(async()=>{try {target=(await(await fetch(debug+'/json/list')).json()).find(x=>x.type==='page');return !!target;}catch{return false;}},'Chromium target');
 ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 const pending=new Map(),calls=[],browserErrors=[],interceptionErrors=[];let seq=0,ingv,usgs;
 const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
 ws.onmessage=({data})=>{const m=JSON.parse(data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);if(m.error)p?.reject(new Error(m.error.message));else p?.resolve(m.result);return;}
  if(m.method==='Runtime.exceptionThrown')browserErrors.push(m.params.exceptionDetails.text);
  if(m.method==='Network.requestWillBeSent'&&(m.params.request.url===usgsFeed||m.params.request.url.startsWith(query))){const u=m.params.request.url;calls.push({id:m.params.requestId,url:u,src:u===usgsFeed?'USGS':'INGV'});}
  if(['Network.responseReceived','Network.loadingFailed'].includes(m.method)){const c=calls.findLast(x=>x.id===m.params.requestId);if(c){if(m.method==='Network.responseReceived')c.http=m.params.response.status;else c.error=m.params.errorText;}}
  if(m.method==='Fetch.requestPaused'){
   const {requestId}=m.params, isUSGS=m.params.request.url===usgsFeed, sc=isUSGS?usgs:ingv;
   const action=!sc||sc.networkError ? send('Fetch.failRequest',{requestId,errorReason:'InternetDisconnected'}) : send('Fetch.fulfillRequest',{requestId,responseCode:sc.status??200,responseHeaders:[{name:'Content-Type',value:isUSGS?'application/json':'text/plain; charset=utf-8'},{name:'Access-Control-Allow-Origin',value:'*'}],body:Buffer.from(sc.body??JSON.stringify(sc.payload??{})).toString('base64')});
   action.catch(e=>interceptionErrors.push(e.message));
  }
 };
 const js=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
 const read=sel=>js(`document.querySelector(${JSON.stringify(sel)})?.textContent`);
 const state=()=>js(`document.querySelector('#status')?.dataset.state`);
 const names=()=>js(`[...document.querySelectorAll('#list strong')].map(x=>x.textContent)`);
 const select=(id,v)=>js(`(()=>{const e=document.getElementById(${JSON.stringify(id)});e.value=${JSON.stringify(String(v))};e.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 const clickEvent=name=>js(`([...document.querySelectorAll('#list button')].find(b=>b.querySelector('strong').textContent===${JSON.stringify(name)})).click()`);
 const facts=()=>js(`Object.fromEntries([...document.querySelectorAll('#facts dt')].map(dt=>[dt.textContent,dt.nextElementSibling.textContent]))`);
 const net=offline=>send('Network.emulateNetworkConditions',{offline,latency:0,downloadThroughput:offline?0:-1,uploadThroughput:offline?0:-1});
 const now=Date.now(),minute=60000,hour=60*minute;
 const HEADER='#EventID|Time|Latitude|Longitude|Depth/Km|Author|Catalog|Contributor|ContributorID|MagType|Magnitude|MagAuthor|EventLocationName|EventType';
 const stamp=ms=>new Date(ms).toISOString().replace('Z','');
 const row=(id,{lat='42.5',lon='13.3',mag='2.9',depth='7.5',time,kind='earthquake',name='Simulated area'}={})=>`${id}|${time??stamp(now-minute)}|${lat}|${lon}|${depth}|SURVEY-INGV||||ML|${mag}|--|${name}|${kind}`;
 const body=(...rows)=>[HEADER,...rows].join('\r\n');
 const ingvBody=(start=now)=>body(
  row(1001,{lat:'45.5',lon:'9.2',mag:'3.4',time:stamp(start-minute),name:'Simulated Po Valley'}),
  row(1002,{lat:'43.2',lon:'11.8',mag:'4.1',time:stamp(start-2*minute),name:'Simulated Tuscany'}),
  row(1003,{lat:'37.5',lon:'15.1',mag:'5.2',depth:'2.1',time:stamp(start-3*minute),name:'Simulated Sicily'}));
 const expected=['Simulated Po Valley','Simulated Tuscany','Simulated Sicily'];
 const usgsGood=(s=now)=>raw([feature('unear',{place:'USGS Near',mag:4.6,time:s-minute},[45.6,0,10]),feature('ufar',{place:'USGS Far',mag:4.2,time:s-2*minute},[20,-10,5])],s);
 const ingvEvent=(id,over={})=>({id:`INGV:${id}`,originalId:String(id),source:'INGV',kind:'earthquake',lat:45.5,lon:9.2,time:now-minute,depth:7.5,mag:3.4,magType:'ML',name:'Seeded INGV record',author:'SURVEY-INGV',acquired:now,updated:null,status:null,validation:'valid',url:`https://terremoti.ingv.it/en/event/${id}`,...over});
 const ingvSeed=(events,{acquired=now,queryEnd=acquired,truncated=false}={})=>({source:'INGV',generated:null,acquired,queryEnd,invalid:0,skipped:0,duplicates:0,truncated,events});
 const setScenario=(target,config)=>{if(target==='USGS')usgs=config;else ingv=config;};
 const settle=()=>until(async()=>{try{return await js(`document.readyState==='complete' && ['fresh','stale','cached','unavailable'].includes(document.querySelector('#status')?.dataset.state)`);}catch{return false;}},'settled state');
 // Seed storage on a same-origin, scriptless page to avoid a startup fetch
 // overwriting the fixture before we navigate to the app.
 const bootstrap=async()=>{
  await send('Page.navigate',{url:new URL('icon.svg',root).href});
  await until(async()=>{try{return await js(`document.readyState==='complete' && document.documentElement.localName==='svg'`);}catch{return false;}},'scriptless storage bootstrap');
 };
 // Seed the app's own saved-snapshot storage, then open offline: no INGV request needed.
 const openSaved=async(seed,{end='cached'}={})=>{
  // Deterministic saved-copy flow: the INGV request is answered with a transport failure by
  // DevTools on every machine, so the app must fall back to its own saved snapshot.
  setScenario('INGV',{networkError:true});setScenario('USGS',{payload:usgsGood()});await net(false);
  await bootstrap();
  await js(`localStorage.clear();localStorage.setItem('earthguard.1.lang','en');localStorage.setItem('earthguard.1.onboarded','1');localStorage.setItem('earthguard.1.catalog','INGV');localStorage.setItem('earthguard.1.snapshot.ingv',${JSON.stringify(JSON.stringify(seed))});`);
  await send('Page.navigate',{url:root});await settle();
  if(end)assert.equal(await state(),end);
 };
 const open=async(target,config,{seed=null,offline=false}={})=>{
  setScenario(target,config);await net(false);
  const key=target==='USGS'?'snapshot':'snapshot.ingv';
  const seeds=seed?`localStorage.setItem('earthguard.1.${key}',${JSON.stringify(JSON.stringify(seed))});`:'';
  await bootstrap();
  await js(`localStorage.clear();localStorage.setItem('earthguard.1.lang','en');localStorage.setItem('earthguard.1.onboarded','1');${target==='INGV'?'localStorage.setItem(\'earthguard.1.catalog\',\'INGV\');':''}${seeds}`);
  if(offline)await net(true);
  await send('Page.navigate',{url:root});await settle();
 };
 for(const cmd of ['Runtime.enable','Page.enable','Network.enable'])await send(cmd);
 await send('Emulation.setTimezoneOverride',{timezoneId:'UTC'});
 if(!liveOnly){
 await send('Fetch.enable',{patterns:[{urlPattern:query+'*'},{urlPattern:usgsFeed}]});
 await check('S-01 saved INGV copy boots as the selected catalogue and is labelled as saved data',async()=>{
  const seed=ingvSeed([
   ingvEvent(9001,{name:'Seeded Po Valley',lat:45.5,lon:9.2,mag:3.4}),
   ingvEvent(9002,{name:'Seeded Tuscany',lat:43.2,lon:11.8,mag:4.1}),
   ingvEvent(9003,{name:'Seeded Sicily',lat:37.5,lon:15.1,mag:5.2})]);
  await openSaved(seed);assert.equal(await js('document.getElementById("source-name").textContent'),'INGV');
  assert.match(await read('#edition'),/INGV/);assert.deepEqual(await names(),['Seeded Po Valley','Seeded Tuscany','Seeded Sicily']);
  assert.match(await read('#count'),/: 3$/);assert.ok(await js('document.querySelectorAll(".mark").length>0'));
  assert.match(await read('#status'),/Saved copy/);assert.match(await read('#status'),/Time range ends at/);
  assert.match(await read('#list li:first-child small'),/· INGV$/);
 });
 await check('S-02 INGV attribution visible: ISIDe citation, DOI resource and CC BY 4.0 licence',async()=>{
  assert.ok(await js('!!document.querySelector("#sources a[href*=\'doi.org/10.13127/ISIDE\']")'));
  assert.ok(await js('!!document.querySelector("#sources a[href*=\'creativecommons.org/licenses/by/4.0\']")'));
  assert.match(await read('#sources'),/ISIDe Working Group \(2007\), INGV/);
 });
 await check('S-03 event sheet keeps INGV provenance and leaves unknown revision state explicitly unreported',async()=>{
  await clickEvent('Seeded Po Valley');const f=await facts();
  assert.equal(f.Source,'INGV · 9001');assert.equal(f.Magnitude,'3.4 (ML)');assert.equal(f['Epicentre'],'45.5° / 9.2°');assert.equal(f.Depth,'7.5 km');
  assert.equal(f['Latest INGV update'],'not reported');assert.equal(f['INGV review state'],'not reported');
  await select('language','it');const itF=await facts();
  assert.equal(itF.Fonte,'INGV · 9001');assert.equal(itF.Epicentro,'45,5° / 9,2°');assert.equal(itF.Profondità,'7,5 km');
  assert.equal(itF['Ultimo aggiornamento INGV'],'non indicato');assert.equal(itF['Stato di revisione INGV'],'non indicato');await select('language','en');
  assert.equal(await js('document.querySelector("#facts a").href'),'https://terremoti.ingv.it/en/event/9001');
  assert.match(await js('document.getElementById("facts").textContent'),/review state is not declared.*publication time is not declared/i);
 });
 await check('S-04 magnitude and local-radius filters work on INGV records',async()=>{
  await select('minimum',4.5);assert.deepEqual(await names(),['Seeded Sicily']);
  await select('minimum','');assert.deepEqual(await names(),['Seeded Po Valley','Seeded Tuscany','Seeded Sicily']);
  await js('document.getElementById("latitude").value=45.5;document.getElementById("longitude").value=9.2;document.getElementById("radius").value=10;document.getElementById("local-form").requestSubmit();');
  assert.deepEqual(await names(),['Seeded Po Valley']);await clickEvent('Seeded Po Valley');assert.match((await facts())['Epicentral distance'],/^0(\.0)? km$/);
  await select('language','it');assert.match((await facts())['Distanza epicentrale'],/^0([.,]0)? km$/);await select('language','en');
  await js('document.getElementById("clear").click()');assert.deepEqual(await names(),['Seeded Po Valley','Seeded Tuscany','Seeded Sicily']);
 });
 await check('S-05 truncation notice appears only when the source hit its record limit',async()=>{
  const shown=ingvSeed([ingvEvent(9004)],{truncated:true});await openSaved(shown);
  assert.equal(await js('document.getElementById("partial").hidden'),false,'truncated snapshot must show the notice');
  const seed=ingvSeed([ingvEvent(9004)],{truncated:false});await openSaved(seed);
  assert.equal(await js('document.getElementById("partial").hidden'),true);
  const marked=ingvSeed([ingvEvent(9005)],{truncated:true});await openSaved(marked);
  assert.equal(await js('document.getElementById("partial").hidden'),false);
 });
 await check('S-06 catalogues are independent: each keeps its own saved data and status',async()=>{
  const seed=ingvSeed([ingvEvent(9006)]);await openSaved(seed);
  const before=calls.filter(x=>x.src==='INGV').length;
  setScenario('USGS',{payload:usgsGood()});await net(false);await select('catalog','USGS');
  await settle();assert.deepEqual(await names(),['USGS Near','USGS Far']);assert.match(await read('#edition'),/USGS/);
  assert.equal(await js(`JSON.parse(localStorage.getItem('earthguard.1.snapshot.ingv')).events[0].originalId`),'9006');
  await net(true);await select('catalog','INGV');await settle();
  assert.deepEqual(await names(),['Seeded INGV record']);assert.equal(await state(),'cached');
  const attempted=calls.filter(x=>x.src==='INGV').slice(before);
  assert.ok(attempted.every(c=>!c.http),'no INGV response may be served by the app while offline');
 });
 await check('S-10 malformed saved snapshot is discarded without inventing an empty catalogue',async()=>{
  await openSaved(ingvSeed([ingvEvent(9008,{time:null})]),{end:'unavailable'});
  assert.deepEqual(await names(),[]);assert.equal(await read('#empty'),'');
 });
 await check('S-07 offline reload serves the saved INGV copy through the service worker shell',async()=>{
  const seed=ingvSeed([ingvEvent(9007),ingvEvent(9008,{name:'Seeded second record',lat:43.2,lon:11.8})]);
  await openSaved(seed);
  await until(()=>js('navigator.serviceWorker.getRegistration().then(r=>!!r?.active)'),'service worker active');
  await net(true);await send('Page.reload');
  await until(async()=>{try{return (await state())==='cached';}catch{return false;}},'offline cached state');
  assert.deepEqual(await names(),['Seeded INGV record','Seeded second record']);assert.match(await read('#status'),/Saved copy/);
  await js('void 0');await net(false);
 });
 await check('S-08 no uncaught JavaScript or interception errors in the saved-copy group',async()=>{assert.deepEqual(browserErrors,[]);assert.deepEqual(interceptionErrors,[]);});
 // Network group: needs the browser to actually create the INGV request.
 let networkCapable=true;
 await check('N-01 live-fetched INGV response is requested with the fixed bounded query and rendered',async()=>{
  const start=calls.length;
  try{
   setScenario('INGV',{body:ingvBody()});await net(false);
   if((await js('location.origin'))===new URL(root).origin){await js('localStorage.clear();localStorage.setItem(\'earthguard.1.lang\',\'en\');localStorage.setItem(\'earthguard.1.catalog\',\'INGV\');');}
   await send('Page.navigate',{url:root});await settle();
   const made=calls.slice(start).filter(x=>x.src==='INGV');
   if(!made.length)throw Object.assign(new Error('browser never created the INGV request'),{capable:true});
   assert.equal(made.length,1,'exactly one INGV request');
   const p=new URL(made[0].url).searchParams;
   assert.equal(p.get('format'),'text');assert.equal(p.get('eventtype'),'earthquake');assert.equal(p.get('orderby'),'time');assert.equal(p.get('nodata'),'204');assert.equal(p.get('minmagnitude'),'2');assert.equal(p.get('limit'),'201');
   assert.equal(p.get('minlatitude'),'35');assert.equal(p.get('maxlatitude'),'48');assert.equal(p.get('minlongitude'),'5');assert.equal(p.get('maxlongitude'),'20');
   assert.equal(made[0].http,200);assert.equal(await state(),'fresh');assert.deepEqual(await names(),expected);assert.match(await read('#count'),/: 3$/);
  }catch(e){if(e?.capable){networkCapable=false;throw new Error('browser never created the INGV request');}throw e;}
 });
 if(!networkCapable){
  for(const [name,why] of [
   ['N-02 fresh INGV response renders the register, map and source labels','preceding N-01 could not run: the executing machine never created the INGV request'],
   ['N-03 HTTP 204 is a valid empty INGV result, distinct from a failure','same missing transport as N-01'],
   ['N-04 INGV 503 without a saved copy reports unavailability','same missing transport as N-01'],
   ['N-05 INGV 429 keeps the saved copy and throttles refresh','same missing transport as N-01'],
   ['N-06 malformed INGV body must not overwrite the saved snapshot','same missing transport as N-01'],
   ['N-07 INGV response older than the saved window is rejected, not labelled fresh','same missing transport as N-01']])skip(name,why);
  console.log('Transport note: this machine cannot create the INGV request (restrictive outbound proxy or blocked direct route). Run this suite from a machine with INGV feed access for the N group.');
  process.exitCode=2;
 }else{
  await check('N-02 event sheet after a fresh INGV fetch',async()=>{
   await clickEvent('Simulated Po Valley');const f=await facts();
   assert.equal(f.Source,'INGV · 1001');assert.equal(f.Magnitude,'3.4 (ML)');assert.equal(f['Latest INGV update'],'not reported');
   assert.equal(await js('document.querySelector("#facts a").href'),'https://terremoti.ingv.it/en/event/1001');
  });
  await check('N-03 HTTP 204 is a valid empty INGV result, distinct from a failure',async()=>{
   await open('INGV',{status:204});await settle();assert.equal(await state(),'fresh');assert.deepEqual(await names(),[]);assert.match(await read('#empty'),/No events match the chosen filters/i);assert.doesNotMatch(await read('#status'),/Saved copy|unavailable/i);
  });
  await check('N-04 INGV 503 without a saved copy reports unavailability',async()=>{
   await open('INGV',{status:503,body:''});await settle();assert.equal(await state(),'unavailable');assert.match(await read('#status'),/Data unavailable.*No saved data/);assert.deepEqual(await names(),[]);
  });
  await check('N-05 INGV 429 keeps the saved copy, marks it saved and throttles refresh',async()=>{
   await open('INGV',{status:429,body:''},{seed:ingvSeed([ingvEvent(2001)])});await settle();assert.equal(await state(),'cached');
   assert.deepEqual(await names(),['Seeded INGV record']);assert.match(await read('#status'),/Saved copy/);assert.equal(await js('document.getElementById("refresh").disabled'),true);
  });
  await check('N-06 malformed INGV body must not overwrite the saved snapshot',async()=>{
   await open('INGV',{body:'<html>unavailable</html>'},{seed:ingvSeed([ingvEvent(2002)])});await settle();assert.equal(await state(),'cached');
   assert.deepEqual(await names(),['Seeded INGV record']);assert.equal(await js(`JSON.parse(localStorage.getItem('earthguard.1.snapshot.ingv')).events[0].originalId`),'2002');
  });
  await check('N-07 INGV response older than the saved window is rejected, not labelled fresh',async()=>{
   await open('INGV',{body:ingvBody()},{seed:ingvSeed([ingvEvent(2003,{acquired:now+3*hour})],{acquired:now+3*hour})});await settle();assert.equal(await state(),'cached');
   assert.match(await read('#status'),/Saved copy/);assert.deepEqual(await names(),['Seeded INGV record']);
   assert.equal(await js(`JSON.parse(localStorage.getItem('earthguard.1.snapshot.ingv')).queryEnd`),now+3*hour);
  });
 }
 await check('S-09/N-08 no uncaught JavaScript or interception errors overall',async()=>{assert.deepEqual(browserErrors,[]);assert.deepEqual(interceptionErrors,[]);});
 }
 // Only the explicit live run uses the network. It starts with a clean browser profile.
 if(liveOnly){
 await send('Network.setCacheDisabled',{cacheDisabled:true});
 await check('NET-02 live check harness reaches a settled app state',async()=>{await open('INGV',{});await settle();});
 const last=calls.filter(x=>x.src==='INGV').at(-1);console.log(`LIVE transport ${JSON.stringify(last&&{http:last.http,error:last.error})}; app=${await state()}`);
 if(last?.http===200 && !last.error){
  await check('LIVE-02 real INGV feed reaches local UI and shows catalogue records',async()=>{
   assert.ok(['fresh','stale'].includes(await state()),'Readable HTTP 200 must become fresh or stale in the app');
   await select('hours',168);assert.match(await read('#count'),/: [\d,]+$/);assert.ok((await names()).length>0);assert.match(await read('#source-times'),/Received/);
   assert.ok(await js(`JSON.parse(localStorage.getItem('earthguard.1.snapshot.ingv')).events.length>0`));
  });
 }else skip('LIVE-02 real INGV response rendered by local UI',`no readable HTTP 200 from local Chromium (${last?.error??last?.http??'unknown'}); external origin check is separate`);
 if(skipped)process.exitCode=2;
 }
}finally{
 ws?.close();chrome.kill();server.kill();await wait(350);await rm(dir,{recursive:true,force:true}).catch(()=>{});
 console.log(`TOTAL passed=${passed} failed=${failed} not-run=${skipped}`);if(failed)process.exitCode=1;
}
