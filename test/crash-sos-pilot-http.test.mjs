import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {once} from 'node:events';

test('owner-only crash pilot: consent, countdown, cancellation, recipient isolation and no replay',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'zyro-presence-test-'));let server;const realNow=Date.now;
 try{
  process.env.DATA_DIR=dir;delete process.env.DATABASE_URL;delete process.env.ZYRO_REQUIRE_PERSISTENT_DB;
  delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;delete process.env.VAPID_PUBLIC_KEY;delete process.env.VAPID_PRIVATE_KEY;
  process.env.NODE_ENV='test';process.env.ZYRO_FAMILY_PRESENCE_ENABLED='true';process.env.ZYRO_CRASH_SOS_PILOT_ENABLED='true';process.env.ZYRO_ADMIN_USER_ID='alice';
  const users=Object.fromEntries(['alice','bob','eve'].map(id=>[id,{id,name:id,email:id+'@example.invalid',createdAt:Date.now(),sosRecipients:[],gpsRecipients:[],pushSubs:[]}]));
  const sessions=Object.fromEntries(Object.keys(users).map(id=>[createHash('sha256').update('test-'+id).digest('hex'),{userId:id,expiresAt:Date.now()+30*86400e3}]));
  await writeFile(join(dir,'zyro360.json'),JSON.stringify({users,sessions,circles:{ab:{id:'ab',ownerId:'alice',kind:'direct',name:'Alice e Bob'},ae:{id:'ae',ownerId:'alice',kind:'direct',name:'Alice e Eve'}},memberships:[{circleId:'ab',userId:'alice'},{circleId:'ab',userId:'bob'},{circleId:'ae',userId:'alice'},{circleId:'ae',userId:'eve'}],invites:{},alerts:{}}));
  const mod=await import('../server.mjs');server=mod.server;await mod.initializeStorage();
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  const call=async(id,path,body)=>{
   const response=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{...(id?{Cookie:'cs_session=test-'+id}:{}),Origin:base,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
   return {status:response.status,data:await response.json()};
  };
  const get=async(id,path)=>{const a=await call(id,path);assert.equal(a.status,200,JSON.stringify(a.data));return a.data;};
  const post=async(id,path,body)=>{const a=await call(id,path,body);assert.equal(a.status,200,JSON.stringify(a.data));return a.data;};
  const path='/api/presence/crash/';
  let time=realNow();Date.now=()=>time;
  assert.equal((await get('alice','/api/presence/settings')).crash.available,true);
  assert.equal((await get('bob','/api/presence/settings')).crash.available,false);
  assert.equal((await call('bob',path+'arm',{consent:true,calibrated:true,recipients:['alice']})).status,403);
  await post('alice',path+'settings',{recipients:['bob'],autoSosRequested:true,enabled:false});
  assert.equal((await call('alice',path+'arm',{consent:false,calibrated:true,recipients:['bob']})).status,400);
  const a=await post('alice',path+'arm',{consent:true,calibrated:true,recipients:['bob']});
  assert.equal((await call('alice',path+'candidate',{token:a.token,point:{lat:45,lon:7,accuracy:100}})).status,400);
  const p={token:a.token,point:{lat:45,lon:7,accuracy:8}};
  const c=await post('alice',path+'candidate',p);
  const d={token:a.token,candidateId:c.id};
  assert.equal((await call('alice',path+'dispatch',d)).status,409);
  await post('alice',path+'cancel',d);time+=21000;
  assert.equal((await call('alice',path+'dispatch',d)).status,409);
  const c2=await post('alice',path+'candidate',p);
  time+=21000;
  const d2={token:a.token,candidateId:c2.id};
  const alert=await post('alice',path+'dispatch',d2);
  assert.equal(alert.serverRecorded,true);
  assert.equal((await get('bob','/api/state')).alerts.some(a=>a.id===alert.id),true);
  assert.equal((await get('eve','/api/state')).alerts.some(a=>a.id===alert.id),false);
  assert.equal((await call('alice',path+'dispatch',d2)).status,409);
  await post('alice','/api/sos/stop',{});
  assert.equal((await get('bob','/api/state')).alerts.length,0);
  delete process.env.ZYRO_CRASH_SOS_PILOT_ENABLED;
  assert.equal((await call('alice',path+'arm',{consent:true,calibrated:true,recipients:['bob']})).status,403);
 }finally{Date.now=realNow;if(server?.listening){server.closeAllConnections();await new Promise(r=>server.close(r));}await rm(dir,{recursive:true,force:true});}
});
