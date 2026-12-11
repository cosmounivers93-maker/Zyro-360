// Local city lookup: no third-party requests, no coordinates from another account.
// Source: GeoNames via cities.json (CC BY 4.0), see https://www.geonames.org/
import {createRequire} from 'node:module';
import {weatherPoint} from './weather-free.mjs';
const require=createRequire(import.meta.url);
const normalize=v=>String(v||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const aliases=new Map([['roma','rome'],['londra','london'],['parigi','paris'],['milano','milan'],['napoli','naples'],['firenze','florence'],['venezia','venice'],['torino','turin'],['monaco di baviera','munich'],['vienna','vienna'],['lisbona','lisbon'],['atene','athens'],['berlino','berlin'],['mosca','moscow'],['new york','new york city']]);
const countryNames=new Intl.DisplayNames(['it'],{type:'region'});
let records,regions;
function load(){
 if(!records){
  const source=require('cities.json'),raw=Array.isArray(source)?source:source.default;
  if(!Array.isArray(raw))throw Error('Archivio città non valido');
  const admin=require('cities.json/admin1'),areas=Array.isArray(admin)?admin:admin.default;
  regions=new Map((areas||[]).map(x=>[x.code,x.name]));
  records=raw.map(x=>({x,key:normalize(x.name)}));
 }
}
export function searchWeatherCities(query){
 const [rawName,...rest]=String(query||'').split(',');
 const key=normalize(rawName),hint=normalize(rest.join(' '));
 if(key.length<2)return [];
 load();
 const alias=aliases.get(key),hits=[];
 for(const {x,key:city} of records){
  const exact=city===key||city===alias;
  if(!exact&&!city.startsWith(key+' ')&&!city.startsWith(key))continue;
  const point=weatherPoint({lat:x.lat,lon:x.lng});if(!point)continue;
  let country;try{country=countryNames.of(x.country)||x.country;}catch{country=x.country;}
  const region=regions.get(x.country+'.'+x.admin1)||'';
  if(hint&&![country,x.country,region].some(v=>normalize(v).includes(hint)))continue;
  const score=(exact?0:city.startsWith(key+' ')?10:20)+(x.country==='IT'?0:1);
  const label=[x.name,region,country].filter(Boolean).join(', ');
  hits.push({...point,label,score});
 }
 hits.sort((a,b)=>a.score-b.score||a.label.localeCompare(b.label,'it'));
 const seen=new Set(),out=[];
 for(const {lat,lon,label} of hits){const id=lat+','+lon;if(seen.has(id))continue;seen.add(id);out.push({lat,lon,label});if(out.length===5)break;}
 return out;
}
