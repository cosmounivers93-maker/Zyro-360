import test from 'node:test';
import assert from 'node:assert/strict';
import {eventPushPayload2156,notificationProfile,notificationVisual2156,callPushPayload} from '../notification-channels.mjs';
test('legacy payload remains identical and urgent payload retains delivery settings',()=>{
 const old={token:'token',channels:'zyro-v2151'},modern={...old,visuals2156:true};
 for(const k of ['sos','pickpocket','journey','checkin','warning','recovery-consent']){
  const a=eventPushPayload2156(old,'Titolo','Testo',k,120000),b=eventPushPayload2156(modern,'Titolo','Testo',k,120000);
  assert.deepEqual(a,{token:'token',android:{priority:'high',ttl:120000,notification:notificationProfile(old,k)},data:{kind:k,destination:'/'},notification:{title:'Titolo',body:'Testo'}});
  assert.deepEqual(b,{...a,android:{...a.android,notification:{...a.android.notification,...notificationVisual2156(k)}}});
 }
});
test('native ordinary notifications contain complete text and high priority',()=>{
 for(const kind of ['chat','places','general']){
  const e={token:'token',channels:'zyro-v2151',visuals2156:true};
  assert.deepEqual(eventPushPayload2156(e,'Titolo','Testo',kind,900000),{token:'token',android:{priority:'high',ttl:900000},data:{kind,destination:'/',title:'Titolo',body:'Testo'}});
  assert.ok(eventPushPayload2156({...e,visuals2156:false},'Titolo','Testo',kind,900000).notification);
 }
});
test('call fallback keeps the same sound, tag and expiry',()=>{
 const e={token:'token',channels:'zyro-v2151'},c={id:'id',callee:'b',expires:140000};
 const a=callPushPayload(e,c,'caller',100000,true),b=callPushPayload({...e,visuals2156:true},c,'caller',100000,true);
 assert.deepEqual(b,{...a,android:{...a.android,notification:{...a.android.notification,...notificationVisual2156('call')}}});
 assert.deepEqual(callPushPayload(e,c,'caller',100000),callPushPayload({...e,visuals2156:true},c,'caller',100000));
});

test('2157 personal avatar reference is capability-gated and never sent to older devices or emergency alerts',()=>{
 const entry={token:'t',channels:'zyro-v2151',visuals2156:true,visuals2157:true},sender={id:'a',name:'Marco',recipientId:'b',avatar:'PRIVATE'};
 for(const k of ['chat','places','journey']){
  const v=eventPushPayload2156(entry,'Title','Body',k,600000,sender);
  assert.equal(v.notification,undefined);assert.equal(v.data.senderId,'a');assert.equal(v.data.senderName,'Marco');assert.equal(v.data.recipientId,'b');assert.equal(v.data.avatar,undefined);
  assert.equal(eventPushPayload2156({...entry,visuals2157:false},'Title','Body',k,600000,sender).data.senderId,undefined);
 }
 for(const k of ['sos','pickpocket','checkin']){const v=eventPushPayload2156(entry,'Title','Body',k,600000,sender);assert.ok(v.notification);assert.equal(v.data.senderId,undefined);}
});
