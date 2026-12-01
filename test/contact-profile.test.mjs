import test from 'node:test';
import assert from 'node:assert/strict';
import {blockedBy,privateContactBlocked,updateContactBlock,contactProfile} from '../contact-profile-core.mjs';
test('blocking is persisted on the requesting account and denies private interaction both ways',()=>{
 const a={id:'a'},b={id:'b'},c={id:'c'};
 updateContactBlock(a,'b',true);
 assert.equal(blockedBy(a,'b'),true);assert.equal(blockedBy(b,'a'),false);
 assert.equal(privateContactBlocked(a,b),true);assert.equal(privateContactBlocked(b,a),true);assert.equal(privateContactBlocked(a,c),false);
 updateContactBlock(a,'b',false);assert.equal(privateContactBlocked(a,b),false);
});
test('unblocking one side cannot override another account block',()=>{
 const a={id:'a',contactBlockedIds:['b']},b={id:'b',contactBlockedIds:['a']};
 updateContactBlock(a,'b',false);assert.equal(privateContactBlocked(a,b),true);
});
test('public profile excludes private information; admin is supplied by server authorization',()=>{
 const u={id:'a',name:'A',email:'secret',phone:'secret',adminDelegated:true,location:{lat:1}};
 assert.deepEqual(contactProfile(u,false,true),{id:'a',name:'A',avatar:null,isAdmin:false,blocked:true});
 assert.equal(contactProfile(u,true,false).isAdmin,true);
});
