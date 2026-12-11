import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {installPrioritySupport,RECEIPT} from '../priority-support.mjs';
import {eraseAccount} from '../account-deletion.mjs';
function harness(){
 const db={users:{alice:{id:'alice',name:'Alice',email:'alice@example.invalid'},bob:{id:'bob'},owner:{id:'owner',admin:true},delegate:{id:'delegate',admin:true}},supportTickets:[],sessions:{},circles:{},memberships:[],invites:{},messages:{},adminAudit:[]};
 const routes=new Map(),notices=[];let seq=0;
 const app={get:(p,...h)=>routes.set('GET '+p,h),post:(p,...h)=>routes.set('POST '+p,h)};
 const auth=(req,res,next)=>req.user?next():res.status(401).json({});
 const admin=(req,res,next)=>req.user.admin?next():res.status(403).json({});
 installPrioritySupport({app,getDb:()=>db,requireAuth:auth,requireAdmin:admin,limit:(q,r,n)=>n(),now:()=>1730000000000,token:()=>String(++seq),save(){},recordAction:(...x)=>db.adminAudit.push(x),notify:(...x)=>notices.push(x)});
 function call(method,path,id,body={}){
  const res={code:200,data:null,status(c){this.code=c;return this;},set(){return this;},json(x){this.data=x;return this;}};
  const h=routes.get(method+' '+path);let i=0;const next=()=>h[i++]({user:db.users[id],body},res,next);next();return res;
 }
 return {db,call,notices};
}
test('private support workflow, staff permissions, duplicate prevention, individual acknowledgement',()=>{
 const h=harness(),c=h.call,p={category:'SOS',message:'Il pulsante non risponde durante una prova.',requestId:'first'};
 assert.equal(c('POST','/api/support/create','missing',p).code,401);
 const x=c('POST','/api/support/create','alice',p);assert.equal(x.data.message,RECEIPT);const ticketId=x.data.ticket.id;
 assert.equal(c('POST','/api/support/create','alice',p).data.ticket.id,ticketId);
 assert.equal(h.db.supportTickets.length,1);
 assert.deepEqual(c('GET','/api/support/mine','bob').data.tickets,[]);
 assert.equal(c('GET','/api/admin/support','bob').code,403);
 assert.equal(c('POST','/api/admin/support/review','bob',{ticketId}).code,403);
 assert.equal(c('POST','/api/admin/support/reply','bob',{ticketId,body:'Fake',requestId:'x',close:true}).code,403);
 const a=c('GET','/api/admin/support','delegate');assert.equal(a.data.tickets[0].sender.name,'Alice');assert.equal(a.data.pending,1);
 assert.equal(c('POST','/api/admin/support/review','delegate',{ticketId}).code,200);
 const reply={ticketId,body:'Abbiamo esaminato la richiesta.',requestId:'reply1',close:false};
 assert.equal(c('POST','/api/admin/support/reply','delegate',reply).code,200);
 assert.equal(c('POST','/api/admin/support/reply','delegate',reply).code,200);
 assert.equal(c('POST','/api/admin/support/reply','owner',{...reply,body:'Verifica conclusa.',requestId:'reply2',close:true}).code,200);
 const mine=c('GET','/api/support/mine','alice').data.tickets[0];assert.equal(mine.replies.length,2);assert.equal(mine.status,'closed');
 assert.equal(mine.replies[0].seenAt,null);assert.equal(mine.replies[0].by,undefined);
 assert.equal(c('POST','/api/support/read','bob',{ticketId,messageId:mine.replies[0].id}).code,404);
 assert.equal(c('POST','/api/support/read','alice',{ticketId,messageId:mine.replies[0].id}).code,200);
 const read=c('GET','/api/support/mine','alice').data.tickets[0];assert.ok(read.replies[0].seenAt);assert.equal(read.replies[1].seenAt,null);
 assert.equal(h.notices.filter(x=>x[0]==='alice'&&x[1]==='support-message').length,2);
 eraseAccount(h.db,'alice');assert.equal(h.db.supportTickets.length,0);
});
test('client integration and both HTML versions preserve avatar fix',()=>{
 const js=readFileSync('public/app.js','utf8'),ui=readFileSync('priority-support-ui.js','utf8');
 assert.ok(js.includes(ui.trim()));assert.ok(js.includes('ZyroSupport2100.start()'));assert.ok(js.includes('ZyroSupport2100.reset()'));
 for(const path of ['public/index.html','public/app-2-22-1086/index.html']){
  const html=readFileSync(path,'utf8');assert.match(html,/\.zyro2101-tap\{animation:zyro2101Tap/);assert.match(html,/\.zyro2101-shake-phone\{animation:zyro2101Shake/);assert.match(html,/--zyro-avatar-circle/);assert.match(html,/zyro-support-notice2100/);
 }
});
