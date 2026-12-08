import test from 'node:test';
import assert from 'node:assert/strict';
import {installRecovery2140,recoveryEntitled} from './recovery-2140.mjs';
test('recovery is opt-in, device-bound, one-shot, revocable and scoped to existing location sharing',async()=>{
 const routes=new Map(),app={get:(p,...h)=>routes.set('GET '+p,h),post:(p,...h)=>routes.set('POST '+p,h)};
 const owner={id:'a',name:'A',sharing:true},friend={id:'b',name:'B'},stranger={id:'c',name:'C'};
 const db={users:{a:owner,b:friend,c:stranger}};
 let time=1000000,feature=false,blocked=false,friendPaid=false,seq=0;const deliveries=[],notices=[];
 const service=installRecovery2140(app,{db,requireAuth:(q,r,n)=>n(),limit:(q,r,n)=>n(),now:()=>time,hash:x=>'hash:'+x,token:()=>String(++seq),sessionKey:q=>q.sid,verifyPassword:p=>p==='correct',fcmEntriesFor:id=>id==='a'?[{token:'phone',session:'phone-session'},{token:'second',session:'second-session'}]:[],familyActive:u=>u.id!=='b'||friendPaid,sharedCircle:(a,b)=>[a,b].sort().join('')==='ab',privateContactBlocked:()=>blocked,mayViewSharedGps:()=>true,save(){},push:async(t,id)=>deliveries.push([t,id]),notify:async(id,body)=>{notices.push([id,body]);return {attempted:1,accepted:1};},enabled:()=>feature,pilotOwner:u=>u.id==='a'});
 async function req(method,route,u,sid,body={}){
  const q={user:u,sid,body};const r={code:200,headersSent:false,set(){return this;},status(c){this.code=c;return this;},json(x){this.body=x;this.headersSent=true;return this;}};
  const h=routes.get(method+' /api/recovery2140/'+route);let i=0;async function next(){if(h[i])return h[i++](q,r,next);}await next();return r;
 }
 const get=(route,u,s)=>req('GET',route,u,s),post=(route,u,s,b)=>req('POST',route,u,s,b);
 assert.equal((await get('state',owner,'phone-session')).code,503);feature=true;
 const config={enabled:true,consent:true,password:'correct',ring:true,lock:true,message:'Telefono smarrito',grants:[]};
 assert.equal((await get('state',owner,'phone-session')).body.active,false);
 assert.deepEqual((await get('state',friend,'friend')).body.inviteable,[{id:'a',name:'A',entitled:true}]);
 assert.deepEqual((await get('state',owner,'phone-session')).body.inviteable,[{id:'b',name:'B',entitled:false}]);
 const before=await post('invite',owner,'phone-session',{ownerId:'a',helperId:'b',location:true,ring:true,lock:false,password:'correct'});
 assert.equal(before.body.ok,true);assert.equal(before.body.delivery.accepted,1);
 let early=(await get('state',friend,'friend')).body.requests[0];
 assert.equal(early.deviceReady,false);assert.equal(early.canAccept,false);
 assert.equal((await post('respond',friend,'friend',{ownerId:'a',id:early.id,decision:'accept',consent:true,password:'correct'})).code,403);
 friendPaid=true;
 assert.equal((await post('respond',friend,'friend',{ownerId:'a',id:early.id,decision:'accept',consent:true,password:'correct'})).body.ok,true);
 assert.equal((await get('state',friend,'friend')).body.receivedGrants[0].available,false);
 assert.equal((await get('state',friend,'friend')).body.targets.length,0);
 assert.equal((await post('request',friend,'friend',{ownerId:'a',action:'ring',password:'correct'})).code,403);
 assert.equal((await get('state',owner,'phone-session')).body.active,false);
 assert.equal((await get('state',owner,'phone-session')).body.registered,false);
 assert.equal((await post('config',owner,'phone-session',config)).body.ok,true);
 assert.equal((await get('state',owner,'phone-session')).body.registered,true);
 assert.equal((await get('state',friend,'friend')).body.targets[0].ring,true);
 assert.equal((await get('state',friend,'friend')).body.targets[0].lock,false);
 assert.equal((await post('config',owner,'phone-session',{enabled:false})).body.ok,true);
 assert.equal((await get('state',friend,'friend')).body.targets.length,0);
 friendPaid=false;time+=11000;notices.length=0;
 const pending=await post('invite',owner,'phone-session',{ownerId:'a',helperId:'b',location:true,ring:true,lock:false,password:'correct'});
 assert.equal(pending.body.ok,true);
 assert.equal((await post('config',owner,'phone-session',{enabled:false})).body.ok,true);
 assert.equal((await get('state',friend,'friend')).body.requests.length,1);
 assert.equal((await post('config',owner,'web',config)).code,409);
 assert.equal((await post('config',owner,'phone-session',{...config,consent:false})).code,403);
 assert.equal((await post('config',friend,'friend',config)).code,403);
 assert.equal((await post('config',owner,'phone-session',config)).body.ok,true);
 assert.equal((await post('config',owner,'second-session',config)).code,409);
 assert.equal((await post('config',owner,'phone-session',{...config,grants:[{id:'b',ring:true,lock:false,location:true}]})).code,400);
 assert.equal((await get('state',friend,'friend')).body.targets.length,0);
 assert.equal(notices[0][0],'b');assert.equal((await get('state',friend,'friend')).body.requests.length,1);
 const invite=(await get('state',friend,'friend')).body.requests[0];
 assert.equal(invite.incoming,true);assert.equal(invite.canAccept,false);assert.equal((await post('respond',friend,'friend',{ownerId:'a',id:invite.id,decision:'accept',consent:true,password:'correct'})).code,403);friendPaid=true;assert.equal((await post('remind',stranger,'stranger',{ownerId:'a',id:invite.id})).code,403);assert.equal((await post('remind',owner,'phone-session',{ownerId:'a',id:invite.id})).code,429);
 assert.equal((await post('request',friend,'friend',{ownerId:'a',action:'ring',password:'correct'})).code,403);
 assert.equal((await post('respond',stranger,'stranger',{ownerId:'a',id:invite.id,decision:'accept',consent:true,password:'correct'})).code,403);
 assert.equal((await post('respond',friend,'friend',{ownerId:'a',id:invite.id,decision:'accept',consent:false,password:'correct'})).code,403);
 assert.equal((await post('respond',friend,'friend',{ownerId:'a',id:invite.id,decision:'accept',consent:true,password:'correct'})).body.ok,true);
 assert.equal((await post('respond',friend,'friend',{ownerId:'a',id:invite.id,decision:'accept',consent:true,password:'correct'})).code,403);
 assert.equal((await get('state',friend,'friend')).body.receivedGrants[0].available,true);
 friendPaid=false;assert.equal((await get('state',friend,'friend')).body.receivedGrants[0].available,false);friendPaid=true;
 service.capture({user:owner,sid:'second-session'},{lat:1,lon:2,accuracy:3,updatedAt:time});
 assert.equal((await get('state',friend,'friend')).body.targets[0].position,null);
 service.capture({user:owner,sid:'phone-session'},{lat:4,lon:5,accuracy:6,updatedAt:time});
 assert.equal((await get('state',friend,'friend')).body.targets[0].position.lat,4);
 assert.equal((await get('state',stranger,'stranger')).body.targets.length,0);
 assert.equal((await post('request',friend,'friend',{ownerId:'a',action:'lock',password:'correct'})).code,403);
 assert.equal((await post('request',friend,'friend',{ownerId:'a',action:'ring',password:'incorrect'})).code,403);
 assert.equal((await post('request',friend,'friend',{ownerId:'a',action:'ring',password:'correct'})).body.queued,true);
 assert.equal(deliveries[0][0],'phone');const id=deliveries[0][1];
 assert.equal((await post('consume',owner,'second-session',{id})).body.ok,false);
 assert.equal((await post('consume',owner,'phone-session',{id:'wrong'})).body.ok,false);
 assert.equal((await post('consume',owner,'phone-session',{id})).body.action,'ring');
 assert.equal((await post('consume',owner,'phone-session',{id})).body.ok,false);
 assert.equal((await post('ack',owner,'phone-session',{id,status:'eseguito'})).body.ok,true);
 owner.sharing=false;service.clear(owner.id);assert.equal((await get('state',friend,'friend')).body.targets[0].position,null);
 time+=61000;assert.equal((await post('request',owner,'second-session',{ownerId:'a',action:'lock',password:'correct'})).body.queued,true);
 await post('config',owner,'second-session',{enabled:false});
 assert.equal((await post('consume',owner,'phone-session',{id:deliveries[1][1]})).body.ok,false);
 assert.equal((await get('state',friend,'friend')).body.targets.length,0);
});

test('2143: recovery is free for current staff and paid for ordinary accounts',()=>{
 const admin=u=>u.role==='creator'||u.role==='admin',premium=u=>u.paid===true;
 for(const role of ['creator','admin'])assert.equal(recoveryEntitled({role},admin,premium),true);
 assert.equal(recoveryEntitled({role:'user',paid:true},admin,premium),true);
 assert.equal(recoveryEntitled({role:'user',paid:false},admin,premium),false);
 assert.equal(recoveryEntitled({role:'admin',bannedAt:123},admin,premium),false);
 assert.equal(recoveryEntitled(null,admin,premium),false);
});

test('Zyro Find private preview: only Creator own device, consented last fix, session-scoped battery and revocation',async()=>{
 const routes=new Map(),app={get:(p,...h)=>routes.set('GET '+p,h),post:(p,...h)=>routes.set('POST '+p,h)};
 const owner={id:'creator',sharing:true,batterySharing:{enabled:true}}, other={id:'other',sharing:true,batterySharing:{enabled:true}};
 const db={users:{creator:owner,other}};let time=1000000,seq=0;
 const deps={db,requireAuth:(q,r,n)=>n(),limit:(q,r,n)=>n(),now:()=>time,hash:x=>'hash:'+x,token:()=>String(++seq),sessionKey:q=>q.sid,verifyPassword:p=>p==='correct',fcmEntriesFor:id=>id==='creator'?[{token:'phone',session:'phone'},{token:'second',session:'second'}]:[{token:'other',session:'other'}],familyActive:()=>true,sharedCircle:()=>true,privateContactBlocked:()=>false,mayViewSharedGps:()=>true,save(){},push:async()=>{},enabled:()=>false,previewOwner:u=>u?.id==='creator',pilotOwner:()=>true};
 let service=installRecovery2140(app,deps);
 async function req(method,route,u,sid,body={}){
  const q={user:u,sid,body};const r={code:200,headersSent:false,set(){return this;},status(c){this.code=c;return this;},json(x){this.body=x;this.headersSent=true;return this;}};
  const h=routes.get(method+' /api/recovery2140/'+route);let i=0;async function next(){if(h[i])return h[i++](q,r,next);}await next();return r;
 }
 const get=(u,s)=>req('GET','state',u,s),post=(route,u,s,b)=>req('POST',route,u,s,b);
 const config={enabled:true,consent:true,keepLastFix:true,password:'correct',ring:true,lock:false,message:'',grants:[]};
 assert.equal((await get(other,'other')).body.available,false);
 assert.equal((await post('config',other,'other',config)).code,503);
 assert.equal((await post('config',owner,'phone',config)).body.ok,true);
 assert.equal((await get(owner,'phone')).body.preview,true);
 assert.equal((await post('invite',owner,'phone',{ownerId:'creator',helperId:'other',location:true,ring:true,lock:false,password:'correct'})).code,503);
 service.capture({user:owner,sid:'second'},{lat:2,lon:3,accuracy:4,updatedAt:time});
 assert.equal(owner.recovery2140.lastFix,undefined);
 service.capture({user:owner,sid:'phone'},{lat:4,lon:5,accuracy:6,updatedAt:time});
 service.captureBattery({user:owner,sid:'second'},{level:99,charging:false,updatedAt:time});
 assert.equal((await get(owner,'second')).body.targets[0].battery,null);
 service.captureBattery({user:owner,sid:'phone'},{level:42,charging:false,updatedAt:time});
 assert.equal((await get(owner,'second')).body.targets[0].battery.level,42);
 assert.equal((await get(other,'other')).body.targets.length,0);
 service=installRecovery2140(app,deps);
 assert.equal((await get(owner,'second')).body.targets[0].position.lat,4);
 time+=86400001;
 assert.equal((await get(owner,'second')).body.targets[0].position,null);
 assert.equal(service.sweep(),true);assert.equal(owner.recovery2140.lastFix,undefined);
 service.capture({user:owner,sid:'phone'},{lat:4,lon:5,accuracy:6,updatedAt:time});
 owner.sharing=false;service.clear(owner.id);assert.equal(owner.recovery2140.lastFix,undefined);
 assert.equal((await post('config',owner,'second',{enabled:false})).body.ok,true);
 assert.equal((await get(owner,'second')).body.targets.length,0);
});

test('public rollout does not rely on Creator preview and retains subscription and consent checks',async()=>{
 const {readFileSync}=await import('node:fs');
 const source=readFileSync(new URL('./server.mjs',import.meta.url),'utf8');
 assert.ok(source.includes("enabled:()=>process.env.ZYRO_FIND_PUBLIC_ENABLED!=='false'"));
 assert.ok(source.includes('previewOwner:()=>false,readContactBattery'));
 assert.equal(recoveryEntitled({paid:true},()=>false,u=>u.paid),true);
 assert.equal(recoveryEntitled({paid:false},()=>false,u=>u.paid),false);
});

test('2175 authenticated invitation without password creates chat event; acceptance still requires password',async()=>{
 const routes=new Map(),app={get:(p,...h)=>routes.set('GET '+p,h),post:(p,...h)=>routes.set('POST '+p,h)};
 const owner={id:'a',sharing:true},helper={id:'b'},stranger={id:'c'};const db={users:{a:owner,b:helper,c:stranger}};
 let inv,events=0,seq=0;
 const svc=installRecovery2140(app,{db,requireAuth:(q,r,n)=>n(),limit:(q,r,n)=>n(),now:()=>1000000,hash:x=>x,token:()=>String(++seq),sessionKey:q=>q.sid,verifyPassword:p=>p==='correct',fcmEntriesFor:()=>[],familyActive:()=>true,sharedCircle:(a,b)=>[a,b].sort().join('')==='ab',privateContactBlocked:()=>false,mayViewSharedGps:()=>true,save(){},push:async()=>{},enabled:()=>true,pilotOwner:()=>true,createChatInvite:(u,i)=>{inv={...i,ownerId:u.id,helperId:i.helper};return {i};},publishChatInvite:async()=>{events++;return {accepted:1};},changeChatInvite:(u,i,status)=>{inv.outcome=status;}});
 async function req(route,user,body){const q={user,sid:user.id,body};const r={code:200,headersSent:false,set(){return this;},status(c){this.code=c;return this;},json(x){this.body=x;this.headersSent=true;return this;}};const h=routes.get('POST /api/recovery2140/'+route);let i=0;async function next(){if(h[i])return h[i++](q,r,next);}await next();return r;}
 assert.equal((await req('invite',owner,{ownerId:'a',helperId:'b',location:true,ring:true,lock:false})).body.ok,true);
 assert.equal(events,1);assert.equal(svc.chatInviteView(inv,'c'),undefined);assert.equal(svc.chatInviteView(inv,'b').status,'pending');
 assert.equal((await req('respond',stranger,{ownerId:'a',id:inv.id,decision:'accept',consent:true,password:'correct'})).code,403);
 assert.equal((await req('respond',helper,{ownerId:'a',id:inv.id,decision:'accept',consent:true})).code,403);
 assert.equal((await req('respond',helper,{ownerId:'a',id:inv.id,decision:'accept',consent:true,password:'correct'})).body.ok,true);
 assert.equal(svc.chatInviteView(inv,'a').status,'accepted');assert.equal(svc.chatInviteView(inv,'b').deviceReady,false);
 assert.equal((await req('request',helper,{ownerId:'a',action:'ring',password:'correct'})).code,403);
 assert.equal((await req('revoke',owner,{ownerId:'a',helperId:'b'})).body.ok,true);assert.equal(svc.chatInviteView(inv,'b').status,'revoked');
});

test('2176: protected session remains distinct from controlling session; explicit rejection causes and chat retry',async()=>{
 const routes=new Map(),app={get:(p,...h)=>routes.set('GET '+p,h),post:(p,...h)=>routes.set('POST '+p,h)};
 const a={id:'a',sharing:true},b={id:'b'};const db={users:{a,b}};let time=1000000,seq=0,registered=true,pushes=[],events=0;
 installRecovery2140(app,{db,resolveUser:id=>Object.hasOwn(db.users,id)?db.users[id]:id==='PROFILE-A'?a:id==='PROFILE-B'?b:null,requireAuth:(q,r,n)=>n(),limit:(q,r,n)=>n(),now:()=>time,hash:x=>'hash:'+x,token:()=>String(++seq),sessionKey:q=>q.sid,verifyPassword:p=>p==='correct',fcmEntriesFor:id=>id==='a'?[...(registered?[{token:'protected-phone',session:'phone'}]:[]),{token:'second-phone',session:'second'}]:[],familyActive:()=>true,sharedCircle:()=>true,privateContactBlocked:()=>false,mayViewSharedGps:()=>true,save(){},push:async(t,id)=>pushes.push([t,id]),enabled:()=>true,pilotOwner:()=>true,createChatInvite:(u,i)=>({i}),publishChatInvite:async()=>{events++;return {accepted:1};}});
 async function req(method,route,user,sid,body={}){const q={user,sid,body};const r={code:200,headersSent:false,set(){return this;},status(c){this.code=c;return this;},json(x){this.body=x;this.headersSent=true;return this;}};const h=routes.get(method+' /api/recovery2140/'+route);let i=0;async function next(){if(h[i])return h[i++](q,r,next);}await next();return r;}
 const post=(route,u,s,b)=>req('POST',route,u,s,b),get=(u,s)=>req('GET','state',u,s);
 assert.equal((await post('config',a,'phone',{enabled:true,consent:true,password:'correct',ring:true,lock:true,message:'',grants:[]})).body.ok,true);
 assert.equal((await get(a,'second')).body.targets[0].ring,true);
 const cmd={ownerId:'PROFILE-A',action:'ring',password:'correct'};
 assert.equal((await post('request',a,'phone',cmd)).body.code,'SAME_DEVICE');
 assert.equal((await post('request',b,'b',cmd)).body.code,'CONSENT_REQUIRED');
 assert.equal((await post('request',a,'second',cmd)).body.queued,true);assert.equal(pushes[0][0],'protected-phone');
 registered=false;assert.equal((await post('request',a,'second',cmd)).body.code,'DEVICE_SESSION');registered=true;
 const invite={ownerId:'PROFILE-A',helperId:'PROFILE-B',location:true,ring:true,lock:false};
 assert.equal((await post('invite',a,'second',{...invite,helperId:'__proto__'})).code,403);
 assert.equal((await post('invite',a,'second',invite)).body.ok,true);assert.equal(events,1);assert.equal((await get(a,'second')).body.requests[0].helperId,'b');
 time+=61000;assert.equal((await post('invite',a,'second',invite)).body.alreadyPending,true);assert.equal(events,2);
});
