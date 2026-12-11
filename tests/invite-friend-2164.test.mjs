import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const app=fs.readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const html=fs.readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
const start=app.indexOf('const zyroInvitePlay2164='),end=app.indexOf('function buildInviteFriend2164',start);
function setup({native=false,nativeFailure=false,webFailure=false,web=true,cancel=false}={}){
 const calls=[];
 const ctx=vm.createContext({
  hasZyroNativeBridge:()=>native,
  zyroNativeRequest:async(action,payload)=>{calls.push(['native',action,payload.text]);if(nativeFailure)throw Error('not supported');return {result:'chooser-opened'};},
  navigator:web?{share:async v=>{calls.push(['web',v.text]);if(cancel)throw Object.assign(Error('cancelled'),{name:'AbortError'});if(webFailure)throw Error('not supported');}}:{},
  copyInvite:async message=>{calls.push(['copy',message]);}
 });
 vm.runInContext(app.slice(start,end),ctx);
 return {ctx,calls};
}
test('Invite friend settings entry, pane and buttons',()=>{
 assert.doesNotThrow(()=>new vm.Script(app));
 assert.equal((html.match(/data-settings-target="inviteFriend"/g)||[]).length,1);
 assert.match(html,/Invita un amico<small>Condividi Zyro 360 con chi vuoi/);
 assert.match(app,/else if\(key==='inviteFriend'\)\{buildInviteFriend2164\(pane\);\}/);
 const menu=app.slice(app.indexOf('function showProfileSettingsMenu(){'),app.indexOf('function permissionState('));
 assert.match(menu,/positionInviteFriend2164\(\);/);
 assert.match(menu,/activeSettingsPane=null/);
 assert.match(app,/premium\.after\(card\)/);
 for(const label of ['Condividi invito','Copia link'])assert.ok(app.includes(label));
});
test('native Android share opens chooser and contains only public links',async()=>{
 const {ctx,calls}=setup({native:true});
 await ctx.shareInviteFriend2164();
 assert.equal(calls.length,1);assert.equal(calls[0][1],'share-text');
 assert.match(calls[0][2],/https:\/\/play\.google\.com\/store\/apps\/details\?id=com\.zyro360\.app/);
 assert.doesNotMatch(calls[0][2],/onrender\.com|Oppure sul web/);
 assert.ok(calls[0][2].length<=512);
});
test('browser sharing, clipboard fallback, and cancellation',async()=>{
 for(const [opts,expected] of [[{},['web']],[{native:true,nativeFailure:true},['native','web']],[{web:false},['copy']],[{webFailure:true},['web','copy']],[{cancel:true},['web']]]){
  const {ctx,calls}=setup(opts);await ctx.shareInviteFriend2164();assert.deepEqual(calls.map(c=>c[0]),expected);
 }
});

test('native regrouping or missing old HTML restores exactly one visible card and a working pane',()=>{
 const makeNode=()=>({dataset:{},children:[],hidden:false,style:{display:'none',removeProperty(k){this[k]='';}},classList:{remove(){}},removeAttribute(){},addEventListener(name,fn){this.listener=fn;this.count=(this.count||0)+1;},append(el){this.children.push(el);},querySelector(selector){return this.children.find(x=>selector.includes('"'+(x.dataset.settingsTarget||x.dataset.pane)+'"'))||null;}});
 const menu=makeNode(),host=makeNode(),premium=makeNode(),emergency=makeNode();
 premium.dataset.settingsTarget='premium';emergency.dataset.settingsTarget='emergency';
 menu.children=[premium,emergency];
 Object.defineProperty(premium,'nextElementSibling',{get:()=>menu.children[menu.children.indexOf(premium)+1]});
 premium.after=el=>{menu.children=menu.children.filter(x=>x!==el);menu.children.splice(menu.children.indexOf(premium)+1,0,el);};
 let opened='',panesBuilt=0;
 const ctx=vm.createContext({$:id=>id==='zyroSettingsMenu'?menu:host,document:{createElement:makeNode},buildInviteFriend2164:()=>{panesBuilt++;},showProfileSettingsPane:name=>{opened=name;}});
 vm.runInContext(app.slice(app.indexOf('function positionInviteFriend2164(){'),app.indexOf('function inviteFriendMessage2164(){')),ctx);
 assert.equal(ctx.positionInviteFriend2164(),true);
 const card=menu.children[1];assert.equal(card.dataset.settingsTarget,'inviteFriend');assert.equal(card.hidden,false);
 card.listener();assert.equal(opened,'inviteFriend');
 card.hidden=true;menu.children=[premium,emergency,card];
 ctx.positionInviteFriend2164();assert.equal(menu.children[1],card);assert.equal(card.hidden,false);assert.equal(card.count,1);assert.equal(host.children.length,1);assert.equal(panesBuilt,1);
});

test('invite design is scoped, has distinct share and copy actions, and keeps public links',()=>{
 const css=fs.readFileSync(new URL('../public/zyro-invite-2166.css',import.meta.url),'utf8');
 const body=app.slice(app.indexOf('function buildInviteFriend2164(pane){'),app.indexOf('function showProfileSettingsPane(name){'));
 assert.match(body,/Più vicini, più protetti/);
 assert.match(body,/zyro-invite-primary2166/);
 assert.match(body,/linkRow\(\{kind:'play'/);
 assert.doesNotMatch(body,/linkRow\(\{kind:'globe'|Zyro 360 sul web/);
 assert.match(body,/zyro-invite-art2168/);
 assert.match(body,/setProperty\('color','#ffffff','important'\)/);
 assert.match(body,/copyInvite\(url,feedback\)/);
 assert.match(body,/shareInviteFriend2164/);
 assert.match(body,/La tua privacy è protetta/);
 assert.doesNotMatch(body,/link\.type='url'/);
 assert.match(html,/zyro-invite-2166\.css\?v=2168/);
 const android=fs.readFileSync(new URL('../public/app-2-22-1086/index.html',import.meta.url),'utf8');
 assert.match(android,/zyro-invite-2166\.css\?v=2168/);
 assert.match(android,/zyroInviteFloat2168/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 const selectors=css.split('}').filter(x=>x.includes('{')).map(x=>x.slice(0,x.indexOf('{')).replace(/\/\*[\s\S]*?\*\//g,'').trim());
 assert.ok(selectors.length>15);
 for(const selector of selectors.filter(x=>!/@keyframes|@media|^\d|^50%|^100%/.test(x)))for(const part of selector.split(','))assert.match(part,/#profileSettingsDrawer\[data-section="inviteFriend"\]/);
});
