import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const app=fs.readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const server=fs.readFileSync(new URL('../server.mjs',import.meta.url),'utf8');
test('admin grouping and rendering guards',()=>{
 assert.doesNotThrow(()=>new vm.Script(app));
 for(const label of ['Moderazione account','Gestione IP','Ruoli e abbonamenti','Recupero credenziali','Banna IP','Sbanna IP','Banna account','Sbanna account'])assert.ok(app.includes(label),label);
 assert.match(app,/all\.slice\(adminPage2162\*15,/);
 assert.match(app,/key===adminUserRenderKey2162/);
 assert.match(app,/current\.me\.isOwner&&!u\.isOwner/);
 assert.match(app,/data-admin-user-details/);
 assert.match(app,/if\(adminLoadPending\)\{scheduleAdminUsersRefresh\(\);return;\}/);
});
test('IP comparisons use index, exclude self and deduplicate',()=>{
 const start=server.indexOf(' const users=Object.values(db.users).map(adminUser);');
 const end=server.indexOf(',reports:db.userReports',start);
 assert.ok(start>=0&&end>start);
 const users=[{id:'a',registrationIp:'8.8.8.8'},{id:'b',registrationIp:'8.8.8.8',lastLoginIp:'8.8.8.8',bannedAt:1},{id:'c',lastLoginIp:'8.8.8.8',bannedAt:1},{id:'d',registrationIp:'8.8.4.4'}];
 let output;
 vm.runInNewContext(server.slice(start,end)+'});',{db:{users},adminUser:x=>x,res:{json:x=>output=x}});
 assert.deepEqual(Array.from(output.users.find(x=>x.id==='a').sameIpBannedAccounts),['b','c']);
 assert.deepEqual(Array.from(output.users.find(x=>x.id==='b').sameIpBannedAccounts),['c']);
 assert.equal(output.users.find(x=>x.id==='d').sameIpBannedAccounts.length,0);
});
