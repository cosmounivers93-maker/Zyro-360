import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../public/zyro-language-preview.js',import.meta.url),'utf8');

function harness(initial,device='en-US'){
  const store=new Map(initial?[['zyro.ui.language.v1',initial]]:[]);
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
  const ids={zyroSettingsMenu:menu,zyroSettingsPanels:host,settingsDrawerHeading:heading,profileSettingsDrawer:drawer,authSubmit:submit};
  function allText(el){return [...el.textNodes,...el.children.flatMap(allText)];}
  const doc={
    readyState:'complete',documentElement:{lang:'it'},
    getElementById:id=>ids[id]??null,
    querySelector:s=>s==='#authScreen .auth-card'?auth:s==='.auth-tabs'?tabs:null,
    querySelectorAll:s=>s==='[data-zyro-language-select]'?selects:s==='#homeView .zyro-command-btn'?[map]:s==='#circlesView .page-heading'||s==='#circlesView h2'?[circles]:s==='#chatsView .chat-search'?[chat]:s==='#zyroSettingsMenu'?[menu]:[],
    createElement(tag){const e=element(tag);if(tag==='select')selects.push(e);return e;},
    createTreeWalker(root){const a=allText(root);let i=0;return {nextNode(){this.currentNode=a[i++];return Boolean(this.currentNode);}};}
  };
  const ctx={document:doc,navigator:{language:device},localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},NodeFilter:{SHOW_TEXT:4},Node:{TEXT_NODE:3},queueMicrotask:fn=>fn()};
  vm.runInNewContext(source,ctx);
  const change=(value)=>{selects[0].value=value;selects[0].events.change();};
  return {doc,store,selects,change,map,circles,chat,privateMessage,submit,tabs,heading};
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
