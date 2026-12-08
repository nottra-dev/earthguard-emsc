/** @typedef {{id:string, originalId:string, source:'USGS', kind:'earthquake', name:string|null, mag:number|null, magType:string|null, depth:number|null, lat:number, lon:number, time:number, updated:number|null, acquired:number, status:string|null, validation:'valid', url:string|null}} Event */
export const FEED = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_week.geojson';
export const MANUAL = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php';
export const STALE = 10*60*1000;
const number = x => typeof x === 'number' && Number.isFinite(x) ? x : null;
const text = x => typeof x === 'string' && x.trim() ? x.trim().slice(0,250) : null;
const timestamp = x => number(x) !== null && x > 0 && x < 8.64e15 ? x : null;
// USGS event pages use the validated event id as their only variable segment;
// deriving the URL avoids constructing an URL object for every feed feature.
export function eventURL(id, input) {
  return /^[a-z0-9_-]+$/i.test(id) ? `https://earthquake.usgs.gov/earthquakes/eventpage/${id}` : null;
}
export function normalize(payload, acquired=Date.now()) {
  if (payload?.type !== 'FeatureCollection' || !Array.isArray(payload.features) || timestamp(payload.metadata?.generated)===null) throw new TypeError('Invalid feed envelope');
  /** @type {Map<string,Event>} */ const unique = new Map(); let invalid=0, skipped=0, duplicates=0;
  for(const f of payload.features) {
    const p=f?.properties;
    if(f?.type!=='Feature' || !p || typeof p.type!=='string') {invalid++;continue;}
    if(p.type!=='earthquake'){skipped++;continue;}
    const key=text(f.id), a=f.geometry?.coordinates;
    const lon=number(a?.[0]), lat=number(a?.[1]), time=timestamp(p.time);
    if(!key || f.geometry?.type!=='Point' || !Array.isArray(a) || lon===null || lat===null || Math.abs(lon)>180 || Math.abs(lat)>90 || time===null){invalid++;continue;}
    const item={id:`USGS:${key}`,originalId:key,source:'USGS',kind:'earthquake',name:text(p.place),mag:number(p.mag),magType:text(p.magType),depth:number(a[2]),lat,lon,time,updated:timestamp(p.updated),acquired,status:text(p.status),validation:'valid',url:eventURL(key,p.url)};
    const old=unique.get(item.id); if(old)duplicates++;
    if(!old || (item.updated??0)>(old.updated??0))unique.set(item.id,item);
  }
  return {generated:payload.metadata.generated, acquired, invalid, skipped, duplicates, events:[...unique.values()].sort((a,b)=>b.time-a.time || a.id.localeCompare(b.id))};
}
export function distance(a,b){
  const rad=Math.PI/180, y=(b.lat-a.lat)*rad, x=(b.lon-a.lon)*rad;
  const h=Math.sin(y/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(x/2)**2;
  return 6371.0088*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));
}
export function filterEvents(events,{hours=24, minimum=null, local=null, radius=100, now=Date.now()}={}){
  return events.filter(e=>e.time>=now-hours*3600000 && e.time<=now+5*60000 && (minimum===null || (e.mag!==null && e.mag>=minimum)) && (!local || distance(local,e)<=radius));
}
export function parseLocal(lat,lon,radius){
  if([lat,lon,radius].some(x=>typeof x!=='string' || !x.trim()))return null;
  const a=Number(lat),b=Number(lon),r=Number(radius);
  return [a,b,r].every(Number.isFinite) && Math.abs(a)<=90 && Math.abs(b)<=180 && r>=1 && r<=2000 ? {lat:a,lon:b,radius:r} : null;
}
export function clusters(events, box, cell){
  const grouped=new Map();
  for(const e of events){ const x=e.lon+180, y=90-e.lat;
    if(x<box.x||x>box.x+box.w||y<box.y||y>box.y+box.h)continue;
    const k=`${Math.floor((x-box.x)/cell)}:${Math.floor((y-box.y)/cell)}`;
    const g=grouped.get(k)??{x:0,y:0,events:[]}; g.x+=x;g.y+=y;g.events.push(e);grouped.set(k,g);
  }
  return [...grouped.values()].map(g=>({...g,x:g.x/g.events.length,y:g.y/g.events.length}));
}

export function restoreUSGS(saved){
  if(!Number.isSafeInteger(saved?.time)||timestamp(saved.time)===null)return null;
  try{
    const snapshot=normalize(saved.raw,saved.time);
    return snapshot.invalid>0&&!snapshot.events.length?null:snapshot;
  }catch{return null;}
}

// Published magnitudes are shown as provided; this is not a conversion of scales.
export function orderEvents(events,order){
  const recent=(a,b)=>b.time-a.time||a.id.localeCompare(b.id);
  const magnitude=(a,b)=>{
    const left=Number.isFinite(a.mag),right=Number.isFinite(b.mag);
    return left&&right?(b.mag-a.mag||recent(a,b)):left!==right?(left?-1:1):recent(a,b);
  };
  return [...events].sort(order==='magnitude'?magnitude:recent);
}

// A retained catalogue uses its own coverage window, not wall-clock time or
// its later acquisition timestamp. Fresh data alone uses a rolling window.
export function catalogueWindowEnd(snapshot){return snapshot.generated??snapshot.queryEnd;}
export function registerClock(snapshot,state,now=Date.now()){
  if(!snapshot)return {at:now,held:false};
  const age=now-(snapshot.generated??snapshot.acquired);
  const held=state!=='ready'||age>STALE;
  return {at:held?catalogueWindowEnd(snapshot):now,held};
}
