// Uses loopback and Chromium DevTools only for UI testing. Upstream fixture interception is test-only.
import {spawn} from 'node:child_process';import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {createServer} from 'node:net';import {raw,feature,NOW} from './fixtures.mjs';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function port(){const s=createServer();await new Promise(r=>s.listen(0,'127.0.0.1',r));const p=s.address().port;await new Promise(r=>s.close(r));return p;}
const webPort=await port(), debugPort=await port(), dir=await mkdtemp(join(tmpdir(),'earthguard-'));
const root=`http://127.0.0.1:${webPort}/`, debug=`http://127.0.0.1:${debugPort}`;
const server=spawn('python',['-m','http.server',String(webPort),'--bind','127.0.0.1','--directory','public'],{stdio:'ignore'});
const chrome=spawn(process.env.CHROMIUM||'chromium',['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-proxy-server',`--user-data-dir=${dir}`,`--remote-debugging-port=${debugPort}`,'about:blank'],{stdio:'ignore'});
let ws;
async function until(fn,name){for(let i=0;i<100;i++){try{const x=await fn();if(x)return x;}catch{} await wait(75)}throw new Error(`Timed out: ${name}`);}
try{
 const target=await until(async()=>(await (await fetch(debug+'/json/list')).json()).find(x=>x.type==='page'),'Chromium target');ws=new WebSocket(target.webSocketDebuggerUrl);
 await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});const pend=new Map();let id=0;const errors=[];let mode='success';
 const rpc=(method,params={})=>new Promise((resolve,reject)=>{const i=++id;pend.set(i,{resolve,reject});ws.send(JSON.stringify({id:i,method,params}));});
 const now=Date.now();const fixture=raw([feature('test1',{time:now-20000,updated:now-10000}),feature('test2',{time:now-30000,mag:null,updated:now-20000},[-118,34,10])],now);
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pend.get(m.id);pend.delete(m.id);if(m.error)p?.reject(m.error);else p?.resolve(m.result);}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text);else if(m.method==='Log.entryAdded'&&m.params.entry.level==='error'&&!m.params.entry.text.includes('net::ERR_INTERNET_DISCONNECTED')&&!m.params.entry.text.includes('net::ERR_FAILED'))errors.push(m.params.entry.text);else if(m.method==='Fetch.requestPaused'){const {requestId}=m.params;if(mode==='success')void rpc('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'application/json'},{name:'Access-Control-Allow-Origin',value:'*'}],body:Buffer.from(JSON.stringify(fixture)).toString('base64')});else void rpc('Fetch.failRequest',{requestId,errorReason:'InternetDisconnected'});}};
 const value=async expression=>{const r=await rpc('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
 const status=key=>until(()=>value(`document.getElementById('status')?.dataset.state===${JSON.stringify(key)}`),key);
 await rpc('Runtime.enable');await rpc('Page.enable');await rpc('Log.enable');await rpc('Network.enable');await rpc('Fetch.enable',{patterns:[{urlPattern:'https://earthquake.usgs.gov/*'}]});
 await rpc('Emulation.setDeviceMetricsOverride',{width:1280,height:850,deviceScaleFactor:1,mobile:false});await rpc('Page.navigate',{url:root});await status('fresh');
 assert.equal(await value('document.querySelectorAll("#list li").length'),2);assert.ok(await value('document.querySelectorAll(".mark").length>0'));assert.ok(await value('document.documentElement.scrollWidth<=innerWidth'));console.log('PASS desktop: render, markers, no page overflow');
 await value('document.querySelector("#list button").click()');assert.equal(await value('document.activeElement.id'),'detail');assert.match(await value('document.getElementById("facts").textContent'),/Stato di revisione.*automatico/);assert.match(await value('document.querySelector("#facts a").href'),/earthquake.usgs.gov/);console.log('PASS event detail: keyboard focus, source and preliminary status');
 await value(`const pick=(id,v)=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('change'))};pick('language','en');pick('minimum','4.5');pick('theme','dark');`);
 assert.equal(await value('document.documentElement.lang'),'en');assert.equal(await value('document.documentElement.dataset.theme'),'dark');assert.equal(await value('document.querySelectorAll("#list li").length'),1);
 await value(`document.getElementById('latitude').value=42.4;document.getElementById('longitude').value=13.4;document.getElementById('radius').value=12;document.getElementById('local-form').requestSubmit();`);
 assert.equal(await value('JSON.parse(localStorage.getItem("earthguard.1.local")).radius'),12);assert.match(await value('document.getElementById("facts").textContent'),/0 km/);
 await value('document.getElementById("clear").click()');assert.equal(await value('localStorage.getItem("earthguard.1.local")'),null);console.log('PASS translation, theme, magnitude, local radius and storage');
 await rpc('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});assert.ok(await value('document.documentElement.scrollWidth<=innerWidth'));console.log('PASS 390px: no page overflow');
 await until(()=>value('navigator.serviceWorker.getRegistration().then(r=>!!r?.active)'),'service worker active');await rpc('Page.reload');await status('fresh');await until(()=>value('!!navigator.serviceWorker.controller'),'service worker controller');console.log('PASS service worker activates and controls reload');
 mode='fail';await rpc('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});await rpc('Page.reload');await status('cached');assert.match(await value('document.getElementById("status").textContent'),/Saved copy/);assert.ok(await value('document.querySelectorAll("#list li").length>0'));console.log('PASS offline reload: cached shell and marked saved feed');
 assert.deepEqual(errors,[]);console.log('PASS no unexpected runtime errors');
}finally{ws?.close();chrome.kill();server.kill();await wait(300);await rm(dir,{recursive:true,force:true}).catch(()=>{});}
