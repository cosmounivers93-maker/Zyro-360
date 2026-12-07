import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {isIP} from 'node:net';
const server=fs.readFileSync(new URL('../server.mjs',import.meta.url),'utf8');
const frontend=fs.readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
function registration(bans,ip){
 const start=server.indexOf('function allowRegistrationIp(req,res){');
 const end=server.indexOf('function notifyAdminUsers(){',start);
 const context={db:{registrationIpBans:bans},visitorIp:()=>ip};
 const result=vm.runInNewContext(server.slice(start,end)+';allowRegistrationIp',context);
 let status=200;
 const allowed=result({}, {status(n){status=n;return this;},json(){}});
 return {allowed,status};
}
test('exact IP restriction, IPv6, unblock, unknown IP and unaffected addresses',()=>{
 const bans={'8.8.8.8':{},'2606:4700::1111':{}};
 assert.deepEqual(registration(bans,'8.8.8.8'),{allowed:false,status:403});
 assert.deepEqual(registration(bans,'2606:4700::1111'),{allowed:false,status:403});
 assert.deepEqual(registration(bans,'8.8.4.4'),{allowed:true,status:200});
 assert.deepEqual(registration(bans,null),{allowed:false,status:503});
 delete bans['8.8.8.8'];assert.deepEqual(registration(bans,'8.8.8.8'),{allowed:true,status:200});
 assert.deepEqual(registration({},null),{allowed:true,status:200});
});
test('both account creation paths and owner authorization',()=>{
 assert.match(server,/app\.post\('\/api\/admin\/registration-ip-ban',requireAuth,requireOwner,limit/);
 assert.equal(server.split('if(!allowRegistrationIp(req,res))return;').length-1,2);
 assert.match(server,/if\(!u\.bannedAt\)applyAccountSuspension\(u,reason\)/);
 assert.match(server,/isOwner\(req.user\)\?\{registrationIpBans:/);
 assert.match(server,/u\.id===ADMIN_ID/);
 assert.match(server,/registrationIp=req\.verifiedRegistrationIp/);
 assert.doesNotThrow(()=>new vm.Script(frontend));
 assert.match(frontend,/current\.me\.isOwner&&!u\.isOwner/);
});
test('IP ban endpoint applies only selected account, unblock preserves suspension',()=>{
 const start=server.indexOf("app.post('/api/admin/registration-ip-ban'");
 const end=server.indexOf("app.post('/api/admin/ban'",start);
 let handler;
 const db={users:{target:{id:'target',registrationIp:'8.8.8.8'},other:{id:'other',registrationIp:'8.8.8.8'},owner:{id:'owner',registrationIp:'8.8.8.8'}},registrationIpBans:{}};
 const noop=()=>{};
 const ctx={app:{post(...args){handler=args.at(-1);}},requireAuth:noop,requireOwner:noop,limit:noop,adminPassword:()=>true,publicClientIp:x=>x||null,visitorIp:()=> '8.8.8.8',db,ADMIN_ID:'owner',cleanText:x=>x||'',now:()=>123,applyAccountSuspension:u=>{u.bannedAt=123;},recordAction:noop,save:noop,notifyAdminUsers:noop,refreshRelated:noop,sendEventPush:noop,banNotice:'Suspended',adminUser:u=>u};
 vm.runInNewContext(server.slice(start,end),ctx);
 function request(body){let status=200;handler({body,user:db.users.owner},{status(n){status=n;return this;},json(){}});return status;}
 assert.equal(request({blocked:true,userId:'target',ip:'8.8.4.4',reason:'Abuse detected'}),403);
 assert.equal(request({blocked:true,userId:'target',ip:'8.8.8.8',reason:'Abuse detected'}),200);
 assert.equal(db.users.target.bannedAt,123);assert.equal(db.users.other.bannedAt,undefined);assert.equal(db.users.owner.bannedAt,undefined);
 assert.equal(request({blocked:true,userId:'owner',ip:'8.8.8.8',reason:'Abuse detected'}),403);
 assert.ok(db.registrationIpBans['8.8.8.8']);
 assert.equal(request({blocked:false,ip:'8.8.8.8'}),200);
 assert.equal(db.registrationIpBans['8.8.8.8'],undefined);assert.equal(db.users.target.bannedAt,123);
});

test('IPv4-mapped IPv6 representations use the same ban key',()=>{
 const start=server.indexOf('function normalizedClientIp(value){'),end=server.indexOf('function visitorIp(req){',start);
 const normalize=vm.runInNewContext(server.slice(start,end)+';publicClientIp',{isIP,URL});
 for(const ip of ['8.8.8.8','::FFFF:8.8.8.8','::ffff:808:808','0:0:0:0:0:ffff:0808:0808'])assert.equal(normalize(ip),'8.8.8.8');
 assert.equal(normalize('2606:4700:0:0:0:0:0:1111'),'2606:4700::1111');
 assert.equal(normalize('::ffff:c0a8:101'),null);
});
test('actual registration handlers reject blocked IP before creating users or sessions',()=>{
 const bans={'8.8.8.8':{}},db={users:{},registrationIpBans:bans};
 const handlers={};const noop=()=>{};
 const ctx={db,app:{post(path,...args){handlers[path]=args.at(-1);}},limit:noop,visitorIp:()=> '8.8.8.8',console:{info:noop,warn:noop},googleFlow:{configured:()=>true,get:()=>({status:'verified',mode:'access',identity:{email:'test@example.com',sub:'new'}})},auth:()=>null};
 const guard=server.slice(server.indexOf('function allowRegistrationIp(req,res){'),server.indexOf('function notifyAdminUsers(){'));
 const email=server.slice(server.indexOf("app.post('/api/register'"),server.indexOf("app.post('/api/account/first-registration-tour/complete'"));
 const google=server.slice(server.indexOf("app.post('/api/auth/google/finish'"),server.indexOf("app.get('/api/account-pin/config'"));
 vm.runInNewContext(guard+email+google,ctx);
 for(const path of ['/api/register','/api/auth/google/finish']){
  let status=200,body;
  handlers[path]({body:{ticket:'test'}},{status(n){status=n;return this;},json(x){body=x;}});
  assert.equal(status,403);assert.equal(body.code,'REGISTRATION_IP_BLOCKED');assert.equal(Object.keys(db.users).length,0);
 }
});
