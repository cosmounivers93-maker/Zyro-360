import crypto from 'node:crypto';
import {OAuth2Client} from 'google-auth-library';

export const GOOGLE_CALLBACK='https://zyro-360.onrender.com/api/auth/google/callback';
const random=()=>crypto.randomBytes(32).toString('base64url');
const hash=v=>crypto.createHash('sha256').update(v).digest('base64url');
const validSecret=v=>typeof v==='string'&&/^[\w-]{43}$/.test(v);
export function createGoogleFlow({config,clock=Date.now,fetcher=fetch,verifyToken}={}){
 const byState=new Map(),byTicket=new Map(),ttl=10*60000,max=500;
 const configured=()=>{const c=config();return c.enabled===true&&typeof c.clientId==='string'&&/^[\w.-]+\.apps\.googleusercontent\.com$/.test(c.clientId)&&typeof c.clientSecret==='string'&&c.clientSecret.length>=16;};
 function remove(f){byTicket.delete(f.ticketHash);byState.delete(f.state);}
 function prune(){for(const f of byTicket.values())if(f.until<=clock())remove(f);}
 function begin(mode,ownerId=null){
  if(!configured())throw Error('Google non configurato.');
  prune();if(byTicket.size>=max)throw Error('Troppi accessi in corso.');
  const state=random(),ticket=random(),verifier=random(),nonce=random(),c=config();
  const f={state,ticketHash:hash(ticket),verifier,nonce,mode,ownerId,until:clock()+ttl,status:'pending'};
  byTicket.set(f.ticketHash,f);byState.set(state,f);
  const u=new URL('https://accounts.google.com/o/oauth2/v2/auth');
  u.search=new URLSearchParams({client_id:c.clientId,redirect_uri:GOOGLE_CALLBACK,response_type:'code',scope:'openid email profile',state,nonce,code_challenge:hash(verifier),code_challenge_method:'S256',prompt:'select_account'}).toString();
  return {ticket,url:u.href,expiresIn:ttl};
 }
 function get(ticket){prune();return validSecret(ticket)?(byTicket.get(hash(ticket))||null):null;}
 async function callback(state,code,error){
  prune();const f=validSecret(state)?byState.get(state):null;
  if(!f||f.status!=='pending')return false;
  byState.delete(state);f.status='exchanging';
  if(error||typeof code!=='string'||code.length>4096||!configured()){f.status='failed';return false;}
  try{
   const c=config();
   const response=await fetcher('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code,client_id:c.clientId,client_secret:c.clientSecret,redirect_uri:GOOGLE_CALLBACK,grant_type:'authorization_code',code_verifier:f.verifier}),signal:AbortSignal.timeout(15000)});
   if(!response.ok)throw Error('OAuth exchange failed');
   const data=await response.json();if(typeof data.id_token!=='string')throw Error('Missing token');
   const p=verifyToken?await verifyToken(data.id_token,c.clientId):(await new OAuth2Client(c.clientId).verifyIdToken({idToken:data.id_token,audience:c.clientId})).getPayload();
   if(!p||p.nonce!==f.nonce||p.email_verified!==true||typeof p.sub!=='string'||!p.sub||typeof p.email!=='string'||p.email.length>160)throw Error('Unverified Google identity');
   if(f.until<=clock()||byTicket.get(f.ticketHash)!==f)return false;
   f.identity={sub:p.sub,email:p.email.trim().toLowerCase(),name:typeof p.name==='string'?p.name:''};f.status='verified';return true;
  }catch{f.status='failed';return false;}
  finally{delete f.verifier;delete f.nonce;}
 }
 function cancel(ticket){const f=get(ticket);if(f)remove(f);}
 return {configured,begin,get,callback,cancel};
}
