import crypto from 'node:crypto';
// Ephemeral authenticated call signaling. No recording, no media relay here.
export function createCalls({allowed,name,notify,now=Date.now,turnUrl='',turnSecret='',maxCalls=200}){
 const calls=new Map(),starts=new Map();
 const end=(c,reason)=>{if(c.status!=='ended'){c.status='ended';c.reason=reason;c.ended=now();}};
 const cleanup=()=>{
  const t=now();
  for(const [id,c] of calls){
   if(c.status!=='ended'&&(!allowed(c.from,c.to)||t-c.created>4*3600000))end(c,'disconnected');
   if(c.status==='ringing'&&t-c.created>40000)end(c,'missed');
   if(c.status==='accepted'&&(t-c.seen.from>30000||t-c.seen.to>30000))end(c,'disconnected');
   if(c.status==='ended'&&t-c.ended>60000)calls.delete(id);
  }
  for(const [id,v] of starts)if(t-v.since>60000)starts.delete(id);
 };
 const side=(c,u)=>c.from===u?'from':c.to===u?'to':null;
 const owns=(c,u,s)=>{const k=side(c,u);return !!k&&(c.sessions[k]===s||(k==='to'&&c.status==='ringing'&&!c.sessions.to));};
 const ice=(u)=>{
  const servers=[{urls:'stun:stun.l.google.com:19302'}];
  if(turnUrl&&turnSecret&&/^turns?:/.test(turnUrl)){
   const username=Math.floor(now()/1000+5*3600)+':'+u;
   servers.push({urls:turnUrl,username,credential:crypto.createHmac('sha1',turnSecret).update(username).digest('base64')});
  }
  return servers;
 };
 const publicCall=(c,u,s)=>{if(!owns(c,u,s))return null;const k=side(c,u),p=k==='from'?'to':'from';return {id:c.id,direction:k==='from'?'outgoing':'incoming',peerId:c[p],peerName:name(c[p])||'Contatto',status:c.status,reason:c.reason||null,acceptedAt:c.acceptedAt||null,signals:c.signals[p],iceServers:c.status==='accepted'?ice(u):[]};};
 const fail=(status,error)=>({status,body:{error}});
 function run(u,s,action,b={}){
  cleanup();
  if(!u||!s)return fail(401,'Accedi per continuare.');
  if(action==='sync'){
   const live=[...calls.values()].find(c=>c.status!=='ended'&&owns(c,u,s));
   const previous=b.id&&calls.get(b.id);
   const c=live||(previous&&owns(previous,u,s)?previous:null);
   if(c&&c.status!=='ended'&&c.sessions[side(c,u)]===s)c.seen[side(c,u)]=now();
   return {status:200,body:{ok:true,call:c?publicCall(c,u,s):null}};
  }
  if(action==='start'){
   const to=String(b.peerId||'');
   if(to===u||!allowed(u,to))return fail(403,'Contatto non autorizzato.');
   if([...calls.values()].some(c=>c.status!=='ended'&&(side(c,u)||side(c,to))))return fail(409,'Contatto o dispositivo già in chiamata.');
   const v=starts.get(u)||{since:now(),count:0};
   if(v.count>=4||calls.size>=maxCalls)return fail(429,'Troppe richieste. Riprova tra poco.');
   v.count++;starts.set(u,v);
   const c={id:crypto.randomUUID(),from:u,to,status:'ringing',created:now(),sessions:{from:s,to:null},seen:{from:now(),to:now()},signals:{from:[],to:[]}};
   calls.set(c.id,c);
   Promise.resolve().then(()=>notify(to,name(u)||'Un contatto')).catch(()=>{});
   return {status:200,body:{ok:true,call:publicCall(c,u,s)}};
  }
  const c=calls.get(String(b.id||''));
  if(!c||!owns(c,u,s))return fail(404,'Chiamata non disponibile.');
  const k=side(c,u);
  if(action==='accept'){
   if(k!=='to'||c.status!=='ringing')return fail(409,'Chiamata non più disponibile.');
   c.sessions.to=s;c.status='accepted';c.acceptedAt=now();c.seen.to=c.seen.from=now();
  }else if(action==='end'){
   if(k==='to'&&c.status==='ringing')c.sessions.to=s;
   end(c,c.status==='ringing'?(k==='to'?'declined':'cancelled'):'ended');
  }else if(action==='signal'){
   if(c.status!=='accepted'||c.sessions[k]!==s)return fail(409,'Chiamata non collegata.');
   const x=b.signal,kind=x?.kind;
   if(!x||!['offer','answer','candidate'].includes(kind))return fail(400,'Segnale non valido.');
   if(kind==='offer'||kind==='answer'){
    if((kind==='offer'&&k!=='from')||(kind==='answer'&&k!=='to')||x.sdp?.type!==kind||typeof x.sdp.sdp!=='string'||x.sdp.sdp.length>24000||c.signals[k].some(v=>v.kind===kind))return fail(400,'Descrizione non valida.');
    c.signals[k].push({kind,sdp:{type:kind,sdp:x.sdp.sdp}});
   }else{
    const v=x.candidate;
    if(!v||typeof v.candidate!=='string'||v.candidate.length>2048||c.signals[k].length>=65)return fail(400,'Candidato non valido.');
    c.signals[k].push({kind,candidate:{candidate:v.candidate,sdpMid:typeof v.sdpMid==='string'?v.sdpMid.slice(0,64):null,sdpMLineIndex:Number.isInteger(v.sdpMLineIndex)?v.sdpMLineIndex:null}});
   }
   c.seen[k]=now();
  }else return fail(400,'Comando non valido.');
  return {status:200,body:{ok:true,call:publicCall(c,u,s)}};
 }
 return {run};
}
