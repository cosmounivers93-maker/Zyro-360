import test from 'node:test';
import assert from 'node:assert/strict';
import {installRecovery2140} from './recovery-2140.mjs';
test('recovery is opt-in, device-bound, one-shot, revocable and scoped to existing location sharing',async()=>{
 const routes=new Map(),app={get:(p,...h)=>routes.set('GET '+p,h),post:(p,...h)=>routes.set('POST '+p,h)};
 const owner={id:'a',name:'A',sharing:true},friend={id:'b',name:'B'},stranger={id:'c',name:'C'};
 const db={users:{a:owner,b:friend,c:stranger}};
 let time=1000000,feature=false,blocked=false,seq=0;const deliveries=[];
 const service=installRecovery2140(app,{db,requireAuth:(q,r,n)=>n(),limit:(q,r,n)=>n(),now:()=>time,hash:x=>'hash:'+x,token:()=>String(++seq),sessionKey:q=>q.sid,verifyPassword:p=>p==='correct',fcmEntriesFor:id=>id==='a'?[{token:'phone',session:'phone-session'},{token:'second',session:'second-session'}]:[],familyActive:()=>true,sharedCircle:(a,b)=>[a,b].sort().join('')==='ab',privateContactBlocked:()=>blocked,mayViewSharedGps:()=>true,save(){},push:async(t,id)=>deliveries.push([t,id]),enabled:()=>feature});
 async function req(method,route,u,sid,body={}){
  const q={user:u,sid,body};const r={code:200,headersSent:false,set(){return this;},status(c){this.code=c;return this;},json(x){this.body=x;this.headersSent=true;return this;}};
  const h=routes.get(method+' /api/recovery2140/'+route);let i=0;async function next(){if(h[i])return h[i++](q,r,next);}await next();return r;
 }
 const get=(route,u,s)=>req('GET',route,u,s),post=(route,u,s,b)=>req('POST',route,u,s,b);
 assert.equal((await get('state',owner,'phone-session')).code,503);feature=true;
 const config={enabled:true,consent:true,password:'correct',ring:true,lock:true,message:'Telefono smarrito',grants:[{id:'b',ring:true,lock:false,location:true}]};
 assert.equal((await post('config',owner,'web',config)).code,409);
 assert.equal((await post('config',owner,'phone-session',{...config,consent:false})).code,403);
 assert.equal((await post('config',owner,'phone-session',config)).body.ok,true);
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
