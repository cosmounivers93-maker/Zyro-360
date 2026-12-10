import fs from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {createGoogleFlow,GOOGLE_CALLBACK} from '../google-auth-flow.mjs';
const source=fs.readFileSync('server.mjs','utf8');
// Exercise the real registration-IP gate, with a synthetic IP reader and database.
function registrationGate(db){
 const start=source.indexOf('function allowRegistrationIp(req,res){');
 const end=source.indexOf('function notifyAdminUsers(){',start);
 return new Function('db','visitorIp','console',source.slice(start,end)+';return allowRegistrationIp;')(db,req=>req.testIp===undefined?'192.0.2.10':req.testIp,{warn(){},info(){}});
}

test('Google remains disabled without configuration; PKCE, nonce, ticket isolation and replay prevention',async()=>{
 let time=Date.now(),enabled=false,nonce='',body;
 const config=()=>({enabled,clientId:'test.apps.googleusercontent.com',clientSecret:'test-only-not-real-secret'});
 const flow=createGoogleFlow({config,clock:()=>time,fetcher:async(url,options)=>{assert.equal(url,'https://oauth2.googleapis.com/token');body=options.body;return {ok:true,json:async()=>({id_token:'mock'})};},verifyToken:async()=>({nonce,email_verified:true,sub:'unique-google-id',email:'test@example.com',name:'Test'})});
 assert.equal(flow.configured(),false);assert.throws(()=>flow.begin('access'));
 enabled=true;
 const {ticket,url}=flow.begin('access'),p=new URL(url).searchParams;
 nonce=p.get('nonce');
 assert.equal(p.get('redirect_uri'),GOOGLE_CALLBACK);assert.equal(p.get('code_challenge_method'),'S256');
 assert.notEqual(ticket,p.get('state'));assert.equal(flow.get(p.get('state')),null);
 assert.equal(await flow.callback('invalid','code'),false);
 assert.equal(await flow.callback(p.get('state'),'code'),true);
 assert.equal(crypto.createHash('sha256').update(body.get('code_verifier')).digest('base64url'),p.get('code_challenge'));
 assert.equal(flow.get(ticket).identity.email,'test@example.com');
 assert.equal(await flow.callback(p.get('state'),'code'),false);
 flow.cancel(ticket);assert.equal(flow.get(ticket),null);
 const second=flow.begin('access');time+=600001;assert.equal(flow.get(second.ticket),null);
});
test('Reject unverified email and incorrect nonce',async()=>{
 for(const claims of [{email_verified:false},{nonce:'wrong'}]){
  let nonce;
  const f=createGoogleFlow({config:()=>({enabled:true,clientId:'test.apps.googleusercontent.com',clientSecret:'test-only-not-real-secret'}),fetcher:async()=>({ok:true,json:async()=>({id_token:'mock'})}),verifyToken:async()=>({sub:'x',email:'test@example.com',email_verified:true,nonce,...claims})});
  const a=f.begin('access'),p=new URL(a.url).searchParams;nonce=p.get('nonce');
  assert.equal(await f.callback(p.get('state'),'code'),false);assert.equal(f.get(a.ticket).status,'failed');
 }
});
test('Google completion always checks PIN and never auto-links an existing email',()=>{
 const start=source.indexOf("app.post('/api/auth/google/finish'"),end=source.indexOf("app.get('/api/account-pin/config'",start);
 let handler;
 const app={post(path,lim,fn){handler=fn}};
 const users={},db={users,registrationIpBans:{}};
 let flow={mode:'access',status:'verified',identity:{sub:'g1',email:'test@example.com',name:'Test'}};
 let logged=null,notify=0;
 const reservedRegistrationEmail=new Function(source.slice(source.indexOf('function reservedRegistrationEmail('),source.indexOf('// Google login is deliberately disabled'))+';return reservedRegistrationEmail;')();
 const deps={reservedRegistrationEmail,allowRegistrationIp:registrationGate(db),app,limit:()=>{},googleFlow:{configured:()=>true,get:()=>flow,cancel:()=>{}},db,auth:()=>null,deletingAccounts:new Set(),pinCheck:(req,res,u,pin)=>pin==='4827',validPin:pin=>/^\d{4}$/.test(pin||''),setAccountPin:(u,pin)=>{u.pinHash='hashed:'+pin},save:()=>{},pushState:()=>{},auditLogin:()=>{},loginUser:(_,id)=>logged=id,notifyAdminUsers:()=>notify++,cleanText:(s,n)=>String(s||'').trim().slice(0,n),token:()=>crypto.randomUUID(),profileSlug:s=>s.toUpperCase(),passwordHash:()=> 'hashed',now:Date.now};
 new Function(...Object.keys(deps),source.slice(start,end))(...Object.values(deps));
 const submit=body=>{let result;const res={code:200,status(c){this.code=c;return this},json(x){result=x;return this}};handler({body},res);return {code:res.code,result}};
 const base={ticket:'ticket',name:'Test',password:'long-password',passwordConfirm:'long-password'};
 db.registrationIpBans['192.0.2.10']=true;
 assert.equal(submit({...base,pin:'4827',pinConfirm:'4827'}).code,403);assert.equal(Object.keys(users).length,0);
 delete db.registrationIpBans['192.0.2.10'];
 assert.equal(submit(base).code,400);assert.equal(logged,null);assert.equal(Object.keys(users).length,0);
 assert.equal(submit({...base,pin:'4827',pinConfirm:'1111'}).code,400);
 users.existing={id:'existing',email:'test@example.com'};
 assert.equal(submit({...base,pin:'4827',pinConfirm:'4827'}).code,409);assert.equal(logged,null);delete users.existing;
 assert.equal(submit({...base,pin:'4827',pinConfirm:'4827'}).result.ok,true);
 const id=logged;assert.ok(users[id].pinHash);assert.equal(users[id].registrationIp,'192.0.2.10');assert.equal(users[id].firstRegistrationTourPending,true);
 logged=null;submit({ticket:'ticket',pin:'0000'});assert.equal(logged,null);
 submit({ticket:'ticket',pin:'4827'});assert.equal(logged,id);assert.equal(notify,2);
});
test('Name edit preserves ID prefix, account role and subscriptions; seven-day cooldown',()=>{
 const a=source.indexOf("app.post('/api/profile/name'"),b=source.indexOf("app.post('/api/profile/avatar'",a);
 let handler,t=Date.now();
 new Function('app','requireAuth','limit','cleanText','profileSlug','now','save','refreshRelated','notifyAdminUsers',source.slice(a,b))({post(p,auth,lim,fn){handler=fn}},()=>{},()=>{},(s,n)=>s.trim().slice(0,n),s=>s.toUpperCase(),()=>t,()=>{},()=>{},()=>{});
 const u={id:'stable',name:'Old',premiumGiftLifetime:true,adminDelegated:true};
 function edit(name){const res={code:200,status(c){this.code=c;return this},json(){return this}};handler({user:u,body:{name}},res);return res.code}
 assert.equal(edit('New'),200);assert.equal(u.name,'New');assert.equal(u.profileNamePrefix,'OLD');assert.equal(u.id,'stable');assert.equal(u.premiumGiftLifetime,true);assert.equal(u.adminDelegated,true);
 assert.equal(edit('Another'),429);t+=7*86400e3;assert.equal(edit('Another'),200);assert.equal(u.profileNamePrefix,'OLD');
});
