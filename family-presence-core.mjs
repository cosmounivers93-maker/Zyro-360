// Opt-in contact battery and recurring arrival rules. No location history.
// These functions are intentionally separate from SOS and GPS publication.
export function validBattery(level){
 return Number.isInteger(level)&&level>=0&&level<=100;
}
export function batteryFor(owner,viewer,reading,canContact,now){
 if(!owner||!reading||!validBattery(reading.level)||now-reading.at>10*60*60*1000||now<reading.at)return null;
 if(owner.id!==viewer&&(!owner.batterySharing?.enabled||!owner.batterySharing.recipients?.includes(viewer)||!canContact(owner.id,viewer)))return null;
 return {level:reading.level,charging:reading.charging===true,updatedAt:reading.at};
}
export function validPlacePoint(point){
 return !!point&&typeof point.lat==='number'&&typeof point.lon==='number'&&Number.isFinite(point.lat)&&Number.isFinite(point.lon)&&Math.abs(point.lat)<=90&&Math.abs(point.lon)<=180;
}
export function metres(a,b){
 const r=Math.PI/180,phi=(b.lat-a.lat)*r,l=(b.lon-a.lon)*r;
 const q=Math.min(1,Math.max(0,Math.sin(phi/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(l/2)**2));
 return 12742000*Math.atan2(Math.sqrt(q),Math.sqrt(1-q));
}
// Require two accurate fixes separated by >= 20 s to confirm both exit and arrival.
// A place starts disarmed: saving it while at home must not notify contacts.
// Persist only confirmed transition, not the interim location samples.
export function placeTransition(place,fix,candidate,t){
 const invalid=!validPlacePoint(place?.point)||!validPlacePoint(fix)||
  !Number.isFinite(fix.accuracy)||fix.accuracy<0||fix.accuracy>50;
 if(invalid)return {candidate:null,changed:false,arrival:false};
 const d=metres(place.point,fix),a=fix.accuracy;
 const wanted=place.armed===true?'inside':'outside';
 const matches=wanted==='inside'?d+a<=150:d-a>=250;
 if(!matches)return {candidate:null,changed:false,arrival:false};
 if(!candidate||candidate.kind!==wanted||t-candidate.firstAt>90000||t-candidate.lastAt>45000)
  return {candidate:{kind:wanted,firstAt:t,lastAt:t},changed:false,arrival:false};
 if(t-candidate.firstAt<20000)return {candidate:{...candidate,lastAt:t},changed:false,arrival:false};
 return {candidate:null,changed:true,armed:wanted==='outside',arrival:wanted==='inside'};
}
