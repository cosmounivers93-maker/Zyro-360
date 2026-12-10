import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const init=source.slice(source.indexOf('async function init(){'),source.indexOf('// Startup is invoked after onboarding declarations below.'));
const start=init.indexOf("  try{const data=await api('/api/state');setState(data);closeProfileSettings();showView('home');connectSocket();}");
const end=init.indexOf('  refreshTimer=setInterval',start);
assert.ok(start>=0&&end>start);
const block=init.slice(start,end);
const run=new Function('api','setState','closeProfileSettings','showView','connectSocket','toast','zyroWelcomeBeforeStart','announceZyroStartupReady','return (async()=>{'+block+'})()');
for(const [name,status,expected] of [
 ['authenticated Home does not await map readiness',0,['session','state','close','home','socket','welcome','ready']],
 ['expired session reveals sign-in',401,['session','welcome','ready']],
 ['network failure retains feedback and reveals UI',503,['session','toast','welcome','ready']]
])test(name,async()=>{
 const events=[];
 await run(async()=>{events.push('session');if(status)throw Object.assign(Error('test'),{status});return {me:{id:'test'}};},
 ()=>events.push('state'),()=>events.push('close'),()=>events.push('home'),()=>events.push('socket'),()=>events.push('toast'),
 async()=>events.push('welcome'),()=>events.push('ready'));
 assert.deepEqual(events,expected);
});
