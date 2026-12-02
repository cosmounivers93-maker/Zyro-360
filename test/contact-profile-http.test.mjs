import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {once} from 'node:events';

test('contact profiles and private message blocks on real HTTP server with isolated accounts',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'zyro-contact-test-'));
 let server;
 try{
  process.env.DATA_DIR=dir;delete process.env.DATABASE_URL;delete process.env.ZYRO_REQUIRE_PERSISTENT_DB;
  delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;delete process.env.VAPID_PUBLIC_KEY;delete process.env.VAPID_PRIVATE_KEY;
  process.env.ZYRO_ADMIN_USER_ID='owner';process.env.NODE_ENV='test';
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
  assert.equal((await call(null,'/api/contact-profiles/bob')).status,401);
  assert.equal((await call('eve','/api/contact-profiles/bob')).status,404);
  assert.equal((await call('eve','/api/contact-profiles/bob/block',{blocked:true})).status,404);
  const p=await call('alice','/api/contact-profiles/bob');assert.equal(p.status,200);assert.equal(p.data.profile.isAdmin,true);assert.equal(p.data.profile.adminRole,'delegate');assert.equal(p.data.profile.email,undefined);
  assert.equal((await call('bob','/api/contact-profiles/alice')).data.profile.isAdmin,false);assert.equal((await call('bob','/api/contact-profiles/alice')).data.profile.adminRole,'user');
  assert.equal((await call('alice','/api/contact-profiles/owner')).data.profile.isAdmin,true);assert.equal((await call('alice','/api/contact-profiles/owner')).data.profile.adminRole,'owner');
  assert.equal((await call('alice','/api/chat/direct/bob',{text:'before'})).status,200);
  assert.equal((await call('alice','/api/contact-profiles/bob/block',{blocked:true})).status,200);
  assert.equal((await call('alice','/api/chat/direct/bob',{text:'blocked'})).status,403);
  assert.equal((await call('bob','/api/chat/direct/alice',{text:'blocked'})).status,403);
  assert.equal((await call('bob','/api/contact-profiles/alice')).data.canChat,false);
  assert.deepEqual((await call('bob','/api/contact-profiles/blocked')).data.profiles,[]);
  assert.equal((await call('alice','/api/contact-profiles/blocked')).data.profiles[0].id,'bob');
  assert.equal((await call('alice','/api/contact-profiles/bob/block',{blocked:false})).status,200);
  assert.equal((await call('bob','/api/chat/direct/alice',{text:'after'})).status,200);
  assert.equal((await call('alice','/api/contact-profiles/bob/block',{blocked:true})).status,200);
  assert.equal((await call('alice','/api/circles/delete',{circleId:'ab'})).status,200);
  assert.equal((await call('alice','/api/contact-profiles/bob')).status,200);
  assert.equal((await call('alice','/api/contact-profiles/bob/block',{blocked:false})).status,200);
  assert.equal((await call('alice','/api/contact-profiles/bob')).status,404);
  assert.equal((await call('alice','/api/chat/direct/bob',{text:'removed'})).status,403);
  const stored=JSON.parse(await readFile(join(dir,'zyro360.json'),'utf8'));
  assert.deepEqual(stored.users.alice.contactBlockedIds,[]);
 }finally{if(server?.listening){server.closeAllConnections();await new Promise(r=>server.close(r));}await rm(dir,{recursive:true,force:true});}
});
