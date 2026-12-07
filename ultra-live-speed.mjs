export function speedKmh(mps,accuracy){return typeof mps==='number'&&Number.isFinite(mps)&&mps>=0&&mps<=100&&Number.isFinite(accuracy)&&accuracy>=0&&accuracy<=35?Math.round(mps*3.6):null;}
export function step(p,k,threshold,at){p=p||{since:null,at:null,sent:null,latched:false};if(k===null||p.at!==null&&(at<=p.at||at-p.at>15000))return {...p,since:null,at,notify:false};if(k<=threshold-5)return {...p,since:null,at,latched:false,notify:false};if(k<=threshold)return {...p,since:null,at,notify:false};const since=p.since??at,notify=!p.latched&&at-since>=3000&&(p.sent===null||at-p.sent>=60000);return {since,at,sent:notify?at:p.sent,latched:p.latched||notify,notify};}

// Directional, read-only view of the grant received by this viewer.
export function receivedSpeedPermission(grant,eligible,sharing){
 const granted=eligible===true&&grant!=null;
 return {speedPermission:granted,speedAuthorized:granted&&sharing===true,speedAlertThreshold:granted&&Number.isInteger(grant.threshold)?grant.threshold:null};
}
