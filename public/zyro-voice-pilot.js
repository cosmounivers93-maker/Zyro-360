// Foreground voice pilot. No recording, no background microphone, no SOS audio reuse.
window.createZyroVoicePilot=function({send,microphone,nameFor,notify}){
 let call=null, chain=Promise.resolve();
 const dialog=document.createElement('dialog');
 dialog.setAttribute('aria-label','Chiamata vocale');
 dialog.style.cssText='max-width:90%;width:340px;border:1px solid #b8c5e0;border-radius:20px;padding:20px;color:#303c67;background:#eef5ff;box-shadow:0 10px 40px #3334';
 const heading=document.createElement('h3'),status=document.createElement('p'),audio=document.createElement('audio');
 audio.autoplay=true; audio.playsInline=true;
 const buttons=document.createElement('div');buttons.style.cssText='display:flex;flex-wrap:wrap;gap:8px';
 const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.className='btn';b.textContent=label;b.onclick=fn;buttons.append(b);return b};
 const accept=button('Accetta',()=>void acceptIncoming());
 const mute=button('Disattiva microfono',()=>{if(!call?.stream)return;call.muted=!call.muted;for(const t of call.stream.getAudioTracks())t.enabled=!call.muted;mute.textContent=call.muted?'Riattiva microfono':'Disattiva microfono'});
 const end=button('Termina',()=>stop(true));
 dialog.append(heading,status,buttons,audio);
 document.body.append(dialog);
 dialog.addEventListener('cancel',e=>{e.preventDefault();stop(true)});
 function render(c,label,incoming=false){heading.textContent=nameFor(c.peer)||'Contatto';status.textContent=label;accept.hidden=!incoming;mute.hidden=!c.pc;mute.textContent=c.muted?'Riattiva microfono':'Disattiva microfono';end.textContent=incoming?'Rifiuta':'Termina';if(!dialog.open)dialog.showModal()}
 function stop(tell,reason){
   const c=call;call=null;if(!c)return;
   clearTimeout(c.timer);if(tell&&c.id)send({type:'voice-end',callId:c.id});
   c.pc?.close();c.stream?.getTracks().forEach(t=>t.stop());audio.srcObject=null;
   if(dialog.open)dialog.close();if(reason)notify(reason);
 }
 function deadline(c,ms){clearTimeout(c.timer);c.timer=setTimeout(()=>{if(call===c)stop(true,'Chiamata non collegata.')},ms)}
 async function acquire(c){
   const stream=await microphone();
   if(call!==c||document.hidden){stream.getTracks().forEach(t=>t.stop());throw Error('Chiamata annullata.')}
   c.stream=stream;
 }
 async function start(peer){
   if(call||document.hidden)return;
   const c=call={peer,phase:'starting',muted:false,candidates:[]};
   try{
     render(c,'Preparazione chiamata…');deadline(c,30000);
     await acquire(c);if(call!==c)return;
     // Keep the microphone disabled until explicit remote acceptance.
     c.stream.getAudioTracks().forEach(t=>t.enabled=false);
     if(!send({type:'voice-start',to:peer}))throw Error('Server non collegato.');
     c.phase='requesting';render(c,'Richiesta di chiamata…');
   }catch(e){if(call===c)stop(true,e.message)}
 }
 async function acceptIncoming(){
   const c=call;if(!c||c.phase!=='incoming')return;
   c.phase='accepting';render(c,'Preparazione microfono…');
   try{
     await acquire(c);if(call!==c)return;
     c.stream.getAudioTracks().forEach(t=>t.enabled=false);
     if(!send({type:'voice-accept',callId:c.id}))throw Error('Server non collegato.');
   }catch(e){if(call===c)stop(true,e.message)}
 }
 function signal(c,s){if(call!==c||!send({type:'voice-signal',callId:c.id,signal:s}))throw Error('Collegamento interrotto.')}
 async function peer(c,initiator){
   if(!c.stream)throw Error('Microfono non disponibile.');
   const pc=c.pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});
   c.stream.getAudioTracks().forEach(t=>{t.enabled=true;pc.addTrack(t,c.stream)});
   pc.onicecandidate=e=>{if(e.candidate&&call===c){try{const i=e.candidate;signal(c,{kind:'candidate',candidate:i.candidate,sdpMid:i.sdpMid,sdpMLineIndex:i.sdpMLineIndex})}catch(err){stop(true,err.message)}}};
   pc.ontrack=e=>{if(call!==c)return;audio.srcObject=e.streams[0]||new MediaStream([e.track]);void audio.play().catch(()=>{if(call===c)notify('Audio non riprodotto: controlla il dispositivo.')})};
   pc.onconnectionstatechange=()=>{if(call!==c)return;if(pc.connectionState==='connected'){clearTimeout(c.timer);render(c,'Chiamata in corso')}else if(['failed','closed','disconnected'].includes(pc.connectionState))stop(true,'Chiamata interrotta.')};
   render(c,'Collegamento audio…');deadline(c,30000);
   if(initiator){const offer=await pc.createOffer();if(call!==c)return;await pc.setLocalDescription(offer);if(call===c)signal(c,{kind:'offer',sdp:pc.localDescription.sdp})}
 }
 async function handle(m){
   if(m.type==='voice-error'){if(call)stop(false,m.error||'Chiamata non disponibile.');else notify(m.error||'Chiamata non disponibile.');return}
   if(m.type==='voice-incoming'){
     if(call||document.hidden){send({type:'voice-end',callId:m.callId});return}
     const c=call={peer:m.peer,id:m.callId,phase:'incoming',muted:false,candidates:[]};render(c,'Chiamata in arrivo',true);deadline(c,45000);return;
   }
   const c=call;
   if(m.type==='voice-ringing'){
     if(!c||c.peer!==m.peer||c.phase!=='requesting'){send({type:'voice-end',callId:m.callId});return}
     c.id=m.callId;c.phase='ringing';render(c,'In attesa di risposta…');deadline(c,45000);return;
   }
   if(!c||m.callId!==c.id)return;
   if(m.type==='voice-ended'){stop(false,m.reason==='timeout'?'Nessuna risposta.':'Chiamata terminata.');return}
   if(m.type==='voice-accepted'){c.phase='accepted';await peer(c,m.initiator);return}
   if(m.type==='voice-signal'&&c.pc){
     const pc=c.pc,s=m.signal;
     if(s.kind==='candidate'){const i={candidate:s.candidate,sdpMid:s.sdpMid,sdpMLineIndex:s.sdpMLineIndex};if(pc.remoteDescription)await pc.addIceCandidate(i);else if(c.candidates.length<128)c.candidates.push(i);return}
     if(s.kind==='offer'||s.kind==='answer'){
       await pc.setRemoteDescription({type:s.kind,sdp:s.sdp});if(call!==c)return;
       for(const i of c.candidates.splice(0))await pc.addIceCandidate(i);
       if(s.kind==='offer'){const answer=await pc.createAnswer();await pc.setLocalDescription(answer);if(call===c)signal(c,{kind:'answer',sdp:pc.localDescription.sdp})}
     }
   }
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop(true)});
 window.addEventListener('pagehide',()=>stop(true));
 return {start,handle:m=>{chain=chain.then(()=>handle(m)).catch(e=>{if(call)stop(true,e.message)});},disconnect:()=>stop(false,'Collegamento interrotto.')};
};
