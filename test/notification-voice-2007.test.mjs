import test from 'node:test';
import assert from 'node:assert/strict';
import {notificationProfile,callPushPayload} from '../notification-channels.mjs';
import {createHttpCalls} from '../http-voice-calls.mjs';
const modern={channels:'zyro-v2007'};
test('new sounds are distinct and legacy devices retain their existing channel IDs',()=>{
 assert.deepEqual(['sos','pickpocket','chat'].map(k=>notificationProfile(modern,k).channelId),['zyro_sos_v2007','zyro_theft_v2007','zyro_chat_v2007']);
 assert.deepEqual(['sos','pickpocket','chat'].map(k=>notificationProfile(modern,k).sound),['zyro_sos_alarm_1s','zyro_theft_alarm','zyro_message_chime']);
 assert.deepEqual(['sos','pickpocket','chat'].map(k=>notificationProfile({},k).channelId),['zyro_sos_alarm_v1062','zyro_sos_v2','zyro_chat_v2']);
 assert.equal(notificationProfile(modern,'general').channelId,'zyro_updates');
});
function harness(){
 let now=100000,blocked=false;const rings=[],stops=[];
 const c=createHttpCalls({allowed:(a,b)=>!blocked&&[a,b].sort().join(',')==='a,b',sessionLive:(u,s)=>s===u+'1'||s===u+'2',name:u=>u,clock:()=>now,id:()=>String(now),ring:a=>rings.push(a),ended:a=>stops.push(a)});
 const h=(u,action,body={},session=u+'1')=>c.handle(u,session,action,body);
 return {h,rings,stops,advance:n=>{now+=n;c.sweep();},block:()=>{blocked=true;c.sweep();}};
}
test('only intended contact can answer, other devices cannot join, audio-only media, cancel ringing',async()=>{
 const x=harness(),{h}=x;
 const start=h('a','start',{peerId:'b'});assert.equal(start.status,200);const id=start.call.id;
 assert.equal(h('a','accept',{id}).status,409);
 assert.equal(h('e','accept',{id}).status,404);
 assert.equal(h('b','sync',{id}).call.direction,'incoming');
 assert.equal(h('b','signal',{id}).status,409);
 assert.equal(h('b','accept',{id}).call.status,'accepted');
 assert.equal(h('b','sync',{id},'b2').call,null);
 assert.equal(h('a','end',{id},'a2').status,403);
 assert.equal(h('a','signal',{id,signal:{kind:'offer',sdp:{type:'offer',sdp:'m=audio 9 UDP/TLS/RTP/SAVPF 111\r\nm=video 9 x'}}}).status,400);
 assert.equal(h('a','signal',{id,signal:{kind:'offer',sdp:{type:'offer',sdp:'m=audio 9 UDP/TLS/RTP/SAVPF 111'}}}).status,200);
 assert.equal(h('b','sync',{id}).call.signals[0].kind,'offer');
 assert.equal(h('b','signal',{id,signal:{kind:'answer',sdp:{type:'answer',sdp:'m=audio 9 UDP/TLS/RTP/SAVPF 111'}}}).status,200);
 assert.equal(h('a','sync',{id}).call.signals[0].kind,'answer');
 assert.equal(h('b','end',{id}).call.status,'ended');
 await Promise.resolve();assert.equal(x.rings.length,1);assert.ok(x.stops.length>=1);
});
test('declining, missed calls and contact block end the call; non-contacts cannot call',()=>{
 const x=harness(),{h}=x;assert.equal(h('e','start',{peerId:'b'}).status,403);
 let id=h('a','start',{peerId:'b'}).call.id;
 assert.equal(h('b','end',{id}).call.reason,'declined');x.advance(4001);
 id=h('a','start',{peerId:'b'}).call.id;x.advance(40001);
 assert.equal(h('b','sync',{id}).call.reason,'missed');x.advance(4001);
 id=h('a','start',{peerId:'b'}).call.id;x.block();
 assert.equal(h('b','sync',{id}).call.reason,'unavailable');
 assert.equal(h('a','start',{peerId:'b'}).status,403);
});

test('2151 stable channel IDs for all push categories without changing older devices',()=>{
 const entry={channels:'zyro-v2151',token:'test'};
 const kinds=['sos','pickpocket','chat','places','journey','recovery-consent','general','warning','checkin','admin-warning'];
 const ids=['sos','theft','chat','places','journey','journey','updates','updates','updates','updates'];
 for(let i=0;i<kinds.length;i++){
  const old=notificationProfile({channels:'zyro-v2107'},kinds[i]),next=notificationProfile(entry,kinds[i]);
  assert.deepEqual(next,{...old,channelId:'zyro_'+ids[i]+'_v2151'});
 }
 const c={id:'call',callee:'b',expires:140000};
 assert.equal(callPushPayload(entry,c,'caller',100000).notification,undefined);
 assert.equal(callPushPayload(entry,c,'caller',100000,true).android.notification.channelId,'zyro_call_v2151');
 assert.equal(callPushPayload({channels:'zyro-v2107'},c,'caller',100000,true).android.notification.channelId,'zyro_call_v2007');
});
