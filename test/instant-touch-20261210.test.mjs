import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const js=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../public/zyro-chat-profile-polish.css',import.meta.url),'utf8');
test('client syntax and fast drawer transitions',()=>{
 new vm.Script(js);
 assert.match(css,/transition:transform 120ms/);
 assert.match(css,/transition-duration:80ms/);
 assert.match(js,/behavior:'instant'/);
 assert.match(js,/profileSettingsClose'\)\.focus\(\{preventScroll:true\}\)/);
});
test('screen animation targets heading only and cancels previous motion',()=>{
 const start=js.indexOf('let sectionAnimation=null;'),end=js.indexOf('function showView(view)',start);
 assert.ok(start>=0&&end>start);
 let count=0,cancels=0;
 const heading={animate:(frames,options)=>{count++;assert.equal(options.duration,100);return {cancel(){cancels++;}};}};
 const node={animate(){assert.fail('whole view animated');},querySelector(){return heading;}};
 const ctx=vm.createContext({document:{hidden:false},matchMedia:()=>({matches:false}),node});
 vm.runInContext(js.slice(start,end),ctx);
 vm.runInContext('animateZyroScreen(node,1);animateZyroScreen(node,-1);cancelZyroScreenMotion(node)',ctx);
 assert.equal(count,2);assert.equal(cancels,2);
});
test('new physical tap immediately after swipe is accepted, synthetic click is blocked',()=>{
 const start=js.indexOf('// V41: swipe on page content'),end=js.indexOf('// Resume visual map updates',start);
 assert.ok(start>=0&&end>start);
 const handlers={},cls={contains:()=>false};let time=10,blocked=0,nav=[];
 class E{closest(s){return s==='.view,.bottom-nav'?this:null;}matches(){return true;}}
 const el=new E(),t=(x)=>({identifier:1,clientX:x,clientY:100});
 const ctx=vm.createContext({Element:E,innerWidth:400,activeView:'home',performance:{now:()=>time},
  document:{body:{classList:cls},querySelectorAll:()=>[],addEventListener:(name,fn)=>handlers[name]=fn},
  $:()=>({classList:cls}),showView:v=>{nav.push(v);ctx.activeView=v;}});
 vm.runInContext(js.slice(start,end),ctx);
 handlers.touchstart({touches:[t(200)],target:el});
 handlers.touchmove({touches:[t(110)]});
 handlers.touchend({touches:[],changedTouches:[t(110)]});
 assert.deepEqual(nav,['circles']);
 const click={preventDefault(){blocked++;},stopImmediatePropagation(){}};
 handlers.click(click);assert.equal(blocked,1);
 time+=50;handlers.touchstart({touches:[t(200)],target:el});
 handlers.click(click);assert.equal(blocked,1);
});

test('ordinary taps and vertical scrolling do not scan modal geometry',()=>{
 const start=js.indexOf('// V41: swipe on page content'),end=js.indexOf('// Resume visual map updates',start);
 const handlers={},cls={contains:()=>false};let scans=0,nav=[];
 class E{closest(s){return s==='.view,.bottom-nav'?this:null;}matches(){return true;}}
 const el=new E(),t=(x,y)=>({identifier:1,clientX:x,clientY:y});
 const ctx=vm.createContext({Element:E,innerWidth:400,activeView:'home',performance:{now:()=>10},
  document:{body:{classList:cls},querySelectorAll:()=>{scans++;return [];},addEventListener:(name,fn)=>handlers[name]=fn},
  $:()=>({classList:cls}),showView:v=>nav.push(v)});
 vm.runInContext(js.slice(start,end),ctx);
 handlers.touchstart({touches:[t(200,100)],target:el});
 handlers.touchend({touches:[],changedTouches:[t(200,100)]});
 handlers.touchstart({touches:[t(200,100)],target:el});
 handlers.touchmove({touches:[t(201,200)]});
 handlers.touchend({touches:[],changedTouches:[t(201,200)]});
 assert.equal(scans,0);assert.deepEqual(nav,[]);
 handlers.touchstart({touches:[t(200,100)],target:el});
 handlers.touchmove({touches:[t(100,100)]});
 handlers.touchend({touches:[],changedTouches:[t(100,100)]});
 assert.ok(scans>0);assert.deepEqual(nav,['circles']);
});

test('nonurgent tab work runs only after first paint and stale navigation is cancelled',()=>{
 const start=js.indexOf('function afterZyroPaint('),end=js.indexOf('function showView(view)',start);
 assert.ok(start>=0&&end>start);
 const frames=[];let calls=0,valid=true;
 const ctx=vm.createContext({requestAnimationFrame:f=>frames.push(f),work:()=>calls++,valid:()=>valid});
 vm.runInContext(js.slice(start,end),ctx);
 vm.runInContext('afterZyroPaint(work,valid)',ctx);
 assert.equal(calls,0);frames.shift()();assert.equal(calls,0);frames.shift()();assert.equal(calls,1);
 vm.runInContext('afterZyroPaint(work,valid)',ctx);frames.shift()();valid=false;frames.shift()();assert.equal(calls,1);
});

test('SOS grid requires four contiguous distinct existing cards, and ignores other cards',()=>{
 const start=js.indexOf('function findZyroSosTileGroup('),end=js.indexOf('(function installZyroSosTileGrid()',start);
 assert.ok(start>=0&&end>start);
 const find=new Function(js.slice(start,end)+';return findZyroSosTileGroup;')();
 const root={children:[]};
 const names=['SOS e destinatari','SOS rapido','SOS Shake','SOS Back Tap'];
 const card=name=>({textContent:name,parentElement:root,querySelector:()=>null,querySelectorAll:()=>[]});
 const cards=names.map(card),other=card('Meteo');
 root.children=[...cards,other];
 const labels=cards.map((node,i)=>({name:names[i],node}));
 assert.equal(find(root,labels).parent,root);
 assert.deepEqual(find(root,labels).items.map(x=>x.card),cards);
 root.children=[cards[0],other,...cards.slice(1)];
 assert.equal(find(root,labels),null);
 assert.equal(find(root,labels.slice(0,3)),null);
});
test('press feedback does not synthesize actions or block physical touch',()=>{
 const start=js.indexOf('(function installZyroPressFeedback()');
 assert.ok(start>=0);const code=js.slice(start);
 assert.match(code,/pointerdown/);assert.match(code,/pointercancel/);assert.match(code,/passive:true/);
 assert.doesNotMatch(code,/\.click\(|preventDefault\(|dispatchEvent\(/);
});
