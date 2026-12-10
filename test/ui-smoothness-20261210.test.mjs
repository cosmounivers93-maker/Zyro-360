import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');

test('client script parses',()=>{new vm.Script(source);});

test('indexed directory retains first match and any-hidden semantics',()=>{
 const start=source.indexOf('  const roomKey=(type,id)=>type+');
 const end=source.indexOf('  const groups=circles.filter',start);
 assert.ok(start>=0&&end>start);
 const confirmed=[
  {type:'direct',id:'a',preview:'first',hidden:false},
  {type:'direct',id:'a',preview:'second',hidden:true},
  {type:'circle',id:'a',preview:'group',hidden:false}
 ];
 const ctx=vm.createContext({confirmed});
 vm.runInContext(source.slice(start,end)+'; globalThis.lookup={hiddenRoom,summary:(type,id)=>summariesByKey.get(roomKey(type,id))};',ctx);
 for(const type of ['direct','circle'])for(const id of ['a','missing']){
  assert.equal(ctx.lookup.hiddenRoom(type,id),confirmed.some(r=>r.type===type&&r.id===id&&r.hidden===true));
  assert.equal(ctx.lookup.summary(type,id),confirmed.find(r=>r.type===type&&r.id===id));
 }
});

test('recovery panel keeps DOM when unchanged and clears on tab or role changes',()=>{
 const start=source.indexOf('function renderAdminRecoveryRequests(){');
 const end=source.indexOf('function renderAdminLists(){',start);
 assert.ok(start>=0&&end>start);
 let html='',writes=0,clears=0;
 const panel={hidden:false,get childElementCount(){return html?1:0;},get innerHTML(){return html;},
  set innerHTML(v){html=v;writes++;},hasChildNodes(){return !!html;},replaceChildren(){html='';clears++;},querySelectorAll(){return [];}};
 const ctx=vm.createContext({$:()=>panel,current:{me:{id:'owner',isOwner:true,isAdmin:true}},adminTab:'recovery',
  adminRecoveryRequests:[{name:'Test',email:'test@example.invalid',kind:'pin',status:'pending',userId:'example',at:1}],
  escapeHtml:String,fmtAdminDate:String});
 vm.runInContext(source.slice(start,end),ctx);
 const render=()=>vm.runInContext('renderAdminRecoveryRequests()',ctx);
 render();assert.equal(writes,1);
 render();assert.equal(writes,1);
 ctx.adminRecoveryRequests[0].status='code-issued';ctx.adminRecoveryRequests[0].expiresAt=2;
 render();assert.equal(writes,2);
 ctx.adminTab='users';render();render();assert.equal(clears,1);assert.equal(html,'');
 ctx.adminTab='recovery';render();assert.equal(writes,3);
 ctx.current.me.id='other';render();assert.equal(writes,4);
 ctx.current.me.isAdmin=false;render();render();assert.equal(clears,2);assert.equal(html,'');
});

test('announcement interval calls poll once instead of rendering twice',()=>{
 assert.ok(source.includes('setInterval(()=>{void poll();},1500);'));
 assert.ok(source.includes('async function poll(){render();if(!me()?.id'));
 assert.ok(!source.includes('setInterval(()=>{render();void poll();},1500);'));
});
