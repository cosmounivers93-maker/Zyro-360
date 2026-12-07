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
 assert.match(app,/function showProfileSettingsMenu\(\)\{\s*positionInviteFriend2164\(\);/);
 assert.match(app,/premium\.after\(card\)/);
 for(const label of ['Condividi invito','Copia link','Copia link web'])assert.ok(app.includes(label));
});
test('native Android share opens chooser and contains only public links',async()=>{
 const {ctx,calls}=setup({native:true});
 await ctx.shareInviteFriend2164();
 assert.equal(calls.length,1);assert.equal(calls[0][1],'share-text');
 assert.match(calls[0][2],/https:\/\/play\.google\.com\/store\/apps\/details\?id=com\.zyro360\.app/);
 assert.match(calls[0][2],/https:\/\/zyro-360\.onrender\.com\//);
 assert.ok(calls[0][2].length<=512);
});
test('browser sharing, clipboard fallback, and cancellation',async()=>{
 for(const [opts,expected] of [[{},['web']],[{native:true,nativeFailure:true},['native','web']],[{web:false},['copy']],[{webFailure:true},['web','copy']],[{cancel:true},['web']]]){
  const {ctx,calls}=setup(opts);await ctx.shareInviteFriend2164();assert.deepEqual(calls.map(c=>c[0]),expected);
 }
});
