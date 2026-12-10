import test from 'node:test';
import assert from 'node:assert/strict';
import {batteryFor,validBattery,validPlacePoint,placeTransition} from '../family-presence-core.mjs';
test('battery is opt-in, limited to selected current contacts and fresh',()=>{
 const u={id:'a',batterySharing:{enabled:true,recipients:['b']}},r={level:12,charging:false,at:100};
 assert.equal(batteryFor(u,'b',r,()=>true,101).level,12);
 assert.equal(batteryFor(u,'c',r,()=>true,101),null);
 assert.equal(batteryFor(u,'b',r,()=>false,101),null);
 assert.deepEqual(batteryFor(u,'b',r,()=>true,901001),{level:12,charging:false,updatedAt:100});
 assert.equal(batteryFor(u,'b',r,()=>true,r.at+10*60*60*1000).level,12);
 assert.equal(batteryFor(u,'b',r,()=>true,r.at+10*60*60*1000+1),null);
 assert.equal(batteryFor(u,'b',r,()=>true,r.at-1),null);
 assert.equal(batteryFor(u,'c',r,()=>true,r.at+3600000),null);
 assert.equal(batteryFor(u,'b',r,()=>false,r.at+3600000),null);
 u.batterySharing.enabled=false;assert.equal(batteryFor(u,'b',r,()=>true,101),null);
 assert.equal(validBattery('12'),false);assert.equal(validBattery(101),false);
});
test('saved places do not emit on setup, arm only after confirmed exit, notify once on return',()=>{
 const p={point:{lat:45,lon:7},armed:false};
 const inside={lat:45,lon:7,accuracy:10},outside={lat:45.004,lon:7,accuracy:10};
 assert.equal(placeTransition(p,inside,null,0).arrival,false);
 let x=placeTransition(p,outside,null,1000);assert.equal(x.changed,false);
 x=placeTransition(p,outside,x.candidate,21000);assert.equal(x.armed,true);assert.equal(x.arrival,false);
 p.armed=true;
 x=placeTransition(p,inside,null,30000);assert.equal(x.changed,false);
 x=placeTransition(p,inside,x.candidate,51000);assert.equal(x.arrival,true);p.armed=x.armed;
 assert.equal(placeTransition(p,inside,null,72000).arrival,false);
});
test('uncertain or sparse GPS does not trigger a visit',()=>{
 const p={point:{lat:45,lon:7},armed:true};
 const f={lat:45,lon:7,accuracy:20};
 let x=placeTransition(p,f,null,0);
 assert.equal(placeTransition(p,{...f,accuracy:100},x.candidate,30000).arrival,false);
 assert.equal(placeTransition(p,f,x.candidate,100000).arrival,false);
 assert.equal(validPlacePoint({lat:null,lon:0}),false);
});
