import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../public/zyro-energy-share.js',import.meta.url),'utf8');
const code=source.slice(source.indexOf('let layoutFrame=0,modeMenu=null'),source.indexOf('function scheduleModeOrder()'));
function fixture(){
 class Node{
  constructor(text='',id=''){this.text=text;this.id=id;this.children=[];this.parentElement=null;this.hidden=false;this.attrs=new Map();this.dataset={};this.nodeType=1;this.classList={contains:()=>false,remove:()=>{}};const styles=new Map();this.style={getPropertyValue:k=>styles.get(k)?.[0]||'',getPropertyPriority:k=>styles.get(k)?.[1]||'',setProperty:(k,v,p)=>styles.set(k,[v,p])};}
  get textContent(){return [this.text,...this.children.map(n=>n.textContent)].join(' ');}
  get isConnected(){return !!this.parentElement;}
  get nextElementSibling(){return this.parentElement?.children[this.parentElement.children.indexOf(this)+1]||null;}
  get previousElementSibling(){return this.parentElement?.children[this.parentElement.children.indexOf(this)-1]||null;}
  contains(n){return n===this||this.children.some(x=>x.contains(n));}
  querySelector(){return null;}
  getClientRects(){return this.hidden||this.parentElement?.hidden?[]:[{}];}
  hasAttribute(k){return this.attrs.has(k);}
  removeAttribute(k){this.attrs.delete(k);}
  insertBefore(n,ref){if(n===ref)return;if(n.parentElement)n.parentElement.children.splice(n.parentElement.children.indexOf(n),1);let i=ref?this.children.indexOf(ref):this.children.length;this.children.splice(i,0,n);n.parentElement=this;}
  append(n){this.insertBefore(n,null);}
  after(n){this.parentElement.insertBefore(n,this.nextElementSibling);}
 }
 const modes=new Node(),menu=new Node(),weather=new Node('Meteo – Che tempo fa?','zyroWeather'),card=new Node('Ricarica Wireless','zyroEnergyCard');
 modes.append(menu);modes.append(weather);modes.append(card);
 const names=['SOS e destinatari','SOS rapido','SOS Shake','SOS Back Tap','Pick Pocket','Accompagnami','Check-in','Batteria degli amici','I miei luoghi'];
 for(const name of names){const row=new Node(),copy=new Node();copy.append(new Node(name));copy.append(new Node('Configura'));row.append(copy);menu.append(row);}
 let scans=0;
 const doc={getElementById:id=>id===weather.id?weather:null,createTreeWalker(root){scans++;const list=[];function visit(n){if(n.text)list.push({nodeValue:n.text,parentElement:n});n.children.forEach(visit);}visit(root);return {nextNode:()=>list.shift()||null};}};
 const reorder=new Function('modes','weather','card','document','NodeFilter','getComputedStyle',code+'\nreturn reorderModes;')(modes,weather,card,doc,{SHOW_TEXT:4},()=>({visibility:'visible'}));
 return {modes,menu,weather,card,reorder,names,scans:()=>scans};
}
test('Energy Share script parses',()=>assert.doesNotThrow(()=>new Function(source)));
test('visible installed menu: weather first, places immediately after journey, wireless before last friends card',()=>{
 const f=fixture();f.reorder();
 const titles=()=>f.menu.children.map(n=>n===f.weather?'Meteo':n===f.card?'Ricarica Wireless':n.children[0].children[0].text);
 const expected=['Meteo',...f.names.slice(0,6),'I miei luoghi','Check-in','Ricarica Wireless','Batteria degli amici'];
 assert.deepEqual(titles(),expected);
 f.reorder();assert.deepEqual(titles(),expected);
 assert.equal(f.card.hidden,false);
 assert.equal(f.weather.style.getPropertyValue('order'),'0');
});
test('weather detail is not moved while open',()=>{const f=fixture();f.modes.attrs.set('data-zw-detail','');f.reorder();assert.equal(f.weather.parentElement,f.modes);});

test('direct SOS decorator hook uses the existing card markers and preserves mode order',()=>{
 const f=fixture();
 const accents=['blue','violet','mint','green','amber'];
 f.menu.children.forEach((n,i)=>{if(i<4)n.dataset.zyroSosKind=String(i);else n.dataset.zyroModeNeon=accents[i-4];});
 f.reorder(f.menu);
 assert.equal(f.menu.children[0],f.weather);
 assert.equal(f.menu.children.at(-1).dataset.zyroModeNeon,'green');
 assert.equal(f.menu.children.at(-2),f.card);
 assert.equal(f.menu.children.find(n=>n.dataset.zyroModeNeon==='violet').nextElementSibling.dataset.zyroModeNeon,'amber');
 assert.equal(f.modes.dataset.zyroEnergyMenu,'ready');
});

test('unchanged menu skips repeated layout scans',()=>{const f=fixture();f.reorder();const n=f.scans();f.reorder();f.reorder(f.menu);assert.equal(f.scans(),n);});
