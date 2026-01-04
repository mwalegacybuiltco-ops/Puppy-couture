const CACHE_NAME="dogcouture-cache-v3";
const ASSETS=[
  "./","./index.html","./styles.css","./manifest.webmanifest",
  "./js/app.js","./js/routes.js","./js/data.js","./js/firebase.js","./js/firebaseConfig.js","./js/ui.js","./js/integrations.js",
  "./assets/icon-192.png","./assets/icon-512.png",
  "./assets/products/hoodie.jpg","./assets/products/bandana.jpg","./assets/products/set.jpg","./assets/products/bundle.jpg"
];
self.addEventListener("install",(e)=>{e.waitUntil(caches.open(CACHE_NAME).then(c=>c.addAll(ASSETS)));self.skipWaiting();});
self.addEventListener("activate",(e)=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.map(k=>k!==CACHE_NAME && caches.delete(k)))));self.clients.claim();});
self.addEventListener("fetch",(e)=>{
  const url=new URL(e.request.url);
  if(url.hostname.includes("firebase")||url.hostname.includes("googleapis")) return;
  e.respondWith(caches.match(e.request).then(cached=>cached||fetch(e.request).then(resp=>{
    const copy=resp.clone();caches.open(CACHE_NAME).then(c=>c.put(e.request,copy));return resp;
  }).catch(()=>cached)));
});