import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {once} from 'node:events';

test('creator-contact call pilot uses actual authenticated routes and respects contact blocks',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'zyro-contact-test-'));
 let server;
 try{
  process.env.DATA_DIR=dir;delete process.env.DATABASE_URL;delete process.env.ZYRO_REQUIRE_PERSISTENT_DB;
  delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;delete process.env.VAPID_PUBLIC_KEY;delete process.env.VAPID_PRIVATE_KEY;
  delete process.env.ZYRO_VOICE_CALLS_ENABLED;process.env.ZYRO_ADMIN_USER_ID='owner';process.env.NODE_ENV='test';
  const users=Object.fromEntries(['alice','bob','owner','eve'].map(id=>[id,{id,name:id,email:id+'@example.invalid',createdAt:Date.now(),sosRecipients:[],gpsRecipients:[],pushSubs:[]}]));
  users.bob.adminDelegated=true;
  const sessions=Object.fromEntries(Object.keys(users).map(id=>[createHash('sha256').update('test-'+id).digest('hex'),{userId:id,expiresAt:Date.now()+30*86400e3}]));
  await writeFile(join(dir,'zyro360.json'),JSON.stringify({users,sessions,circles:{ab:{id:'ab',ownerId:'alice',kind:'direct',name:'Alice e Bob'},ao:{id:'ao',ownerId:'owner',kind:'direct',name:'Alice e Owner'}},memberships:[{circleId:'ab',userId:'alice'},{circleId:'ab',userId:'bob'},{circleId:'ao',userId:'alice'},{circleId:'ao',userId:'owner'}],invites:{},alerts:{}}));
  const mod=await import('../server.mjs');server=mod.server;await mod.initializeStorage();
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  const call=async(id,path,body)=>{
   const response=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{...(id?{Cookie:'cs_session=test-'+id}:{}),Origin:base,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
   return {status:response.status,data:await response.json()};
  };
  assert.equal((await call(null,'/api/calls/sync',{})).status,401);
  assert.equal((await call('eve','/api/calls/sync',{})).status,404);
  assert.equal((await call('alice','/api/calls/start',{peerId:'bob'})).status,403);
  const started=await call('owner','/api/calls/start',{peerId:'alice'});
  assert.equal(started.status,200);const id=started.data.call.id;
  assert.equal((await call('alice','/api/calls/sync',{id})).data.call.direction,'incoming');
  assert.equal((await call('owner','/api/calls/accept',{id})).status,409);
  assert.equal((await call('alice','/api/calls/accept',{id})).data.call.status,'accepted');
  const offer={kind:'offer',sdp:{type:'offer',sdp:'m=audio 9 UDP/TLS/RTP/SAVPF 111'}};
  assert.equal((await call('owner','/api/calls/signal',{id,signal:offer})).status,200);
  assert.equal((await call('alice','/api/calls/sync',{id})).data.call.signals[0].kind,'offer');
  assert.equal((await call('alice','/api/calls/end',{id})).data.call.status,'ended');
  assert.equal((await call('alice','/api/contact-profiles/owner/block',{blocked:true})).status,200);
  assert.equal((await call('owner','/api/calls/start',{peerId:'alice'})).status,403);
 }finally{if(server?.listening){server.closeAllConnections();await new Promise(r=>server.close(r));}await rm(dir,{recursive:true,force:true});}
});
