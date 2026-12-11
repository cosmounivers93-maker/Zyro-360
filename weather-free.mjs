import {searchWeatherCities,nearestWeatherCity} from './weather-city-search.mjs';
// Free weather feature; independent of location sharing and subscription entitlements.
const UA='Zyro360/1.0 (+https://zyro-360.onrender.com/)';
const MIN=60000, HOUR=60*MIN;
export function weatherPoint(v){
 if(v?.lat==null||v?.lon==null||v.lat===''||v.lon===''||!['number','string'].includes(typeof v.lat)||!['number','string'].includes(typeof v.lon))return null;
 const lat=Number(v.lat),lon=Number(v.lon);
 return Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180?{lat:+lat.toFixed(2),lon:+lon.toFixed(2)}:null;
}
const finite=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
export function weatherSummary(raw, now=Date.now()){
 const rows=(raw?.properties?.timeseries||[]).filter(x=>Number.isFinite(Date.parse(x.time))&&Date.parse(x.time)>=now-HOUR);
 if(!rows.length)throw Error('Previsioni non disponibili');
 const mapped=rows.map(x=>{
  const d=x.data||{},i=d.instant?.details||{},n=d.next_1_hours||d.next_6_hours||d.next_12_hours||{};
  return {time:x.time,temp:finite(i.air_temperature),humidity:finite(i.relative_humidity),wind:finite(i.wind_speed),symbol:typeof n.summary?.symbol_code==='string'?n.summary.symbol_code:'unknown',rain:finite(n.details?.precipitation_amount)};
 });
 const risk=mapped.find(x=>Date.parse(x.time)>=now-HOUR&&Date.parse(x.time)<=now+24*HOUR&&/thunder/i.test(x.symbol));
 return {updated:raw.properties.meta?.updated_at||null,current:mapped[0],forecast:mapped.slice(0,170),risk:risk?{time:risk.time,type:'thunder'}:null};
}
export function createWeatherProvider({fetcher=fetch,clock=Date.now}={}){
 const cache=new Map(),pending=new Map();let queue=Promise.resolve(),last=0;
 return async function forecast(point){
  const key=point.lat+','+point.lon,hit=cache.get(key);
  if(hit&&hit.until>clock())return hit.data;
  if(pending.has(key))return pending.get(key);
  if(pending.size>=30)throw Error('Servizio meteo occupato');
  const job=queue.then(async()=>{
   const delay=Math.max(0,1100-(clock()-last));if(delay)await new Promise(r=>setTimeout(r,delay));last=clock();
   const url=new URL('https://api.met.no/weatherapi/locationforecast/2.0/compact');
   url.searchParams.set('lat',point.lat);url.searchParams.set('lon',point.lon);
   const response=await fetcher(url,{headers:{'User-Agent':UA,Accept:'application/json'},signal:AbortSignal.timeout(7000)});
   if(!response.ok)throw Error('Fornitore meteo non disponibile');
   const data=weatherSummary(await response.json(),clock());
   const expires=Date.parse(response.headers.get('expires')||'');
   cache.set(key,{data,until:Math.max(clock()+15*MIN,Number.isFinite(expires)?expires:clock()+HOUR)});
   if(cache.size>1000)cache.delete(cache.keys().next().value);
   return data;
  });
  queue=job.catch(()=>{});pending.set(key,job);
  try{return await job;}finally{pending.delete(key);}
 };
}
export function installWeather(app,{requireAuth,limit,getDb,save,sendEventPush,cleanText}){
 const forecast=createWeatherProvider();
 const wrap=fn=>async(req,res)=>{try{await fn(req,res);}catch{res.status(502).json({error:'Servizio meteo temporaneamente non disponibile. Riprova più tardi.'});}};
 app.post('/api/weather/forecast',requireAuth,limit,wrap(async(req,res)=>{
  const point=weatherPoint(req.body);
  if(!point)return res.status(400).json({error:'Posizione non valida.'});
  const data=await forecast(point);
  let locality=null;
  if(req.body?.resolveCity===true){try{locality=nearestWeatherCity(point);}catch{/* The forecast remains available if the local archive fails. */}}
  res.set('Cache-Control','no-store').json(locality?{...data,locality}:data);
 }));
 app.post('/api/weather/search',requireAuth,limit,wrap(async(req,res)=>{
  const q=cleanText(req.body?.query,100);if(q.length<2)return res.status(400).json({error:'Inserisci una città.'});
  res.set('Cache-Control','no-store').json({items:searchWeatherCities(q)});
 }));
 app.get('/api/weather/alerts',requireAuth,(req,res)=>{const a=req.user.weatherAlerts;res.set('Cache-Control','no-store').json({enabled:!!a,place:a?{lat:a.lat,lon:a.lon,label:a.label}:null});});
 app.post('/api/weather/alerts',requireAuth,limit,(req,res)=>{
  if(req.body?.enabled===false){delete req.user.weatherAlerts;save();return res.json({enabled:false});}
  const point=weatherPoint(req.body),label=cleanText(req.body?.label,160);
  if(req.body?.enabled!==true||!point||!label)return res.status(400).json({error:'Conferma una località per gli avvisi.'});
  const prior=req.user.weatherAlerts;
  if(!prior||prior.lat!==point.lat||prior.lon!==point.lon)req.user.weatherAlerts={...point,label,lastAlert:0};
  else prior.label=label;
  save();res.json({enabled:true,place:{...point,label}});
 });
 let running=false,cursor=0;const checked=new Map();
 async function sweep(){
  if(running)return;running=true;
  try{
   const db=getDb();
   const users=Object.values(db.users).filter(u=>u.weatherAlerts&&!u.bannedAt);
   const ids=new Set(users.map(u=>u.id));for(const id of checked.keys())if(!ids.has(id))checked.delete(id);
   if(!users.length)return;
   for(let j=0;j<Math.min(users.length,8);j++){
    const u=users[cursor++%users.length],a=u.weatherAlerts;
    if(!a||Date.now()-(checked.get(u.id)||0)<30*MIN)continue;
    checked.set(u.id,Date.now());
    try{
     const data=await forecast(a);
     if(!data.risk||u.weatherAlerts!==a||!db.users[u.id]||u.bannedAt||Date.now()-(a.lastAlert||0)<12*HOUR)continue;
     const result=await sendEventPush([u.id],'Zyro Meteo · rischio temporali','Possibili temporali nelle prossime 24 ore nella località scelta. Consulta le previsioni e gli avvisi ufficiali.','general');
     if(result.accepted>0&&u.weatherAlerts===a){a.lastAlert=Date.now();save();}
    }catch{/* Weather service failures must never interrupt safety services. */}
   }
  }finally{running=false;}
 }
 setInterval(()=>{void sweep().catch(()=>{});},MIN).unref();
}
