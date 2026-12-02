import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {once} from 'node:events';

test('presence API: selected contacts, private places, arrival confirmation, pause, revoke',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'zyro-presence-test-'));let server;const realNow=Date.now;
 try{
  process.env.DATA_DIR=dir;delete process.env.DATABASE_URL;delete process.env.ZYRO_REQUIRE_PERSISTENT_DB;
  delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;delete process.env.VAPID_PUBLIC_KEY;delete process.env.VAPID_PRIVATE_KEY;
  process.env.NODE_ENV='test';process.env.ZYRO_FAMILY_PRESENCE_ENABLED='true';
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
  const settings='/api/presence/settings';
  assert.equal((await call(null,settings)).status,401);
  assert.equal((await get('alice','/api/state')).presenceAvailable,true);
  assert.equal((await get('alice',settings)).batterySharing.enabled,false);
  assert.equal((await call('alice','/api/presence/battery',{level:23,charging:false})).status,403);
  await post('alice','/api/presence/battery/settings',{enabled:true,recipients:['bob']});
  assert.equal((await call('alice','/api/presence/battery',{level:101,charging:false})).status,400);
  await post('alice','/api/presence/battery',{level:23,charging:false});
  assert.equal((await get('bob','/api/contact-profiles/alice')).profile.battery.level,23);
  assert.equal((await get('eve','/api/contact-profiles/alice')).profile.battery,null);
  const state=await get('bob','/api/state');assert.equal(state.circles[0].members.find(x=>x.id==='alice').battery.level,23);
  const place=(await post('alice','/api/presence/places/save',{label:'Casa',point:{lat:45,lon:7},recipients:['bob']})).place;
  assert.equal((await get('bob',settings)).places.length,0);
  assert.equal((await call('bob','/api/presence/places/toggle',{id:place.id,enabled:false})).status,404);
  assert.equal((await call('alice','/api/presence/arrivals/settings',{enabled:true})).status,409);
  await post('alice','/api/sharing',{enabled:true});
  await post('alice','/api/presence/arrivals/settings',{enabled:true});
  let t=realNow();Date.now=()=>t;
  async function fix(lat,acc=10){await post('alice','/api/position',{lat,lon:7,accuracy:acc});t+=21000;}
  await fix(45);assert.equal((await get('alice',settings)).places[0].lastArrivalAt,null);
  await fix(45.004);await fix(45.004);
  assert.equal((await get('alice',settings)).places[0].armed,true);
  await fix(45,100);assert.equal((await get('alice',settings)).places[0].lastArrivalAt,null);
  await fix(45);await fix(45);
  const arrived=(await get('alice',settings)).places[0];assert.ok(arrived.lastArrivalAt);assert.equal(arrived.armed,false);
  await fix(45);assert.equal((await get('alice',settings)).places[0].lastArrivalAt,arrived.lastArrivalAt);
  await post('alice','/api/presence/places/toggle',{id:place.id,enabled:false});
  assert.equal((await get('alice',settings)).places[0].enabled,false);
  await post('alice','/api/sharing',{enabled:false});
  assert.equal((await get('alice',settings)).arrivalSharingEnabled,false);
  await post('alice','/api/contact-profiles/bob/block',{blocked:true});
  assert.equal((await get('bob','/api/contact-profiles/alice')).profile.battery,null);
  assert.equal((await get('alice',settings)).batterySharing.enabled,false);
  const stored=JSON.parse(await readFile(join(dir,'zyro360.json'),'utf8'));
  assert.deepEqual(stored.users.alice.savedArrivalPlaces[0].recipients,[]);
  assert.equal(stored.users.alice.savedArrivalPlaces[0].enabled,false);
  delete process.env.ZYRO_FAMILY_PRESENCE_ENABLED;
  assert.equal((await call('alice',settings)).status,404);
 }finally{Date.now=realNow;if(server?.listening){server.closeAllConnections();await new Promise(r=>server.close(r));}await rm(dir,{recursive:true,force:true});}
});
