import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {installReportMessaging} from '../report-messaging.mjs';
import {installPrioritySupport} from '../priority-support.mjs';
function harness(){
 const db={users:{u:{id:'u',name:'User',email:'u@example.invalid'},v:{id:'v'},admin:{id:'admin',admin:true}},userReports:[],supportTickets:[],adminAudit:[]};
 const routes=new Map(),app={get:(p,...h)=>routes.set('GET '+p,h),post:(p,...h)=>routes.set('POST '+p,h)};
 const auth=(q,r,n)=>q.user?n():r.status(401).json({});
 const admin=(q,r,n)=>q.user.admin?n():r.status(403).json({});
 let seq=0;const deps={app,getDb:()=>db,requireAuth:auth,requireAdmin:admin,limit:(q,r,n)=>n(),now:()=>1730000000000,token:()=>String(++seq),cleanText:(x,m)=>String(x||'').trim().slice(0,m),save(){},recordAction(){},notify(){},isAdmin:u=>!!u?.admin};
 installReportMessaging(deps);installPrioritySupport({...deps,staffIdentity:u=>({id:u.id,name:u.name,email:u.email,profileId:'PUBLIC-ID',registrationIp:'192.0.2.1',lastLoginIp:'192.0.2.2'})});
 function call(method,path,id,body={}){
  const res={code:200,data:null,status(c){this.code=c;return this;},set(){return this;},json(x){this.data=x;return this;}};
  const h=routes.get(method+' '+path);let i=0;const next=()=>h[i++]({user:db.users[id],body},res,next);next();return res;
 }
 return {db,call};
}
test('Closed moderation cases stay archived when users reply, without losing the reply',()=>{
 const {db,call}=harness();
 const r={id:'closed',reporterId:'u',userId:'v',status:'reviewed',adminArchivedAt:1729999999000,messages:[]};db.userReports.push(r);
 assert.equal(call('POST','/api/reports/reply','u',{reportId:r.id,body:'Ulteriori dettagli'}).code,200);
 assert.equal(r.status,'reviewed');assert.equal(r.adminArchivedAt,1729999999000);assert.equal(r.messages.length,1);
});
test('Support staff see retained identities; ordinary users do not receive that projection; closed counters remain distinct',()=>{
 const {db,call}=harness();const t=call('POST','/api/support/create','u',{category:'SOS',message:'Segnalazione di prova',requestId:'one'}).data.ticket;
 const view=call('GET','/api/admin/support','admin').data;assert.equal(view.pending,1);assert.equal(view.archived,0);assert.equal(view.tickets[0].sender.profileId,'PUBLIC-ID');assert.equal(view.tickets[0].sender.lastLoginIp,'192.0.2.2');
 assert.equal(call('GET','/api/admin/support','u').code,403);assert.equal(call('GET','/api/support/mine','u').data.tickets[0].sender,undefined);
 assert.equal(call('POST','/api/admin/support/reply','admin',{ticketId:t.id,body:'Risposta',requestId:'two',close:true}).code,200);
 const closed=call('GET','/api/admin/support','admin').data;assert.equal(closed.pending,0);assert.equal(closed.archived,1);assert.equal(closed.tickets[0].status,'closed');
 assert.equal(call('POST','/api/admin/support/review','admin',{ticketId:t.id}).code,409);
});
test('Support tab is exclusive, closed filter and exact animation selectors present',()=>{
 const js=readFileSync('public/app.js','utf8'),ui=readFileSync('priority-support-ui.js','utf8');
 assert.ok(js.includes(ui.trim()));
 assert.match(js,/\['reports','users','recovery','support'\]/);
 assert.match(js,/if\(adminTab!==tab\)adminArchivedView=false/);
 assert.match(js,/t\.status==='closed'\)===adminArchivedView/);
 assert.match(js,/supportSection\.hidden=!support/);
 assert.match(js,/revision!==staffRevision/);
 const panels=new Map(['zyroQuickSos2006','zyroShakeSos2001'].map(id=>[id,{children:[],querySelector(sel){return sel.includes('art2101')?this.children[0]:null;},prepend(x){this.children.unshift(x);}}]));
 const document={getElementById:id=>panels.get(id),createElement:()=>({dataset:{},setAttribute(){}})};
 const ctx={document};vm.runInNewContext(readFileSync('sos-illustrations-2101.js','utf8')+'\ninstallSosIllustrations2101();installSosIllustrations2101();',ctx);
 for(const p of panels.values()){assert.equal(p.children.length,1);assert.match(p.children[0].innerHTML,/<svg/);}
 assert.match(panels.get('zyroQuickSos2006').children[0].innerHTML,/zyro2101-tap/);
 assert.match(panels.get('zyroShakeSos2001').children[0].innerHTML,/zyro2101-shake-phone/);
 for(const p of ['public/index.html','public/app-2-22-1086/index.html']){const h=readFileSync(p,'utf8');assert.match(h,/prefers-reduced-motion:reduce/);assert.match(h,/\.zyro2101-tap\{animation:zyro2101Tap/);assert.match(h,/\.zyro2101-shake-phone\{animation:zyro2101Shake/);}
});
