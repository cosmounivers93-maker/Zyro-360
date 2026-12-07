import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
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
 assert.match(server,/if\(\[creatorIp,publicClientIp\(req.user.registrationIp\),publicClientIp\(req.user.lastLoginIp\)\]\.includes\(ip\)\)/);
 assert.doesNotThrow(()=>new vm.Script(frontend));
 assert.match(frontend,/current\.me\.isOwner&&!u\.isOwner/);
});
test('IP ban endpoint applies only selected account, unblock preserves suspension',()=>{
 const start=server.indexOf("app.post('/api/admin/registration-ip-ban'");
 const end=server.indexOf("app.post('/api/admin/ban'",start);
 let handler;
 const db={users:{target:{id:'target',registrationIp:'8.8.8.8'},other:{id:'other',registrationIp:'8.8.8.8'},owner:{id:'owner'}},registrationIpBans:{}};
 const noop=()=>{};
 const ctx={app:{post(...args){handler=args.at(-1);}},requireAuth:noop,requireOwner:noop,limit:noop,adminPassword:()=>true,publicClientIp:x=>x||null,visitorIp:()=> '8.8.4.4',db,ADMIN_ID:'owner',cleanText:x=>x||'',now:()=>123,applyAccountSuspension:u=>{u.bannedAt=123;},recordAction:noop,save:noop,notifyAdminUsers:noop,refreshRelated:noop,sendEventPush:noop,banNotice:'Suspended',adminUser:u=>u};
 vm.runInNewContext(server.slice(start,end),ctx);
 function request(body){let status=200;handler({body,user:db.users.owner},{status(n){status=n;return this;},json(){}});return status;}
 assert.equal(request({blocked:true,userId:'target',ip:'8.8.4.4',reason:'Abuse detected'}),403);
 assert.equal(request({blocked:true,userId:'target',ip:'8.8.8.8',reason:'Abuse detected'}),200);
 assert.equal(db.users.target.bannedAt,123);assert.equal(db.users.other.bannedAt,undefined);
 assert.ok(db.registrationIpBans['8.8.8.8']);
 assert.equal(request({blocked:false,ip:'8.8.8.8'}),200);
 assert.equal(db.registrationIpBans['8.8.8.8'],undefined);assert.equal(db.users.target.bannedAt,123);
});
