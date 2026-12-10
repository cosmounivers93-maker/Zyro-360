import test from 'node:test';
import assert from 'node:assert/strict';
import {keys,locales,translate,renderLabel} from '../public/i18n/labels.mjs';
test('every explicit key has four translations',()=>{
 for(const key of keys())for(const locale of locales)assert.ok(translate(key,locale).trim());
 assert.equal(translate('nav.circles','fr'),'Cercles');
 assert.equal(translate('nav.circles','unknown'),'Cerchie');
 assert.throws(()=>translate('unknown','en'));
});
test('only designated text node is updated, never its parent, style, or children',()=>{
 const label={nodeType:3,data:'Cerchie'},icon={nodeType:1},button={nodeType:1,children:[icon,label],className:'nav-item active',style:{color:'blue'}};
 assert.equal(renderLabel(button,'nav.circles','en'),false);
 assert.equal(renderLabel(null,'nav.circles','en'),false);
 for(const locale of locales){assert.equal(renderLabel(label,'nav.circles',locale),true);assert.equal(label.data,translate('nav.circles',locale));assert.equal(button.children[0],icon);assert.equal(button.children[1],label);assert.equal(button.className,'nav-item active');assert.equal(button.style.color,'blue');}
});
