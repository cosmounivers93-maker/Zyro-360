import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const js=readFileSync('public/app.js','utf8'),css=readFileSync('public/zyro-admin-glass-v1120.css','utf8');
test('admin visual skin only touches server-authorized roles and admin drawer',()=>{
 assert.doesNotThrow(()=>new vm.Script(js));
 assert.ok(js.includes("classList.toggle('zyro-admin-identity1120',current.me.isAdmin===true)"));
 assert.ok(js.includes("u.adminRole==='delegate'"));
 assert.ok(js.includes("if(current.me.isAdmin===true){$('profileAccessLabel')"));
 assert.ok(css.includes('#profileAccessLabel.zyro-role-chip[data-role="owner"]'));
 assert.ok(css.includes('#profileAccessLabel.zyro-role-chip[data-role="delegate"]'));
 assert.ok(css.includes('-webkit-text-fill-color:#fff!important'));
 assert.ok(css.includes('#zyroAdminPanel[data-admin-role="delegate"]'));
 assert.ok(css.includes('#profileSettingsDrawer[data-section="admin"]'));
 for(const path of ['public/index.html','public/app-2-22-1086/index.html']){
  const html=readFileSync(path,'utf8');
  assert.ok(html.includes('/zyro-admin-glass-v1120.css?v=1120.1'));
  assert.ok(html.includes('222.1120-admin-glass'));
 }
});
