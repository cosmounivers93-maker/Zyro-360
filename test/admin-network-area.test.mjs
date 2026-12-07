import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ownerNetworkAreas} from '../admin-network-area.mjs';
test('owner only; no lookups or geographic fields for delegates',async()=>{
 const users=[{registrationIp:'8.8.8.8',lastLoginIp:'8.8.8.8'}];
 let calls=0;
 const lookup=async()=>{calls++;return {city:'Example',country:'IT',region:'25',ll:[1,2],zip:'12345'};};
 assert.equal(await ownerNetworkAreas(users,false,lookup),users);assert.equal(calls,0);
 const [u]=await ownerNetworkAreas(users,true,lookup);assert.equal(calls,1);
 assert.deepEqual(u.registrationArea,{city:'Example',region:'25',country:'Italia'});
 assert.deepEqual(u.lastLoginArea,u.registrationArea);assert.equal(users[0].registrationArea,undefined);
});
test('expired/missing IP and unavailable database produce null without invented locations',async()=>{
 const [u]=await ownerNetworkAreas([{registrationIp:null,lastLoginIp:'8.8.8.8'}],true,async()=>{throw Error('offline');});
 assert.equal(u.registrationArea,null);assert.equal(u.lastLoginArea,null);
});
test('only account management route adds areas, and rendering is owner gated',()=>{
 const server=readFileSync(new URL('../server.mjs',import.meta.url),'utf8');
 const js=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 assert.ok(server.includes('ownerNetworkAreas(Object.values(db.users).map(adminUser),isOwner(req.user)===true)'));
 assert.ok(js.includes("current.me.isOwner===true?zyroAdminMeta1120('Città registrazione (stima IP)'"));
 assert.ok(js.includes("current.me.isOwner===true?zyroAdminMeta1120('Città ultimo accesso (stima IP)'"));
});
