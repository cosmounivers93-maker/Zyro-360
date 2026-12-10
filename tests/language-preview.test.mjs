import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../public/zyro-language-preview.js',import.meta.url),'utf8');

function harness(initial,device='en-US',pilot=false){
  const store=new Map(initial?[[pilot?'zyro.ui.language.creator.v1':'zyro.ui.language.v1',initial]]:[]);
  const selects=[];
  const node=(data)=>({data,isConnected:true,nodeType:3});
  const element=(tag='div',texts=[])=>({
    tag,dataset:{},style:{},children:[],textNodes:texts.map(node),attrs:new Map(),events:{},isConnected:true,
    append(...items){this.children.push(...items);},prepend(item){this.children.unshift(item);},
    addEventListener(name,fn){this.events[name]=fn;},querySelectorAll(){return this.children.filter(n=>n.attrs?.size);},
    getAttribute(name){return this.attrs.get(name)??null;},setAttribute(name,value){this.attrs.set(name,value);},
    set textContent(value){this.textNodes=[node(value)];},get textContent(){return this.textNodes.map(n=>n.data).join('');},
    set innerHTML(value){this.textNodes=value.includes('Scegli la lingua')?[node('Lingua'),node('Scegli la lingua dell’app')]:[];},
    get childNodes(){return this.textNodes;},
  });
  const menu=element(),host=element(),auth=element(),heading=element(),drawer=element(),submit=element('button',['Entra nella tua cerchia ']);
  drawer.dataset.section='language';
  const map=element('button',['Attiva','posizione']);map.setAttribute('title','Centra la mappa sul mio GPS');
  const circles=element('h1',['Le tue cerchie ']);
  const privateMessage=element('div',['Le tue cerchie']);
  const chat=element('input');chat.setAttribute('placeholder','Cerca una persona o un gruppo');
  const tabs=element();
  const pick=element('button',['Attiva Pick Pocket']),connection=element('span',['Collegato']),placeHeading=element('h2',['I miei luoghi']),placeName=element('strong',['I miei luoghi']),checkin=element('strong',['Check-in in corso']);
  const places=element();let observerCallback;
  const ids={zyroSettingsMenu:menu,zyroSettingsPanels:host,settingsDrawerHeading:heading,profileSettingsDrawer:drawer,authSubmit:submit,pickArm:pick,connectionText:connection,checkinStatus:checkin,zyroPlacesPage:places};
  function allText(el){return [...el.textNodes,...el.children.flatMap(allText)];}
  const doc={
    readyState:'complete',documentElement:{lang:'it'},currentScript:pilot?{dataset:{creatorPilot:'1'}}:null,
    getElementById:id=>ids[id]??null,
    querySelector:s=>s==='#authScreen .auth-card'?auth:s==='.auth-tabs'?tabs:null,
    querySelectorAll:s=>s==='[data-zyro-language-select]'?selects:s==='#homeView .zyro-command-btn'?[map]:s==='#circlesView .page-heading'||s==='#circlesView h2'?[circles]:s==='#chatsView .chat-search'?[chat]:s==='#zyroSettingsMenu'?[menu]:s==='#pickArm'?[pick]:s==='#connectionText'?[connection]:s==='#checkinStatus'?[checkin]:s==='#zyroPlacesPage .zp-heading h2'?[placeHeading]:[],
    createElement(tag){const e=element(tag);if(tag==='select')selects.push(e);return e;},
    createTreeWalker(root){const a=allText(root);let i=0;return {nextNode(){this.currentNode=a[i++];return Boolean(this.currentNode);}};}
  };
  const ctx={window:{},current:null,document:doc,navigator:{language:device},localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},NodeFilter:{SHOW_TEXT:4},Node:{TEXT_NODE:3},queueMicrotask:fn=>fn(),MutationObserver:class {constructor(fn){observerCallback=fn;}observe(){}}};
  vm.runInNewContext(source,ctx);
  const change=(value)=>{selects[0].value=value;selects[0].events.change();};
  return {doc,store,selects,change,map,circles,chat,privateMessage,submit,tabs,heading,pick,connection,placeHeading,placeName,checkin,menu,login(me){ctx.current=me?{me}:null;ctx.window.ZyroLanguagePreview.syncNotificationLanguage(me?.id);},logout(){ctx.current=null;ctx.window.ZyroLanguagePreview.resetPilot();},mutate:()=>observerCallback(),translate:value=>ctx.window.ZyroLanguagePreview.translateMessage(value)};
}
test('four locales switch immediately, persist and restore without altering private messages',()=>{
 const h=harness(null,'it-IT');
 assert.equal(h.doc.documentElement.lang,'it');
 assert.equal(h.selects.length,2);
 assert.deepEqual(h.selects[0].children.map(x=>x.value),['it','en','es','fr']);
 for(const [code,first,second,circle,search] of [
  ['en','Enable','location','Your circles','Search for a person or group'],
  ['es','Activar','ubicación','Tus círculos','Busca una persona o un grupo'],
  ['fr','Activer','position','Vos cercles','Rechercher une personne ou un groupe'],
  ['it','Attiva','posizione','Le tue cerchie','Cerca una persona o un gruppo']
 ]){
  h.change(code);
  assert.equal(h.doc.documentElement.lang,code);
  assert.deepEqual(h.map.textNodes.map(n=>n.data),[first,second]);
  assert.equal(h.circles.textContent,circle+' ');
  assert.equal(h.chat.getAttribute('placeholder'),search);
  assert.equal(h.privateMessage.textContent,'Le tue cerchie');
  assert.equal(h.store.get('zyro.ui.language.v1'),code);
  assert.ok(h.selects.every(s=>s.value===code));
 }
 h.change('xx');assert.equal(h.doc.documentElement.lang,'it');
});
test('stored choice overrides device locale, and login/register labels refresh',()=>{
 const h=harness('fr','es-ES');
 assert.equal(h.doc.documentElement.lang,'fr');
 assert.equal(h.heading.textContent,'Langue');
 assert.equal(h.submit.textContent,'Rejoignez votre cercle ');
 h.submit.textContent='Crea il mio account ';
 h.tabs.events.click();
 assert.equal(h.submit.textContent,'Créer mon compte ');
 assert.equal(harness(null,'de-DE').doc.documentElement.lang,'en');
});

test('live app-owned status labels localize after updates without touching saved place names',()=>{
 const h=harness('en','it-IT');
 assert.equal(h.pick.textContent,'Enable Pick Pocket');
 assert.equal(h.connection.textContent,'Connected');
 assert.equal(h.placeHeading.textContent,'My places');
 assert.equal(h.placeName.textContent,'I miei luoghi');
 h.pick.textContent='Disattiva Pick Pocket';h.connection.textContent='Non collegato';h.checkin.textContent='Check-in scaduto · SOS non attivato';
 h.mutate();
 assert.equal(h.pick.textContent,'Disable Pick Pocket');
 assert.equal(h.connection.textContent,'Disconnected');
 assert.equal(h.checkin.textContent,'Check-in expired · SOS not activated');
 h.change('es');
 assert.equal(h.pick.textContent,'Desactivar Pick Pocket');
 assert.equal(h.placeHeading.textContent,'Mis lugares');
 h.change('it');
 assert.equal(h.pick.textContent,'Disattiva Pick Pocket');
 assert.equal(h.checkin.textContent,'Check-in scaduto · SOS non attivato');
 assert.equal(h.placeName.textContent,'I miei luoghi');
});

test('known feedback is translated while unknown text and SOS delivery caveats remain intact',()=>{
 const h=harness('en','it-IT');
 assert.equal(h.translate('Connessione Internet assente. Riprova quando sei online.'),'No internet connection. Try again when online.');
 assert.equal(h.translate('SOS attivato. 2 invii accettati dal provider; ricezione non garantita.'),'SOS activated. 2 sends accepted by the provider; receipt not guaranteed.');
 assert.equal(h.translate('Nome personale'),'Nome personale');
 h.change('es');assert.equal(h.translate('Chiamata non disponibile.'),'Llamada no disponible.');
 h.change('fr');assert.equal(h.translate('Consenso alle notifiche non concesso.'),'Autorisation de notification non accordée.');
 h.change('it');assert.equal(h.translate('Chiamata non disponibile.'),'Chiamata non disponibile.');
});

test('creator pilot keeps non-owner and logged-out screens Italian, restores owner choice, and resets on logout',()=>{
 const h=harness('fr','en-US',true);
 assert.equal(h.doc.documentElement.lang,'it');
 assert.equal(h.selects.length,1);
 assert.equal(h.menu.children[0].hidden,true);
 h.login({id:'member',isOwner:false});
 h.change('es');
 assert.equal(h.doc.documentElement.lang,'it');
 assert.equal(h.menu.children[0].hidden,true);
 h.login({id:'creator',isOwner:true});
 assert.equal(h.menu.children[0].hidden,false);
 assert.equal(h.doc.documentElement.lang,'fr');
 h.change('en');
 assert.equal(h.circles.textContent,'Your circles ');
 h.logout();
 assert.equal(h.doc.documentElement.lang,'it');
 assert.equal(h.circles.textContent,'Le tue cerchie ');
 assert.equal(h.menu.children[0].hidden,true);
 h.login({id:'member',isOwner:false});
 assert.equal(h.doc.documentElement.lang,'it');
 h.login({id:'creator',isOwner:true});
 assert.equal(h.doc.documentElement.lang,'en');
});
