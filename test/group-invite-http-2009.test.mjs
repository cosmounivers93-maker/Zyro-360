import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {once} from 'node:events';

test('group invitations require acceptance and explicit GPS permissions',async()=>{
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
  assert.equal((await call('alice','/api/circles',{name:'Invalid',kind:'group',inviteUserIds:['eve']})).status,403);
  const created=await call('alice','/api/circles',{name:'Amici',kind:'group',inviteUserIds:['owner','bob','bob']});
  assert.equal(created.status,200);assert.equal(created.data.invitedCount,2);const group=created.data.circleId;
  const state=async u=>(await call(u,'/api/state')).data;
  assert.equal((await state('bob')).circles.some(c=>c.id===group),false);
  const before=await state('alice');assert.equal(before.circles.find(c=>c.id===group).members.length,1);
  const bi=(await state('bob')).profileInvites.find(i=>i.circleId===group),oi=(await state('owner')).profileInvites.find(i=>i.circleId===group);
  assert.ok(bi&&oi);assert.equal(bi.circleName,'Amici');
  assert.equal((await call('eve','/api/profile-invites/respond',{inviteId:bi.id,decision:'accept'})).status,404);
  assert.equal((await call('bob','/api/profile-invites/respond',{inviteId:bi.id,decision:'accept'})).status,200);
  assert.equal((await call('owner','/api/profile-invites/respond',{inviteId:oi.id,decision:'accept'})).status,200);
  const bob=await state('bob');assert.equal(bob.circles.find(c=>c.id===group).members.length,3);assert.deepEqual(bob.me.gpsRecipients,[]);
  assert.equal((await call('eve','/api/circles/share-gps',{circleId:group,memberIds:['alice','bob','owner']})).status,403);
  assert.equal((await call('bob','/api/circles/share-gps',{circleId:group,memberIds:['alice']})).status,409);
  assert.equal((await call('bob','/api/circles/share-gps',{circleId:group,memberIds:['alice','owner']})).status,200);
  const after=await state('bob');assert.equal(after.me.sharing,false);assert.deepEqual(after.me.gpsRecipients.sort(),['alice','owner']);assert.deepEqual(after.me.sosRecipients,[]);
  assert.equal((await call('bob','/api/chat/circle/'+group,{text:'Ciao gruppo'})).status,200);
  const second=await call('alice','/api/circles',{name:'Altro gruppo',kind:'group',inviteUserIds:['bob']});
  const invitation=(await state('bob')).profileInvites.find(i=>i.circleId===second.data.circleId);
  assert.equal((await call('bob','/api/profile-invites/respond',{inviteId:invitation.id,decision:'decline'})).status,200);
  assert.equal((await state('bob')).circles.some(c=>c.id===second.data.circleId),false);
 }finally{if(server?.listening){server.closeAllConnections();await new Promise(r=>server.close(r));}await rm(dir,{recursive:true,force:true});}
});
