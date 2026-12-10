import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true});
try{
 for(const width of [360,407]){
  const page=await browser.newPage({viewport:{width,height:900},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.hostname!=='127.0.0.1')return route.abort();
   if(url.pathname.startsWith('/api/'))return route.fulfill({status:401,contentType:'application/json',body:'{"error":"Test fixture"}'});
   return route.continue();
  });
  await page.goto('http://127.0.0.1:8765/app-2-22-1086/',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('[data-pane="language"]',{state:'attached'});
  await page.waitForTimeout(500);
  await page.evaluate(()=>{
   current={me:{id:'local-browser-fixture',isOwner:true}};
   activeView='settings';
   document.getElementById('authScreen').classList.add('hidden');
   document.getElementById('appScreen').classList.remove('hidden');
   document.querySelectorAll('.view').forEach(el=>el.classList.toggle('hidden',el.id!=='settingsView'));
   window.ZyroLanguageV2.setOwner(current.me);
  });
  const button=page.locator('#profileMore');
  const css=async()=>button.evaluate(e=>{const s=getComputedStyle(e);return [e.className,s.backgroundImage,s.borderRadius,s.display,s.pointerEvents,s.fontFamily,document.documentElement.lang]});
  const initial=await css();
  const mapCopy=await page.locator('[data-zyro-i18n]').count();
  assert.ok(mapCopy>=200,`Expected expanded static UI bindings, found ${mapCopy}`);
  await page.evaluate(()=>{window.ZyroLanguageV2.display(document.getElementById('connectionText'),'Non collegato');window.ZyroLanguageV2.display(document.getElementById('pickArm'),'Attiva Pick Pocket');document.getElementById('chatTitle').textContent='Cerchie';});
  const identities=await page.evaluate(()=>{window.__testNodes=[document.getElementById('profileMore'),document.getElementById('zyroSettingsMenu'),document.getElementById('profileSettingsDrawer')];return window.__testNodes.every(Boolean)});
  assert.equal(identities,true);
  for(const [code,title,more] of [['en','Language','More settings'],['es','Idioma','Más ajustes'],['fr','Langue','Autres paramètres'],['it','Lingua','Impostazioni aggiuntive']]){
   await button.click();
   await page.locator('#zyroSettingsMenu [data-settings-target="language"]').click();
   await page.locator('[data-language-choice="'+code+'"]').click();
   assert.equal(await page.locator('#settingsDrawerHeading').innerText(),title);
   assert.equal(await page.locator('[data-language-choice="'+code+'"]').getAttribute('aria-pressed'),'true');
   assert.equal(await page.locator('#profileMore .zyro-profile-more-label').innerText(),more);
   assert.deepEqual(await css(),initial);
   const expectStatus={en:'Disconnected',es:'Desconectado',fr:'Déconnecté',it:'Non collegato'}[code];
   assert.equal(await page.locator('#connectionText').textContent(),expectStatus);
   assert.equal(await page.locator('#chatTitle').textContent(),'Cerchie');
   assert.equal(await page.evaluate(()=>window.ZyroLanguageV2.translateMessage('Unknown user message')),'Unknown user message');
   assert.equal(await page.evaluate(()=>window.__testNodes[0]===document.getElementById('profileMore')&&window.__testNodes[1]===document.getElementById('zyroSettingsMenu')&&window.__testNodes[2]===document.getElementById('profileSettingsDrawer')),true);
   assert.equal(await page.locator('[data-pane="language"]').evaluate(e=>e.scrollWidth<=e.clientWidth+2),true);
   await page.locator('#settingsDrawerBack').click();
   await page.locator('#zyroSettingsMenu [data-settings-target="privacy"]').click();
   assert.equal(await page.locator('[data-pane="privacy"]').isVisible(),true);
   await page.locator('#profileSettingsClose').click();
   await page.waitForFunction(()=>!document.getElementById('profileSettingsDrawer').classList.contains('is-open'));
  }
  await page.evaluate(()=>window.ZyroLanguageV2.setOwner({id:'other',isOwner:false}));
  assert.equal(await page.locator('#zyroSettingsMenu [data-settings-target="language"]').getAttribute('hidden'),'');
  assert.equal(await page.locator('#profileMore .zyro-profile-more-label').innerText(),'Impostazioni aggiuntive');
  await page.close();
 }
 console.log('PASS: real mobile browser clicks, unchanged profile styling and identity, four locales, privacy navigation and owner gating.');
}finally{await browser.close();}
