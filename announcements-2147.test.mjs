import test from 'node:test';
import assert from 'node:assert/strict';
import {installAnnouncements2147} from './announcements-2147.mjs';
test('only Creator publishes; each authenticated account can independently read',async()=>{
 const routes=new Map(),app={get:(p,...h)=>routes.set('GET '+p,h),post:(p,...h)=>routes.set('POST '+p,h)};
 const owner={id:'a'},admin={id:'b'},user={id:'c'};let t=1000000,seq=0;const deliveries=[];
 const db={users:{a:owner,b:admin,c:user}};
 installAnnouncements2147(app,{db,requireAuth:(q,r,n)=>n(),requireOwner:(q,r,n)=>q.user===owner?n():r.status(403).json({}),limit:(q,r,n)=>n(),verifyPassword:p=>p==='correct',now:()=>t,token:()=>String(++seq),save(){},notify:async ids=>{deliveries.push(ids);return {attempted:3,accepted:2};}});
 async function call(method,path,u,body={}){const q={user:u,body},r={code:200,set(){},status(c){this.code=c;return this;},json(x){this.body=x;return this;}};let i=0,h=routes.get(method+' /api/announcements2147'+path);async function next(){if(h[i])return h[i++](q,r,next);}await next();return r;}
 const b={title:'Manutenzione',body:'Intervento in corso',password:'correct',days:1};
 assert.equal((await call('POST','/publish',admin,b)).code,403);
 assert.equal((await call('POST','/publish',owner,{...b,password:'wrong'})).code,403);
 const r=await call('POST','/publish',owner,b);assert.equal(r.body.ok,true);assert.equal(r.body.accepted,2);assert.deepEqual(deliveries[0],['a','b','c']);
 assert.equal((await call('GET','',user)).body.notices.length,1);
 await call('POST','/read',user,{id:r.body.id});
 assert.equal((await call('GET','',user)).body.notices.length,0);
 assert.equal((await call('GET','',admin)).body.notices.length,1);
 t+=86400001;assert.equal((await call('GET','',admin)).body.notices.length,0);
});
