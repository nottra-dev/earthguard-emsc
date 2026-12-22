import {FEED,STALE,normalize,filterEvents,distance,parseLocal,clusters,restoreUSGS,orderEvents,catalogueWindowEnd,registerClock} from './domain.mjs';
import {fetchINGV,restoreINGV} from './ingv.mjs';
import {fetchEMSC,restoreEMSC} from './emsc.mjs';
import {land} from './world.mjs';
import {strings,LANGS,isRTL,translate} from './i18n.mjs';
import {normalizeUnit,safeTimeZone,formatDateTime,formatAge,formatDistance,formatDepth,formatNumber,formatDuration} from './format.mjs';
import {provenance} from './uncertainty.mjs';
import {REVISION_KEY,parseRevisionLog,emptyRevisionLog,recordSnapshot,entryFor} from './revisions.mjs';
import {PLACES_KEY,parsePlaces,serialisePlaces,addPlace as addSavedPlace,removePlace as removeSavedPlace,unseenCount,eventsNear,notificationBatch,epicentralDistanceKm} from './places.mjs';
import {advisoryFor} from './advisory.mjs';
import {permalinkFor,parsePermalink,findEvent,exportJSON,exportCSV,exportFilename,csvFilename} from './export.mjs';
import {bandFor,bandLabelKeys,clusterDiameter} from './mapbands.mjs';
import {matchesQuery} from './search.mjs';
import {normalizeBox,boxContains,mapPointToWgs84,boxToView,formatBox} from './area.mjs';
import {compareEvents} from './compare.mjs';
import {placeSeries,chartGeometry} from './history.mjs';
import {arrivalEstimate} from './waves.mjs';
import {AUTO_REFRESH_MS,secondsSince,autoRefreshDue} from './refresh.mjs';
import {forecastQueryURL,fetchForecast} from './forecast.mjs';
import {cardModel,cardFilename} from './sharecard.mjs';
import {VERSION,RELEASE} from './version.mjs';

const $=id=>document.getElementById(id), NS='http://www.w3.org/2000/svg';
// Yield to a new macrotask without timer throttling (hidden tabs clamp setTimeout).
const nextTask=fn=>{const ch=new MessageChannel();ch.port1.onmessage=()=>{ch.port1.close();fn();};ch.port2.postMessage(0);};
const yieldTask=()=>new Promise(resolve=>nextTask(resolve));
const CATALOGUES=['USGS','INGV','EMSC'];
const get=k=>{try{return localStorage.getItem('earthguard.1.'+k)}catch{return null}};
const put=(k,v)=>{try{v===null?localStorage.removeItem('earthguard.1.'+k):localStorage.setItem('earthguard.1.'+k,v);return true}catch{return false}};
const asLang=v=>{if(v==='system'){const b=(navigator.language||'').split('-')[0];return LANGS.includes(b)?b:'it';}return LANGS.includes(v)?v:'it';};
const pathLang=(location.pathname.split('/').filter(Boolean)[0]||'');
let storedPref=get('lang')||'it';
if(LANGS.includes(pathLang)){storedPref=pathLang;put('lang',storedPref);}
let lang=asLang(storedPref), theme=get('theme')||'system', local=null, localMessage='', selected=null, rows=[], perPage=12, scoped=null;
let catalog=CATALOGUES.includes(get('catalog'))?get('catalog'):'USGS';
let order=get('order')==='magnitude'?'magnitude':'recent';
let unit=normalizeUnit(get('units')), timeZone=safeTimeZone(get('timezone'));
let colorBy=get('colorBy')==='depth'?'depth':'magnitude';
let reviewedOnly=get('reviewed')==='1', notifyEnabled=get('notify')==='1';
let query='', area=null, areaMode=false, historyPlace=null, compareA='', compareB='';
let places=parsePlaces(get('places')), revisionLog=parseRevisionLog(get('revisions'))||emptyRevisionLog();
let notified=new Set();
try{const saved=JSON.parse(get('notified')||'[]');if(Array.isArray(saved))notified=new Set(saved.filter(x=>typeof x==='string').slice(-500));}catch{}
let lastNotifiedKey=null, noticeTimer=null, reloading=false, areaDrag=null, searchTimer=null;

// Each catalogue keeps its own snapshot, status, throttle, backoff, request id and error. Nothing is merged across sources.
// Every load captures its target catalog and sequence number before await; post-await code never reads the mutable global `catalog` or S() for ownership. Background responses update only their own store and persistent key. Cross-catalog abort is intentionally NOT used: aborting a background fetch would discard a valid refresh. Same-catalog superseded responses are ignored via seq. Network timeouts still use AbortSignal.timeout in the adapters. Real errors are preserved per catalog in lastError and never hidden.
const stores={USGS:newStore(),INGV:newStore(),EMSC:newStore()};
function newStore(){return{snapshot:null,state:'loading',busy:false,nextRequest:0,failures:0,seq:0,lastError:null};}
const S=()=>stores[catalog];
function storeFor(target){return stores[target]??=newStore();}
function cacheKeyFor(target){return target==='INGV'?'snapshot.ingv':target==='EMSC'?'snapshot.emsc':'snapshot';}
const anchorOf=x=>x.generated??x.acquired;
const windowEnd=catalogueWindowEnd;
let renderedHeld=false;
let box={x:0,y:0,w:360,h:180};
const map=$('map'), marks=$('positions'), list=$('list');
const t=(k,vars)=>translate(lang,k,vars);
const dt=x=>x==null?t('notProvided'):formatDateTime(x,lang,timeZone)??t('notProvided');
const num=(x,digits=2)=>x==null?t('notProvided'):formatNumber(x,lang,digits)??t('notProvided');
function el(tag,txt){const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;return e;}
function svg(tag,attr={}){const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attr))e.setAttribute(k,v);return e;}
function selectedEvent(){return (S().snapshot?.events??[]).find(e=>e.id===selected)??null;}

function tr(){
  document.documentElement.lang=lang;
  document.documentElement.dir=isRTL(lang)?'rtl':'ltr';
  document.title=translate('brandTitle');
  $('language').value=storedPref;$('order').value=order;$('catalog').value=catalog;
  $('edition').textContent=t(catalog==='INGV'?'editionIngv':catalog==='EMSC'?'editionEmsc':'edition');
  $('intro').textContent=t(catalog==='INGV'?'introIngv':catalog==='EMSC'?'introEmsc':'intro');
  document.querySelectorAll('[data-i]').forEach(e=>e.textContent=t(e.dataset.i));
  document.querySelectorAll('[data-ph]').forEach(e=>e.setAttribute('placeholder',t(e.dataset.ph)));
  document.querySelectorAll('[data-a]').forEach(e=>e.setAttribute('aria-label',t(e.dataset.a)));
  $('version').textContent=VERSION;$('release').textContent=RELEASE;
}
function setTheme(){if(!['light','dark','system'].includes(theme))theme='system';document.documentElement.dataset.theme=theme;$('theme').value=theme;}
function syncControls(){
  $('search').value=query;$('reviewed').checked=reviewedOnly;$('units').value=unit;$('timezone').value=timeZone;
  $('color-by').value=colorBy;$('hours-out').textContent=`${Number($('hours').value)} h`;
  $('theme').value=theme;$('language').value=storedPref;
}
function setLocalFields(){$('latitude').value=local?.lat??'';$('longitude').value=local?.lon??'';$('radius').value=local?.radius??100;}
function setStatuses(now=Date.now()){
  const s=S(),st=$('status'),snap=s.snapshot;
  const key=s.state==='error'?(snap?'cached':'unavailable'):s.state==='ready'?(now-anchorOf(snap)>STALE?'stale':'fresh'):snap?'last':'loading';
  const age=snap?Math.max(0,now-anchorOf(snap)):null;
  const ageText=age===null?'':formatAge(age,lang);
  const status=t(key)+(snap?' · '+t('age')+': '+ageText:'')+((key==='cached'||key==='stale'||key==='last')&&snap?' · '+t('relativeWindow')+': '+dt(windowEnd(snap)):''); if(st.textContent!==status)st.textContent=status;
  st.dataset.state=key;
  const parts=snap?[`${t('received')}: ${dt(snap.acquired)}`,`${t('invalid')}: ${snap.invalid}`]:[];
  if(snap?.generated!=null)parts.unshift(`${t('generated')}: ${dt(snap.generated)}`);
  if(snap?.queryEnd!=null)parts.unshift(`${t('queryWindow')}: ${dt(snap.queryEnd)}`);
  const sources=parts.join(' · ');
  if($('source-times').textContent!==sources)$('source-times').textContent=sources;
  $('partial').hidden=!snap?.truncated;
  $('refresh').disabled=s.busy||now<s.nextRequest;
  $('local-status').textContent=localMessage?t(localMessage):local?t('localOn'):'';
  $('hours-out').textContent=`${Number($('hours').value)} h`;
  $('notify').textContent=notifyEnabled?t('notifyOn'):t('notify');
  $('notify').setAttribute('aria-pressed',String(notifyEnabled));
}
function resetView(){box={x:0,y:0,w:360,h:180};scoped=null;drawMap();drawList();}
function view(x,y,w){w=Math.max(12,Math.min(360,w));const h=w/2;box={x:Math.max(0,Math.min(360-w,x)),y:Math.max(0,Math.min(180-h,y)),w,h};drawMap();}
function zoom(factor,cx=box.x+box.w/2,cy=box.y+box.h/2){let w=Math.max(12,Math.min(360,box.w*factor));view(cx-w/2,cy-w/4,w);}

function drawAreaStatus(){
  const toggle=$('area-toggle');
  map.classList.toggle('area-mode',areaMode);
  toggle.setAttribute('aria-pressed',String(areaMode));
  toggle.textContent=areaMode?t('areaCancel'):t('areaDraw');
  $('area-clear').hidden=!area;
  $('area-status').textContent=area?`${t('areaSelected')}: ${formatBox(area,lang)}`:'';
}
function drawBands(){
  const host=$('bands');host.replaceChildren();
  host.append(el('span',colorBy==='depth'?t('legendDepth'):t('legendMagnitude')));
  for(const key of bandLabelKeys(colorBy)){
    const item=el('span');item.className=`band-chip band-${key.replace(/^(mag|depth)_/,'')}`;
    item.append(el('i',''),el('span',t(key)));host.append(item);
  }
  host.append(el('span',t('clusterNote')));
}
function drawMap(){
  map.setAttribute('viewBox',`${box.x} ${box.y} ${box.w} ${box.h}`);marks.replaceChildren();
  const selection=$('selection');
  if(area&&!areaMode){const view=boxToView(area);if(view){selection.hidden=false;selection.setAttribute('x',view.x);selection.setAttribute('y',view.y);selection.setAttribute('width',view.w);selection.setAttribute('height',view.h);}}
  else if(!areaDrag)selection.hidden=true;
  const width=Math.max(250,map.getBoundingClientRect().width||700), unit=box.w/width;
  if(local){const x=local.lon+180,y=90-local.lat;marks.append(svg('path',{d:`M ${x-7*unit},${y} h ${14*unit} m ${-7*unit},${-7*unit} v ${14*unit}`,'class':'local-cross'}));}
  for(const group of clusters(rows,box,45*unit)){
    const n=group.events.length, one=group.events[0], size=n>1?Math.min(22,clusterDiameter(n)):6;
    const band=bandFor(one,colorBy);
    const g=svg('g',{transform:`translate(${group.x} ${group.y}) scale(${unit})`,tabindex:0,role:'button','aria-label':n>1?`${t('group')}: ${n}`:`${one.name||one.originalId}, ${t('mag')}: ${num(one.mag)}`,'class':`mark band-${band}${n>1?' cluster':''}`});
    g.append(svg('circle',{r:Math.max(12,size),class:'hit'}),svg('circle',{r:size,class:one.id===selected&&n===1?'dot active':'dot'}));
    if(n>1){const text=svg('text',{'text-anchor':'middle','dominant-baseline':'central'});text.textContent=n;g.append(text);}
    const click=()=>{if(n===1)choose(one);else{scoped=new Set(group.events.map(e=>e.id));perPage=24;drawList();if(box.w>12)zoom(.55,group.x,group.y);$('events').focus();}};
    g.addEventListener('click',click);g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();click();}});marks.append(g);
  }
}
function drawList(){
  const records=orderEvents(scoped?rows.filter(x=>scoped.has(x.id)):rows,order);
  const active=list.contains(document.activeElement)?document.activeElement.dataset.eventId:null;
  let restoreFocus=null;
  $('count').textContent=S().snapshot?`${t('seen')}: ${num(records.length,0)}`:'';
  list.replaceChildren();for(const e of records.slice(0,perPage)){
    const li=el('li'), b=el('button');b.type='button';b.dataset.eventId=e.id;if(e.id===active)restoreFocus=b;b.setAttribute('aria-pressed',String(e.id===selected));
    const magnitude=el('span',e.mag==null?t('notProvided'):`M ${num(e.mag)}`);magnitude.className='magnitude';magnitude.title=t('mag');
    const words=el('span');words.append(el('strong',e.name||e.originalId),el('small',`${dt(e.time)} · ${e.source}`));b.append(magnitude,words);b.addEventListener('click',()=>choose(e));li.append(b);list.append(li);
  }
  $('empty').textContent=S().snapshot&&!records.length?t('noEvents'):'';$('more').hidden=records.length<=perPage;
  if(active)(restoreFocus??$('events')).focus({preventScroll:true});
}
function choose(e){selected=e.id;drawDetail();drawList();drawMap();drawWave();drawForecast();drawAdvice();$('detail').focus();}
function drawDetail(){
  const f=$('facts'),e=selectedEvent();f.replaceChildren();
  if(!e){f.append(el('p',t('select')));renderUncertainty(null);renderAdvisory(null);renderRevisions(null);return;}
  f.append(el('h3',e.name||e.originalId),el('p',t('facts')));
  const dl=el('dl'); const add=(k,v)=>dl.append(el('dt',t(k)),el('dd',v));
  add('source',`${e.source} · ${e.originalId}`);add('eventTime',dt(e.time));add(e.source==='INGV'?'updatedIngv':e.source==='EMSC'?'updatedEmsc':'updated',dt(e.updated));add('received',dt(e.acquired));
  add(e.source==='INGV'?'stateIngv':e.source==='EMSC'?'stateEmsc':'state', ['automatic','reviewed'].includes(e.status)?t(e.status):(e.status||t('notProvided')));
  add('mag',num(e.mag)+(e.magType?` (${e.magType})`:''));add('depth',e.depth==null?t('notProvided'):formatDepth(e.depth,unit,lang));add('epicentre',`${num(e.lat,3)}° / ${num(e.lon,3)}°`);
  if(local)add('far',formatDistance(distance(local,e),unit,lang));
  f.append(dl);
  if(e.source==='INGV')f.append(el('p',t('ingvNote')));
  if(e.source==='EMSC')f.append(el('p',t('emscNote')));
  f.append(el('p',t('effects')));
  if(e.url){const a=el('a',t(e.source==='INGV'?'linkIngv':e.source==='EMSC'?'linkEmsc':'link'));a.href=e.url;f.append(a);}
  const actions=el('div');actions.className='actions';
  const permalink=el('button',t('copyLink'));permalink.type='button';permalink.addEventListener('click',copyPermalink);
  const exportButton=el('button',t('exportJson'));exportButton.type='button';exportButton.addEventListener('click',exportCurrent);
  const csvButton=el('button',t('exportCsv'));csvButton.type='button';csvButton.addEventListener('click',exportCSVCurrent);
  const cardButton=el('button',t('shareCard'));cardButton.type='button';cardButton.addEventListener('click',()=>shareCard());
  const svgButton=el('button',t('shareSVG'));svgButton.type='button';svgButton.addEventListener('click',()=>downloadCard());
  actions.append(permalink,exportButton,csvButton,cardButton,svgButton);f.append(actions);
  renderUncertainty(e);renderAdvisory(e);renderRevisions(e);
}
function renderUncertainty(e){
  const panel=$('uncertainty'),body=$('uncertainty-body');body.replaceChildren();
  if(!e){panel.hidden=true;return;}
  panel.hidden=false;
  const info=provenance(e,S().snapshot,Date.now(),{revisionCount:entryFor(revisionLog,e)?.steps.length??0});
  const dl=el('dl');
  const add=(label,value)=>dl.append(el('dt',t(label)),el('dd',value));
  add('source',`${info.catalog} · ${info.eventId}`);
  add('originTime',dt(info.originTime));add('receivedTime',dt(info.receivedTime));
  add('dataAge',info.ageMs===null?t('notProvided'):formatAge(info.ageMs,lang));
  add('mag',num(info.magnitude)+(info.magType?` (${info.magType})`:''));
  add('depth',info.depthKm===null?t('sourceNoData'):formatDepth(info.depthKm,unit,lang));
  add(e.source==='INGV'?'stateIngv':e.source==='EMSC'?'stateEmsc':'state',info.statusKind==='reviewed'?t('reviewed'):info.statusKind==='preliminary'?t('automatic'):t('notProvided'));
  add('relativeWindow',dt(info.windowEnd));
  add('revisions',String(info.revisionCount));
  body.append(dl);
  if(info.officialUrl){const link=el('a',t('official'));link.href=info.officialUrl;body.append(link);}
  const limits=el('ul');limits.className='limits';
  for(const key of info.limitKeys)limits.append(el('li',t(key)));
  body.append(limits);
}
function changeLabel(field){
  const map={mag:'changeMag',depth:'changeDepth',time:'changeTime',status:'changeStatus',lat:'changePosition',lon:'changePosition',name:'changeName',updated:'changeUpdated',url:'changeUrl',magType:'changeMagType',author:'changeAuthor'};
  return t(map[field]??'sourceNoData');
}
function changeValue(field,value){
  if(value==null)return t('notProvided');
  if(field==='mag')return num(value);
  if(field==='depth')return formatDepth(value,unit,lang);
  if(field==='time'||field==='updated')return dt(value);
  if(field==='lat'||field==='lon')return `${num(value,3)}°`;
  if(field==='status')return ['automatic','reviewed'].includes(value)?t(value):String(value);
  return typeof value==='number'?num(value):String(value).slice(0,80);
}
function renderRevisions(e){
  const panel=$('revisions'),body=$('revisions-body');body.replaceChildren();
  if(!e){panel.hidden=true;return;}
  panel.hidden=false;
  const entry=entryFor(revisionLog,e);
  if(!entry?.steps.length){body.append(el('p',t('noRevisions')));return;}
  const ol=el('ol');ol.className='timeline';
  for(const step of entry.steps){
    const li=el('li'),head=el('p');head.className='timeline-head';
    head.append(el('strong',dt(step.at)));
    li.append(head);
    const ul=el('ul');
    for(const change of step.changed){
      const row=el('li');
      row.textContent=`${changeLabel(change.field)}: ${changeValue(change.field,change.from)} → ${changeValue(change.field,change.to)}`;
      ul.append(row);
    }
    li.append(ul);ol.append(li);
  }
  body.append(ol);
}
function renderAdvisory(e){
  const panel=$('advisory'),body=$('advisory-body');body.replaceChildren();
  if(!e){panel.hidden=true;return;}
  panel.hidden=false;
  const others=CATALOGUES.filter(source=>source!==e.source&&stores[source].snapshot);
  if(!others.length){body.append(el('p',t('advisoryNotLoaded')));return;}
  const result=advisoryFor(e,{USGS:stores.USGS.snapshot,INGV:stores.INGV.snapshot,EMSC:stores.EMSC.snapshot});
  body.append(el('p',`${t('advisoryWindows')} · ${t('notConfirmation')}`));
  if(!result.candidates.length){body.append(el('p',t('noCandidate')));return;}
  const ul=el('ul');ul.className='advisory-list';
  for(const candidate of result.candidates){
    const li=el('li'),head=el('p');
    head.append(el('strong',`${candidate.source} · ${candidate.event.originalId}`),el('span',` · ${candidate.advisory==='possible-same'?t('possibleSame'):t('unlikelySame')}`));
    const meta=el('p');meta.className='hint';meta.textContent=`${t('timeDelta')}: ${formatDuration(candidate.dtMs,lang)} · ${t('distanceDelta')}: ${formatDistance(candidate.km,unit,lang)}`;
    const reasons=el('ul');for(const reason of candidate.reasons)reasons.append(el('li',reason));
    li.append(head,meta,reasons);ul.append(li);
  }
  body.append(ul);
}

function optionLabel(event){return `${event.source} · ${event.name||event.originalId} · ${dt(event.time)}`;}
function populateCompare(){
  const records=orderEvents(rows,order).slice(0,300);
  const ids=new Set(records.map(event=>event.id));
  if(!ids.has(compareA))compareA=records[0]?.id??'';
  if(!ids.has(compareB)||compareB===compareA)compareB=records.find(event=>event.id!==compareA)?.id??'';
  // Build the 2 x 300 option lists only when the compare panel is open.
  const panel=$('compare'), open=panel?.closest('details')?.open===true;
  if(!open)return;
  for(const [selectId,value] of [['compare-a',compareA],['compare-b',compareB]]){
    const host=$(selectId);host.replaceChildren();
    for(const event of records){const option=el('option',optionLabel(event));option.value=event.id;host.append(option);}
    if(value)host.value=value;
  }
}
function compareValue(key,event){
  switch(key){
    case 'source':return `${event.source} · ${event.originalId}`;
    case 'eventTime':return dt(event.time);
    case 'mag':return event.mag==null?t('notProvided'):num(event.mag);
    case 'magType':return event.magType??t('notProvided');
    case 'depth':return event.depth==null?t('notProvided'):formatDepth(event.depth,unit,lang);
    case 'epicentre':return `${num(event.lat,3)}° / ${num(event.lon,3)}°`;
    case 'status':return event.status?t(event.status):t('notProvided');
    case 'updated':return dt(event.updated);
    default:return t('notProvided');
  }
}
const COMPARE_LABELS={source:'source',eventTime:'eventTime',mag:'mag',magType:'magType',depth:'depth',epicentre:'epicentre',status:'reviewState',updated:'revisionTime'};
function drawComparison(){
  populateCompare();
  const body=$('compare-body');body.replaceChildren();
  const a=rows.find(event=>event.id===compareA),b=rows.find(event=>event.id===compareB);
  if(!a||!b||a.id===b.id){body.append(el('p',t('compareEmpty')));return;}
  const result=compareEvents(a,b);
  const summary=el('p');summary.className='hint';
  summary.textContent=`${t('far')}: ${formatDistance(result.separationKm,unit,lang)} · ${t('timeDelta')}: ${formatDuration(result.timeDeltaMs,lang)}${result.sameSource?' · '+t('compareSameSource'):''}`;
  body.append(summary);
  const wrap=el('div');wrap.className='table-scroll';
  const table=el('table');table.className='compare-table';
  const head=el('thead'),headRow=el('tr');
  headRow.append(el('th',''),el('th',t('compareA')),el('th',t('compareB')));
  head.append(headRow);
  const tbody=el('tbody');
  for(const row of result.rows){
    const tr=el('tr'),th=el('th',t(COMPARE_LABELS[row.key]));th.scope='row';
    tr.append(th,el('td',compareValue(row.key,a)),el('td',compareValue(row.key,b)));
    tbody.append(tr);
  }
  table.append(head,tbody);wrap.append(table);body.append(wrap);
}
function drawHistory(){
  const panel=$('history'),body=$('history-body');
  if(!historyPlace){panel.hidden=true;return;}
  const place=places.find(item=>item.id===historyPlace);
  if(!place){historyPlace=null;panel.hidden=true;return;}
  panel.hidden=false;body.replaceChildren();
  const {at:now}=registerClock(S().snapshot,S().state);
  const inWindow=filterEvents(S().snapshot?.events??[],{hours:Number($('hours').value),now});
  const series=placeSeries(place,inWindow,{now});
  body.append(el('p',`${place.name} · ${t('historyHelp')} · ${catalog}`));
  if(!series.count){body.append(el('p',t('historyEmpty')));return;}
  const dl=el('dl');const add=(k,v)=>dl.append(el('dt',t(k)),el('dd',v));
  add('historyCount',String(series.count));
  add('historyLast24h',String(series.last24h));
  add('historyLast7d',String(series.last7d));
  add('historyMax',series.maxMag==null?t('notProvided'):num(series.maxMag));
  add('historyMedian',series.medianMag==null?t('notProvided'):num(series.medianMag));
  add('historyAverage',series.averageMag==null?t('notProvided'):num(series.averageMag));
  add('historyRange',series.start==null?t('notProvided'):`${dt(series.start)} – ${dt(series.end)}`);
  body.append(dl);
  // Distance and estimated P/S arrival for the most recent event in the place.
  const latest=series.events.length?series.events[series.events.length-1]:null;
  const distanceKm=latest?epicentralDistanceKm(place,latest):null;
  if(distanceKm!==null){
    const est=arrivalEstimate({distanceKm,originTime:latest.time,now});
    const block=el('div');block.className='history-place-waves';
    const p=el('p');p.textContent=`${t('historyDistance')}: ${formatDistance(distanceKm,unit,lang)} · ${latest.name||latest.originalId}`;block.append(p);
    if(est){
      const q=el('p');q.textContent=`${t('historyWaveEstimate')}: P ${formatDuration(Math.max(0,est.pRemainingMs),lang)} · S ${formatDuration(Math.max(0,est.sRemainingMs),lang)}`;block.append(q);
      const r=el('p');r.className='hint';r.textContent=t('historyWaveFormula');block.append(r);
    }
    body.append(block);
  }
  const geo=chartGeometry(series);
  if(geo.points.length){
    const chart=svg('svg',{viewBox:`0 0 ${geo.width} ${geo.height}`,role:'img','aria-label':`${t('historyChart')} · ${place.name}`,'class':'history-chart'});
    chart.append(svg('line',{x1:geo.padding,y1:geo.height-geo.padding,x2:geo.width-geo.padding,y2:geo.height-geo.padding,class:'axis'}));
    for(const tick of geo.yTicks){
      chart.append(svg('line',{x1:geo.padding,y1:tick.y,x2:geo.width-geo.padding,y2:tick.y,class:'gridline'}));
      const label=svg('text',{x:4,y:tick.y+4,class:'axis-label'});label.textContent=String(tick.mag);chart.append(label);
    }
    chart.append(svg('path',{d:geo.path,class:'series'}));
    for(const point of geo.points){
      const dot=svg('circle',{cx:point.x,cy:point.y,r:3.5,class:'series-dot'});
      const title=svg('title');title.textContent=`${dt(point.time)} · M ${num(point.mag)}`;
      dot.append(title);chart.append(dot);
    }
    body.append(chart);
  }
  if(series.weeklyTrend?.length){
    const trendTitle=el('h3',t('historyWeeklyTrend'));trendTitle.className='history-trend-title';body.append(trendTitle);
    const trendList=el('ul');trendList.className='history-trend';
    for(const bucket of series.weeklyTrend){
      const item=el('li',`${dt(bucket.start)} – ${dt(bucket.end)}: M ${num(bucket.average)} (${bucket.count})`);
      trendList.append(item);
    }
    body.append(trendList);
    if(series.withMagnitude < 5){
      const note=el('p',t('historyWeeklyFew'));note.className='hint';body.append(note);
    }
  }
  const wrap=el('div');wrap.className='table-scroll';
  const table=el('table');table.className='history-table';
  const head=el('thead'),headRow=el('tr');
    for(const key of ['eventTime','mag','depth','historyDistance','source'])headRow.append(el('th',t(key)));
  head.append(headRow);
  const tbody=el('tbody');
  for(const event of series.events.slice().reverse().slice(0,20)){
    const tr=el('tr');
    const distance=epicentralDistanceKm(place,event);
    tr.append(el('td',dt(event.time)),el('td',event.mag==null?t('notProvided'):`M ${num(event.mag)}`),el('td',event.depth==null?t('notProvided'):formatDepth(event.depth,unit,lang)),el('td',distance==null?t('notProvided'):formatDistance(distance,unit,lang)),el('td',event.name||event.originalId));
    tbody.append(tr);
  }
  table.append(head,tbody);wrap.append(table);body.append(wrap);
}
function exportCSVCurrent(){
  const events=rows.length?rows:(S().snapshot?.events??[]);
  try{
    const blob=new Blob([exportCSV(events)],{type:'text/csv;charset=utf-8'});
    const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=csvFilename(catalog,Date.now());a.rel='noopener';
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
    notice(t('csvExported'));
  }catch{notice(t('csvFailed'));}
}
function render(){
  // Stale/offline filters are relative to the saved feed window, not presented as current data.
  const s=S();
  const {at:now,held}=registerClock(s.snapshot,s.state);
  renderedHeld=held;
  rows=filterEvents(s.snapshot?.events??[],{hours:Number($('hours').value),minimum:$('minimum').value===''?null:Number($('minimum').value),local,radius:local?.radius,now});
  if(query)rows=rows.filter(event=>matchesQuery(event,query));
  if(area)rows=rows.filter(event=>boxContains(area,event));
  if(reviewedOnly)rows=rows.filter(e=>e.status==='reviewed');
  if(!rows.some(e=>e.id===selected))selected=null;
  setStatuses();drawAreaStatus();drawBands();drawList();drawDetail();drawPlaces();drawComparison();drawHistory();maybeNotify();
  const defer=()=>{drawMap();drawWave();drawForecast();drawAdvice();};
  if(typeof requestAnimationFrame==='function')requestAnimationFrame(defer);else setTimeout(defer,0);
}
async function fetchUSGS(){
  const r=await fetch(FEED,{signal:AbortSignal.timeout(12000),credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});
  if(!r.ok){const hint=r.headers.get('Retry-After');const seconds=Number(hint);const delay=hint?(Number.isFinite(seconds)?seconds*1000:Date.parse(hint)-Date.now()):0;
    const e=new Error('Dati non disponibili');e.status=r.status;e.wait=r.status===429||r.status===503?Math.max(60000,Number.isFinite(delay)?delay:0):null;throw e;}
  const rawText=await r.text(), time=Date.now();
  let raw;try{raw=JSON.parse(rawText);}catch{throw new TypeError('Invalid feed JSON');}
  // Split the large JSON parse and the normalisation into two macrotasks.
  await yieldTask();
  const parsed=normalize(raw,time);
  // Do not replace good data with an unusable batch or present retained data as a fresh fetch.
  if(parsed.invalid>0 && parsed.events.length===0)throw new Error('Feed contains no usable earthquake records');
  return{parsed,raw,rawText,time};
}
async function fetchINGVCatalogue(){
  try{return{parsed:await fetchINGV()};}
  catch(e){
    if(e?.status===429||e?.status===503){const h=e.retryAfter,sec=Number(h);const delay=h?(Number.isFinite(sec)?sec*1000:Date.parse(h)-Date.now()):0;e.wait=Math.max(60000,Number.isFinite(delay)?delay:0);}
    throw e;
  }
}
async function fetchEMSCCatalogue(){
  try{return{parsed:await fetchEMSC()};}
  catch(e){
    if(e?.status===429||e?.status===503){const h=e.retryAfter,sec=Number(h);const delay=h?(Number.isFinite(sec)?sec*1000:Date.parse(h)-Date.now()):0;e.wait=Math.max(60000,Number.isFinite(delay)?delay:0);}
    throw e;
  }
}
function fetchFor(target){return target==='INGV'?fetchINGVCatalogue():target==='EMSC'?fetchEMSCCatalogue():fetchUSGS();}
async function loadCatalog(target=catalog){
  const store=storeFor(target);
  if(store.busy||Date.now()<store.nextRequest)return{deduped:true,catalog:target};
  const mySeq=++store.seq;
  store.busy=true;store.lastError=null;
  if(target===catalog)setStatuses();
  try{
    const got=await fetchFor(target);
    if(store.seq!==mySeq)return{stale:true,catalog:target};
    // A response whose window ends before the saved copy is older data, not a fresh fetch.
    if(store.snapshot&&windowEnd(got.parsed)<windowEnd(store.snapshot))throw new Error('Feed is older than saved data');
    store.snapshot=got.parsed;
    // For USGS the feed text is already JSON: embed it without re-serialising the whole payload.
    const cacheValue=target==='USGS'&&got.rawText?`{"raw":${got.rawText},"time":${got.time}}`:JSON.stringify(target==='USGS'?{raw:got.raw,time:got.time}:got.parsed);
    // Keep the large storage writes and revision bookkeeping out of the render task.
    nextTask(()=>put(cacheKeyFor(target),cacheValue));
    nextTask(()=>{const recorded=recordSnapshot(revisionLog,got.parsed.events??[],Date.now());revisionLog=recorded.log;put(REVISION_KEY,JSON.stringify(revisionLog));});
    store.failures=0;store.nextRequest=Date.now()+AUTO_REFRESH_MS;store.state='ready';
    if(target===catalog){scoped=null;if(!rows.some(e=>e.id===selected))selected=null;}
    return{ok:true,catalog:target,changed:0};
  }catch(e){
    if(store.seq!==mySeq)return{stale:true,catalog:target};
    store.failures++;
    store.lastError=e?.message??String(e);
    store.nextRequest=Math.max(store.nextRequest,Date.now()+(e?.wait??Math.min(900000,60000*2**Math.min(4,store.failures-1))));
    store.state='error';
    return{error:true,catalog:target,message:store.lastError};
  }
  finally{
    if(store.seq===mySeq)store.busy=false;
    if(target===catalog)nextTask(render);
  }
}
async function load(){return loadCatalog(catalog);}

// --- watchlist, notifications, sharing -------------------------------------
function persistPlaces(){put(PLACES_KEY,serialisePlaces(places));}
function notice(message,{reload=false}={}){
  $('sw-message').textContent=message;$('sw-status').hidden=!message;$('sw-reload').hidden=!reload;
  clearTimeout(noticeTimer);if(message)noticeTimer=setTimeout(()=>{$('sw-status').hidden=true;$('sw-reload').hidden=true;},12000);
}
function drawPlaces(){
  const host=$('places-list'),all=S().snapshot?.events??[];
  host.replaceChildren();
  $('places-empty').hidden=places.length>0;
  for(const place of places){
    const li=el('li'),info=el('div'),title=el('strong',place.name);
    const fresh=unseenCount(place,all);
    const meta=el('span');meta.className='place-meta';
    meta.textContent=`${formatNumber(place.lat,lang,3)}° / ${formatNumber(place.lon,lang,3)}° · ${formatDistance(place.radius,unit,lang)}${place.minMag===null?'':` · M ≥ ${num(place.minMag,1)}`}`;
    const badge=el('span',fresh?`${t('newSince')}: ${formatNumber(fresh,lang,0)}`:t('newSinceNone'));badge.className=fresh?'badge fresh':'badge';
    info.append(title,meta,badge);
    info.append(placeEventList(place));
    const actions=el('div');actions.className='place-actions';
    const apply=el('button',t('applyPlace'));apply.type='button';apply.addEventListener('click',()=>applyPlace(place));
    const timeline=el('button',t('history'));timeline.type='button';timeline.addEventListener('click',()=>{historyPlace=place.id;drawHistory();$('history').scrollIntoView({block:'start'});});
    const remove=el('button',t('removePlace'));remove.type='button';remove.addEventListener('click',()=>{places=removeSavedPlace(places,place.id);if(historyPlace===place.id)historyPlace=null;persistPlaces();drawPlaces();drawHistory();notice(t('placeRemoved'));});
    actions.append(apply,timeline,remove);li.append(info,actions);host.append(li);
  }
}
function applyPlace(place){
  local={lat:place.lat,lon:place.lon,radius:place.radius};
  localMessage=put('local',JSON.stringify(local))?'localOn':'localMemory';
  setLocalFields();scoped=null;perPage=24;
  const w=Math.max(12,Math.min(180,place.radius/25));view(place.lon+180-w/2,90-place.lat-w/4,w);
  render();$('events').focus();
  const fresh=unseenCount(place,S().snapshot?.events??[]);
  $('places-status').textContent=`${place.name} · ${fresh?`${t('newSince')}: ${formatNumber(fresh,lang,0)}`:t('newSinceNone')}`;
}
// --- estimated arrival, official forecast, advice, share card --------------
function distanceFromPlace(place,event){const rad=Math.PI/180,y=(event.lat-place.lat)*rad,x=(event.lon-place.lon)*rad;const h=Math.sin(y/2)**2+Math.cos(place.lat*rad)*Math.cos(event.lat*rad)*Math.sin(x/2)**2;return 6371.0088*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));}
function placeEventList(place){
  const near=rows.filter(event=>distanceFromPlace(place,event)<=place.radius).slice().sort((a,b)=>b.time-a.time);
  const wrap=el('div');wrap.className='place-events';
  if(!near.length){wrap.append(el('p',t('placeNoEvents')));return wrap;}
  wrap.append(el('strong',t('placeEvents')));
  for(const event of near.slice(0,3)){
    const km=distanceFromPlace(place,event),estimate=arrivalEstimate({distanceKm:km,originTime:event.time});
    const row=el('p');
    row.textContent=`${dt(event.time)} · ${event.mag==null?t('notProvided'):'M '+num(event.mag)} · ${event.name||event.originalId} · ${formatDistance(km,unit,lang)}${estimate?` · P ${t('waveIn',{t:formatDuration(Math.max(0,estimate.pRemainingMs),lang)})}`:''}`;
    wrap.append(row);
  }
  return wrap;
}
function drawWave(now=Date.now()){
  const panel=$('wave-panel'),body=$('wave-body'),event=selectedEvent();
  if(!event){panel.hidden=true;body.replaceChildren();return;}
  panel.hidden=false;
  if(!local){body.replaceChildren(el('p',t('waveNeedPlace')));return;}
  const km=distance(local,event),estimate=arrivalEstimate({distanceKm:km,originTime:event.time,now});
  if(!estimate){body.replaceChildren(el('p',t('notProvided')));return;}
  const dl=el('dl'),add=(key,value)=>dl.append(el('dt',t(key)),el('dd',value));
  const describe=(seconds,remaining,arrived)=>`${formatDuration(seconds*1000,lang)} · ${arrived?t('waveArrived'):t('waveIn',{t:formatDuration(Math.max(0,remaining),lang)})}`;
  add('waveDistance',formatDistance(km,unit,lang));
  add('waveP',describe(estimate.pSeconds,estimate.pRemainingMs,estimate.pArrived));
  add('waveS',describe(estimate.sSeconds,estimate.sRemainingMs,estimate.sArrived));
  body.replaceChildren(dl);
}
let forecastState={key:null,state:'idle',data:null,reason:null};
function forecastList(result){
  const wrap=el('div');
  wrap.append(el('p',`${t('forecastUpdated')}: ${dt(result.updated)}`));
  for(const window of result.forecast.windows){
    const block=el('div');block.className='forecast-window';
    block.append(el('strong',window.label||t('forecastWindow')),el('span',` · ${dt(window.start)} – ${dt(window.end)}`));
    const ul=el('ul');
    for(const bin of window.bins.slice().sort((a,b)=>a.magnitude-b.magnitude))ul.append(el('li',`${t('forecastProb',{m:num(bin.magnitude,1)})}: ${formatNumber(bin.probability*100,lang,1)}%`));
    block.append(ul);wrap.append(block);
  }
  if(result.forecast.model)wrap.append(el('p',`${t('forecastModel')}: ${result.forecast.model}`));
  return wrap;
}
function drawForecast(){
  const panel=$('forecast-panel'),body=$('forecast-body'),button=$('forecast-load'),hint=$('forecast-source'),event=selectedEvent();
  if(!event){panel.hidden=true;body.replaceChildren();return;}
  panel.hidden=false;
  if(forecastState.key!==event.id)forecastState={key:event.id,state:'idle',data:null,reason:null};
  const usable=!!forecastQueryURL(event),showing=forecastState.state==='available';
  button.hidden=showing;button.disabled=forecastState.state==='loading'||!usable;
  button.textContent=t(forecastState.state==='loading'?'forecastLoading':'forecastLoad');
  hint.hidden=!showing;
  body.replaceChildren();
  if(showing){body.append(forecastList(forecastState.data));return;}
  if(!usable){body.append(el('p',t('forecastNotUsgs')));return;}
  if(forecastState.state==='unavailable')body.append(el('p',t('forecastUnavailable')));
  if(forecastState.state==='error')body.append(el('p',t('forecastFailed')));
}
async function loadForecast(){
  const event=selectedEvent();if(!event||!forecastQueryURL(event))return;
  forecastState={key:event.id,state:'loading',data:null,reason:null};drawForecast();
  try{
    const result=await fetchForecast(event);
    if(selectedEvent()?.id!==event.id)return;
    forecastState=result.state==='available'?{key:event.id,state:'available',data:result,reason:null}:{key:event.id,state:'unavailable',data:null,reason:result.state};
  }catch{forecastState={key:event.id,state:'error',data:null,reason:'failed'};}
  drawForecast();
}
const ADVICE_PAIRS=[['adviceIndoor','adviceIndoorText'],['adviceOutdoor','adviceOutdoorText'],['adviceCar','adviceCarText'],['adviceAfter','adviceAfterText']];
function drawAdvice(){
  const panel=$('advice-panel'),body=$('advice-body'),button=$('advice-toggle'),event=selectedEvent();
  if(!event){panel.hidden=true;body.hidden=true;button.setAttribute('aria-expanded','false');return;}
  panel.hidden=false;
  const open=button.getAttribute('aria-expanded')==='true';
  button.textContent=t(open?'adviceClose':'adviceDo');
  body.hidden=!open;
  if(!open){body.replaceChildren();return;}
  const dl=el('dl');
  for(const [label,text] of ADVICE_PAIRS)dl.append(el('dt',t(label)),el('dd',t(text)));
  body.replaceChildren(dl);
}
const escapeXML=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
function cardSVG(event){
  const model=cardModel(event);if(!model)return null;
  const width=1080,height=1350,pad=64,mapWidth=width-2*pad,scale=mapWidth/360,mapHeight=180*scale,mapY=760;
  const name=model.name||t('notProvided');
  const magnitude=model.mag==null?t('notProvided'):`M ${formatNumber(model.mag,lang,1)}${model.magType?` (${model.magType})`:''}`;
  const rows=[
    [t('eventTime'),dt(model.time)],
    [t('depth'),model.depthKm==null?t('notProvided'):formatDepth(model.depthKm,unit,lang)],
    [t('epicentre'),model.lat==null||model.lon==null?t('notProvided'):`${formatNumber(model.lat,lang,3)}° / ${formatNumber(model.lon,lang,3)}°`],
    [t('source'),model.source||t('notProvided')],
    [t('state'),model.status?t(model.status):t('notProvided')],
  ];
  const dot=model.mapPoint?`<circle cx="${(model.mapPoint.x*360*scale).toFixed(2)}" cy="${(model.mapPoint.y*180*scale).toFixed(2)}" r="14" fill="#b64d00" stroke="#ffffff" stroke-width="4"/>`:'';
  const lines=rows.map((row,index)=>`<text x="${pad}" y="${480+index*54}" font-size="30" fill="#445b53">${escapeXML(row[0])}</text><text x="${pad+300}" y="${480+index*54}" font-size="30" fill="#172824">${escapeXML(row[1])}</text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXML(name)}"><rect width="${width}" height="${height}" fill="#f6f6ee"/><rect width="${width}" height="300" fill="#123c37"/><text x="${pad}" y="120" font-size="30" letter-spacing="6" fill="#d2e6dc" font-family="system-ui,sans-serif">EARTHGUARD</text><text x="${pad}" y="250" font-size="96" font-weight="700" fill="#ffffff" font-family="system-ui,sans-serif">${escapeXML(magnitude)}</text><text x="${width-pad}" y="250" text-anchor="end" font-size="30" fill="#d2e6dc" font-family="system-ui,sans-serif">${escapeXML(model.source||'')}</text><text x="${pad}" y="380" font-size="44" fill="#172824" font-family="system-ui,sans-serif">${escapeXML(name)}</text>${lines}<g transform="translate(${pad} ${mapY})"><rect width="${mapWidth}" height="${mapHeight}" fill="#d1e4df"/><g transform="scale(${scale})"><path d="${land}" fill="#adc7b6" stroke="#527668" stroke-width="0.35"/>${dot}</g></g><text x="${pad}" y="${mapY+mapHeight+60}" font-size="26" fill="#445b53" font-family="system-ui,sans-serif">${escapeXML(t('waveDisclaimer'))}</text><text x="${pad}" y="${mapY+mapHeight+110}" font-size="26" fill="#445b53" font-family="system-ui,sans-serif">${escapeXML(model.id||'')}</text></svg>`;
}
function downloadBlob(blob,filename){
  const url=URL.createObjectURL(blob),link=el('a');link.href=url;link.download=filename;link.rel='noopener';
  document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
async function cardBlob(event,type){
  const svg=cardSVG(event);if(!svg)return null;
  if(type==='image/svg+xml')return new Blob([svg],{type});
  const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
  try{
    const image=new Image();
    await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=url;});
    const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1350;
    canvas.getContext('2d').drawImage(image,0,0);
    return await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  }finally{URL.revokeObjectURL(url);}
}
async function shareCard(){
  const event=selectedEvent();if(!event)return;
  try{
    const blob=await cardBlob(event,'image/png');
    if(!blob){notice(t('shareFailed'));return;}
    const name=`${cardFilename(event)}.png`,file=new File([blob],name,{type:'image/png'});
    if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:event.name||event.originalId});notice(t('shareSaved'));}
    else{downloadBlob(blob,name);notice(t('shareSaved'));}
  }catch{notice(t('shareFailed'));}
}
async function downloadCard(){
  const event=selectedEvent();if(!event)return;
  try{
    const blob=await cardBlob(event,'image/svg+xml');
    if(!blob){notice(t('shareFailed'));return;}
    downloadBlob(blob,`${cardFilename(event)}.svg`);notice(t('shareSaved'));
  }catch{notice(t('shareFailed'));}
}
function maybeNotify(){
  if(!notifyEnabled||!('Notification' in window)||Notification.permission!=='granted')return;
  const s=S();if(s.state!=='ready'||!s.snapshot||!places.length)return;
  const key=`${s.snapshot.source}:${s.snapshot.acquired}`;
  if(key===lastNotifiedKey)return;lastNotifiedKey=key;
  const batch=notificationBatch(places,s.snapshot.events??[],notified,3);
  if(!batch.length)return;
  try{new Notification(t('notifyTitle'),{body:t('notifyBody',{n:batch.length}),tag:'earthguard-batch',silent:true});}catch{return;}
  for(const item of batch)notified.add(item.event.id);
  put('notified',JSON.stringify([...notified].slice(-500)));
  $('places-status').textContent=t('notificationOn');
}
async function copyPermalink(){
  const e=selectedEvent();if(!e)return;
  const link=permalinkFor(e);
  if(!link){notice(t('invalidPermalink'));return;}
  try{history.replaceState(null,'',link);}catch{}
  try{await navigator.clipboard.writeText(new URL(link,location.href).href);notice(t('copied'));}
  catch{notice(t('copyFail'));}
}
function exportCurrent(){
  const events=rows.length?rows:(S().snapshot?.events??[]);
  const payload=exportJSON(events,{source:catalog,snapshot:S().snapshot,lang,unit,now:Date.now()});
  try{
    const blob=new Blob([payload],{type:'application/json'});
    const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=exportFilename(catalog,Date.now());a.rel='noopener';
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
    notice(t('exported'));
  }catch{notice(t('exportFailed'));}
}
function applyPermalink({announce=true}={}){
  const reference=parsePermalink(location.hash);
  if(!reference)return false;
  const snapshot=stores[reference.source]?.snapshot;
  const event=findEvent(snapshot?.events,reference);
  if(!event){if(announce)notice(t('eventNotFound'));return false;}
  if(catalog!==reference.source){catalog=reference.source;put('catalog',catalog);tr();}
  $('hours').value='168';$('minimum').value='';reviewedOnly=false;$('reviewed').checked=false;
  query='';$('search').value='';area=null;areaMode=false;
  local=null;put('local',null);setLocalFields();scoped=null;perPage=24;
  render();choose(event);if(announce)notice(t('permalink'));
  return true;
}

// --- boot ------------------------------------------------------------------
try{stores.USGS.snapshot=restoreUSGS(JSON.parse(get('snapshot')));}catch{}
try{stores.INGV.snapshot=restoreINGV(JSON.parse(get('snapshot.ingv')));}catch{}
try{stores.EMSC.snapshot=restoreEMSC(JSON.parse(get('snapshot.emsc')));}catch{}
$('land').setAttribute('d',land);const grid=$('grid');for(let x=0;x<=360;x+=30)grid.append(svg('line',{x1:x,y1:0,x2:x,y2:180}));for(let y=0;y<=180;y+=30)grid.append(svg('line',{x1:0,y1:y,x2:360,y2:y}));
$('language').addEventListener('change',e=>{const v=e.target.value;storedPref=v;lang=asLang(v);put('lang',v);tr();render();});
$('theme').addEventListener('change',e=>{theme=e.target.value;put('theme',theme);setTheme();});
$('catalog').addEventListener('change',e=>{const next=CATALOGUES.includes(e.target.value)?e.target.value:'USGS';if(next===catalog)return;catalog=next;put('catalog',catalog);perPage=24;scoped=null;selected=null;tr();render();load();});
for(const id of ['hours','minimum','reviewed','units','timezone','color-by'])$(id).addEventListener('change',()=>{
  if(id==='reviewed'){reviewedOnly=$('reviewed').checked;put('reviewed',reviewedOnly?'1':'0');}
  if(id==='units'){unit=normalizeUnit($('units').value);put('units',unit);}
  if(id==='timezone'){timeZone=safeTimeZone($('timezone').value);put('timezone',timeZone);}
  if(id==='color-by'){colorBy=$('color-by').value==='depth'?'depth':'magnitude';put('colorBy',colorBy);}
  perPage=24;scoped=null;render();
});
$('hours').addEventListener('input',()=>{$('hours-out').textContent=`${Number($('hours').value)} h`;});
$('order').addEventListener('change',e=>{order=e.target.value==='magnitude'?'magnitude':'recent';put('order',order);perPage=24;drawList();list.scrollTop=0;});
$('more').addEventListener('click',()=>{const previous=perPage;perPage+=24;drawList();list.children[previous]?.firstElementChild?.focus();});
$('refresh').addEventListener('click',load);$('out').addEventListener('click',()=>zoom(1.7));$('in').addEventListener('click',()=>zoom(.6));$('reset').addEventListener('click',resetView);
map.addEventListener('keydown',e=>{if(e.key==='Escape'&&areaMode){areaMode=false;areaDrag=null;drawMap();render();return;}if(e.target!==map||areaMode)return;const a={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(a){e.preventDefault();view(box.x+a[0]*box.w*.16,box.y+a[1]*box.h*.16,box.w);}});
function mapPoint(event){
  const rect=map.getBoundingClientRect();
  return {x:box.x+((event.clientX-rect.left)/Math.max(1,rect.width))*box.w,y:box.y+((event.clientY-rect.top)/Math.max(1,rect.height))*box.h};
}
function paintAreaRect(a,b){
  const selection=$('selection');
  selection.setAttribute('x',Math.min(a.x,b.x));selection.setAttribute('y',Math.min(a.y,b.y));
  selection.setAttribute('width',Math.abs(a.x-b.x));selection.setAttribute('height',Math.abs(a.y-b.y));
  selection.hidden=false;
}
let drag=null;
map.addEventListener('pointerdown',e=>{
  if(e.button!==0||e.target.closest('.mark'))return;
  if(areaMode){e.preventDefault();const point=mapPoint(e);areaDrag={id:e.pointerId,a:point,b:point};map.setPointerCapture(e.pointerId);paintAreaRect(point,point);return;}
  const move=box.w/map.getBoundingClientRect().width;drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:box.x,top:box.y,move};map.setPointerCapture(e.pointerId);
});
map.addEventListener('pointermove',e=>{
  if(areaDrag?.id===e.pointerId){areaDrag.b=mapPoint(e);paintAreaRect(areaDrag.a,areaDrag.b);return;}
  if(drag?.id===e.pointerId)view(drag.left-(e.clientX-drag.x)*drag.move,drag.top-(e.clientY-drag.y)*drag.move,box.w);
});
function endPointer(e){
  if(areaDrag&&areaDrag.id===e.pointerId){
    const {a,b}=areaDrag;areaDrag=null;
    const next=normalizeBox(mapPointToWgs84(a.x,a.y),mapPointToWgs84(b.x,b.y));
    if(next){area=next;areaMode=false;perPage=24;scoped=null;render();}else{drawMap();}
    return;
  }
  drag=null;
}
for(const k of ['pointerup','pointercancel','lostpointercapture'])map.addEventListener(k,endPointer);
$('local-form').addEventListener('submit',e=>{e.preventDefault();const p=parseLocal($('latitude').value,$('longitude').value,$('radius').value);if(!p){localMessage='badLocal';setStatuses();return;}local=p;scoped=null;perPage=24;localMessage=put('local',JSON.stringify(p))?'localOn':'localMemory';const w=Math.max(12,Math.min(180,p.radius/25));view(p.lon+180-w/2,90-p.lat-w/4,w);render();});
$('clear').addEventListener('click',()=>{local=null;localMessage='localOff';put('local',null);setLocalFields();resetView();render();});
$('geolocate').addEventListener('click',()=>{if(!navigator.geolocation){localMessage='geoFail';setStatuses();return;}localMessage='geoWait';setStatuses();navigator.geolocation.getCurrentPosition(({coords})=>{$('latitude').value=coords.latitude.toFixed(4);$('longitude').value=coords.longitude.toFixed(4);localMessage='geoReady';setStatuses();},()=>{localMessage='geoFail';setStatuses();},{timeout:10000,maximumAge:0});});
$('search').addEventListener('input',e=>{
  const value=e.target.value;
  clearTimeout(searchTimer);
  searchTimer=setTimeout(()=>{query=value;perPage=24;scoped=null;render();},120);
});
$('area-toggle').addEventListener('click',()=>{areaMode=!areaMode;if(areaMode)area=null;drawMap();render();});
$('area-clear').addEventListener('click',()=>{area=null;areaMode=false;render();});
$('compare').closest('details')?.addEventListener('toggle',()=>{if($('compare').closest('details').open)drawComparison();});
$('compare-a').addEventListener('change',e=>{compareA=e.target.value;drawComparison();});
$('compare-b').addEventListener('change',e=>{compareB=e.target.value;drawComparison();});
$('history-close').addEventListener('click',()=>{historyPlace=null;$('history').hidden=true;});
$('place-form').addEventListener('submit',e=>{
  e.preventDefault();
  const result=addSavedPlace(places,{name:$('place-name').value,lat:$('place-lat').value,lon:$('place-lon').value,radius:$('place-radius').value,minMag:$('place-minmag').value},Date.now());
  if(result.error){$('places-status').textContent=t(result.error);return;}
  places=result.places;
  const added=places.find(p=>p.id===result.id);
  if(added){const latest=eventsNear(added,S().snapshot?.events??[]).reduce((max,event)=>Math.max(max,event.time),0);if(latest)places=places.map(p=>p.id===added.id?{...p,lastVisit:latest}:p);}
  persistPlaces();drawPlaces();
  $('places-status').textContent=t('placeSaved');
  $('place-name').value='';
});
$('notify').addEventListener('click',async()=>{
  if(notifyEnabled){notifyEnabled=false;put('notify','0');setStatuses();$('places-status').textContent=t('notifyOff');return;}
  if(!('Notification' in window)){$('places-status').textContent=t('notifyUnsupported');return;}
  let permission=Notification.permission;
  if(permission==='default'){try{permission=await Notification.requestPermission();}catch{permission='denied';}}
  if(permission!=='granted'){$('places-status').textContent=t('notifyDenied');return;}
  notifyEnabled=true;put('notify','1');setStatuses();$('places-status').textContent=t('notifyOn');maybeNotify();
});
addEventListener('pagehide',()=>{
  const all=S().snapshot?.events??[];
  places=places.map(place=>{const latest=eventsNear(place,all).reduce((max,event)=>Math.max(max,event.time),0);return latest>place.lastVisit?{...place,lastVisit:latest}:place;});
  persistPlaces();
});
const initialPermalink=parsePermalink(location.hash);
if(initialPermalink&&CATALOGUES.includes(initialPermalink.source)){catalog=initialPermalink.source;put('catalog',catalog);}
new ResizeObserver(drawMap).observe(map);tr();setTheme();syncControls();setLocalFields();nextTask(render);
// Intl warm-up: build the formatters while the feed is still loading, not during the first render.
nextTask(()=>{dt(Date.now());formatAge(0,lang);formatDistance(1,unit,lang);formatDuration(1000,lang);});
const initialPermalinkFound=initialPermalink?applyPermalink({announce:false}):false;
load().then(()=>{updateOfflineStatus();if(initialPermalink&&!initialPermalinkFound)applyPermalink({announce:true});});
addEventListener('hashchange',()=>applyPermalink());
function tick(){
  const s=S(),now=Date.now(),age=secondsSince(s.snapshot?anchorOf(s.snapshot):null,now);
  const el=$('freshness');
  const ageMin=age===null?null:Math.floor(age/60);
  let label=age===null?'':t('updatedAgo',{n:age})+' · '+catalog;
  let cls='';
  if(ageMin!==null && ageMin>30){cls='freshness danger';label=t('dataOld')+' · '+catalog;}
  else if(ageMin!==null && ageMin>10){cls='freshness warn';label=t('dataAging',{n:ageMin})+' · '+catalog;}
  if(el.textContent!==label)el.textContent=label;
  el.className=cls;
  $('refresh-pause').hidden=!document.hidden;
  if(renderedHeld!==registerClock(s.snapshot,s.state).held)render();else setStatuses();
  if(!document.hidden)drawWave(now);
  updateOfflineStatus();
  if(autoRefreshDue({visible:!document.hidden,online:navigator.onLine,nextRequest:s.nextRequest,now}))load();
}
setInterval(tick,1000);
addEventListener('visibilitychange',()=>{if(!document.hidden)tick();else $('refresh-pause').hidden=false;});
$('forecast-load').addEventListener('click',loadForecast);
$('advice-toggle').addEventListener('click',()=>{const button=$('advice-toggle');button.setAttribute('aria-expanded',button.getAttribute('aria-expanded')==='true'?'false':'true');drawAdvice();});

// Service worker: register after the first paint, never skip the waiting phase
// on our own. Installation pre-caches the shell and is not needed to render.
if('serviceWorker' in navigator){
  const announce=()=>notice(t('swUpdated'),{reload:true});
  const registerWorker=()=>navigator.serviceWorker.register('./sw.js').then(registration=>{
    if(registration.waiting&&navigator.serviceWorker.controller)announce();
    registration.addEventListener('updatefound',()=>{
      const worker=registration.installing;
      worker?.addEventListener('statechange',()=>{if(worker.state==='installed'&&navigator.serviceWorker.controller)announce();});
    });
    $('sw-reload').addEventListener('click',()=>{
      reloading=true;registration.waiting?.postMessage({type:'SKIP_WAITING'});
      if(!registration.waiting)location.reload();
    });
  }).catch(()=>{});
  const scheduleWorker=()=>setTimeout(registerWorker,0);
  if(document.readyState==='complete')scheduleWorker();else addEventListener('load',scheduleWorker,{once:true});
  navigator.serviceWorker.addEventListener('message',event=>{if(event.data?.type==='CACHE_RECOVERED')notice(t('swCacheRecovered'));});
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(reloading)location.reload();});
}
addEventListener('offline',()=>notice(t('swOffline')));
addEventListener('online',()=>notice(t('swOnline')));
if(!navigator.onLine)notice(t('swOffline'));

{
  const banner=document.createElement('div');
  banner.id='install-banner';
  banner.className='install-banner';
  banner.hidden=true;
  banner.style.cssText='position:fixed;bottom:0;left:0;right:0;background:#123c37;color:#f6f6ee;padding:12px 16px;text-align:center;z-index:9999;box-shadow:0 -2px 8px rgba(0,0,0,0.2);font-size:14px;';
  const promptSpan=document.createElement('span');
  promptSpan.className='install-prompt';
  const installBtn=document.createElement('button');
  installBtn.type='button';
  installBtn.className='install-btn';
  installBtn.style.cssText='margin-left:12px;background:#1f6f5c;color:#fff;border:none;border-radius:6px;padding:8px 14px;font-size:14px;cursor:pointer;min-height:44px;';
  banner.append(promptSpan,installBtn);
  document.body.append(banner);
  let deferredInstallPrompt=null;
  const displayModes=['standalone','window-controls-overlay','minimal-ui','fullscreen'];
  const isInstalledMode=()=>displayModes.some(mode=>{try{return window.matchMedia(`(display-mode: ${mode})`).matches;}catch{return false;}})||navigator.standalone===true;
  const show=()=>{if(isInstalledMode()||!deferredInstallPrompt){hide();return;}promptSpan.textContent=t('installPrompt');installBtn.textContent=t('installButton');banner.hidden=false;installBtn.disabled=false;};
  const hide=()=>{banner.hidden=true;installBtn.disabled=true;};
  const update=()=>{if(isInstalledMode()){deferredInstallPrompt=null;hide();}else if(deferredInstallPrompt)show();else hide();};
  window.addEventListener('beforeinstallprompt',event=>{deferredInstallPrompt=event;try{event.preventDefault();}catch{}update();});
  installBtn.addEventListener('click',async()=>{if(deferredInstallPrompt){try{await deferredInstallPrompt.prompt();deferredInstallPrompt=null;}catch{}hide();}});
  window.addEventListener('appinstalled',()=>{deferredInstallPrompt=null;hide();});
  for(const mode of displayModes){try{const mq=window.matchMedia(`(display-mode: ${mode})`);if(mq?.addEventListener)mq.addEventListener('change',update);}catch{}}
  try{if(window.matchMedia('(display-mode: standalone)').addEventListener)window.matchMedia('(display-mode: standalone)').addEventListener('change',update);}catch{}
  update();
}



// Simple bottom navigation.
const bottomNav = document.querySelector('.bottom-nav');
if (bottomNav) {
  const targets = { events: document.getElementById('events'), map: document.querySelector('.mapbox'), sources: document.getElementById('sources') };
  const setActive = (name) => bottomNav.querySelectorAll('button').forEach(btn => btn.classList.toggle('active', btn.dataset.target === name));
  bottomNav.querySelectorAll('button').forEach(btn => btn.addEventListener('click', () => {
    const el = targets[btn.dataset.target];
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setActive(btn.dataset.target);
  }));
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      const visible = entries.filter(e => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      const name = visible.target === targets.map ? 'map' : visible.target === targets.sources ? 'sources' : 'events';
      setActive(name);
    }, { threshold: [0.25, 0.5] });
    Object.values(targets).forEach(el => { if (el) io.observe(el); });
  }
}

function updateOfflineStatus(){
  const el=$('offline-status'), msg=$('offline-message');
  if(!el||!msg)return;
  if(navigator.onLine){el.hidden=true;return;}
  const snap=S().snapshot;
  const date=snap?.acquired?dt(snap.acquired):t('notProvided');
  msg.textContent=t('offlineSaved',{date});
  el.hidden=false;
}
const offlineRetry=$('offline-retry');
if(offlineRetry)offlineRetry.addEventListener('click',()=>{updateOfflineStatus();load();});
addEventListener('offline',updateOfflineStatus);
addEventListener('online',()=>{$('offline-status').hidden=true;});
updateOfflineStatus();
