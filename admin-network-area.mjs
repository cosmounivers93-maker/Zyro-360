// Approximate network area, computed locally only for the account owner.
let provider;
async function localLookup(ip){
  provider??=import('fast-geoip').then(m=>m.default??m).catch(()=>null);
  const geo=await provider;
  return geo?geo.lookup(ip):null;
}
const part=value=>typeof value==='string'?value.trim().slice(0,100):'';
export async function ownerNetworkAreas(users,owner,lookup=localLookup){
  if(owner!==true)return users;
  const ips=[...new Set(users.flatMap(u=>[u.registrationIp,u.lastLoginIp]).filter(Boolean))];
  const areas=new Map();
  // Bound disk I/O; no IP or lookup result is persisted or sent to an external service.
  for(let i=0;i<ips.length;i+=8){
    await Promise.all(ips.slice(i,i+8).map(async ip=>{
      try{
        const r=await lookup(ip);
        const country=part(r?.country).toUpperCase();
        if(!/^[A-Z]{2}$/.test(country))return;
        let nation=country;
        try{nation=new Intl.DisplayNames(['it'],{type:'region'}).of(country)||country;}catch{}
        areas.set(ip,{city:part(r?.city)||null,region:part(r?.region)||null,country:nation});
      }catch{}
    }));
  }
  return users.map(u=>({...u,registrationArea:areas.get(u.registrationIp)||null,lastLoginArea:areas.get(u.lastLoginIp)||null}));
}
