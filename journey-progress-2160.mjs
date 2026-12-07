// Accompagnami: distance-only, bounded transient samples. No recipient UI or GPS history required.
const LIMITS={foot:[0.2,4],car:[0.5,65],bike:[0.4,22],bus:[0.5,42],train:[1,110],plane:[2,340]};
export function journeyFixTime2160(value,now){
 if(value==null)return now; // compatibility with previous authorized clients
 return Number.isSafeInteger(value)&&value>=now-60000&&value<=now+5000?Math.min(value,now):null;
}
export function journeyProgress2160(samples,start,mode,now){
 const last=samples.at(-1);
 if(!last||now-last.t>60000||last.t>now+5000)return null;
 const percent=Number.isFinite(start)&&start>=1?Math.max(0,Math.min(99,Math.floor(100*(start-last.left)/start))):null;
 const range=LIMITS[mode];let eta=null;
 if(range&&samples.length>=3){
  const rates=samples.filter(x=>last.t-x.t>=15000&&last.t-x.t<=90000).map(x=>({speed:(x.left-last.left)/((last.t-x.t)/1000),delta:x.left-last.left,error:x.accuracy+last.accuracy})).filter(x=>x.delta>Math.max(12,x.error)&&x.speed>=range[0]&&x.speed<=range[1]).map(x=>x.speed).sort((a,b)=>a-b);
  const recent=samples.filter(x=>last.t-x.t>=10000&&last.t-x.t<=25000).at(-1);
  if(rates.length&&(!recent||recent.left-last.left>Math.max(8,recent.accuracy+last.accuracy))){
   const v=last.left/rates[Math.floor(rates.length/2)];if(Number.isFinite(v)&&v>=0&&v<=604800)eta=Math.round(v);
  }
 }
 return {percent,remainingMeters:Math.round(last.left),estimatedSeconds:eta,updatedAt:last.t};
}
export function appendJourneyFix2160(samples,fix){
 if(!Number.isFinite(fix.left)||fix.left<0||!Number.isFinite(fix.accuracy)||fix.accuracy<0||fix.accuracy>100||!Number.isSafeInteger(fix.t)||samples.length&&fix.t<=samples.at(-1).t)return samples;
 return [...samples.filter(x=>fix.t-x.t<=120000),fix].slice(-50);
}
