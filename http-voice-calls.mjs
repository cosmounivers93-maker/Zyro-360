import {randomUUID} from 'node:crypto';

// Volatile audio-only calls. Session-bound signaling; no media or SDP persisted.
export function createHttpCalls({allowed,sessionLive,name,ring=()=>{},ended=()=>{},clock=Date.now,id=randomUUID,iceServers=()=>[]}){
 const calls=new Map(),active=new Map(),lastStart=new Map();
 const fail=(status,message)=>({status,error:message});
 const ok=call=>({status:200,call});
 const member=(c,u)=>c.a===u||c.b===u;
 const other=(c,u)=>c.a===u?c.b:c.a;
 function finish(c,reason){
  if(c.status==='ended')return;
  c.status='ended';c.reason=reason;c.finished=clock();c.signals={};c.last={};
  for(const u of [c.a,c.b])if(active.get(u)===c.id)active.delete(u);
  Promise.resolve().then(()=>ended({id:c.id,callee:c.b,expires:c.expires})).catch(()=>{});
 }
 function sweep(){
  const t=clock();
  for(const c of calls.values()){
   if(c.status==='ended'){if(t-c.finished>60000)calls.delete(c.id);continue;}
   if(!allowed(c.a,c.b)||!sessionLive(c.a,c.as)||c.bs&&!sessionLive(c.b,c.bs))finish(c,'unavailable');
   else if(c.status==='ringing'&&t>=c.expires)finish(c,'missed');
   else if(c.status==='accepted'&&(t-c.acceptedAt>7200000||t-c.last[c.a]>30000||t-c.last[c.b]>30000))finish(c,'disconnected');
  }
  for(const [u,t0] of lastStart)if(t-t0>60000)lastStart.delete(u);
 }
 function view(c,u){
  const base={id:c.id,status:c.status,direction:u===c.a?'outgoing':'incoming',peerId:other(c,u),peerName:name(other(c,u)),acceptedAt:c.acceptedAt||null,expiresAt:c.expires,reason:c.reason||null};
  if(c.status==='accepted'){base.iceServers=iceServers(u);base.signals=c.signals[u]||[];}
  return base;
 }
 function handle(u,session,action,body={}){
  sweep();const t=clock();
  if(!sessionLive(u,session))return fail(401,'Sessione non valida.');
  if(action==='start'){
   const v=body.peerId;
   if(typeof v!=='string'||v.length>120||u===v||!allowed(u,v))return fail(403,'Contatto non disponibile.');
   if(t-(lastStart.get(u)??-Infinity)<3000)return fail(429,'Attendi prima di richiamare.');
   lastStart.set(u,t);
   if(active.has(u)||active.has(v))return fail(409,'Contatto occupato.');
   const c={id:id(),a:u,b:v,as:session,bs:null,status:'ringing',expires:t+40000,signals:{[u]:[],[v]:[]},last:{},offered:false,answered:false};
   calls.set(c.id,c);active.set(u,c.id);active.set(v,c.id);
   Promise.resolve().then(()=>ring({id:c.id,caller:u,callee:v,expires:c.expires})).catch(()=>{});
   return ok(view(c,u));
  }
  if(!['sync','accept','end','signal'].includes(action))return fail(404,'Operazione non disponibile.');
  const key=body.id||active.get(u);
  if(!key)return action==='sync'?ok(null):fail(404,'Chiamata non disponibile.');
  const c=calls.get(key);
  if(!c||!member(c,u))return action==='sync'?ok(null):fail(404,'Chiamata non disponibile.');
  if((u===c.a&&c.as!==session)||(u===c.b&&c.bs&&c.bs!==session))return action==='sync'?ok(null):fail(403,'Chiamata attiva su un altro dispositivo.');
  if(action==='sync'){
   if(c.status==='accepted')c.last[u]=t;
   return ok(view(c,u));
  }
  if(c.status==='ended')return action==='end'?ok(view(c,u)):fail(409,'Chiamata già terminata.');
  if(action==='end'){finish(c,c.status==='ringing'&&u===c.b?'declined':'ended');return ok(view(c,u));}
  if(action==='accept'){
   if(u!==c.b||c.status!=='ringing')return fail(409,'Chiamata non disponibile.');
   c.bs=session;c.status='accepted';Promise.resolve().then(()=>ended({id:c.id,callee:c.b,expires:c.expires})).catch(()=>{});c.acceptedAt=t;c.last={[c.a]:t,[c.b]:t};return ok(view(c,u));
  }
  if(c.status!=='accepted')return fail(409,'Rispondi prima alla chiamata.');
  const sig=body.signal,queue=c.signals[other(c,u)];
  if(!sig||typeof sig!=='object'||queue.length>=160)return fail(400,'Segnale non valido.');
  let clean;
  if(sig.kind==='offer'||sig.kind==='answer'){
   const offer=sig.kind==='offer',sdp=sig.sdp;
   if(offer?(u!==c.a||c.offered):(u!==c.b||!c.offered||c.answered))return fail(409,'Segnale non previsto.');
   if(sdp?.type!==sig.kind||typeof sdp.sdp!=='string'||sdp.sdp.length>20000||!/^m=audio /m.test(sdp.sdp)||/^m=(?!audio )/m.test(sdp.sdp))return fail(400,'Solo audio consentito.');
   if(offer)c.offered=true;else c.answered=true;
   clean={kind:sig.kind,sdp:{type:sdp.type,sdp:sdp.sdp}};
  }else if(sig.kind==='candidate'){
   const v=sig.candidate;
   if(!v||typeof v.candidate!=='string'||v.candidate.length>2048||v.sdpMid!=null&&(typeof v.sdpMid!=='string'||v.sdpMid.length>64)||v.sdpMLineIndex!=null&&v.sdpMLineIndex!==0)return fail(400,'Candidato non valido.');
   clean={kind:'candidate',candidate:{candidate:v.candidate,sdpMid:v.sdpMid??null,sdpMLineIndex:v.sdpMLineIndex??null}};
  }else return fail(400,'Segnale non valido.');
  queue.push(clean);c.last[u]=t;return ok(view(c,u));
 }
 function isRingingFor(user,id){const c=calls.get(id);return !!c&&c.b===user&&c.status==='ringing'&&c.expires>clock()&&allowed(c.a,c.b)&&sessionLive(c.a,c.as);}
 return {handle,sweep,isRingingFor};
}
