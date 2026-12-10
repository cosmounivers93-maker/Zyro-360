import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {chromium} from 'playwright-core';

const root=resolve('public');
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.json':'application/json','.webmanifest':'application/manifest+json'};
const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname.startsWith('/api/')){
  const path=url.pathname;
  const config=path.endsWith('/config'),health=path==='/api/health';
  res.writeHead(config||health?200:401,{'Content-Type':'application/json'});
  return res.end(JSON.stringify(config?{enabled:false}:health?{ok:true,persistentStorage:true}:{error:'Test session not signed in'}));
 }
 try{
  let file=resolve(root,'.'+decodeURIComponent(url.pathname));
  if(file!==root&&!file.startsWith(root+sep))throw Error('outside public');
  if((await stat(file)).isDirectory())file=resolve(file,'index.html');
  const bytes=await readFile(file);res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'});res.end(bytes);
 }catch{res.writeHead(404);res.end();}
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']});
const base='http://127.0.0.1:'+server.address().port;
const menu='#zyroSettingsMenu',pane='[data-pane="language"]',choice=code=>pane+' [data-language="'+code+'"]';
try{
 for(const route of ['/','/app-2-22-1086/','/app-2-22-1077/']){
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,serviceWorkers:'block'});
  try{
   await page.route('**/*',r=>r.request().url().startsWith(base)||r.request().url().startsWith('data:')?r.continue():r.abort());
   const errors=[];page.on('pageerror',err=>{errors.push(err.message);console.log('PAGE ERROR',route,err.stack||err.message);});
   await page.goto(base+route,{waitUntil:'domcontentloaded'});
   await page.waitForSelector('#zyroLanguageEntry',{state:'attached'});
   await page.waitForFunction(()=>window.ZyroStartupReady===true,undefined,{timeout:15000}).catch(err=>{throw Error('Startup did not finish on '+route+'; '+errors.join(' | '),{cause:err});});
   assert.equal(await page.locator('#adminRecoveryRequests').count(),1,'shared admin recovery anchor exists');
   assert.equal(await page.locator('#adminArchiveAll').count(),1,'shared admin archive control exists');
   // Use real navigation and drawer handlers but no real account, no network,
   // no SOS, location or subscription operations.
   await page.evaluate(()=>{
    current={me:{id:'language-smoke',name:'Cerchie',isAdmin:false},alerts:[],circles:[]};
    document.getElementById('authScreen').classList.add('hidden');
    document.getElementById('appScreen').classList.remove('hidden');
    document.getElementById('profileName').textContent='Cerchie';
    document.getElementById('chatMessages').innerHTML='<p id="languageTestMessage">Cerchie</p>';
    showView('settings');
   });
   await page.locator('#profileMore').click();
   await page.locator('#zyroLanguageEntry').click();
   await page.locator(choice('it')).waitFor({state:'visible'});
   assert.equal(await page.locator(pane+' [data-language]').count(),2);
   assert.equal(await page.locator(choice('it')).getAttribute('aria-pressed'),'true');
   const baseline=await page.evaluate(()=>{
    const nav=document.querySelector('.bottom-nav'),drawer=document.getElementById('profileSettingsDrawer');
    return {bodyClass:document.body.className,nav:getComputedStyle(nav).background,navPosition:getComputedStyle(nav).position,drawerWidth:drawer.getBoundingClientRect().width,drawerBackground:getComputedStyle(drawer).background,styles:document.querySelectorAll('link[rel=stylesheet]').length};
   });
   await page.locator(choice('en')).click();
   await page.waitForFunction(()=>document.querySelector('[data-view="circles"] span:last-child')?.textContent==='Circles');
   assert.equal(await page.locator(choice('en')).getAttribute('aria-pressed'),'true');
   assert.equal(await page.locator('#settingsDrawerHeading').textContent(),'Language settings');
   assert.equal(await page.locator('#profileName').textContent(),'Cerchie','user name unchanged');
   assert.equal(await page.locator('#languageTestMessage').textContent(),'Cerchie','chat text unchanged');
   assert.equal(await page.evaluate(()=>localStorage.getItem('zyro.ui.language.it-en.v1')),'en');
   const english=await page.evaluate(()=>{
    const nav=document.querySelector('.bottom-nav'),drawer=document.getElementById('profileSettingsDrawer');
    return {bodyClass:document.body.className,nav:getComputedStyle(nav).background,navPosition:getComputedStyle(nav).position,drawerWidth:drawer.getBoundingClientRect().width,drawerBackground:getComputedStyle(drawer).background,styles:document.querySelectorAll('link[rel=stylesheet]').length};
   });
   assert.deepEqual(english,baseline,'language selection must not modify global styles, theme or drawer width');
   await page.locator('#settingsDrawerBack').click();
   await page.locator(menu).waitFor({state:'visible'});
   await page.locator(menu+' [data-settings-target="help"]').click();
   await page.locator('[data-pane="help"]').waitFor({state:'visible'});
   assert.equal(await page.locator(pane).isVisible(),false);
   await page.locator('#settingsDrawerBack').click();
   await page.locator('#zyroLanguageEntry').click();
   await page.locator(choice('it')).click();
   assert.equal(await page.locator('[data-view="circles"] span:last-child').textContent(),'Cerchie');
   assert.equal(await page.locator('#settingsDrawerHeading').textContent(),'Impostazioni lingua');
   await page.locator('#profileSettingsClose').click();
   await page.locator('#profileMore').click();
   await page.locator('#zyroLanguageEntry').click();
   await page.locator(choice('en')).click();
   await page.reload({waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>document.querySelector('[data-view="circles"] span:last-child')?.textContent==='Circles');
   assert.equal(await page.locator(choice('en')).getAttribute('aria-pressed'),'true');
   assert.equal(errors.length,0,errors.join('\n'));
   console.log('PASS',route,'two languages, real drawer, theme preservation, protected user text, reversible preference and persistence');
  }finally{await page.close();}
 }
}finally{await browser.close();await new Promise(ok=>server.close(ok));}
