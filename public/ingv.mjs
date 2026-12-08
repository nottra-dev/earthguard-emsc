// INGV ISIDe preferred event observations, not event revision history.
export const INGV_CREDIT='ISIDe Working Group (2007), INGV';
export const INGV_DOI='https://doi.org/10.13127/ISIDE';
export const INGV_LICENSE='https://creativecommons.org/licenses/by/4.0/';
export const INGV_LIMIT=200;
const API='https://webservices.ingv.it/fdsnws/event/1/query';
const FIELDS=['EventID','Time','Latitude','Longitude','Depth/Km','Author','MagType','Magnitude','EventLocationName','EventType'];
const text=s=>s && !['-','--','null'].includes(s.toLowerCase()) ? s.slice(0,250) : null;
const number=s=>s && /^[-+]?\d+(?:\.\d+)?(?:e[-+]?\d+)?$/i.test(s) && Number.isFinite(Number(s)) ? Number(s) : null;
function time(s){
  const m=/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,9}))?Z?$/.exec(s??'');
  if(!m)return null;
  const stamp=Date.parse(`${m[1]}.${(m[2]??'').padEnd(3,'0').slice(0,3)}Z`);
  return Number.isFinite(stamp)&&new Date(stamp).toISOString().startsWith(m[1]+'.')?stamp:null;
}
export function ingvQuery(asOf=Date.now()){
  const day=86400000, utc=ms=>new Date(ms).toISOString().slice(0,19);
  return `${API}?${new URLSearchParams({starttime:utc(asOf-7*day),endtime:utc(asOf),format:'text',orderby:'time',eventtype:'earthquake',nodata:'204',minlatitude:'35',maxlatitude:'48',minlongitude:'5',maxlongitude:'20',minmagnitude:'2',limit:String(INGV_LIMIT+1)})}`;
}
export function parseINGV(body, acquired, queryEnd=acquired){
  const rows=body.trim().split(/\r?\n/);
  const head=rows.shift().replace(/^\uFEFF?\s*#\s*/u,'').split('|').map(x=>x.trim());
  if(new Set(head).size!==head.length||!FIELDS.every(f=>head.includes(f)))throw new TypeError('Unrecognized INGV event text header');
  const ix=Object.fromEntries(FIELDS.map(f=>[f,head.indexOf(f)]));
  const records=new Map(), seen=new Set();let invalid=0, skipped=0, duplicates=0;
  for(const row of rows.slice(0,INGV_LIMIT)){
    const cells=row.split('|').map(x=>x.trim());
    if(cells.length!==head.length){invalid++;continue;}
    const pick=k=>cells[ix[k]];
    if(pick('EventType').toLowerCase()!=='earthquake'){skipped++;continue;}
    const id=pick('EventID'), lat=number(pick('Latitude')),lon=number(pick('Longitude')),stamp=time(pick('Time'));
    if(!/^\d{1,25}$/.test(id)||lat===null||lon===null||Math.abs(lat)>90||Math.abs(lon)>180||stamp===null){invalid++;continue;}
    if(seen.has(id)){duplicates++;records.delete(id);continue;}
    seen.add(id);
    records.set(id,{id:`INGV:${id}`,originalId:id,source:'INGV',kind:'earthquake',lat,lon,time:stamp,depth:number(pick('Depth/Km')),mag:number(pick('Magnitude')),magType:text(pick('MagType')),name:text(pick('EventLocationName')),author:text(pick('Author')),acquired,updated:null,status:null,validation:'valid',url:`https://terremoti.ingv.it/en/event/${id}`});
  }
  if(rows.length&&!records.size)throw new TypeError('INGV feed returned rows but no usable events');
  return {source:'INGV',generated:null,acquired,queryEnd,invalid,skipped,duplicates,truncated:rows.length>INGV_LIMIT,events:[...records.values()].sort((a,b)=>b.time-a.time||a.id.localeCompare(b.id))};
}
export async function fetchINGV({fetcher=fetch,now=Date.now,signal=AbortSignal.timeout(12000)}={}){
  const queryEnd=now(), queryURL=ingvQuery(queryEnd);
  const response=await fetcher(queryURL,{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal});
  if(response.status===204)return {source:'INGV',generated:null,acquired:now(),queryEnd,queryURL,invalid:0,skipped:0,duplicates:0,truncated:false,events:[]};
  if(response.status!==200){const error=new Error(`INGV HTTP ${response.status}`);error.status=response.status;error.retryAfter=response.headers.get('Retry-After');throw error;}
  const body=await response.text();
  return {...parseINGV(body,now(),queryEnd),queryURL};
}

// A stored copy is not a network response. Validate the full snapshot before
// displaying it; rebuild the event link from its qualified catalogue ID.
export function restoreINGV(s) {
  const timestamp=x=>Number.isSafeInteger(x)&&x>0&&x<8.64e15;
  const count=x=>Number.isSafeInteger(x)&&x>=0;
  if(s?.source!=='INGV'||s.generated!==null||!timestamp(s.acquired)||!timestamp(s.queryEnd)
    ||s.queryEnd>s.acquired||![s.invalid,s.duplicates,s.skipped].every(count)
    ||typeof s.truncated!=='boolean'||!Array.isArray(s.events)||s.events.length>INGV_LIMIT
    ||(!s.events.length&&(s.invalid||s.duplicates||s.skipped||s.truncated)))return null;
  const ids=new Set(), nullableNumber=x=>x===null||Number.isFinite(x);
  const nullableText=x=>x===null||(typeof x==='string'&&x.length<=250);
  const events=[];
  for(const e of s.events){
    if(e?.source!=='INGV'||e.kind!=='earthquake'||typeof e.originalId!=='string'||!/^\d{1,25}$/.test(e.originalId)
      ||e.id!==`INGV:${e.originalId}`||ids.has(e.id)||!timestamp(e.time)||e.acquired!==s.acquired
      ||!Number.isFinite(e.lat)||Math.abs(e.lat)>90||!Number.isFinite(e.lon)||Math.abs(e.lon)>180
      ||![e.mag,e.depth].every(nullableNumber)||![e.name,e.magType,e.author].every(nullableText)
      ||e.updated!==null||e.status!==null||e.validation!=='valid')return null;
    ids.add(e.id);
    const {id,originalId,source,kind,time,acquired,lat,lon,mag,depth,name,magType,author,updated,status,validation}=e;
    events.push({id,originalId,source,kind,time,acquired,lat,lon,mag,depth,name,magType,author,updated,status,validation,url:`https://terremoti.ingv.it/en/event/${originalId}`});
  }
  const {source,generated,acquired,queryEnd,invalid,duplicates,skipped,truncated}=s;
  return {source,generated,acquired,queryEnd,invalid,duplicates,skipped,truncated,events:events.sort((a,b)=>b.time-a.time||a.id.localeCompare(b.id))};
}
