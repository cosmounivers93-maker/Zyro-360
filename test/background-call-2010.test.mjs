import test from 'node:test';
import assert from 'node:assert/strict';
import {notificationProfile,callPushPayload} from '../notification-channels.mjs';
import {createHttpCalls} from '../http-voice-calls.mjs';
test('2010 native call payload, Android-managed fallback and legacy compatibility',()=>{
 const c={id:'call-a',callee:'bob',expires:41000},entry={token:'dummy-token',channels:'zyro-v2010'};
 const native=callPushPayload(entry,c,'Alice ti sta chiamando',1000);
 assert.equal(native.notification,undefined);assert.equal(native.android.priority,'high');assert.equal(native.android.ttl,40000);
 assert.equal(native.data.callId,c.id);assert.equal(native.data.accountId,'bob');assert.equal(native.data.body,'Alice ti sta chiamando');
 const fallback=callPushPayload(entry,c,'Alice ti sta chiamando',4500,true);
 assert.equal(fallback.notification.title,'ZYRO 360 • Chiamata in arrivo');
 assert.equal(fallback.android.notification.channelId,'zyro_call_v2007');assert.equal(fallback.android.notification.sound,'zyro_call_ring');
 assert.equal(fallback.android.notification.tag,'zyro_voice'+c.id);
 assert.equal(fallback.android.ttl,36500);
 assert.deepEqual(fallback.data,native.data);
 for(const channels of ['legacy','zyro-v2007','zyro-v2009']){
  assert.ok(callPushPayload({token:'dummy',channels},c,'Alice ti sta chiamando',1000).notification);
 }
 for(const kind of ['sos','pickpocket','chat','general'])assert.deepEqual(notificationProfile(entry,kind),notificationProfile({channels:'zyro-v2009'},kind));
});
test('receipt belongs only to active ringing recipient, never after answer, decline or expiration',()=>{
 let now=1000,n=0;
 const calls=createHttpCalls({allowed:(a,b)=>a!==b&&['alice','bob'].includes(a)&&['alice','bob'].includes(b),sessionLive:(u,s)=>s===u+'1',name:u=>u,clock:()=>now,id:()=>String(++n)});
 const start=()=>calls.handle('alice','alice1','start',{peerId:'bob'}).call.id;
 let id=start();
 assert.equal(calls.isRingingFor('bob',id),true);assert.equal(calls.isRingingFor('alice',id),false);assert.equal(calls.isRingingFor('eve',id),false);
 calls.handle('bob','bob1','accept',{id});assert.equal(calls.isRingingFor('bob',id),false);
 calls.handle('bob','bob1','end',{id});now+=4000;id=start();calls.handle('bob','bob1','end',{id});
 assert.equal(calls.isRingingFor('bob',id),false);now+=4000;id=start();now+=40001;
 assert.equal(calls.isRingingFor('bob',id),false);
});
