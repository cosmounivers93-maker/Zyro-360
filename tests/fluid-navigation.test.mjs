import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const start=source.indexOf('let sectionAnimation=null;');
const end=source.indexOf('function showView(view){',start);
assert.ok(start>=0&&end>start);
const setup=new Function('document','matchMedia',source.slice(start,end)+'\nreturn {animateZyroScreen,cancelZyroScreenMotion,get:()=>sectionAnimation};');
function fixture(){
 const flags={hidden:false,reduced:false};
 const motion=setup({get hidden(){return flags.hidden;}},()=>({matches:flags.reduced}));
 const make=()=>({calls:[],querySelector(){return this;},animate(frames,opts){
   const anim={cancelled:0,cancel(){this.cancelled++;}};
   this.calls.push({frames,opts,anim});return anim;
 }});
 return {flags,motion,x:make(),y:make()};
}
test('directional navigation is lightweight and brief',()=>{
 const {motion,x}=fixture();motion.animateZyroScreen(x,1);
 assert.equal(x.calls[0].frames[0].transform,'translate3d(3px,2px,0)');
 assert.equal(x.calls[0].opts.duration,100);
});
test('rapid navigation cancels prior transition and ignores late completion',()=>{
 const {motion,x,y}=fixture();motion.animateZyroScreen(x,1);motion.animateZyroScreen(y);
 assert.equal(x.calls[0].anim.cancelled,1);
 assert.equal(y.calls[0].frames[0].transform,'translate3d(0px,2px,0)');
 x.calls[0].anim.onfinish();assert.equal(motion.get().node,y);
 motion.cancelZyroScreenMotion(x);assert.equal(motion.get().node,y);
 y.calls[0].anim.onfinish();assert.equal(motion.get(),null);
});
test('reduced motion, hidden app and unsupported animation are safe',()=>{
 const {motion,x,flags}=fixture();flags.reduced=true;motion.animateZyroScreen(x);
 flags.reduced=false;flags.hidden=true;motion.animateZyroScreen(x);
 assert.equal(x.calls.length,0);flags.hidden=false;
 assert.doesNotThrow(()=>motion.animateZyroScreen({querySelector(){return this;},animate(){throw Error('unsupported');}}));
 assert.equal(motion.get(),null);
});
test('live Home stays immediate and explicit chat re-tap preserves cache repair',()=>{
 const navigation=source.slice(end,source.indexOf('// Native Android V21',end));
 assert.ok(navigation.includes("if(view!=='home'&&!chatRoom)animateZyroScreen"));
 assert.ok(navigation.includes("if(!changed&&roomList)roomList._zyroSig=''"));
 assert.ok(navigation.includes('void refresh().catch'));
 assert.ok(navigation.includes('if(warmHome)renderMap();'));
});
