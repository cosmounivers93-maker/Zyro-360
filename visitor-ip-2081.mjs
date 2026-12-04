import {isIP,BlockList} from 'node:net';
function normalizedClientIp(value){
 let ip=String(value||'').trim();if(ip.startsWith('::ffff:')&&isIP(ip.slice(7))===4)ip=ip.slice(7);
 if(!isIP(ip))return null;
 if(isIP(ip)===6)return new URL(`http://[${ip}]/`).hostname.slice(1,-1).toLowerCase();
 return ip;
}
export function publicClientIp(value){
 const ip=normalizedClientIp(value);if(!ip)return null;
 if(isIP(ip)===4){
  const [a,b,c]=ip.split('.').map(Number);
  if(a===0||a===10||a===127||a>=224||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&b===168||a===100&&b>=64&&b<=127||a===198&&(b===18||b===19)||a===192&&b===0||a===198&&b===51&&c===100||a===203&&b===0&&c===113)return null;
  return ip;
 }
 if(!/^[23][0-9a-f]{3}:/.test(ip)||ip.startsWith('2001:db8:')||ip.startsWith('2001:2:'))return null;
 return ip;
}

// Cloudflare published ingress CIDRs; update from https://www.cloudflare.com/ips/.
// Used only to identify the trusted edge suffix, never to accept an arbitrary
// leftmost X-Forwarded-For value.
const cloudflare=new BlockList();
for(const cidr of ['173.245.48.0/20','103.21.244.0/22','103.22.200.0/22','103.31.4.0/22','141.101.64.0/18','108.162.192.0/18','190.93.240.0/20','188.114.96.0/20','197.234.240.0/22','198.41.128.0/17','162.158.0.0/15','104.16.0.0/13','104.24.0.0/14','172.64.0.0/13','131.0.72.0/22','2400:cb00::/32','2606:4700::/32','2803:f800::/32','2405:b500::/32','2405:8100::/32','2a06:98c0::/29','2c0f:f248::/32']){
 const [ip,bits]=cidr.split('/');cloudflare.addSubnet(ip,Number(bits),isIP(ip)===6?'ipv6':'ipv4');
}
function edgeIp(ip){return !!ip&&cloudflare.check(ip,isIP(ip)===6?'ipv6':'ipv4');}
function forwardedVisitor(value){
 if(typeof value!=='string'||value.length>4096)return null;
 const chain=value.split(',').map(normalizedClientIp);
 if(chain.length<2||chain.length>32||chain.some(x=>!x))return null;
 let i=chain.length-1;
 // Render's internal hops may be appended after the Cloudflare edge.
 while(i>=0&&!publicClientIp(chain[i]))i--;
 // Do not guess unless the last public hop is a known Cloudflare edge.
 if(i<1||!edgeIp(chain[i]))return null;
 const candidate=publicClientIp(chain[i-1]);
 return candidate&&!edgeIp(candidate)?candidate:null;
}
export function visitorIp(req,render=process.env.RENDER==='true'){
 const peer=normalizedClientIp(req.socket?.remoteAddress);
 if(!render)return publicClientIp(peer);
 // Public ingress only: private socket peer and Cloudflare request marker.
 if(!peer||publicClientIp(peer)||typeof req.headers['cf-ray']!=='string')return null;
 const raw=normalizedClientIp(req.headers['cf-connecting-ip']);
 // Pseudo IPv4: retain the original IPv6 rather than a synthetic address.
 if(raw&&isIP(raw)===4&&Number(raw.split('.')[0])>=240){
  const v6=publicClientIp(req.headers['cf-connecting-ipv6']);
  return v6&&!edgeIp(v6)?v6:null;
 }
 const cf=publicClientIp(raw);
 const forwarded=forwardedVisitor(req.headers['x-forwarded-for']);
 if(cf&&!edgeIp(cf)){
  // Conflicting authenticated-looking signals are not reliable.
  return forwarded&&forwarded!==cf?null:cf;
 }
 return forwarded;
}
