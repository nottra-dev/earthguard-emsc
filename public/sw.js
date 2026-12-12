// Keep a controlled tab on one version of the static shell. Updates install
// alongside it and activate only when old clients are gone (no automatic skipWaiting).
const scope=new URL(self.registration.scope);
const PREFIX=`earthguard-shell-v:${encodeURIComponent(scope.pathname)}:`;
const CACHE=`${PREFIX}12`;
const SHELL=['./index.html','./style.css','./app.mjs','./domain.mjs','./i18n.mjs','./format.mjs','./uncertainty.mjs','./revisions.mjs','./places.mjs','./advisory.mjs','./export.mjs','./mapbands.mjs','./version.mjs','./search.mjs','./area.mjs','./compare.mjs','./history.mjs','./ingv.mjs','./emsc.mjs','./match.mjs','./coverage.mjs','./eventid.mjs','./world.mjs','./methodology.html','./methodology.mjs','./fonti.html','./fonti.mjs','./NOTICE.txt','./LICENSE.txt','./apple-touch-icon-180.png','./manifest.webmanifest','./waves.mjs','./refresh.mjs','./forecast.mjs','./sharecard.mjs','./icon.svg','./icon-192.png','./icon-512.png','./icon-maskable-512.png'];
const assets=new Map(SHELL.map(p=>[new URL(p,scope).pathname,new URL(p,scope).href]));
const index=new URL('./index.html',scope);
async function notifyRecovered(){
  try{const clients=await self.clients.matchAll();for(const client of clients)client.postMessage({type:'CACHE_RECOVERED'});}catch{}
}
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(cache=>cache.addAll([...assets.values()].map(url=>new Request(url,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)));
})()));
self.addEventListener('message',e=>{if(e.data?.type==='SKIP_WAITING')self.skipWaiting();});
self.addEventListener('fetch',e=>{
  const request=e.request,u=new URL(request.url);
  if(request.method!=='GET'||u.origin!==scope.origin)return;
  const navigation=request.mode==='navigate';
  const key=navigation?(u.pathname===scope.pathname||u.pathname===index.pathname?index.href:null):(!u.search?assets.get(u.pathname):null);
  if(!key)return;
  e.respondWith((async()=>{
    try{
      const cache=await caches.open(CACHE);
      let cached=null;
      try{cached=await cache.match(key);}catch{cached=null;}
      if(cached)return cached;
      const response=await fetch(request);
      return response;
    }catch{
      // A damaged cache store is deleted so the next visit can rebuild it.
      try{await caches.delete(CACHE);await notifyRecovered();}catch{}
      try{return await fetch(request);}catch{return Response.error();}
    }
  })());
});
