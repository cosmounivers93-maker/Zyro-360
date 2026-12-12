import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const source=fs.readFileSync(new URL('../public/zyro-chat-media.js',import.meta.url),'utf8');
test('live camera captures directly from video into a bounded HD JPEG',()=>{
 const start=source.indexOf('function cameraFrameData('),end=source.indexOf('async function openLiveCamera',start);
 const canvas={getContext:()=>({drawImage(){}}),toDataURL:()=> 'data:image/jpeg;base64,AAAA'};
 const c={document:{createElement:()=>canvas}};vm.createContext(c);vm.runInContext(source.slice(start,end),c);
 assert.equal(c.cameraFrameData({videoWidth:4000,videoHeight:3000}),'data:image/jpeg;base64,AAAA');
 assert.equal(canvas.width,1920);assert.equal(canvas.height,1440);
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
 const canvas={getContext:()=>({drawImage(){}}),toDataURL:()=> 'data:image/jpeg;base64,AAAA'};
 const c={document:{hidden:false,createElement:()=>canvas},navigator:{mediaDevices:{getUserMedia:async opts=>{assert.equal(opts.audio,false);return stream;}}},chatRoom:{type:'direct',id:'peer'},current:{me:{id:'me'}},busy:false,preparing:false,liveCamera:null,dialog:null,draft:null,icons:{camera:''},el:tag=>tag==='video'?fakeVideo:{setAttribute(){},append(){},textContent:''},button:(label,fn)=>{const b={classList:{add(){}},disabled:false,click:fn};if(label==='Scatta foto')capture=b;return b;},photoScreen:()=>{c.dialog={};return {append(){}};},preview:()=>{previewed++;},photoPreview:()=>{previewed++;},toast:()=>{},closeDialog:()=>{c.stopLiveCamera();c.dialog=null;}};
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
