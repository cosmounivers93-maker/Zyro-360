import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {localizeEventPush,notificationLanguages} from '../notification-language.mjs';
import {eventPushPayload2156,callPushPayload} from '../notification-channels.mjs';
test('SOS text is localized for the recipient and coordinates are preserved',()=>{
 const title='🆘 SOS: Mario chiede aiuto';
 const body='Mario chiede aiuto! Indirizzo non disponibile; GPS 45.12345, 8.12345. Apri Zyro 360 per visualizzare la mappa.';
 for(const language of ['en','es','fr']){
  const localized=localizeEventPush(language,title,body,'sos');
  assert.notEqual(localized.title,title);
  assert.match(localized.body,/45\.12345, 8\.12345/);
  assert.ok(localized.title.includes('Mario'));
  const entry={token:'fixture',channels:'zyro-v2151',visuals2156:true};
  const old=eventPushPayload2156(entry,title,body,'sos',300000);
  const next=eventPushPayload2156(entry,localized.title,localized.body,'sos',300000);
  assert.deepEqual(next.android,old.android);
  assert.deepEqual(next.data,old.data);
  assert.equal(next.token,old.token);
  assert.equal(next.notification.title,localized.title);
 }
 assert.deepEqual(localizeEventPush('it',title,body,'sos'),{title,body});
 assert.deepEqual(localizeEventPush('unknown',title,body,'sos'),{title,body});
});
test('recognized notifications translate, custom text and place labels remain intact',()=>{
 assert.deepEqual(localizeEventPush('en','🚨 Possibile furto','Luca: possibile furto rilevato. Verifica e contatta la persona.','pickpocket'),{title:'🚨 Possible theft',body:'Luca: possible theft detected. Check and contact the person.'});
 assert.equal(localizeEventPush('es','Zyro 360 · I miei luoghi','Luca è arrivato/a a Casa Rossi.','places').body,'Luca llegó a Casa Rossi.');
 assert.equal(localizeEventPush('fr','💬 Nuovo messaggio Zyro 360','Luca ti ha inviato un messaggio.','chat').body,'Luca vous a envoyé un message.');
 assert.equal(localizeEventPush('en','🆘 SOS automatico • Check-in',"Luca non ha confermato il check-in entro l'orario previsto. Verifica subito che stia bene e apri Zyro 360.",'sos').title,'🆘 Automatic SOS • Check-in');
 assert.deepEqual(localizeEventPush('en','💬 Nuovo messaggio Zyro 360','Testo personale','chat'),{title:'💬 Nuovo messaggio Zyro 360',body:'Testo personale'});
 assert.equal(notificationLanguages.has('__proto__'),false);
});
test('language preference belongs to authenticated device session and is used only for notification copy',()=>{
 const source=readFileSync(new URL('../server.mjs',import.meta.url),'utf8');
 assert.match(source,/app\.post\('\/api\/settings\/notification-language',requireAuth,limit/);
 assert.match(source,/session\.userId!==req\.user\.id/);
 assert.match(source,/session\.notificationLanguage=language;save\(\)/);
 assert.match(source,/localizeEventPush\(db\.sessions\[entry\.session\]\?\.notificationLanguage,title,body,kind\)/);
});

test('incoming call language changes only display copy, not expiry, identity, routing or sound',()=>{
 const call={id:'call-fixture',callee:'recipient-fixture',expires:40000},entry={token:'fixture',channels:'zyro-v2151',visuals2156:true};
 for(const fallback of [false,true]){
  const original=callPushPayload(entry,call,'Mario ti sta chiamando',1000,fallback);
  for(const [language,title,body] of [['en','ZYRO 360 • Incoming call','Mario is calling you'],['es','ZYRO 360 • Llamada entrante','Mario te está llamando'],['fr','ZYRO 360 • Appel entrant','Mario vous appelle']]){
   const next=callPushPayload(entry,call,'Mario ti sta chiamando',1000,fallback,language);
   assert.equal(next.data.title,title);assert.equal(next.data.body,body);assert.equal(next.data.language,language);
   assert.equal(next.token,original.token);assert.deepEqual(next.android,original.android);
   for(const key of ['kind','callId','accountId','expiresAt'])assert.equal(next.data[key],original.data[key]);
   if(fallback)assert.deepEqual(next.notification,{title,body});
   else assert.equal(next.notification,undefined);
  }
  assert.deepEqual(callPushPayload(entry,call,'Mario ti sta chiamando',1000,fallback,'it'),original);
 }
});
