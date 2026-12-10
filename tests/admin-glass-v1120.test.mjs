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
  assert.ok(html.includes('/zyro-admin-glass-v1120.css?v='+ (path==='public/index.html'?'2163':'2048')));
  assert.match(html,/\/zyro-moderation-v1\.js\?v=2101/);
  assert.match(html,/id="adminArchiveAll"/);
 }
});

test('coordinated admin palette keeps active tab and counters readable',()=>{
 const section=css.slice(css.indexOf('/* 1120.2:'));
 assert.ok(section.includes('#profileSettingsDrawer[data-section="admin"] #zyroAdminPanel[data-admin-role]'));
 assert.ok(section.includes('.zyro-admin-tabs button[aria-pressed="true"] b'));
 assert.ok(section.includes('color:#fff!important;-webkit-text-fill-color:#fff!important'));
 function luminance(hex){
  const rgb=hex.match(/../g).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
 }
 for(const [fg,bg] of [['ffffff','5146a6'],['ffffff','28578f'],['ffffff','263c79'],['243967','e7e9fc'],['324a87','dce5fa'],['465b80','eaf1ff'],['155563','d7efef'],['76244d','f3dfe9']]){
  const values=[luminance(fg),luminance(bg)].sort((a,b)=>b-a);
  assert.ok((values[0]+.05)/(values[1]+.05)>=4.5,fg+' on '+bg);
 }
});

test('archive controls explicitly connected and service diagnostics hidden',()=>{
 assert.ok(js.includes('archive:adminArchive,resolve:adminReview'));
 assert.ok(js.includes('adminArchiveAll'));
 assert.ok(!js.includes('<strong>Stato servizi</strong>'));
 const moderation=readFileSync('public/zyro-moderation-v1.js','utf8');
 assert.ok(moderation.includes('await adminActions.archive('));
 assert.ok(!moderation.includes('window.adminArchive'));
 assert.doesNotThrow(()=>new vm.Script(moderation));
});
