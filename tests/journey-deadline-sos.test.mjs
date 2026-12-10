import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {privateContactBlocked} from '../contact-profile-core.mjs';

const server=fs.readFileSync(new URL('../server.mjs',import.meta.url),'utf8');
const client=fs.readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const html=fs.readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
const start=server.indexOf('const journeySosPushInFlight=new Set();');
const end=server.indexOf("\napp.get('/api/premium/status'",start);
assert.ok(start>=0&&end>start);

function fixture({status='active',delay=60000,recipients=['friend','declined']}={}){
 let time=Date.now();
 const pushes=[],states=[],db={users:{
  owner:{id:'owner',name:'Persona protetta'},
  friend:{id:'friend',name:'Amico'},
  declined:{id:'declined',name:'Rifiutato'}
 },journeys:{owner:{id:'journey1',userId:'owner',destination:'Casa',recipients,
  responseBy:{friend:'accepted',declined:'declined'},dueAt:time+delay,status}},alerts:{},checkins:{}};
 let counter=0,saves=0;
 const env={
  now:()=>time,db,privateContactBlocked,
  sharedCircle:(a,b)=>a==='owner'&&['friend','declined'].includes(b),
  journeyDecision:(j,id)=>j.responseBy?.[id]||'pending',
  currentAlert:(id)=>Object.values(db.alerts).find(a=>a.userId===id&&a.active)||null,
  token:()=>String(++counter),save:()=>{saves++;},
  refreshRelated:id=>states.push(id),pushState:id=>states.push(id),
  alertAudience:a=>new Set([a.userId,...a.recipients]),
  connections:()=>[],sendSocket:()=>{},
  sendEventPush:async(ids,title,body,kind)=>{
   pushes.push({ids:[...ids],title,body,kind});
   return {attempted:ids.length,accepted:ids.length,configured:true};
  },
  console:{error(){}}
 };
 const tick=vm.runInNewContext(server.slice(start,end)+'\noverdueCheck',env);
 const flush=()=>new Promise(resolve=>setImmediate(resolve));
 return {env,db,pushes,states,tick,flush,get time(){return time},set time(v){time=v},get saves(){return saves}};
}

test('before the selected ETA, no automatic SOS is created',()=>{
 const x=fixture({delay:15*60000});x.tick();
 assert.equal(Object.keys(x.db.alerts).length,0);
 assert.equal(x.db.journeys.owner.status,'active');
 assert.equal(x.pushes.length,0);
});
test('missed ETA creates one SOS to chosen, non-declining circle contacts',async()=>{
 const x=fixture({delay:-60000});x.tick();await x.flush();
 const j=x.db.journeys.owner,alerts=Object.values(x.db.alerts);
 assert.equal(j.status,'late');assert.equal(alerts.length,1);
 assert.equal(alerts[0].kind,'sos');assert.equal(alerts[0].source,'journey-deadline');
 assert.deepEqual(Array.from(alerts[0].recipients),['friend']);
 assert.equal(j.autoSosAlertId,alerts[0].id);
 assert.equal(x.pushes.length,1);assert.deepEqual(x.pushes[0].ids,['friend']);
 assert.equal(x.pushes[0].kind,'sos');assert.match(x.pushes[0].body,/non ha confermato/);
 assert.equal(j.autoSosPushStatus,'provider-accepted');
 x.tick();await x.flush();
 assert.equal(Object.keys(x.db.alerts).length,1,'no duplicated SOS');
 assert.equal(x.pushes.length,1,'no duplicate notifications after acceptance');
});
test('already arrived/cancelled trips cannot trigger an overdue SOS',()=>{
 for(const status of ['arrived','cancelled']){
  const x=fixture({status,delay:-60000});x.tick();
  assert.equal(Object.keys(x.db.alerts).length,0,status);
  assert.equal(x.pushes.length,0,status);
 }
});
test('no new SOS is created if another alarm already exists',async()=>{
 const x=fixture({delay:-60000});
 x.db.alerts.existing={id:'existing',userId:'owner',active:true,kind:'pickpocket',recipients:['friend']};
 x.tick();await x.flush();
 assert.equal(Object.keys(x.db.alerts).length,1);
 assert.equal(x.db.journeys.owner.autoSosPushStatus,'existing-alert');
 assert.equal(x.pushes.length,0);
});
test('deadline is explicit and bounded, with consent-based GPS arrival enabled',()=>{
 const start=server.slice(server.indexOf("app.post('/api/journey/start'"),server.indexOf("app.post('/api/journey/respond'"));
 assert.match(start,/requestedDeadline\?Number\(req\.body\.dueAt\):null/);
 assert.match(start,/dueAt,autoArrival:!!point/);
 assert.match(start,/storageKind!=='postgres'/);
 assert.match(start,/ZYRO_JOURNEY_SOS_ALWAYS_ON/);
 assert.match(start,/!fcmReady&&!configuredPush/);
 assert.match(html,/type="datetime-local"/);
 assert.doesNotMatch(html,/id="journeyAuto"/);
 assert.match(client,/post\('\/api\/journey\/start',\{destination,recipients,transportMode,destinationPoint:journeyTarget,\.\.\.\(dueAt===null\?\{\}:\{dueAt\}\)\}\)/);
});

test('confirming arrival closes only the SOS created by that same journey',async()=>{
 const x=fixture({delay:-60000});
 x.tick();await x.flush();
 const trip=x.db.journeys.owner,auto=x.db.alerts[trip.autoSosAlertId];
 assert.equal(auto.active,true);
 x.db.alerts.manual={id:'manual',userId:'owner',kind:'sos',source:'manual',active:true,recipients:['friend']};
 const start=server.indexOf("app.post('/api/journey/end'");
 const end=server.indexOf("app.post('/api/checkin/start'",start);
 let handler=null;
 const ctx={
  app:{post(_path,_auth,callback){handler=callback;}},requireAuth(){},
  db:x.db,now:()=>x.time,journeySamples2160:new Map(),
  notifyJourneyProgress2116(j,owner,arrived){assert.equal(j.id,trip.id);assert.equal(owner.id,'owner');assert.equal(arrived,true);},
  alertAudience:a=>new Set([a.userId,...a.recipients]),
  connections:()=>[],sendSocket:()=>{},save:()=>{},refreshRelated:()=>{},
  journeyDecision:(j,id)=>j.responseBy[id]||'pending',
  sendEventPush:async()=>({accepted:1,attempted:1})
 };
 vm.runInNewContext(server.slice(start,end),ctx);
 let result=null;
 handler({user:{id:'owner',name:'Persona protetta'},body:{arrived:true}},
  {status(){return this;},json(value){result=value;return this;}});
 assert.equal(result.ok,true);
 assert.equal(trip.status,'arrived');
 assert.equal(auto.active,false);
 assert.equal(x.db.alerts.manual.active,true);
 assert.equal(trip.autoSosPushStatus,'provider-accepted');
});

test('Accompagnami accepts deadlines months and years ahead; rejects invalid and past deadlines',()=>{
 const source=server.slice(server.indexOf("app.post('/api/journey/start'"),server.indexOf("app.post('/api/journey/respond'"));
 const time=Date.UTC(2026,11,2,21,0);
 let handler=null;
 const db={journeys:{},users:{friend:{id:'friend'}}};
 const ctx={app:{post(_path,_auth,_limit,cb){handler=cb;}},requireAuth(){},limit(){},db,
 now:()=>time,familyActive:()=>true,journeyAudience:()=>['friend'],cleanText:v=>v,
 privateContactBlocked,chatAccess:()=>({key:'direct:owner:friend'}),journeyModes2159:new Set(['foot','car','bike','bus','train','plane']),connections:()=>[],sendSocket(){},
 currentAlert:()=>null,storageKind:'postgres',fcmReady:true,configuredPush:true,
 process:{env:{ZYRO_JOURNEY_SOS_ALWAYS_ON:'true'}},validCoords:p=>p,token:()=>'trip',
 save(){},refreshRelated(){},sendEventPush:async()=>{},publicJourney:j=>j};
 vm.runInNewContext(source,ctx);
 function request(dueAt){
  db.journeys={};let result,code=200;
  handler({user:{id:'owner',name:'Owner',sharing:true},body:{destination:'Casa',recipients:['friend'],destinationPoint:{lat:45.4,lon:9.1},dueAt}},
   {status(v){code=v;return this;},json(v){result=v;return this;}});
  return {code,result};
 }
 for(const dueAt of [time+300000,time+3*86400000,Date.UTC(2027,5,20,10),Date.UTC(2030,0,1)]){
  const r=request(dueAt);assert.equal(r.code,200);assert.equal(r.result.journey.dueAt,dueAt);
 }
 for(const dueAt of [time-1,time+299999,'invalid',Infinity,253402300800000])assert.equal(request(dueAt).code,400);
 assert.equal(request(null).code,200);
 ctx.process.env.ZYRO_JOURNEY_SOS_ALWAYS_ON='false';
 assert.equal(request(Date.UTC(2027,5,20)).code,503);
});
test('future journey deadlines do not trigger SOS early',()=>{
 const x=fixture({delay:180*86400000});x.tick();
 assert.equal(x.db.journeys.owner.status,'active');
 assert.equal(Object.keys(x.db.alerts).length,0);
});
test('calendar enables dates in a later month and year, but disables past days',()=>{
 const start=client.indexOf('function zyroDueLocalValue('),end=client.indexOf('function closeZyroDuePicker(',start);
 assert.ok(start>=0&&end>start);
 const elements=new Map();
 function $(id){if(!elements.has(id))elements.set(id,{querySelectorAll:()=>[]});return elements.get(id);}
 const RealDate=Date;class Clock extends RealDate{static now(){return new RealDate(2026,11,2,12).getTime();}}
 const ctx={Date:Clock,$};vm.createContext(ctx);
 vm.runInContext(client.slice(start,end),ctx);
 function month(y,m){vm.runInContext('zyroDueSelectedDay=new Date('+y+','+m+',15);zyroDueVisibleMonth=new Date('+y+','+m+',1);renderZyroDueCalendar()',ctx);return $('zyroDueDayGrid').innerHTML;}
 assert.match(month(2026,11),/data-zyro-day="2026-12-01" disabled/);
 assert.doesNotMatch($('zyroDueDayGrid').innerHTML,/data-zyro-day="2026-12-15" disabled/);
 assert.equal($('zyroDueNext').disabled,false);
 assert.equal($('zyroDuePrev').disabled,true);
 assert.match(month(2027,5),/data-zyro-day="2027-06-15" class="selected"/);
 assert.equal($('zyroDueNext').disabled,false);
 assert.equal($('zyroDuePrev').disabled,false);
 assert.doesNotMatch(html,/da 5 minuti a 24 ore/);
});
