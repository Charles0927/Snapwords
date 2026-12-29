const cacheName='snapword-v5.3.0'
const corePaths=['./','./index.html','./config.js','./manifest.webmanifest','./icon-192.png','./icon-512.png','./apple-touch-icon.png']
const optionalPaths=['./offline-runtime.js','./tiny.js','./vision-data.js','./cut-data.js']
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(corePaths)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(all=>Promise.all(all.filter(k=>k.startsWith('snapword-')&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return
  const url=e.request.url
  const isCore=corePaths.some(p=>new URL(p,self.registration.scope).href===url)
  const isOpt=optionalPaths.some(p=>new URL(p,self.registration.scope).href===url)
  if(!isCore&&!isOpt)return
  if(isCore){
    // 网络优先，保证升级后用户立即看到最新版，断网时回退缓存
    e.respondWith(fetch(e.request).then(res=>{
      if(res&&res.ok){const copy=res.clone();caches.open(cacheName).then(c=>c.put(e.request,copy))}
      return res
    }).catch(()=>caches.open(cacheName).then(c=>c.match(e.request))))
    return
  }
  // 离线大权重按需缓存
  e.respondWith(caches.open(cacheName).then(async c=>{
    const hit=await c.match(e.request)
    if(hit)return hit
    const res=await fetch(e.request)
    if(res&&res.ok)c.put(e.request,res.clone())
    return res
  }))
})
