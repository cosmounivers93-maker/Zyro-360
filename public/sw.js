'use strict';
const CACHE='zyro-360-zyro-find-chat-2175-energy13-chatmedia1212-camera7';
const ASSETS=['/','/index.html','/style.css','/zyro-settings-compact.css','/zyro-glass-v162.css','/zyro-settings-balanced-v163.css','/zyro-home-glass-v169.css','/zyro-home-true-glass-v170.css','/zyro-gradient-admin-v171.css','/zyro-id-admin-v1.css','/zyro-circle-modes-v2.css','/zyro-circle-picker-v3.css','/zyro-final-circle-status-v4.css','/zyro-group-circle-code-v5.css','/zyro-circle-picker-v3.js','/app.js','/zyro-chat-media.js','/zyro-energy-share.js','/zyro-energy-share.css','/zyro-weather-free.js','/zyro-weather-free.css','/zyro-invite-2166.css','/zyro-places-consent.js','/zyro-places-consent.css','/zyro-release-185-light.css','/zyro-chat-redesign-v1.css','/zyro-chat-notifications-v1.css','/zyro-chat-notifications-v1.js','/zyro-chat-final-v2.css','/zyro-home-final-v187.css','/zyro-approved-glass-v188.css','/manifest.webmanifest','/assets/icon192.png','/assets/icon512.png'];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(async cache=>{await Promise.all(ASSETS.map(async url=>{try{await cache.add(url);}catch{/* Asset opzionale mancante: installa comunque l'aggiornamento. */}}));}));self.skipWaiting();});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))));self.clients.claim();});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET'||new URL(event.request.url).pathname.startsWith('/api/'))return;
  event.respondWith(fetch(event.request,{cache:'no-store'}).catch(()=>caches.match(event.request,{ignoreSearch:true})));
});
self.addEventListener('push',event=>{
  let info={title:'🆘 Nuovo SOS',body:'Una persona fidata ha bisogno di aiuto.',url:'/'};
  try{Object.assign(info,event.data?.json()||{});}catch{}
  const isTest=info.kind==='test';
  event.waitUntil(self.registration.showNotification(info.title,{body:info.body,icon:'/assets/icon192.png',badge:'/assets/icon192.png',tag:isTest?'zyro360-test':'zyro360-alert',renotify:!isTest,data:{url:'/'},requireInteraction:!isTest}));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async cs=>{
    for(const client of cs){if(client.url.startsWith(self.location.origin)){await client.focus();return;}}
    return self.clients.openWindow('/');
  }));
});
