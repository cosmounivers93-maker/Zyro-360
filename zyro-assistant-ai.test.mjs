import test from 'node:test';
import assert from 'node:assert/strict';
import {createAssistant,normalizeMessages} from './zyro-assistant-ai.mjs';
function response(){return {code:200,body:null,status(n){this.code=n;return this;},json(x){this.body=x;return this;}};}
const req={user:{id:'test'},body:{messages:[{role:'user',content:'Come funziona Zyro?'}]}};
test('rejects invalid roles and long prompts',()=>{assert.equal(normalizeMessages({messages:[{role:'system',content:'x'}]}),null);assert.equal(normalizeMessages({messages:[{role:'user',content:'x'.repeat(401)}]}),null);});
test('disabled without server key, no external call',async()=>{const r=response();await createAssistant({fetcher:()=>{throw Error('must not fetch');}})(req,r);assert.equal(r.code,503);});
test('AI is read-only, scoped, rate limited and store false',async()=>{let calls=0;const ask=createAssistant({apiKey:'mock-test-key',maxPerUser:1,fetcher:async(url,options)=>{calls++;assert.equal(url,'https://api.openai.com/v1/responses');const body=JSON.parse(options.body);assert.equal(body.store,false);assert.equal(body.tools,undefined);assert.match(body.instructions,/doppio click/);assert.equal(body.input[0].content,'Come funziona Zyro?');return {ok:true,json:async()=>({output:[{type:'message',content:[{type:'output_text',text:'Zyro ti aiuta a restare vicino alla tua cerchia.'}]}]})};}});let r=response();await ask(req,r);assert.equal(r.body.mode,'ai');assert.match(r.body.answer,/cerchia/);r=response();await ask(req,r);assert.equal(r.code,429);assert.equal(calls,1);});
test('provider failure returns safe error',async()=>{const r=response();await createAssistant({apiKey:'mock',fetcher:async()=>{throw Error('network');}})(req,r);assert.equal(r.code,503);});
