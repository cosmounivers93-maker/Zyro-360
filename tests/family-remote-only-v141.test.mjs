import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {advancedTheftAccess} from '../pick-advanced-access.mjs';
const server=fs.readFileSync(new URL('../server.mjs',import.meta.url),'utf8');
const client=fs.readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const html=fs.readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('../public/style.css',import.meta.url),'utf8');
test('the Family plan alone grants ring or lock from another account',()=>{
 assert.match(server,/pickAdvanced:premiumActive\(user\),remoteControl:familyActive\(user\)/);
 const section=server.slice(server.indexOf('function remoteAccessFor('),server.indexOf('function sosAudioAccessFor('));
 assert.match(section,/advancedTheftAccess\(owner,id,alert,Boolean\(owner&&sharedCircle\(owner.id,id\)\),Boolean\(owner&&familyActive\(owner\)\)\)/);
 const owner={id:'owner',pickRemoteEnabled:true,pickRemoteRingContacts:['friend'],pickRemoteLockContacts:['other']};
 const alert={userId:'owner',kind:'pickpocket',active:true,advancedProtection:true,recipients:['friend','other']};
 assert.deepEqual(advancedTheftAccess(owner,'friend',alert,true,true),{ring:true,lock:false});
 assert.deepEqual(advancedTheftAccess(owner,'other',alert,true,true),{ring:false,lock:true});
 for(const a of [null,{...alert,active:false},{...alert,advancedProtection:false},{...alert,recipients:[]}])assert.deepEqual(advancedTheftAccess(owner,'friend',a,true,true),{ring:false,lock:false});
 assert.deepEqual(advancedTheftAccess(owner,'friend',alert,true,false),{ring:false,lock:false});
 assert.deepEqual(advancedTheftAccess(owner,'friend',alert,false,true),{ring:false,lock:false});
 assert.ok(!section.includes('premiumActive(owner)'));
});
test('server refuses Premium and Free requests, command consumption and opt-in',()=>{
 const req=server.slice(server.indexOf("app.post('/api/pickpocket/remote/request'"),server.indexOf("app.post('/api/pickpocket/remote/consume'"));
 const consume=server.slice(server.indexOf("app.post('/api/pickpocket/remote/consume'"),server.indexOf("app.post('/api/pickpocket/start'"));
 const grants=server.slice(server.indexOf("app.post('/api/settings/contact-access'"),server.indexOf("// Per-account opt-in"));
 const legacy=server.slice(server.indexOf("app.post('/api/pickpocket/remote/settings'"),server.indexOf("app.post('/api/pickpocket/remote/request'"));
 assert.match(req,/!familyActive\(owner\)/);
 assert.match(req,/remoteAccessFor\(owner,req\.user\.id,alert\)\[action\]/);
 assert.match(consume,/familyActive\(req\.user\)/);
 assert.match(consume,/remoteAccessFor\(req\.user,command\.by,alert\)\[command\.action\]/);
 assert.match(grants,/remoteRing===true\|\|req\.body\.remoteLock===true\)&&!familyActive\(req\.user\)/);
 assert.match(legacy,/req\.body\?\.enabled===true&&!familyActive\(req\.user\)/);
 assert.match(server,/remoteControl:familyActive\(user\)/);
});
test('Premium maintains optional automatic screen lock and other safety features',()=>{
 assert.match(server,/pickpocket:premiumActive\(user\)/);
 assert.match(server,/pickAdvanced:premiumActive\(user\)/);
 assert.match(server,/sos:premiumActive\(user\)/);
 assert.match(server,/sosAudio:familyActive\(user\)/);
 assert.match(server,/journey:familyActive\(user\)/);
});
test('client disables remote contact switches for non-Family without blocking GPS/SOS',()=>{
 assert.match(client,/\(\(type==='ring'\|\|type==='lock'\)\&\&!family\)/);
 assert.match(client,/Solo durante un allarme con Protezione avanzata attiva\. Permesso revocabile in qualsiasi momento/);
 assert.match(client,/Solo durante un allarme con Protezione avanzata attiva e autorizzazione Android/);
 assert.match(client,/addToggle\('gps'/);
 assert.match(client,/addToggle\('sos'/);
});
test('single 2,99 store plan lists remote and local Pick Pocket, not old tiers',()=>{
 assert.match(html,/id="zyroUnicoTitle">ZYRO 360/);
 assert.match(html,/2,99 €/);
 assert.match(html,/Pick Pocket avanzata con blocco schermo locale autorizzato/);
 assert.match(html,/Squillo e blocco da remoto/);
 assert.doesNotMatch(html,/id="zyroFamilyTitle"/);
});
