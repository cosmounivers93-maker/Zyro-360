import fs from 'node:fs';
const f=fs.readFileSync('public/app.js','utf8');
const src=f.slice(f.indexOf('function showZyroTour2079(){'),f.indexOf('async function zyroWelcomeBeforeStart(){'));
const test=async(source)=>{
  const apiCalls=[],postCalls=[];let ready=true,accepted=false,rejectAccept=false,documentFailure=false;let dialogs=[],documentRequests=[];
  function element(){return {hidden:false,disabled:false,checked:false,textContent:'',innerHTML:'',style:{},setAttribute(){},addEventListener(){},focus(){},after(){},toggleAttribute(){},children:[],append(...children){this.children.push(...children);},replaceChildren(...children){this.children=children;this.textContent='';},nodes:new Map(),querySelector(sel){if(!this.nodes.has(sel))this.nodes.set(sel,element());return this.nodes.get(sel);},showModal(){this.open=true;},close(){this.open=false;},remove(){this.isConnected=false;this.open=false;}};}
  const document={createElement(type){return element();},body:{append(d){d.isConnected=true;dialogs.push(d);}}};
  const current={me:{id:'account1',firstRegistrationTourPending:true},alerts:[]};
  const api=async(path)=>{apiCalls.push(path);return {authenticated:true,ready,version:'test-version',accepted,operator:{name:'Gestore',address:'Recapito',email:'assistenza@example.test'}};};
  const post=async(path,body)=>{postCalls.push({path,body});if(rejectAccept)throw Error('offline');return {ok:true,version:'test-version'};};
  const fetch=async(url)=>{documentRequests.push(url);return {ok:!documentFailure,text:async()=>url};};
  class DOMParser{
   parseFromString(url){
    const fields=['name','address','email'].map(key=>({dataset:{legal:key},textContent:''}));
    const section={querySelectorAll:()=>[{tagName:'H2',textContent:'Regole '+url},{tagName:'P',get textContent(){return 'Testo integrale '+url+' '+fields.map(f=>f.textContent).join(' ');}}]};
    const body={querySelectorAll:sel=>sel==='[data-legal]'?fields:[section]};
    return {querySelector:sel=>sel==='#documentBody'?body:null};
   }
  }
  const settle=()=>new Promise(setImmediate);
  const app=new Function("document","current","api","post","fetch","DOMParser",`let zyroTourDialog2079=null,zyroTourAccount2079='',zyroTourFinishing2079=false;const zyroTour2079=[['welcome','Ora fai parte di ZYRO 360','test','test'],['ready','Tutto pronto','test','test']];const zyroTourArt2079={welcome:'',ready:''};function closeZyroTour2079(){const d=zyroTourDialog2079;zyroTourDialog2079=null;zyroTourAccount2079='';if(d){if(d.open)d.close();d.remove();}}${source}\nreturn {show:showZyroTour2079,close:closeZyroTour2079};`)(document,current,api,post,fetch,DOMParser);
  const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
  // Stub DOM tracks the actual section appended after the copy.
  let legal;
  const make=document.createElement;document.createElement=(type)=>{const e=make(type);if(type==='section')legal=e;return e;};
  app.show();await settle();
  let d=dialogs.at(-1),q=s=>d.querySelector(s),box=()=>legal.querySelector('[data-accept-terms]');
  assert(q('h1').textContent==='Termini e Privacy','terms first');
  const docs=legal.querySelector('[data-legal-documents]').children;
  assert(docs.length===2,'both documents inline');
  assert(docs[0].children[0].textContent==='Termini e condizioni'&&docs[1].children[0].textContent==='Informativa Privacy','correct titles');
  assert(docs.every(a=>a.children.some(p=>p.textContent.includes('Testo integrale')&&p.textContent.includes('Gestore Recapito assistenza@example.test'))),'complete text and operator fields');
  assert(documentRequests.join(',')==='/terms.html,/privacy.html','both official documents fetched');
  assert(!legal.innerHTML.includes('<a '),'no link navigation');
  assert(q('[data-next]').disabled,'cannot continue without acceptance');
  await q('[data-next]').onclick();assert(postCalls.length===0,'no unchecked acceptance');
  box().checked=true;box().onchange();assert(!q('[data-next]').disabled,'checkbox enables continue');
  rejectAccept=true;await q('[data-next]').onclick();assert(q('h1').textContent==='Termini e Privacy','failed accept does not advance');
  rejectAccept=false;await q('[data-next]').onclick();assert(q('h1').textContent==='Ora fai parte di ZYRO 360','welcome after server acceptance');
  assert(postCalls.at(-1).body.version==='test-version'&&postCalls.at(-1).body.accepted===true,'versioned acceptance');
  await q('[data-next]').onclick();await q('[data-next]').onclick();assert(current.me.firstRegistrationTourPending===false,'tour complete');
  let count=dialogs.length;app.show();assert(dialogs.length===count,'existing user no tour');
  current.me.firstRegistrationTourPending=true;accepted=true;app.show();await settle();
  assert(dialogs.at(-1).querySelector('h1').textContent==='Ora fai parte di ZYRO 360','already accepted resumes tour');
  app.close();accepted=false;ready=false;app.show();await settle();
  assert(dialogs.at(-1).querySelector('[data-next]').disabled,'unavailable legal docs cannot be accepted');
  assert(!legal.querySelector('[data-legal-retry]').hidden,'retry offered');
  app.close();ready=true;documentFailure=true;app.show();await settle();
  assert(dialogs.at(-1).querySelector('[data-next]').disabled,'missing document prevents acceptance');
  assert(!legal.querySelector('[data-legal-retry]').hidden,'document fetch retry offered');
  return 'all inline registration flow tests passed';
};
console.log(await test(src));
