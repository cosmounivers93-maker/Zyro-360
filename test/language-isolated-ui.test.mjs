import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
const source=readFileSync(new URL('../public/zyro-language-isolated.js',import.meta.url),'utf8');
test('language choices keep existing controls, classes, photos and messages intact',async()=>{
 const dom=new JSDOM(`<!doctype html><html lang="it" data-theme="dark"><body><div id="authScreen" class="hidden"></div>
 <button id="profileMore">Impostazioni aggiuntive</button>
 <aside id="profileSettingsDrawer"><h2 id="zyroSettingsTitle">Impostazioni</h2><nav id="zyroSettingsMenu"><button data-settings-target="help"><span>?</span><span>Come funziona l'app<small>Guida a cerchie, SOS e protezioni remote</small></span><b>›</b></button></nav><h3 id="settingsDrawerHeading"></h3><div id="zyroSettingsPanels"></div></aside>
 <nav class="bottom-nav"><button class="nav-item active"><span>Home</span></button><button><span>Cerchie</span></button></nav>
 <div id="connectionText">Collegato</div><div id="profileAvatar" class="has-photo" style="background-image:url(photo.jpg)"></div><div id="chatMessages"><p>Lingua</p></div></body></html>`,{url:'https://test.invalid',runScripts:'outside-only'});
 const w=dom.window,d=w.document;await new Promise(r=>w.addEventListener('load',r,{once:true}));
 w.current={me:{id:'creator',isOwner:true}};
 w.showProfileSettingsPane=name=>{d.getElementById('profileSettingsDrawer').dataset.section=name;};
 const nav=d.querySelector('.bottom-nav'),avatar=d.querySelector('#profileAvatar'),profileMore=d.querySelector('#profileMore');
 let clicks=0;profileMore.addEventListener('click',()=>clicks++);
 const originalAvatarBackground=avatar.style.backgroundImage;
 assert.match(originalAvatarBackground,/photo\.jpg/);
 w.eval(source);
 d.querySelector('[data-settings-target="language"]').click();
 for(const [code,label,circle,connected] of [['en','Additional settings','Circles','Connected'],['es','Ajustes adicionales','Círculos','Conectado'],['fr','Paramètres supplémentaires','Cercles','Connecté'],['it','Impostazioni aggiuntive','Cerchie','Collegato']]){
   d.querySelector('[data-language="'+code+'"]').click();
   assert.equal(profileMore.textContent,label);
   assert.equal(nav.children[1].textContent,circle);
   assert.equal(d.querySelector('#connectionText').textContent,connected);
   assert.equal(d.querySelector('[data-language="'+code+'"]').getAttribute('aria-pressed'),'true');
   assert.equal(d.documentElement.lang,'it');
   assert.equal(d.documentElement.dataset.theme,'dark');
   assert.equal(d.querySelector('#profileAvatar'),avatar);
   assert.equal(avatar.style.backgroundImage,originalAvatarBackground);
   assert.equal(d.querySelector('#chatMessages p').textContent,'Lingua');
   assert.equal(nav.children[0].className,'nav-item active');
   profileMore.click();
 }
 assert.equal(clicks,4);
 d.querySelector('[data-language="en"]').click();
 d.querySelector('#connectionText').textContent='Non collegato';
 await new Promise(r=>w.setTimeout(r,0));
 assert.equal(d.querySelector('#connectionText').textContent,'Disconnected');
 w.current={me:{id:'other',isOwner:false}};
 w.dispatchEvent(new w.Event('zyro:presence-state'));
 assert.equal(d.querySelector('[data-settings-target="language"]').hidden,true);
 assert.equal(profileMore.textContent,'Impostazioni aggiuntive');
 // Flush pending MutationObserver callbacks before destroying the simulated window.
 await new Promise(resolve=>w.setTimeout(resolve,0));
 dom.window.close();
});
test('language code does not change global layout or call safety APIs',()=>{
 assert.doesNotMatch(source,/document\.documentElement\.(?:lang|style|className)\s*=/);
 assert.doesNotMatch(source,/\b(?:fetch|post|api)\s*\(/);
 assert.doesNotMatch(source,/document\.body\.innerHTML\s*=/);
});
