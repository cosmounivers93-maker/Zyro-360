import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');

test('client script parses',()=>new vm.Script(source));
test('recipient comparison matches the previous serialization for valid UI snapshots',()=>{
 const start=source.indexOf('function sameZyroRecipientSnapshot(');
 const end=source.indexOf('function renderSOSRecipients(',start);
 assert.ok(start>=0&&end>start);
 const compare=vm.runInNewContext(source.slice(start,end)+';sameZyroRecipientSnapshot');
 const photo='data:image/jpeg;base64,'+'A'.repeat(100000);
 const snapshot=[[['a','Alice',photo],['b','Bob','']],['a'],true,true];
 const cases=[structuredClone(snapshot),[[],[],true,true],
  [[['a','Alice',photo],['b','Bob','']],['b'],true,true],
  [[['a','Alice',photo],['b','Bob','']],['a'],false,true],
  [[['a','Alice',photo],['b','Bob','']],['a'],true,false],
  [[['a','Alice',photo+'B'],['b','Bob','']],['a'],true,true],
  [[['a','New name',photo],['b','Bob','']],['a'],true,true],
  [[['b','Bob',''],['a','Alice',photo]],['a'],true,true],
  [[['a','Alice',photo]],['a'],true,true]];
 assert.equal(compare(undefined,snapshot),false);
 for(const candidate of cases)assert.equal(compare(snapshot,candidate),JSON.stringify(snapshot)===JSON.stringify(candidate));
});
test('connection state changes immediately but identical text is not rewritten',()=>{
 const start=source.indexOf('function setZyroTextIfChanged(');
 const end=source.indexOf('function updateMarkupIfChanged(',start);
 const connStart=source.indexOf('function connection(up)');
 const connEnd=source.indexOf('\n',connStart);
 assert.ok(start>=0&&end>start&&connStart>=0&&connEnd>connStart);
 let value='',writes=0,connected=false;
 const label={get textContent(){return value},set textContent(v){value=v;writes++}};
 const dot={classList:{toggle(name,on){assert.equal(name,'connected');connected=on}}};
 const ctx=vm.createContext({$:id=>id==='connectionText'?label:dot});
 vm.runInContext(source.slice(start,end)+source.slice(connStart,connEnd),ctx);
 const call=up=>vm.runInContext('connection('+up+')',ctx);
 call(true);call(true);assert.equal(value,'Collegato');assert.equal(writes,1);assert.equal(connected,true);
 call(false);call(false);assert.equal(value,'Non collegato');assert.equal(writes,2);assert.equal(connected,false);
});
