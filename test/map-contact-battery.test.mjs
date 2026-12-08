import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const body=app.slice(app.indexOf('function updateMapContactBattery('),app.indexOf('function stableMarker('));
class Element {
 constructor(){this.children=[];this.dataset={};this.style={setProperty:(k,v)=>{this.style[k]=v}};this.attrs={};}
 append(...nodes){for(const node of nodes){node.parent=this;this.children.push(node)}}
 querySelector(selector){for(const node of this.children){if('.'+node.className===selector)return node;const child=node.querySelector(selector);if(child)return child;}return null;}
 remove(){this.parent.children=this.parent.children.filter(x=>x!==this);}
 setAttribute(k,v){this.attrs[k]=v;}
}
test('map battery reuses authorized reading, handles zero, charge, expiry and revocation without replacing name',()=>{
 const now=1000000,document={createElement:()=>new Element()};
 const context={document,Date:{now:()=>now}};vm.createContext(context);vm.runInContext(body,context);
 const pin=new Element(),tag=new Element(),name=new Element();tag.className='zyro-atlas-contact-name';name.className='zyro-atlas-contact-label';name.textContent='Marco';tag.append(name);pin.append(tag);
 const update=battery=>context.updateMapContactBattery(pin,{battery});
 const row=()=>tag.querySelector('.zyro-map-battery-row');
 update({level:86,charging:false,updatedAt:now});assert.equal(row().querySelector('.zyro-map-battery-percent').textContent,'86%');assert.equal(row().style.color,'#83f5a6');
 const first=row();update({level:86,charging:false,updatedAt:now});assert.equal(row(),first);
 update({level:35,charging:true,updatedAt:now});assert.equal(row().style.color,'#ffd18a');assert.equal(row().querySelector('.zyro-map-battery-percent').textContent,'⚡ 35%');
 update({level:0,charging:false,updatedAt:now});assert.equal(row().style.color,'#ff8b95');assert.equal(row().querySelector('.zyro-map-battery-percent').textContent,'0%');
 update(null);assert.equal(row(),null);assert.equal(name.textContent,'Marco');
 update({level:75,updatedAt:now-900001});assert.equal(row(),null);
 update({level:'75',updatedAt:now});assert.equal(row(),null);
 update({level:75,updatedAt:now+1});assert.equal(row(),null);
});
