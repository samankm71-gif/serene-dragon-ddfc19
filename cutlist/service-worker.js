const CACHE_NAME='zibasazan-offline-v3';
const APP_FILES=['./','./index.html','./Zibasazan-Fronts-Preview.html','./drive-sync.js','./motivational-quotes.json','./manifest.json','./icon.svg','./zibasazan-icon-192.png','./zibasazan-icon-512.png'];
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(APP_FILES)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('zibasazan-offline-')&&key!==CACHE_NAME).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET')return;
 const url=new URL(request.url);
 if(url.origin!==self.location.origin)return;
 if(request.mode==='navigate'){
  event.respondWith((async()=>{
   try{
    const response=await fetch(request);
    if(response&&response.ok){const cache=await caches.open(CACHE_NAME);cache.put(request,response.clone()).catch(()=>{});}
    return response;
   }catch(error){
    const cache=await caches.open(CACHE_NAME);
    if(url.pathname.endsWith('/Zibasazan-Fronts-Preview.html'))return (await cache.match('./Zibasazan-Fronts-Preview.html'))||(await cache.match('./index.html'));
    return (await cache.match('./index.html'))||(await cache.match('./'));
   }
  })());
  return;
 }
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE_NAME);
  const cached=await cache.match(request,{ignoreSearch:true});
  if(cached)return cached;
  try{
   const response=await fetch(request);
   if(response&&response.ok)cache.put(request,response.clone()).catch(()=>{});
   return response;
  }catch(error){return Response.error();}
 })());
});
