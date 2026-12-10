import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const healthy=source.match(/function gpsNativeHealthy2198\([\s\S]*?\n\}/)?.[0];
const ownership=source.match(/function gpsNativeOwnsDelivery2199\([\s\S]*?\n\}/)?.[0];
assert.ok(healthy && ownership);
const now=1000000;
const defaults={owner:'a',statusOwner:'a',readAt:now-5000,started:0,bridge:true,hidden:false,pending:false};
const defaultState={running:true,sharing:true,lastServerAcceptedAt:now-5000};
function owns(opts={},state={}){
  opts={...defaults,...opts};
  const context={current:{me:{id:opts.owner}},window:{ZyroNativeSafety:{...defaultState,...state}},
    document:{hidden:opts.hidden},ultraSharingPending:opts.pending,
    gpsNativeStatusOwner2199:opts.statusOwner,gpsNativeStatusReadAt2199:opts.readAt,
    gpsNativeStarted2198:opts.started,hasZyroNativeBridge:()=>opts.bridge,now};
  return vm.runInNewContext(healthy+'\n'+ownership+'\ngpsNativeOwnsDelivery2199(now)',context);
}
const cases=[
  ['healthy native delivery retains priority',{}, {},true],
  ['stalled acknowledgement releases foreground fallback',{}, {lastServerAcceptedAt:now-60000},false],
  ['no acknowledgement releases foreground fallback',{}, {lastServerAcceptedAt:0},false],
  ['startup grace avoids duplicate uploads',{started:now-10000},{lastServerAcceptedAt:0},true],
  ['background remains native-owned',{hidden:true},{lastServerAcceptedAt:0},true],
  ['different account cannot claim native priority',{statusOwner:'b'},{},false],
  ['browser without bridge keeps fallback',{bridge:false},{},false],
  ['toggle in progress prevents upload competition',{pending:true},{},true],
  ['stopped service releases fallback',{}, {running:false},false],
  ['stale status releases fallback',{readAt:now-40000},{},false],
  ['sharing off releases native priority',{}, {sharing:false},false],
];
for(const [name,opts,state,expected] of cases)test(name,()=>assert.equal(owns(opts,state),expected));
