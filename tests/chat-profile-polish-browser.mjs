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
  const config=url.pathname.endsWith('/config'),health=url.pathname==='/api/health';
  res.writeHead(config||health?200:401,{'Content-Type':'application/json'});
  return res.end(JSON.stringify(config?{enabled:false}:health?{ok:true,persistentStorage:true}:{error:'Test session not signed in'}));
 }
 try{
  let file=resolve(root,'.'+decodeURIComponent(url.pathname));
  if(file!==root&&!file.startsWith(root+sep))throw Error('outside public');
  if((await stat(file)).isDirectory())file=resolve(file,'index.html');
  res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'});res.end(await readFile(file));
 }catch{res.writeHead(404);res.end();}
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']});
const base='http://127.0.0.1:'+server.address().port;
try{
 for(const route of ['/','/app-2-22-1086/']){
  for(const width of [320,390,480]){
   const page=await browser.newPage({viewport:{width,height:844},deviceScaleFactor:1,serviceWorkers:'block'});
   try{
    await page.route('**/*',r=>r.request().url().startsWith(base)||r.request().url().startsWith('data:')?r.continue():r.abort());
    const errors=[];page.on('pageerror',err=>errors.push(err.message));
    await page.goto(base+route,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.ZyroStartupReady===true,undefined,{timeout:15000});
    // Native presentation DOM is reproduced without invoking native GPS,
    // microphone, notifications, billing or real accounts.
    await page.evaluate(()=>{
     current={me:{id:'layout-smoke',name:'Test',isAdmin:false},alerts:[],circles:[]};
     document.getElementById('authScreen').classList.add('hidden');
     document.getElementById('appScreen').classList.remove('hidden');
     document.documentElement.dataset.theme='light';
     document.documentElement.dataset.auroraLayout='2013';
     const heading=document.querySelector('#settingsView > .profile-heading');
     const button=document.getElementById('profileMore');
     window.__profileButton=button;
     heading.insertAdjacentHTML('afterbegin','<div class="zyro-illustration2069 zyro-art-detail2069" data-art="profile"><svg viewBox="0 0 160 110"><rect x="51" y="8" width="58" height="94" rx="15" fill="#183653"/></svg></div>');
     const chat=document.getElementById('chatsView');
     chat.insertAdjacentHTML('afterbegin','<header class="aurora-heading"><div class="zyro-illustration2069 zyro-art-detail2069" data-art="chat"><svg viewBox="0 0 160 110"><rect x="51" y="8" width="58" height="94" rx="15" fill="#183653"/></svg></div><span class="mini-overline">MESSAGGI E GRUPPI</span><h1>Chat</h1><p>La tua cerchia, sempre vicina.</p></header>');
     showView('settings');
    });
    await page.waitForSelector('#profileMore',{state:'visible'});
    const boxes=await page.evaluate(()=>{
     const rect=s=>{const el=document.querySelector(s),r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
     const h=document.querySelector('#settingsView > .profile-heading');
     return {heading:rect('#settingsView > .profile-heading'),title:rect('#settingsView .profile-heading h1'),desc:rect('#settingsView .profile-heading > p'),art:rect('#settingsView .profile-heading > .zyro-art-detail2069'),button:rect('#profileMore'),grid:getComputedStyle(h).display,same:window.__profileButton===document.getElementById('profileMore')};
    });
    assert.equal(boxes.grid,'grid');assert.ok(boxes.same);
    assert.ok(boxes.button.left>=boxes.art.right-1,'settings and artwork must not overlap');
    assert.ok(boxes.button.top>=boxes.desc.bottom-1,'settings stays below description');
    assert.ok(boxes.button.right<=boxes.heading.right+1&&boxes.button.height>=44,'button fits and remains accessible');
    await page.locator('#profileMore').click();
    await page.locator('#zyroSettingsMenu').waitFor({state:'visible'});
    await page.locator('#profileSettingsClose').click();
    await page.evaluate(()=>showView('chats'));
    await page.waitForSelector('#chatsView .aurora-heading',{state:'visible'});
    assert.equal(await page.locator('#chatsView .aurora-heading h1').textContent(),'Chat');
    const art=await page.locator('#chatsView .aurora-heading > .zyro-art-detail2069').evaluate(el=>getComputedStyle(el).height);
    assert.equal(art,'102px');
    assert.equal(await page.locator('#chatSearch').count(),1);
    assert.equal(await page.locator('[data-chat-filter]').count(),3);
    await page.evaluate(()=>document.getElementById('chatsView').classList.add('is-conversation'));
    // Native CSS already hides the intro on opening a conversation; stylesheet
    // must not change its display there. Remove fixture class before leaving.
    await page.evaluate(()=>document.getElementById('chatsView').classList.remove('is-conversation'));
    assert.equal(errors.length,0,errors.join('\n'));
    console.log('PASS',route,width,'profile settings opens, no overlap, Chat labels and controls retained');
   }finally{await page.close();}
  }
 }
}finally{await browser.close();await new Promise(ok=>server.close(ok));}
