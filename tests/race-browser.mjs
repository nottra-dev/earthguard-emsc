// Deterministic local browser test. No public API is contacted.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {once} from 'node:events';
const root=resolve(process.argv[2]||'.','public');
const server=createServer(async(req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname; const name=path==='/'?'index.html':path.slice(1);
  if(!/^[a-zA-Z0-9._-]+$/.test(name))return res.writeHead(404).end();
  const mime={html:'text/html',mjs:'text/javascript',js:'text/javascript',css:'text/css',webmanifest:'application/manifest+json',png:'image/png',svg:'image/svg+xml'};
  try{const b=await readFile(join(root,name));res.writeHead(200,{'content-type':mime[name.split('.').at(-1)]||'application/octet-stream'}).end(b);}catch{res.writeHead(404).end();}
});
server.listen(0,'127.0.0.1');await once(server,'listening');
const dir=await mkdtemp(join(tmpdir(),'earthguard-race-'));
const chrome=spawn(process.env.CHROMIUM||'chromium',['--headless','--disable-gpu','--disable-background-networking','--disable-dev-shm-usage',...(process.env.EG_NO_SANDBOX==='1'?['--no-sandbox']:[]),`--user-data-dir=${dir}`,'--remote-debugging-port=0','about:blank'],{stdio:'ignore'});
let ws, spawnError;chrome.on('error',e=>{spawnError=e;});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,what){for(let i=0;i<120;i++){if(spawnError)throw spawnError;const x=await fn();if(x)return x;await wait(50);}throw Error('Timeout: '+what);}
const trace=[];const defects=[];
function record(stage,state){trace.push({stage,...state});return state;}
try{
  const port=await until(async()=>{try{return (await readFile(join(dir,'DevToolsActivePort'),'utf8')).split('\n')[0];}catch{return null;}},'DevTools');
  const targets=await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page=targets.find(target=>target.type==='page')??targets[0];
  if(!page)throw Error('No page target');
  ws=new WebSocket(page.webSocketDebuggerUrl); await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
  const pending=new Map();let serial=0;
  ws.onmessage=e=>{const m=JSON.parse(e.data),p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}};
  const rpc=(method,params={})=>new Promise((resolve,reject)=>{const id=++serial;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
  async function js(expression){const r=await rpc('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;}
  await rpc('Page.enable'); await rpc('Network.enable'); await rpc('Network.setBypassServiceWorker',{bypass:true});
  await rpc('Page.addScriptToEvaluateOnNewDocument',{source:`
    // Keep the app's polling out of the two-request schedule. Do not replace load or the adapters.
    window.setInterval=()=>0;
    const pending={}, order=[];
    function summary(key){const s=JSON.parse(localStorage.getItem('earthguard.1.'+key));return s?{source:s.source??(s.raw?'USGS-wrapper':null),ids:(s.events??s.raw?.features??[]).map(e=>e.id)}:null;}
    window.__state=()=>({catalog:document.querySelector('#catalog')?.value,status:document.querySelector('#status')?.dataset.state,refreshDisabled:document.querySelector('#refresh')?.disabled,usgs:summary('snapshot'),ingv:summary('snapshot.ingv'),order:[...order],list:document.querySelector('#list')?.textContent});
    window.fetch=(url)=>{const host=new URL(url,location.href).hostname;const k=host==='earthquake.usgs.gov'?'USGS':host==='webservices.ingv.it'?'INGV':null;if(!k)throw Error('Unexpected fetch: '+url);order.push(k);return new Promise(r=>pending[k]=r);};
    window.__switch=k=>{const e=document.querySelector('#catalog');e.value=k;e.dispatchEvent(new Event('change'))};
    window.__complete=async(k,status=200)=>{const n=Date.now(), time=new Date(n-2000).toISOString();
      const body=k==='USGS'?JSON.stringify({type:'FeatureCollection',metadata:{generated:n,count:1},features:[{type:'Feature',id:'race-usgs',properties:{type:'earthquake',place:'SIMULATED-USGS',mag:4.5,magType:'mw',time:n-2000,updated:n,status:'reviewed'},geometry:{type:'Point',coordinates:[13,42,10]}}]}) : '#EventID|Time|Latitude|Longitude|Depth/Km|Author|MagType|Magnitude|EventLocationName|EventType'+String.fromCharCode(10)+'987654321|'+time+'|42|13|10|SIM|ML|4.1|SIMULATED-INGV|earthquake';
      const r=pending[k];delete pending[k];r({status,ok:status===200,headers:new Headers({'Retry-After':'120'}),json:async()=>JSON.parse(body),text:async()=>body});
      // The app saves the snapshot and renders in later tasks: wait for that visible effect.
      const key=k==='USGS'?'usgs':'ingv',deadline=Date.now()+3000;
      while(Date.now()<deadline){await new Promise(r=>setTimeout(r,10));const s=__state();if(status!==200||s[key]!==null)return s;}
      return __state();};
  `});
  const state=()=>js('__state()');
  async function start(label){await rpc('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/?${label}`});await until(async()=>{try{return (await state()).order.join()==='USGS';}catch{return false;}},'initial USGS');record(label+' / USGS pending',await state());await js('__switch("INGV")');const s=record(label+' / both pending',await state());assert.deepEqual(s.order,['USGS','INGV']);assert.equal(s.refreshDisabled,true);}
  await start('success');
  const i=record('success / INGV completes first',await js('__complete("INGV")'));assert.equal(i.ingv.source,'INGV');assert.match(i.list,/SIMULATED-INGV/);
  const u=record('success / late USGS completes',await js('__complete("USGS")'));
  if(u.ingv?.source!=='INGV'||u.usgs?.source!=='USGS-wrapper')defects.push('wrong persistent cache ownership');
  assert.match(u.list,/SIMULATED-INGV/);
  await js('__switch("USGS")');const back=record('success / return to USGS',await state());assert.match(back.list,/SIMULATED-USGS/);
  await js('localStorage.clear()');
  await start('error');
  const f=record('error / USGS 503 while INGV pending',await js('__complete("USGS",503)'));
  if(f.status!=='loading'||!f.refreshDisabled)defects.push('USGS failure changed pending INGV visible status');
  const ok=record('error / INGV then completes',await js('__complete("INGV")'));assert.equal(ok.status,'fresh');
  await js('__switch("USGS")');const bad=record('error / return to USGS',await state());
  if(bad.status!=='unavailable')defects.push('USGS failure not reflected in its own status');
  console.log(JSON.stringify({trace,defects},null,2));
  if(defects.length)process.exitCode=1;
}catch(e){console.error(JSON.stringify(trace));throw e;}finally{ws?.close();if(chrome.pid&&chrome.exitCode===null){const p=once(chrome,'exit');chrome.kill();await p;} server.close();await rm(dir,{recursive:true,force:true,maxRetries:4,retryDelay:100});}
