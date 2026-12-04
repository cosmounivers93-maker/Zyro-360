import test from 'node:test';
import assert from 'node:assert/strict';
import {visitorIp,publicClientIp} from '../visitor-ip-2081.mjs';
const request=(headers={},peer='10.1.2.3')=>({headers:{'cf-ray':'test',...headers},socket:{remoteAddress:peer}});
test('Render preserves real IPv4 and IPv6 and never stores proxy IP',()=>{
 assert.equal(visitorIp(request({'cf-connecting-ip':'8.8.8.8'}),true),'8.8.8.8');
 assert.equal(visitorIp(request({'cf-connecting-ip':'240.1.2.3','cf-connecting-ipv6':'2001:4860:4860::8888'}),true),'2001:4860:4860::8888');
 assert.equal(visitorIp(request({'cf-connecting-ip':'104.16.0.5'}),true),null);
 assert.equal(visitorIp(request({'x-forwarded-for':'9.9.9.9, 8.8.8.8, 104.16.0.5, 10.1.1.1'}),true),'8.8.8.8');
 assert.equal(visitorIp(request({'x-forwarded-for':'9.9.9.9, 8.8.8.8'}),true),null);
 assert.equal(visitorIp(request({'cf-connecting-ip':'8.8.8.8','x-forwarded-for':'9.9.9.9, 104.16.0.5'}),true),null);
 assert.equal(visitorIp(request({'cf-connecting-ip':'8.8.8.8'},'9.9.9.9'),true),null);
 assert.equal(visitorIp(request({'cf-connecting-ip':'8.8.8.8'},'9.9.9.9'),false),'9.9.9.9');
 assert.equal(publicClientIp('192.0.2.1'),null);
});
