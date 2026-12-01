import test from 'node:test';
import assert from 'node:assert/strict';
import {createVoiceCalls} from '../voice-calls.mjs';
function setup(){
 let now=1000, permitted=true;
 const a={userId:'a',live:true}, b={userId:'b',live:true}, stranger={userId:'x',live:true}, alt={userId:'a',live:true};
 const out=[];
 const calls=createVoiceCalls({clock:()=>now,id:()=> 'call-1',send:(ws,m)=>out.push({ws,...m}),findSocket:id=>id==='a'?a:id==='b'?b:null,valid:ws=>ws.live,allowed:(x,y)=>permitted&&[x,y].sort().join('')==='ab'});
 const start=()=>calls.handle(a,{type:'voice-start',to:'b'});
 const accept=()=>calls.handle(b,{type:'voice-accept',callId:'call-1'});
 const signal=(ws,signal)=>calls.handle(ws,{type:'voice-signal',callId:'call-1',signal});
 return {calls,a,b,stranger,alt,out,start,accept,signal,tick:ms=>{now+=ms;calls.sweep()},revoke:()=>{permitted=false;calls.sweep()}};
}
const offer={kind:'offer',sdp:'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n'};
test('only authorized contacts can start a call',()=>{
 const x=setup();x.calls.handle(x.stranger,{type:'voice-start',to:'b'});assert.equal(x.out.length,1);assert.equal(x.out[0].type,'voice-error');
 x.start();assert.equal(x.out.at(-1).type,'voice-incoming');assert.equal(x.out.at(-1).ws,x.b);
});
test('explicit acceptance required; outsider and alternate socket cannot signal',()=>{
 const x=setup();x.start();x.signal(x.a,offer);assert.equal(x.out.length,2);
 x.calls.handle(x.alt,{type:'voice-accept',callId:'call-1'});assert.equal(x.out.length,2);
 x.accept();const n=x.out.length;x.signal(x.stranger,offer);x.signal(x.alt,offer);assert.equal(x.out.length,n);
 x.signal(x.a,offer);assert.equal(x.out.at(-1).type,'voice-signal');assert.equal(x.out.at(-1).ws,x.b);
 x.signal(x.a,offer);assert.equal(x.out.length,n+1);
});
test('video SDP is rejected',()=>{
 const x=setup();x.start();x.accept();const n=x.out.length;
 x.signal(x.a,{...offer,sdp:offer.sdp+'m=video 9 UDP/TLS/RTP/SAVPF 96\r\n'});
 assert.equal(x.out.length,n);
});
test('timeouts, permission revocation and disconnect end calls',()=>{
 for(const end of [x=>x.tick(46000),x=>x.revoke(),x=>x.calls.disconnect(x.a)]){
  const x=setup();x.start();end(x);assert.deepEqual(x.out.slice(-2).map(m=>m.type),['voice-ended','voice-ended']);
 }
});
test('only callee accepts and calls are limited to one per account',()=>{
 const x=setup();x.start();x.calls.handle(x.a,{type:'voice-accept',callId:'call-1'});assert.equal(x.out.length,2);
 x.calls.handle(x.alt,{type:'voice-start',to:'b'});assert.equal(x.out.at(-1).type,'voice-error');
 x.accept();x.calls.handle(x.b,{type:'voice-end',callId:'call-1'});assert.equal(x.out.at(-1).type,'voice-ended');
});
