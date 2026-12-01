import test from 'node:test';
import assert from 'node:assert/strict';
import {advancedTheftAccess} from '../pick-advanced-access.mjs';
const owner={id:'a',pickRemoteEnabled:true,pickRemoteRingContacts:['b'],pickRemoteLockContacts:['c']};
const alert={userId:'a',kind:'pickpocket',active:true,advancedProtection:true,recipients:['b','c']};
const none={ring:false,lock:false};
test('basic and legacy theft alerts cannot grant remote control',()=>{
 for(const advancedProtection of [undefined,false,'true',1])assert.deepEqual(advancedTheftAccess(owner,'b',{...alert,advancedProtection},true,true),none);
});
test('advanced incident requires separate live grants and recipient membership',()=>{
 assert.deepEqual(advancedTheftAccess(owner,'b',alert,true,true),{ring:true,lock:false});
 assert.deepEqual(advancedTheftAccess(owner,'c',alert,true,true),{ring:false,lock:true});
 for(const a of [{...alert,active:false},{...alert,kind:'sos'},{...alert,recipients:[]},{...alert,advancedProtection:false}])assert.deepEqual(advancedTheftAccess(owner,'b',a,true,true),none);
 assert.deepEqual(advancedTheftAccess(owner,'b',alert,false,true),none);
 assert.deepEqual(advancedTheftAccess(owner,'b',alert,true,false),none);
 assert.deepEqual(advancedTheftAccess({...owner,pickRemoteRingContacts:[]},'b',alert,true,true),none);
});
