import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const source=fs.readFileSync(new URL('../public/zyro-chat-media.js',import.meta.url),'utf8');
test('live camera captures directly from video into a bounded HD JPEG',()=>{
 const start=source.indexOf('function cameraCrop45('),end=source.indexOf('async function openLiveCamera',start);
 const canvas={getContext:()=>({drawImage(){},translate(){},scale(){}}),toDataURL:()=> 'data:image/jpeg;base64,AAAA'};
 const c={document:{createElement:()=>canvas}};vm.createContext(c);vm.runInContext(source.slice(start,end),c);
 assert.equal(c.cameraFrameData({videoWidth:4000,videoHeight:3000}),'data:image/jpeg;base64,AAAA');
 assert.equal(canvas.width,1536);assert.equal(canvas.height,1920);
 assert.throws(()=>c.cameraFrameData({videoWidth:0,videoHeight:0}));
});
test('capture retains both send choices and does not request microphone',()=>{
 assert.match(source,/getUserMedia\(\{audio:false,video:/);
 assert.match(source,/draft=\{kind:'photo',data,once:false\};stopLiveCamera\(\);preview\(\);photoPreview\(card\)/);
 assert.match(source,/\['Visualizza una volta',true\]/);
 assert.match(source,/session\.stream\?\.getTracks\(\)\.forEach/);
});
test('explicit capture opens a draft without external file chooser and releases camera',async()=>{
 const start=source.indexOf('function stopLiveCamera('),end=source.indexOf('function stickers()',start);
 const fakeVideo={videoWidth:1920,videoHeight:1080,play:async()=>{},setAttribute(){},addEventListener(){}};
 let stopped=0,previewed=0,capture=null;
 const track={stop(){stopped++;},addEventListener(){}};
 const stream={getTracks:()=>[track],getVideoTracks:()=>[track]};
 const canvas={getContext:()=>({drawImage(){},translate(){},scale(){}}),toDataURL:()=> 'data:image/jpeg;base64,AAAA'};
 const c={document:{hidden:false,createElement:()=>canvas},navigator:{mediaDevices:{getUserMedia:async opts=>{assert.equal(opts.audio,false);return stream;}}},chatRoom:{type:'direct',id:'peer'},current:{me:{id:'me'}},busy:false,preparing:false,liveCamera:null,lastCameraFacing:'environment',dialog:null,draft:null,icons:{camera:''},el:tag=>tag==='video'?fakeVideo:{setAttribute(){},append(){},textContent:''},button:(label,fn)=>{const b={classList:{add(){}},disabled:false,click:fn};if(label==='Scatta foto')capture=b;return b;},photoScreen:()=>{c.dialog={};return {append(){}};},preview:()=>{previewed++;},photoPreview:()=>{previewed++;},toast:()=>{},closeDialog:()=>{c.stopLiveCamera();c.dialog=null;}};
 vm.createContext(c);vm.runInContext(source.slice(start,end),c);
 await c.openLiveCamera();assert.equal(capture.disabled,false);capture.click();assert.equal(c.draft.kind,'photo');assert.equal(c.draft.once,false);assert.equal(previewed,2);assert.equal(stopped,1);
});

test('full screen uses bounded media row and fixed controls, retaining close and retake',()=>{
 assert.match(source,/grid-template-rows:auto minmax\(0,1fr\) auto!important/);
 assert.match(source,/object-fit:contain!important/);
 assert.match(source,/photoScreen\('Anteprima',existing\)/);
 assert.match(source,/button\('Rifai'/);
 assert.match(source,/button\('Chiudi',closeDialog/);
});

test('camera switch stops previous stream, requests front then rear and keeps capture working',async()=>{
 const start=source.indexOf('function stopLiveCamera('),end=source.indexOf('function stickers()',start);
 const requested=[],stopped=[],buttons=new Map();
 const makeVideo=()=>({videoWidth:1080,videoHeight:1920,play:async()=>{},setAttribute(){},addEventListener(){}});
 const canvas={getContext:()=>({drawImage(){},translate(){},scale(){}}),toDataURL:()=> 'data:image/jpeg;base64,AAAA'};
 const c={document:{hidden:false,createElement:()=>canvas},navigator:{mediaDevices:{getUserMedia:async opts=>{
  assert.equal(opts.audio,false);const face=opts.video.facingMode.exact||opts.video.facingMode.ideal;requested.push(face);
  const t={stop(){stopped.push(face);},getSettings:()=>({facingMode:face}),addEventListener(){}};
  return {getTracks:()=>[t],getVideoTracks:()=>[t]};
 }}},chatRoom:{type:'direct',id:'peer'},current:{me:{id:'me'}},busy:false,preparing:false,liveCamera:null,lastCameraFacing:'environment',dialog:null,draft:null,icons:{camera:''},el:tag=>tag==='video'?makeVideo():{setAttribute(){},append(){},textContent:''},button:(label,fn)=>{const b={classList:{add(){}},disabled:false,click:fn};buttons.set(label,b);return b;},photoScreen:()=>{c.dialog={};return {append(){}};},preview:()=>{},photoPreview:()=>{},toast:()=>{},closeDialog:()=>{c.stopLiveCamera();c.dialog=null;}};
 vm.createContext(c);vm.runInContext(source.slice(start,end),c);
 await c.openLiveCamera();buttons.get('Passa alla fotocamera frontale').click();await new Promise(r=>setImmediate(r));
 assert.deepEqual(requested,['environment','user']);assert.deepEqual(stopped,['environment']);assert.equal(c.lastCameraFacing,'user');assert.equal(buttons.get('Scatta foto').disabled,false);
 buttons.get('Passa alla fotocamera posteriore').click();await new Promise(r=>setImmediate(r));
 assert.deepEqual(requested,['environment','user','environment']);assert.deepEqual(stopped,['environment','user']);
 buttons.get('Scatta foto').click();assert.equal(c.draft.kind,'photo');assert.deepEqual(stopped,['environment','user','environment']);
});

test('4:5 camera crop and mirrored selfie match preview, without stretching',()=>{
 const start=source.indexOf('function cameraCrop45('),end=source.indexOf('async function openLiveCamera',start);
 const calls=[];const canvas={getContext:()=>({drawImage(...args){calls.push(args.slice(1));},translate(...args){calls.push(args);},scale(...args){calls.push(args);}}),toDataURL:()=> 'data:image/jpeg;base64,AAAA'};
 const c={document:{createElement:()=>canvas}};vm.createContext(c);vm.runInContext(source.slice(start,end),c);
 for(const [w,h] of [[1080,1920],[1920,1080],[1200,1600],[4000,3000]]){
  const r=c.cameraCrop45(w,h);assert.equal(r.outW*5,r.outH*4);assert.ok(r.w<=w&&r.h<=h);assert.ok(r.x>=0&&r.y>=0);
  assert.ok(Math.abs(r.w/r.h-0.8)<1e-8);
 }
 c.cameraFrameData({videoWidth:1080,videoHeight:1920},true);
 assert.deepEqual(calls[0],[1080,0]);assert.deepEqual(calls[1],[-1,1]);assert.deepEqual(calls[2],[0,285,1080,1350,0,0,1080,1350]);
 assert.match(source,/video\[data-zcm-facing="user"\]/);
});
