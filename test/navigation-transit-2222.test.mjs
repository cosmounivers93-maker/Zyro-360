import test from 'node:test';
import assert from 'node:assert/strict';
import {installTransit2222,parseTransitRoutes} from '../navigation-transit-2222.mjs';
function harness(env,fetcher){
 let handle;installTransit2222({get(path,auth,fn){assert.equal(path,'/api/navigation/transit/status');},post(path,auth,fn){assert.equal(path,'/api/navigation/transit');handle=fn;}},()=>{}, {env,fetcher,clock:()=>0});
 return async body=>{let status=200,json;const res={set(k,v){assert.equal(v,'no-store');},status(s){status=s;return this;},json(data){json=data;return this;}};
 await handle({body,user:{id:'test'}},res);return {status,json};};
}
const body={consent:true,origin:{lat:41.9,lon:12.5},destination:{lat:45.46,lon:9.19},mode:'train'};
const sample={routes:[{duration:'7200s',distanceMeters:500000,legs:[{steps:[{travelMode:'TRANSIT',transitDetails:{transitLine:{nameShort:'Test',vehicle:{type:'HIGH_SPEED_TRAIN'},agencies:[{name:'Test operator'}]},stopDetails:{departureStop:{name:'A'},arrivalStop:{name:'B'}}}}]}]}]};
test('disabled provider does not send coordinates or incur requests',async()=>{
 const call=harness({GOOGLE_MAPS_API_KEY:'dummy'},()=>assert.fail('provider called'));
 assert.equal((await call(body)).status,503);
});
test('auth endpoint requires explicit consent and valid coordinates',async()=>{
 const call=harness({GOOGLE_MAPS_API_KEY:'dummy',ZYRO_TRANSIT_ROUTES_ENABLED:'true'},()=>assert.fail('provider called'));
 assert.equal((await call({...body,consent:false})).status,400);
 assert.equal((await call({...body,origin:{lat:91,lon:12}})).status,400);
});
test('returns real provider itinerary and respects global daily budget',async()=>{
 let calls=0;const call=harness({GOOGLE_MAPS_API_KEY:'dummy',ZYRO_TRANSIT_ROUTES_ENABLED:'true',ZYRO_TRANSIT_DAILY_LIMIT:'1'},async(url,opts)=>{
  calls++;assert.equal(url,'https://routes.googleapis.com/directions/v2:computeRoutes');
  const req=JSON.parse(opts.body);assert.deepEqual(req.transitPreferences.allowedTravelModes,['TRAIN']);assert.equal(req.travelMode,'TRANSIT');
  return {ok:true,json:async()=>sample};
 });
 const x=await call(body);assert.equal(x.status,200);assert.equal(x.json.routes[0].duration,7200);assert.equal(x.json.routes[0].steps[0].departure,'A');
 assert.equal((await call(body)).status,429);assert.equal(calls,1);
});
test('does not turn a walking route or invalid durations into a transit itinerary',()=>{
 assert.deepEqual(parseTransitRoutes({routes:[{duration:'5s',legs:[{steps:[{travelMode:'WALK'}]}]}]}),[]);
 assert.deepEqual(parseTransitRoutes({routes:[{duration:'invalid'}]}),[]);
});
