import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
test('recovery tab isolates requests and archive actions, with pending count',()=>{
 const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 const extract=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
 const nodes=new Map();
 const $=id=>{if(!nodes.has(id))nodes.set(id,{hidden:false,textContent:'',innerHTML:'',setAttribute(){},hasChildNodes(){return !!this.innerHTML;},get childElementCount(){return this.innerHTML?1:0;},replaceChildren(){this.innerHTML='';},querySelectorAll(){return [];}});return nodes.get(id);};
 const ctx=vm.createContext({$,document:{querySelectorAll:()=>[]},current:{me:{isAdmin:true}},adminTab:'reports',adminArchivedView:false,adminLoaded:true,adminReportsCache:[],adminUsersCache:[],adminRecoveryRequests:[{status:'pending',name:'Test',email:'test@example.invalid',kind:'pin',userId:'test',at:1},{status:'code-issued',name:'Test 2',email:'test2@example.invalid',kind:'password',userId:'test2',at:2,expiresAt:3}],escapeHtml:String,fmtAdminDate:String,setZyroTextIfChanged:(node,value)=>{node.textContent=String(value);},renderAdminReports(){},renderAdminUsers(){}});
 vm.runInContext(extract('function showAdminTab(','let adminRefreshTimer=')+extract('function renderAdminArchiveControls(','function renderAdminReports(')+extract('function renderAdminRecoveryRequests(','async function adminLoad('),ctx);
 vm.runInContext("showAdminTab('reports')",ctx);
 assert.equal($('adminRecoveryRequests').hidden,true);assert.equal($('adminRecoveryCount').textContent,'1');
 vm.runInContext("showAdminTab('recovery')",ctx);
 assert.equal($('adminReportsSection').hidden,true);assert.equal($('adminUsersSection').hidden,true);assert.equal($('adminRecoveryRequests').hidden,false);assert.equal($('adminArchiveToggle').hidden,true);assert.equal($('adminArchiveAll').disabled,true);assert.match($('adminRecoveryRequests').innerHTML,/Codice emesso/);
 vm.runInContext("showAdminTab('users')",ctx);
 assert.equal($('adminUsersSection').hidden,false);assert.equal($('adminRecoveryRequests').hidden,true);assert.equal($('adminRecoveryRequests').innerHTML,'');assert.equal($('adminArchiveToggle').hidden,false);
 vm.runInContext("current.me.isAdmin=false;renderAdminRecoveryRequests()",ctx);
 assert.equal($('adminRecoveryRequests').hidden,true);
 for(const path of ['../public/index.html','../public/app-2-22-1086/index.html']){
  const html=readFileSync(new URL(path,import.meta.url),'utf8');
  assert.match(html,/data-admin-tab="recovery"[^>]*aria-controls="adminRecoveryRequests"/);
  assert.equal((html.match(/id="adminRecoveryRequests"/g)||[]).length,1);
 }
});