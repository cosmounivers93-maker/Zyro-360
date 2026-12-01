import { randomUUID } from 'node:crypto';

// Foreground-only signaling pilot. No recording, SDP persistence, emergency
// audio integration, or implicit microphone access.
export function createVoiceCalls({send, findSocket, allowed, valid, clock=Date.now, id=randomUUID}) {
  const calls=new Map(), busy=new Map(), attempts=new WeakMap(), traffic=new WeakMap();
  const notice=(ws,error)=>send(ws,{type:'voice-error',error});
  const emit=(ws,type,c,extra={})=>send(ws,{type,callId:c.id,...extra});
  const finish=(c,reason)=>{
    calls.delete(c.id);
    for(const ws of [c.caller,c.callee]){
      if(busy.get(ws.userId)===c.id)busy.delete(ws.userId);
      emit(ws,'voice-ended',c,{reason});
    }
  };
  const authorized=c=>valid(c.caller)&&valid(c.callee)&&allowed(c.caller.userId,c.callee.userId);
  const sweep=()=>{
    for(const c of calls.values()){
      if(!authorized(c))finish(c,'unavailable');
      else if(c.expires<=clock())finish(c,'timeout');
    }
  };
  function handle(ws,m){
    if(!['voice-start','voice-accept','voice-end','voice-signal'].includes(m.type))return false;
    if(!valid(ws))return true;
    const t=clock(),bucket=traffic.get(ws);
    if(bucket&&t-bucket.at<1000){if(++bucket.count>40)return true;}
    else traffic.set(ws,{at:t,count:1});
    sweep();
    if(m.type==='voice-start'){
      const target=typeof m.to==='string'&&m.to.length<=120?m.to:'';
      const last=attempts.get(ws);
      if(last!==undefined&&t-last<3000){notice(ws,'Attendi prima di richiamare.');return true;}
      attempts.set(ws,t);
      if(!target||target===ws.userId||!allowed(ws.userId,target)){
        notice(ws,'Contatto non disponibile.');return true;
      }
      if(busy.has(ws.userId)||busy.has(target)){
        notice(ws,'Contatto occupato.');return true;
      }
      const callee=findSocket(target);
      if(!callee||!valid(callee)){notice(ws,'Contatto non collegato.');return true;}
      const c={id:id(),caller:ws,callee,phase:'ringing',expires:t+45000,offered:false,answered:false};
      calls.set(c.id,c);busy.set(ws.userId,c.id);busy.set(target,c.id);
      emit(ws,'voice-ringing',c,{peer:target});
      emit(callee,'voice-incoming',c,{peer:ws.userId});
      return true;
    }
    const c=typeof m.callId==='string'?calls.get(m.callId):null;
    if(!c||!(ws===c.caller||ws===c.callee))return true;
    if(m.type==='voice-end'){finish(c,'ended');return true;}
    if(m.type==='voice-accept'){
      if(ws!==c.callee||c.phase!=='ringing')return true;
      c.phase='accepted';c.expires=t+2*3600000;
      emit(c.callee,'voice-accepted',c,{initiator:false});
      emit(c.caller,'voice-accepted',c,{initiator:true});
      return true;
    }
    if(c.phase!=='accepted')return true;
    const s=m.signal;
    if(!s||typeof s!=='object')return true;
    let clean;
    if(s.kind==='offer'||s.kind==='answer'){
      const offer=s.kind==='offer';
      if(offer?(ws!==c.caller||c.offered):(ws!==c.callee||!c.offered||c.answered))return true;
      if(typeof s.sdp!=='string'||!s.sdp.length||s.sdp.length>20000)return true;
      // Only audio SDP is accepted; no video or data channels.
      if(!/^m=audio /m.test(s.sdp)||/^m=(?!audio )/m.test(s.sdp))return true;
      if(offer)c.offered=true;else c.answered=true;
      clean={kind:s.kind,sdp:s.sdp};
    }else if(s.kind==='candidate'){
      if(typeof s.candidate!=='string'||s.candidate.length>2048)return true;
      if(s.sdpMid!==null&&(typeof s.sdpMid!=='string'||s.sdpMid.length>64))return true;
      if(s.sdpMLineIndex!==null&&(!Number.isInteger(s.sdpMLineIndex)||s.sdpMLineIndex!==0))return true;
      clean={kind:'candidate',candidate:s.candidate,sdpMid:s.sdpMid,sdpMLineIndex:s.sdpMLineIndex};
    }else return true;
    emit(ws===c.caller?c.callee:c.caller,'voice-signal',c,{signal:clean});
    return true;
  }
  function disconnect(ws){
    const c=calls.get(busy.get(ws.userId));
    if(c&&(ws===c.caller||ws===c.callee))finish(c,'disconnected');
  }
  return {handle,disconnect,sweep};
}
