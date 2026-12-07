import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {once} from 'node:events';

test('authenticated notification avatar and server-authorized journey completion',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'zyro-notice-2157-'));let server;const realNow=Date.now;
 try{
  process.env.DATA_DIR=dir;delete process.env.DATABASE_URL;delete process.env.ZYRO_REQUIRE_PERSISTENT_DB;
  delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;delete process.env.VAPID_PUBLIC_KEY;delete process.env.VAPID_PRIVATE_KEY;
  process.env.ZYRO_ADMIN_USER_ID='alice';process.env.NODE_ENV='test';
  const users=Object.fromEntries(['alice','bob','eve'].map(id=>[id,{id,name:id,email:id+'@example.invalid',createdAt:Date.now(),sosRecipients:[],gpsRecipients:[],pushSubs:[],sharing:true}]));
  // Fixture only; actual bitmap decoding is performed by Android.
  const jpeg=Buffer.alloc(120,1);jpeg[0]=255;jpeg[1]=216;jpeg[2]=255;users.alice.avatar='data:image/jpeg;base64,'+jpeg.toString('base64');
  const sessions=Object.fromEntries(Object.keys(users).map(id=>[createHash('sha256').update('test-'+id).digest('hex'),{userId:id,expiresAt:Date.now()+86400e3}]));
  await writeFile(join(dir,'zyro360.json'),JSON.stringify({users,sessions,circles:{ab:{id:'ab',ownerId:'alice',kind:'direct',name:'Alice e Bob'}},memberships:[{circleId:'ab',userId:'alice'},{circleId:'ab',userId:'bob'}],invites:{},alerts:{}}));
  const mod=await import('../server.mjs');server=mod.server;await mod.initializeStorage();server.listen(0,'127.0.0.1');await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  const call=(id,path,body)=>fetch(base+path,{method:body===undefined?'GET':'POST',headers:{...(id?{Cookie:'cs_session=test-'+id}:{}),Origin:base,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
  const get=async(id,path)=>{const r=await call(id,path),data=await r.json();assert.equal(r.status,200,JSON.stringify(data));return data;};
  const post=async(id,path,body)=>{const r=await call(id,path,body),data=await r.json();assert.equal(r.status,200,JSON.stringify(data));return data;};
  const photo='/api/push/android/avatar/alice?recipient=bob';
  assert.equal((await call(null,photo)).status,401);assert.equal((await call('eve',photo)).status,404);
  assert.equal((await call('eve','/api/push/android/avatar/alice?recipient=eve')).status,404);
  const a=await call('bob',photo);assert.equal(a.status,200);assert.equal(a.headers.get('content-type'),'image/jpeg');assert.match(a.headers.get('cache-control'),/no-store/);assert.deepEqual(Buffer.from(await a.arrayBuffer()),jpeg);
  assert.equal((await call('alice','/api/push/android/avatar/bob?recipient=alice')).status,404);
  let t=realNow();Date.now=()=>t;
  async function fix(lat){await post('alice','/api/position',{lat,lon:7,accuracy:10,fixAt:t});t+=10000;}
  await fix(45.01);
  assert.equal((await call('alice','/api/journey/start',{destination:'Casa',recipients:['bob'],transportMode:'invalid',destinationPoint:{lat:45,lon:7}})).status,400);
  const j=(await post('alice','/api/journey/start',{destination:'Casa',recipients:['bob'],transportMode:'train',destinationPoint:{lat:45,lon:7}})).journey;assert.equal(j.transportMode,'train');
  let v=(await get('bob','/api/state')).journeys.find(x=>x.id===j.id);assert.equal(v.currentPoint,null);assert.equal(v.progressStartMeters,null);
  assert.equal((await call('eve','/api/journey/respond',{userId:'alice',journeyId:j.id,accept:true})).status,403);
  await post('bob','/api/journey/respond',{userId:'alice',journeyId:j.id,accept:true,transportMode:'car'});await post('alice','/api/journey/activate',{journeyId:j.id});
  await fix(45.009);
  v=(await get('bob','/api/state')).journeys.find(x=>x.id===j.id);assert.equal(v.response,'accepted');assert.equal(v.transportMode,'train');assert.ok(v.progressStartMeters>500);assert.ok(v.currentPoint);assert.ok(v.liveProgress.percent>0);assert.equal((await get('eve','/api/state')).journeys.length,0);
  await fix(45.008);await fix(45.007);v=(await get('bob','/api/state')).journeys.find(x=>x.id===j.id);assert.ok(v.liveProgress.percent>20);assert.ok(v.liveProgress.estimatedSeconds>0);
  await fix(45);v=(await get('bob','/api/state')).journeys.find(x=>x.id===j.id);assert.equal(v.status,'active');
  await post('alice','/api/position',{lat:45,lon:7,accuracy:10,fixAt:t-10000});v=(await get('bob','/api/state')).journeys.find(x=>x.id===j.id);assert.equal(v.status,'active');
  await fix(45);v=(await get('bob','/api/state')).journeys.find(x=>x.id===j.id);assert.equal(v.status,'arrived');assert.equal(v.currentPoint,null);assert.equal(v.arrivalSource,'gps');assert.equal(v.liveProgress,null);assert.equal((await get('alice','/api/state')).me.journey.arrivalSource,'gps');
  const chat=await get('bob','/api/chat/direct/alice');assert.equal(chat.messages.find(m=>m.journeyInvite).journeyInvite.accepted,true);assert.equal(chat.messages.find(m=>m.journeyInvite).journeyInvite.status,'arrived');assert.equal(chat.messages.find(m=>m.journeyInvite).journeyInvite.transportMode,'train');
  await post('bob','/api/contact-profiles/alice/block',{blocked:true});assert.equal((await call('bob',photo)).status,404);
 }finally{Date.now=realNow;if(server?.listening){server.closeAllConnections();await new Promise(r=>server.close(r));}await rm(dir,{recursive:true,force:true});}
});
