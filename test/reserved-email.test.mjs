import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const server=fs.readFileSync('server.mjs','utf8'),client=fs.readFileSync('public/app.js','utf8');
const readRule=(s,end)=>new Function(s.slice(s.indexOf('function reservedRegistrationEmail('),s.indexOf(end,s.indexOf('function reservedRegistrationEmail(')))+';return reservedRegistrationEmail;')();
const reservedRegistrationEmail=readRule(server,'// Google login is deliberately disabled');
const browser=readRule(client,'async function loginWithAccountPin(');
// Exercise the real registration-IP gate, with a synthetic IP reader and database.
function registrationGate(db){
 const start=server.indexOf('function allowRegistrationIp(req,res){');
 const end=server.indexOf('function notifyAdminUsers(){',start);
 return new Function('db','visitorIp','console',server.slice(start,end)+';return allowRegistrationIp;')(db,req=>req.testIp===undefined?'192.0.2.10':req.testIp,{warn(){},info(){}});
}

test('Reserved prefix normalization, identical in browser and server',()=>{
 for(const rule of [reservedRegistrationEmail,browser]){
  for(const s of ['zyrotest@example.test','ZYRO@example.test','z-y-r-o@example.test','z.y_r+o123@example.test','-zyro@example.test','do-mi-no@example.test','DOMINO22@example.test','d.o_m+i-n-o@example.test','ｚｙｒｏ@example.test','z\u200byro@example.test','domíno@example.test'])assert.equal(rule(s),true,s);
  for(const s of ['mario@example.test','myzyro@example.test','mariodomino@example.test','mario@zyro.example','domenico@example.test','domi@example.test',''])assert.equal(rule(s),false,s);
 }
});
function response(){return {code:200,result:null,status(v){this.code=v;return this;},json(v){this.result=v;return this;}}}
test('Direct registration rejects reserved email before creating any account; normal registration works',()=>{
 const users={},db={users,registrationIpBans:{}};let handler;const app={post(path,lim,fn){handler=fn}};
 const a=server.indexOf("app.post('/api/register'"),b=server.indexOf("app.post('/api/account/first-registration-tour/complete'",a);
 const deps={app,limit:()=>{},allowRegistrationIp:registrationGate(db),reservedRegistrationEmail,cleanText:(s,n)=>String(s||'').trim().slice(0,n),pinFeature:()=>false,db,token:()=> 'synthetic-id',profileSlug:s=>s, passwordHash:()=> 'test-hash',now:Date.now,auditLogin:()=>{},loginUser:()=>{},notifyAdminUsers:()=>{}};
 new Function(...Object.keys(deps),server.slice(a,b))(...Object.values(deps));
 for(const email of ['zyro@example.test','d-o-m-i-n-o@example.test','Z.Y.R.O123@example.test']){const res=response();handler({body:{email,name:'Test',password:'test-password-only'}},res);assert.equal(res.code,400);assert.equal(res.result.error,'Tipo di email non valida.');assert.equal(Object.keys(users).length,0);}
 db.registrationIpBans['192.0.2.10']=true;
 const blocked=response();handler({body:{email:'mario@example.test',name:'Test',password:'test-password-only'}},blocked);
 assert.equal(blocked.code,403);assert.equal(blocked.result.code,'REGISTRATION_IP_BLOCKED');assert.equal(Object.keys(users).length,0);
 const missing=response();handler({testIp:null,body:{email:'mario@example.test',name:'Test',password:'test-password-only'}},missing);assert.equal(missing.code,503);
 delete db.registrationIpBans['192.0.2.10'];
 const res=response();handler({body:{email:'mario@example.test',name:'Test',password:'test-password-only'}},res);assert.equal(res.result.ok,true);assert.equal(Object.keys(users).length,1);assert.equal(users['synthetic-id'].registrationIp,'192.0.2.10');
});
test('Google new registrations blocked; existing linked account still logs in',()=>{
 let handler;let logged=null;
 const users={},db={users,registrationIpBans:{}};const flow={mode:'access',status:'verified',identity:{sub:'g1',email:'z-y-r-o@example.test',name:'Test'}};
 const a=server.indexOf("app.post('/api/auth/google/finish'"),b=server.indexOf("app.get('/api/account-pin/config'",a);
 const deps={app:{post(p,l,fn){handler=fn}},limit:()=>{},allowRegistrationIp:registrationGate(db),reservedRegistrationEmail,googleFlow:{configured:()=>true,get:()=>flow,cancel:()=>{}},db,auth:()=>null,deletingAccounts:new Set(),pinCheck:()=>true,auditLogin:()=>{},loginUser:(_,id)=>logged=id,notifyAdminUsers:()=>{}};
 new Function(...Object.keys(deps),server.slice(a,b))(...Object.values(deps));
 let res=response();handler({body:{ticket:'synthetic'}},res);assert.equal(res.code,400);assert.equal(res.result.error,'Tipo di email non valida.');assert.equal(Object.keys(users).length,0);
 db.registrationIpBans['192.0.2.10']=true;
 res=response();handler({body:{ticket:'synthetic'}},res);assert.equal(res.code,403);assert.equal(res.result.code,'REGISTRATION_IP_BLOCKED');assert.equal(Object.keys(users).length,0);
 users.existing={id:'existing',email:flow.identity.email,googleSub:'g1',pinHash:'test-hash'};
 res=response();handler({body:{ticket:'synthetic',pin:'1234'}},res);assert.equal(res.result.ok,true);assert.equal(logged,'existing');
});
