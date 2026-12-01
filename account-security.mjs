import crypto from 'node:crypto';
export const DAY=86400000;
export function roleOf(u,owner){return u?.id&&owner&&u.id===owner?'creator':u?.delegatedAdmin===true?'admin':'user';}
export function banExpired(u,t){return !!u?.bannedAt&&Number.isFinite(u.banUntil)&&u.banUntil<=t;}
export function maySuspend(a,u,owner,ban,emergency=false){if(!a||!u||a.id===u.id||u.id===owner||a.bannedAt||emergency)return false;return roleOf(a,owner)==='creator'||roleOf(a,owner)==='admin'&&roleOf(u,owner)==='user'&&ban===true&&!u.bannedAt;}
export function identifier(v){const raw=String(v||'').trim();if(raw.length<=160&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw))return {email:raw.toLowerCase(),phone:''};const phone=raw.replace(/[\s()-]/g,'');return /^\+[1-9]\d{7,14}$/.test(phone)?{email:'',phone}:null;}
export function accountFor(users,v){const id=identifier(v);return id?Object.values(users).find(u=>id.email?u.email===id.email:u.phone===id.phone&&u.phoneVerified===true):undefined;}
const digest=v=>crypto.createHash('sha256').update(v).digest('hex');
export function newReset(t){const code=crypto.randomBytes(24).toString('base64url');return {code,record:{digest:digest(code),expiresAt:t+900000}};}
export function validReset(r,c,t){return !!r&&r.expiresAt>t&&typeof c==='string'&&/^[A-Za-z0-9_-]{32}$/.test(c)&&/^[a-f0-9]{64}$/.test(r.digest||'')&&crypto.timingSafeEqual(Buffer.from(r.digest,'hex'),Buffer.from(digest(c),'hex'));}
export function smsVerifier(env=process.env,fetcher=fetch){
 const service=String(env.ZYRO_VERIFY_SERVICE_SID||''),key=String(env.ZYRO_VERIFY_API_KEY||''),secret=String(env.ZYRO_VERIFY_API_SECRET||'');
 const ready=/^VA[a-f0-9]{32}$/i.test(service)&&/^SK[a-f0-9]{32}$/i.test(key)&&!!secret;
 async function call(path,params){if(!ready)throw Error('Verifica SMS non configurata.');const res=await fetcher('https://verify.twilio.com/v2/Services/'+service+'/'+path,{method:'POST',headers:{Authorization:'Basic '+Buffer.from(key+':'+secret).toString('base64'),'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(params),signal:AbortSignal.timeout(10000)});if(!res.ok)return false;const d=await res.json();return path==='Verifications'?d.status==='pending':d.status==='approved'&&d.to===params.To;}
 return {ready,send:phone=>call('Verifications',{To:phone,Channel:'sms',Locale:'it'}),check:(phone,code)=>/^\d{4,10}$/.test(String(code||''))?call('VerificationCheck',{To:phone,Code:String(code)}):Promise.resolve(false)};
}

// Explicit read-only moderation projection. No credentials, payment data, GPS or session tokens.
export function moderatorAccountView(u){
 const device=d=>d?{manufacturer:d.manufacturer||'',model:d.model||'',platform:d.platform||'',osVersion:d.osVersion||'',source:d.source||'',at:d.at||null}:null;
 return {id:u.id,name:u.name,profileId:u.profileId,email:u.email||'',role:u.role,bannedAt:u.bannedAt||null,banUntil:u.banUntil||null,createdAt:u.createdAt||null,lastLoginAt:u.lastLoginAt||null,registrationIp:u.registrationIp||null,lastLoginIp:u.lastLoginIp||null,registrationDevice:device(u.registrationDevice),lastDevice:device(u.lastDevice)};
}
