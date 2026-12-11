import test from 'node:test';
import assert from 'node:assert/strict';
import {weatherPoint,weatherSummary,createWeatherProvider,installWeather} from '../weather-free.mjs';
const now=Date.parse('2026-12-11T09:00:00Z');
const raw={properties:{meta:{updated_at:'2026-12-11T06:00:00Z'},timeseries:[
 {time:'2026-12-11T09:00:00Z',data:{instant:{details:{air_temperature:12,relative_humidity:85,wind_speed:3}},next_1_hours:{summary:{symbol_code:'rain'},details:{precipitation_amount:1}}}},
 {time:'2026-12-11T12:00:00Z',data:{instant:{details:{air_temperature:13}},next_6_hours:{summary:{symbol_code:'rainandthunder'}}}}
]}};
test('coordinates are validated and rounded',()=>{assert.deepEqual(weatherPoint({lat:41.9028,lon:12.4964}),{lat:41.9,lon:12.5});for(const p of [{},{lat:null,lon:2},{lat:91,lon:0},{lat:true,lon:0},{lat:'',lon:0}])assert.equal(weatherPoint(p),null);});
test('forecast identifies a possible thunderstorm without making up absent values',()=>{const d=weatherSummary(raw,now);assert.equal(d.current.temp,12);assert.equal(d.forecast[1].humidity,null);assert.deepEqual(d.risk,{time:'2026-12-11T12:00:00Z',type:'thunder'});assert.throws(()=>weatherSummary({},now));});
test('provider caches and deduplicates same coordinates',async()=>{let calls=0;const forecast=createWeatherProvider({clock:()=>now,fetcher:async(url,opts)=>{calls++;assert.equal(url.hostname,'api.met.no');assert.match(opts.headers['User-Agent'],/Zyro360/);return {ok:true,headers:new Headers({expires:'Fri, 11 Dec 2026 10:00:00 GMT'}),json:async()=>raw};}});const p={lat:41.9,lon:12.5};const [a,b]=await Promise.all([forecast(p),forecast(p)]);assert.equal(a,b);await forecast(p);assert.equal(calls,1);});
test('alert opt in and opt out work for an account with no paid plan',()=>{const routes=new Map(),app={post:(p,...h)=>routes.set('POST '+p,h.at(-1)),get:(p,...h)=>routes.set('GET '+p,h.at(-1))};let saves=0;const user={id:'free',premiumUntil:0};installWeather(app,{requireAuth(){},limit(){},getDb:()=>({users:{free:user}}),save:()=>saves++,sendEventPush:async()=>({accepted:1}),cleanText:s=>String(s||'')});const res={status(n){this.code=n;return this;},json(x){this.body=x;return this;},set(){return this;}};const post=routes.get('POST /api/weather/alerts');post({user,body:{enabled:true,lat:41.9,lon:12.5,label:'Roma'}},res);assert.equal(user.weatherAlerts.label,'Roma');assert.equal(res.body.enabled,true);post({user,body:{enabled:false}},res);assert.equal(user.weatherAlerts,undefined);assert.equal(saves,2);});

import {searchWeatherCities} from '../weather-city-search.mjs';
test('local city lookup supports Italian and foreign cities without a geocoder key',()=>{const roma=searchWeatherCities('Roma, Italia');assert.ok(roma.some(x=>Math.abs(x.lat-41.9)<0.2&&Math.abs(x.lon-12.5)<0.2));const london=searchWeatherCities('Londra');assert.ok(london.some(x=>Math.abs(x.lat-51.5)<0.2&&Math.abs(x.lon+0.12)<0.2));assert.deepEqual(searchWeatherCities('zzzzzzzzzzzzzzzz'),[]);assert.ok(searchWeatherCities('Roma').length<=5);});

import {nearestWeatherCity} from '../weather-city-search.mjs';
test('GPS locality uses the local archive and returns an approximate label',()=>{
 const rome=searchWeatherCities('Roma, Italia').find(x=>Math.abs(x.lat-41.9)<.2&&Math.abs(x.lon-12.5)<.2);
 assert.ok(rome);const result=nearestWeatherCity(rome);assert.ok(result?.label);assert.equal(result.approximate,true);
 assert.equal(nearestWeatherCity({lat:999,lon:0}),null);
 assert.equal(nearestWeatherCity({lat:0,lon:0}),null);
});

test('weather mode is isolated from other selected modes and keeps its own back navigation',async()=>{
 const {readFile}=await import('node:fs/promises');
 const js=await readFile(new URL('../public/zyro-weather-free.js',import.meta.url),'utf8');
 const css=await readFile(new URL('../public/zyro-weather-free.css',import.meta.url),'utf8');
 assert.match(js,/function visibleModeBack\(/);
 assert.match(js,/function openWeatherMode\(/);
 assert.match(js,/function closeWeatherMode\(/);
 assert.ok(css.includes('[data-zw-other-mode]:not([data-zw-detail]) #zyroWeather{display:none!important}'));
 assert.ok(css.includes('[data-zw-detail]>:not(#zyroWeather){display:none!important}'));
 const vm=await import('node:vm');new vm.Script(js);
});
