import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const helper=source.slice(source.indexOf('function setZyroTextIfChanged('),source.indexOf('function updateMarkupIfChanged('));
const profile=source.slice(source.indexOf('function renderSettings(){'),source.indexOf('function renderPushTestContacts(){'));
assert.ok(helper&&profile);
function element(){
 const classes=new Set();let value='',children=[];
 return {writes:0,dataset:{},style:{},classList:{contains:x=>classes.has(x),toggle:(x,v)=>v?classes.add(x):classes.delete(x)},
 get textContent(){return value},set textContent(v){this.writes++;value=String(v);children=[]},
 get firstElementChild(){return children[0]},get childElementCount(){return children.length},
 append(x){children.push(x)},insertAdjacentHTML(pos,markup){children.unshift({markup})},
 set className(v){v.split(' ').forEach(x=>classes.add(x))},setAttribute(){},closest(){return null}};
}
test('unchanged text avoids replacement, changed values remain immediate',()=>{
 const set=new Function(helper+'return setZyroTextIfChanged;')(),el=element();
 set(el,0);set(el,0);assert.equal(el.writes,1);assert.equal(el.textContent,'0');
 set(el,'LIVE');assert.equal(el.writes,2);assert.equal(el.textContent,'LIVE');
 set(el,null);set(null,0);assert.equal(el.textContent,'');
});
test('profile identity retains unchanged icons and immediately reflects role changes',()=>{
 const nodes={},$=id=>nodes[id]??(nodes[id]=element());
 const current={me:{id:'a',name:'Test',email:'test@example.invalid',isOwner:true,isAdmin:true,creatorPremium:true},pushEnabled:true,persistentStorage:true};
 const render=new Function('$','document','current','zyroAdminIcon1120','setAvatar','renderPushTestContacts','renderGoogleProfile2096',helper+'\n'+profile+'\nreturn renderSettings;')($,{createElement:()=>element()},current,key=>'<svg>'+key+'</svg>',()=>{},()=>{},()=>{});
 render();
 const name=$('profileName'),access=$('profileAccessLabel'),icon=name.firstElementChild,badge=access.firstElementChild,before=name.writes;
 assert.ok(icon.classList.contains('zyro-name-role-owner'));
 render();assert.equal(name.writes,before);assert.equal(name.firstElementChild,icon);assert.equal(access.firstElementChild,badge);
 current.me.isOwner=false;current.me.creatorPremium=false;render();
 assert.ok(name.firstElementChild.classList.contains('zyro-name-role-delegate'));assert.equal(access.dataset.role,'delegate');
 current.me.isAdmin=false;render();assert.equal(name.childElementCount,0);assert.equal(access.childElementCount,0);assert.equal(access.textContent,'Account personale');
 current.me.name='Nuovo';render();assert.equal(name.textContent,'Nuovo');
});
