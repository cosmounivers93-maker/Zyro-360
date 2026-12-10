import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname,sep} from 'node:path';
import {chromium} from 'playwright';
const root=resolve('public');
const mime={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{
 try{
  const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!path.startsWith(root+sep)){res.writeHead(403).end();return;}
  let body=await readFile(path);
  // Real application HTML/CSS, isolated from account, location and network services.
  if(extname(path)==='.html')body=body.toString().replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
  res.setHeader('Content-Type',mime[extname(path)]||'application/octet-stream');res.end(body);
 }catch{res.writeHead(404).end();}
});
test('Chromium: real web and Android shells preserve menu, nav, map and avatar elements across locales',async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({headless:true});
  for(const path of ['/index.html','/app-2-22-1086/index.html']){
   const page=await browser.newPage({viewport:{width:393,height:873},deviceScaleFactor:1});
   await page.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
   await page.goto(origin+path);
   const report=await page.evaluate(async()=>{
    window.__zyroI18nManual=true;
    const {mountMenu}=await import('/i18n/menu.mjs');
    let account={id:'creator-test',isOwner:true};localStorage.clear();
    const d=document,menu=d.getElementById('zyroSettingsMenu'),host=d.getElementById('zyroSettingsPanels');
    const drawer=d.getElementById('profileSettingsDrawer'),heading=d.getElementById('settingsDrawerHeading');
    const nav=d.querySelector('.bottom-nav'),avatar=d.getElementById('myAvatar'),map=d.getElementById('liveMap');
    const icon=nav.querySelector('[data-view="modes"] .nav-icon'),help=menu.querySelector('[data-settings-target="help"]');
    const mapMarkup=map.outerHTML,avatarMarkup=avatar.outerHTML,theme=d.documentElement.getAttribute('data-theme');
    const sensitivity=d.getElementById('pickSensitivity'),nameField=d.getElementById('circleName'),profileName=d.getElementById('profileName'),chatTitle=d.getElementById('chatTitle');
    sensitivity.value='ultra';nameField.value='Cerchie';profileName.textContent='Lingua';chatTitle.textContent='Modalità';
    const oldNavClass=nav.className;let opens=0;let helpClicks=0;help.addEventListener('click',()=>helpClicks++);
    const instance=mountMenu({getAccount:()=>account,openPane:name=>{
      opens++;drawer.dataset.section=name;menu.hidden=true;d.getElementById('zyroSettingsDetail').hidden=false;
      for(const pane of host.children)pane.hidden=pane.dataset.pane!==name;
      heading.textContent=menu.querySelector('[data-settings-target="'+name+'"] > span:nth-child(2)').firstChild.data;
    }});
    menu.querySelector('[data-settings-target="language"]').click();
    const result=[];
    const {translate}=await import('/i18n/labels.mjs');
    const pickArm=d.getElementById('pickArm'),pickStatus=d.getElementById('pickStatus');
    pickArm.textContent=instance.display('pick.disable','Disattiva Pick Pocket','pickArm');
    pickStatus.textContent=instance.display('pick.background','Protezione attiva anche in background e a schermo spento. Monitoraggio Android in esecuzione.','pickStatus');
    pickArm.disabled=true;

    for(const [code,expected] of [['en','Circles'],['es','Círculos'],['fr','Cercles'],['it','Cerchie']]){
     host.querySelector('[data-language="'+code+'"]').click();help.click();
     result.push({
      sections:['#circlesView .page-heading h1','#pickPanel .zyro-heading-copy h2','#journeyArrived','#checkinStart','[data-chat-filter="direct"]','#settingsView .profile-heading h1','#avatarRemove'].map((selector,i)=>({actual:d.querySelector(selector)?.firstChild?.data?.trim(),expected:translate(['circles.heading','pick.heading','journey.arrived','checkin.start','chat.direct','profile.heading','profile.remove'][i],code)})),
      dynamicIntact:pickArm.textContent===translate('pick.disable',code)&&pickStatus.textContent===translate('pick.background',code)&&pickArm.disabled===true&&instance.display('toast.sos.ended','Allarme SOS terminato.')===translate('toast.sos.ended',code)&&instance.display('toast.sos.ended','unexpected')==='unexpected',
      stateIntact:sensitivity.value==='ultra'&&nameField.value==='Cerchie'&&profileName.textContent==='Lingua'&&chatTitle.textContent==='Modalità',
      code,nav:nav.querySelector('[data-view="circles"] > span:last-child').textContent,expected,
      selected:host.querySelector('[data-language="'+code+'"]').getAttribute('aria-pressed'),
      intact:map===d.getElementById('liveMap')&&map.outerHTML===mapMarkup&&avatar===d.getElementById('myAvatar')&&avatar.outerHTML===avatarMarkup&&icon===nav.querySelector('[data-view="modes"] .nav-icon')&&help===menu.querySelector('[data-settings-target="help"]')&&nav.className===oldNavClass&&d.documentElement.getAttribute('data-theme')===theme
     });
    }
    host.querySelector('[data-language="en"]').click();account={id:'other',isOwner:false};instance.sync();
    return {result,opens,helpClicks,removed:!menu.querySelector('[data-settings-target="language"]')&&!host.querySelector('[data-pane="language"]'),dynamicRestored:pickArm.textContent==='Disattiva Pick Pocket',restored:nav.querySelector('[data-view="circles"] > span:last-child').textContent};
   });
   for(const row of report.result){assert.equal(row.nav,row.expected);assert.equal(row.selected,'true');assert.equal(row.intact,true);assert.equal(row.stateIntact,true);assert.equal(row.dynamicIntact,true);for(const section of row.sections)assert.equal(section.actual,section.expected);}
   assert.equal(report.opens,1);assert.equal(report.helpClicks,4);assert.equal(report.removed,true);assert.equal(report.restored,'Cerchie');assert.equal(report.dynamicRestored,true);
   await page.close();
  }
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
});
