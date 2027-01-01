self.addEventListener("install", function(e){
  self.skipWaiting();
});
self.addEventListener("activate", function(e){
  self.clients.claim();
});
self.addEventListener("fetch", function(e){
  // 画面(HTML)は 毎回 サーバーに 新しいか 確かめる(古いホーム画面が 10分ほど 残らないように)
  if(e.request.mode === "navigate"){
    e.respondWith(fetch(e.request, { cache: "no-cache" }).catch(function(){ return fetch(e.request); }));
    return;
  }
  e.respondWith(fetch(e.request));
});
