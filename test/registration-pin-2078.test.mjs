import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const section=source.slice(source.indexOf('let accountPinEnabled=false;'),source.indexOf('function pinDialog('));
const login=source.slice(source.indexOf('async function loginWithAccountPin('),source.indexOf('async function recoverAccountCredential('));
test('registration PIN fields are mandatory, masked, validated and cleared; login remains separate',async()=>{
 const nodes=new Map();
 class Node{
  constructor(tag){this.tagName=tag;this.children=[];this.value='';this.hidden=false;this.attrs={};}
  set id(v){this._id=v;nodes.set(v,this);}
  get id(){return this._id;}
  append(...children){this.children.push(...children);}
  before(node){this.beforeNode=node;}
  setAttribute(k,v){this.attrs[k]=v;}
  focus(){this.focused=true;}
 }
 const submit=new Node('button');submit.id='authSubmit';
 const posts=[];
 const ctx=vm.createContext({document:{createElement:t=>new Node(t)},$:id=>nodes.get(id),authMode:'login',api:async()=>({enabled:true}),post:async(path,payload)=>{posts.push({path,payload});return path==='/api/login'?{ok:false,pinRequired:true,pinSetup:false}:{ok:true};},pinDialog:async()=>null});
 vm.runInContext(section+login,ctx);
 vm.runInContext('createRegistrationPinFields();accountPinEnabled=true;syncRegistrationPin()',ctx);
 const panel=nodes.get('zyroRegistrationSecurity'),pin=nodes.get('zyroRegistrationPin'),confirm=nodes.get('zyroRegistrationPinConfirm');
 assert.equal(panel.hidden,true);assert.equal(pin.disabled,true);
 vm.runInContext("authMode='register';syncRegistrationPin()",ctx);
 assert.equal(panel.hidden,false);assert.equal(pin.required,true);assert.equal(confirm.required,true);assert.equal(pin.type,'password');assert.equal(pin.inputMode,'numeric');assert.equal(pin.pattern,'[0-9]{4}');
 assert.match(nodes.get('zyroCredentialNotice').children[1].textContent,/Non condividerli con nessuno/);
 pin.value='123';confirm.value='123';assert.throws(()=>vm.runInContext('readRegistrationPin()',ctx),/4 cifre/);
 pin.value='0427';confirm.value='1357';assert.throws(()=>vm.runInContext('readRegistrationPin()',ctx),/non coincidono/);
 confirm.value='0427';assert.equal(await vm.runInContext("loginWithAccountPin('register',{email:'synthetic@example.invalid',password:'synthetic-password'})",ctx),true);
 assert.equal(posts[0].path,'/api/register');assert.equal(posts[0].payload.pin,'0427');assert.equal(posts[0].payload.pinConfirm,'0427');
 vm.runInContext("authMode='login';syncRegistrationPin()",ctx);
 assert.equal(panel.hidden,true);assert.equal(pin.value,'');assert.equal(confirm.value,'');
 assert.equal(await vm.runInContext("loginWithAccountPin('login',{email:'synthetic@example.invalid',password:'synthetic-password'})",ctx),false);
 assert.equal(posts[1].path,'/api/login');assert.equal(posts[1].payload.pin,undefined);
 vm.runInContext("authMode='register';accountPinEnabled=false;syncRegistrationPin()",ctx);
 const before=posts.length;
 await assert.rejects(vm.runInContext("loginWithAccountPin('register',{})",ctx),/Completa i due campi PIN/);
 assert.equal(posts.length,before);assert.equal(panel.hidden,false);assert.equal(pin.focused,true);
 vm.runInContext('clearRegistrationPin()',ctx);assert.equal(pin.value,'');
});