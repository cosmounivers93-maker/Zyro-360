// Public transit provider. No location storage, no map geometry, no API key in client.
const modes={bus:['BUS'],train:['TRAIN'],metro:['SUBWAY']};
const valid=p=>p&&typeof p.lat==='number'&&typeof p.lon==='number'&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;
const str=v=>typeof v==='string'?v.slice(0,400):'';
const number=v=>Number.isFinite(v)&&v>=0?v:null;
const seconds=v=>typeof v==='string'&&/^\d+(?:\.\d+)?s$/.test(v)?Number(v.slice(0,-1)):null;
export function parseTransitRoutes(payload){
 return (Array.isArray(payload?.routes)?payload.routes:[]).slice(0,3).flatMap(route=>{
  const duration=seconds(route.duration);
  if(duration===null)return [];
  const steps=(route.legs||[]).flatMap(leg=>leg.steps||[]).slice(0,100).map(s=>{
   const t=s.transitDetails||{},line=t.transitLine||{},stops=t.stopDetails||{};
   return {mode:str(s.travelMode),duration:seconds(s.staticDuration),distance:number(s.distanceMeters),instruction:str(s.navigationInstruction?.instructions),
    vehicle:str(line.vehicle?.type),line:str(line.nameShort||line.name),headsign:str(t.headsign),
    departure:str(stops.departureStop?.name),arrival:str(stops.arrivalStop?.name),
    departureTime:str(stops.departureTime),arrivalTime:str(stops.arrivalTime),stopCount:number(t.stopCount),
    agencies:(Array.isArray(line.agencies)?line.agencies:[]).slice(0,8).map(a=>str(a.name)).filter(Boolean)};
  });
  if(!steps.some(s=>s.mode==='TRANSIT'))return [];
  return [{duration,distance:number(route.distanceMeters),steps}];
 });
}
export function installTransit2222(app,requireAuth,{fetcher=globalThis.fetch,env=process.env,clock=Date.now}={}){
 let day=-1,daily=0;const counters=new Map();
 app.get('/api/navigation/transit/status',requireAuth,(req,res)=>{res.set('Cache-Control','no-store');res.json({enabled:env.ZYRO_TRANSIT_ROUTES_ENABLED==='true'&&!!env.GOOGLE_MAPS_API_KEY});});
 app.post('/api/navigation/transit',requireAuth,async(req,res)=>{
  res.set('Cache-Control','no-store');
  // Explicit opt-in; enabling a metered provider requires owner approval.
  const key=env.GOOGLE_MAPS_API_KEY;
  if(env.ZYRO_TRANSIT_ROUTES_ENABLED!=='true'||!key)return res.status(503).json({error:'Servizio itinerari pubblici non attivo.'});
  const {origin,destination,mode,consent}=req.body||{};
  if(consent!==true||!valid(origin)||!valid(destination)||!Object.hasOwn(modes,mode))return res.status(400).json({error:'Richiesta non valida.'});
  const now=clock(),today=Math.floor(now/86400000);
  if(today!==day){day=today;daily=0;counters.clear();}
  const user=String(req.user.id),count=counters.get(user)||0;
  // Bounded cost, no background fetches, no automatic retries.
  const cap=Number(env.ZYRO_TRANSIT_DAILY_LIMIT||100);
  if(!Number.isInteger(cap)||cap<1||cap>10000||daily>=cap||count>=10)return res.status(429).json({error:'Limite itinerari raggiunto. Riprova più tardi.'});
  daily++;counters.set(user,count+1);
  try{
   const waypoint=p=>({location:{latLng:{latitude:p.lat,longitude:p.lon}}});
   const response=await fetcher('https://routes.googleapis.com/directions/v2:computeRoutes',{
    method:'POST',headers:{'Content-Type':'application/json','X-Goog-Api-Key':key,'X-Goog-FieldMask':'routes.duration,routes.distanceMeters,routes.legs.steps.travelMode,routes.legs.steps.staticDuration,routes.legs.steps.distanceMeters,routes.legs.steps.navigationInstruction.instructions,routes.legs.steps.transitDetails'},
    signal:AbortSignal.timeout(12000),body:JSON.stringify({origin:waypoint(origin),destination:waypoint(destination),travelMode:'TRANSIT',languageCode:'it-IT',units:'METRIC',computeAlternativeRoutes:true,transitPreferences:{allowedTravelModes:modes[mode]}})
   });
   if(!response.ok)return res.status(503).json({error:'Servizio itinerari non disponibile.'});
   const routes=parseTransitRoutes(await response.json());
   return res.json({provider:'Google Maps',preferredMode:mode,routes});
  }catch{return res.status(503).json({error:'Servizio itinerari non disponibile.'});}
 });
}
